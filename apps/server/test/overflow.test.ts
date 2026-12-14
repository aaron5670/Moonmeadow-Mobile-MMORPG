import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { TestContext } from "node:test";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import type { SeatReservation } from "@colyseus/sdk";
import { Client } from "@colyseus/sdk";
import type { Inventory, PartyReply, WorldState } from "@rpg/protocol";
import {
  ATTACK,
  COLUMNS,
  CROSSING,
  crossing,
  DEPTH,
  GATHER,
  HILL_BELL,
  HILL_LIGHT,
  HILL_ROOM,
  HOME,
  HOME_REPLY,
  hill,
  INVENTORY,
  MOVE,
  PARTY,
  partyReply,
  READY,
  ROOM,
  ROUTE,
  TILE,
  TRAIL,
  TRANSFER,
  WALK_X,
  World,
} from "@rpg/protocol";
import { defaults } from "../src/character.ts";
import { Meadow } from "../src/meadow.ts";
import { previewAccounts } from "../src/preview.ts";
import { createGameServer } from "../src/server.ts";

async function visitor(origin: string, index: number) {
  const response = await fetch(`${origin}/guest`, {
    method: "POST",
    headers: { origin, "Content-Type": "application/json" },
    body: JSON.stringify({
      action: "guest",
      look: { ...defaults(0), name: `Trail${index}` },
    }),
  });
  const cookie = response.headers.get("set-cookie")?.split(";")[0];
  assert.ok(cookie);
  const client = new Client(origin, { headers: { origin, cookie } });
  const room = await join(client);
  return watch(client, room);
}
function join(client: Client) {
  return client.joinOrCreate<WorldState>(ROOM, {}, World);
}
function watch(client: Client, room: Awaited<ReturnType<typeof join>>) {
  const roster: PartyReply[] = [];
  const passes: SeatReservation[] = [];
  room.onMessage<unknown>(PARTY, (raw) => roster.push(partyReply.parse(raw)));
  room.onMessage<SeatReservation>(TRANSFER, (ticket) => passes.push(ticket));
  room.reconnection.enabled = false;
  let bytes = 0;
  const receive = room.connection.events.onmessage;
  room.connection.events.onmessage = (event: { data: ArrayBuffer }) => {
    bytes += event.data.byteLength;
    receive?.(event);
  };
  const replies: string[] = [];
  let inventory: Inventory = {};
  room.onMessage("*", () => undefined);
  room.onMessage<Inventory>(INVENTORY, (bag) => {
    inventory = bag;
  });
  room.onMessage<string>(TRAIL, (reply) => replies.push(reply));
  room.send(READY, true);
  const self = () => room.state.players.get(room.sessionId);
  return {
    client,
    room,
    roster,
    passes,
    self,
    replies,
    get wood() {
      return inventory.wood ?? 0;
    },
    get bytes() {
      return bytes;
    },
  };
}
type Visitor = Awaited<ReturnType<typeof visitor>>;
async function form(t: TestContext, a: Visitor, b: Visitor) {
  a.room.send(PARTY, { action: "invite", name: b.self()?.name });
  const token = await t.waitFor(() => {
    const invite = b.roster.at(-1)?.offer;
    assert.ok(invite);
    return invite.token;
  });
  b.room.send(PARTY, { action: "accept", token });
  await t.waitFor(() =>
    assert.ok([a, b].every((v) => v.roster.at(-1)?.members.length === 2))
  );
}
async function proposeHill(t: TestContext, a: Visitor, b: Visitor) {
  a.room.send(PARTY, { action: "propose", destination: "hill" });
  const token = await t.waitFor(() => {
    const trip = b.roster.at(-1)?.trip;
    assert.equal(trip?.destination, "hill");
    return trip.token;
  });
  for (const v of [a, b]) {
    v.room.send(PARTY, { action: "confirm", token });
  }
}
function nextSeat(t: TestContext, v: Visitor) {
  return t.waitFor(() => {
    const seat = v.passes.shift();
    assert.ok(seat, v.roster.at(-1)?.message);
    return seat;
  });
}
async function walk(
  t: TestContext,
  v: Pick<Visitor, "self" | "room">,
  x: number,
  axis: -1 | 1
) {
  const move = () => v.room.send(MOVE, axis);
  move();
  const timer = setInterval(move, 100);
  try {
    await t.waitFor(
      () => {
        const player = v.self();
        assert.ok(player && axis * (player.x - x) >= -6);
      },
      { interval: 10, timeout: 6000 }
    );
  } finally {
    clearInterval(timer);
    v.room.send(MOVE, 0);
  }
}
async function harvest(t: TestContext, v: Visitor, x: number) {
  await walk(t, v, x, -1);
  const node = (DEPTH / TILE) * COLUMNS + Math.floor(x / TILE);
  const count = v.wood;
  v.room.send(GATHER, { node, drop: null });
  const drop = await t.waitFor(() => {
    const token = v.room.state.harvested.get(String(node));
    assert.ok(token);
    return token;
  });
  v.room.send(GATHER, { node, drop });
  await t.waitFor(() => assert.equal(v.wood, count + 1));
}
async function prepare(
  t: TestContext,
  v: Visitor,
  tree: number,
  other: number
) {
  v.room.send(ROUTE, "crossing");
  await t.waitFor(() => assert.equal(v.self()?.x, crossing.site));
  v.room.send(CROSSING, { revision: 0, requestId: randomUUID(), quantity: 99 });
  v.room.send(CROSSING, { revision: 0, requestId: randomUUID() });
  await t.waitFor(() =>
    assert.equal(v.replies[0], "Gather 1 wood from the trees on the left.")
  );
  await harvest(t, v, tree);
  await harvest(t, v, other);
  v.room.send(ROUTE, "crossing");
  await t.waitFor(() => assert.equal(v.self()?.x, crossing.site));
}
test("players 1 and 33 finish one shared crossing in separate meadow rooms", {
  timeout: 55_000,
}, async (t) => {
  const ticks: number[] = [];
  const original = Meadow.prototype.setTimestep;
  t.mock.method(
    Meadow.prototype,
    "setTimestep",
    function measure(
      this: Meadow,
      ...[callback, delayMs]: Parameters<typeof original>
    ) {
      if (!callback) {
        return original.call(this);
      }
      original.call(
        this,
        (dt) => {
          const before = performance.now();
          callback.call(this, dt);
          if (this.state.players.size === 32) {
            ticks.push(performance.now() - before);
          }
        },
        delayMs
      );
    }
  );
  const server = createGameServer(undefined, previewAccounts("test"));
  t.after(() => server.gracefullyShutdown(false));
  await server.listen(0, "127.0.0.1");
  const addr = server.transport.server?.address();
  assert.ok(addr && typeof addr === "object");
  const origin = `http://127.0.0.1:${addr.port}`;
  const firstGuest = await visitor(origin, 0);
  const partner = await visitor(origin, 32);
  await t.waitFor(() => assert.ok(firstGuest.self() && partner.self()));
  await form(t, firstGuest, partner);
  partner.room.send(HOME, { action: "create", visibility: "private" });
  const home = await arrive(t, partner, await nextSeat(t, partner));
  const visitors: Visitor[] = [firstGuest];
  for (let i = 1; i < 32; i += 1) {
    // biome-ignore lint/performance/noAwaitInLoops: deterministic room fill and bounded account admission.
    visitors.push(await visitor(origin, i));
  }
  await delay(380);
  const returning = await pass(t, home, "return");
  visitors.push(
    watch(
      home.client,
      await home.client.consumeSeatReservation<WorldState>(returning, World)
    )
  );
  const [a] = visitors,
    b = visitors.at(-1);
  assert.ok(a && b);
  assert.notEqual(a.room.roomId, b.room.roomId);
  await delay(380);
  await t.waitFor(() => assert.equal(a.room.state.players.size, 32));
  const { bytes } = a;
  const start = a.room.state.simulationMs;
  let patches = 0;
  a.room.onStateChange(() => {
    patches += 1;
  });
  const [first, second, third, last] = crossing.trees;
  await Promise.all([prepare(t, a, last, third), prepare(t, b, second, first)]);
  const check = (count: number) =>
    t.waitFor(() =>
      assert.ok(visitors.every((v) => v.room.state.crossing === count))
    );
  function fit(v: Visitor, revision: number) {
    v.room.send(CROSSING, { revision, requestId: randomUUID() });
  }
  fit(a, 0);
  await check(1);
  fit(b, 1);
  await check(2);
  await delay(330);
  fit(a, 2);
  fit(b, 2);
  await check(3);
  await t.waitFor(() => assert.equal(a.wood + b.wood, 1));
  await Promise.all([
    walk(t, a, crossing.lookout, 1),
    walk(t, b, crossing.lookout, 1),
  ]);
  const elapsed = a.room.state.simulationMs - start;
  ticks.sort((x, y) => x - y);
  const p95 = ticks[Math.ceil(ticks.length * 0.95) - 1];
  assert.ok(p95 !== undefined);
  t.diagnostic(
    `32+1 loopback, full room: ${ticks.length} ticks including patch, p95 ${p95.toFixed(2)} ms, observer: ${(elapsed / patches).toFixed(2)} ms simulated per patch, ${Math.round((1000 * (a.bytes - bytes)) / elapsed)} B/s inbound including terrain`
  );
  await meet(t, a, b, visitors.slice(1, 8));
  await Promise.all(
    visitors
      .slice(1, -1)
      .filter((v) => v.room.connection.isOpen)
      .map((v) => v.room.leave())
  );
});

type Active = Pick<Visitor, "client" | "room">;
function pass(t: TestContext, travel: Active, action: "hill" | "return") {
  const offers: SeatReservation[] = [];
  travel.room.onMessage<SeatReservation>(TRANSFER, (seat) => offers.push(seat));
  travel.room.send(HOME, { action });
  return t.waitFor(() => {
    const seat = offers.shift();
    assert.ok(seat);
    return seat;
  });
}
async function arrive(t: TestContext, source: Active, seat: SeatReservation) {
  const room = await source.client.consumeSeatReservation<WorldState>(
    seat,
    World
  );
  room.reconnection.enabled = false;
  room.onMessage("*", () => undefined);
  room.send(READY, true);
  await t.waitFor(() => assert.ok(room.state.players.has(room.sessionId)));
  return {
    client: source.client,
    room,
    self: () => room.state.players.get(room.sessionId),
  };
}
async function meet(t: TestContext, a: Visitor, b: Visitor, others: Visitor[]) {
  await assert.rejects(a.client.create(HILL_ROOM, {}, World));
  await proposeHill(t, a, b);
  const [ticket1, ticket2] = await Promise.all([
    nextSeat(t, a),
    nextSeat(t, b),
  ]);
  assert.equal(ticket1.roomId, ticket2.roomId);
  const [first, second] = await Promise.all([
    arrive(t, a, ticket1),
    arrive(t, b, ticket2),
  ]);
  assert.equal(first.room.state.area, "hill");
  await assert.rejects(a.client.consumeSeatReservation(ticket1, World));
  await assert.rejects(a.client.joinById(first.room.roomId, {}, World));
  const observe = () => second.room.state.players.get(first.room.sessionId);
  await t.waitFor(() => assert.equal(second.room.state.players.size, 2));
  const oldFox = observe()?.foxX;
  first.room.send(MOVE, 1);
  await t.waitFor(() => assert.ok((observe()?.x ?? 0) > hill.gate + 10));
  first.room.send(MOVE, 0);
  await t.waitFor(() => assert.notEqual(observe()?.foxX, oldFox));
  assert.equal(first.room.state.slimes.size, 0);
  assert.equal(first.room.state.buildings.size, 0);
  await fight(t, first, second, others);
  await Promise.all([first, second].map((v) => walk(t, v, hill.gate, -1)));
  const back = await Promise.all(
    [first, second].map(async (traveler) =>
      arrive(t, traveler, await pass(t, traveler, "return"))
    )
  );
  for (const { room } of back) {
    assert.equal(room.state.area, "meadow");
    assert.equal(room.state.players.get(room.sessionId)?.x, WALK_X);
  }
  await Promise.all(back.map(({ room }) => room.leave()));
}

type Arrival = Awaited<ReturnType<typeof arrive>>;
async function fight(
  t: TestContext,
  first: Arrival,
  second: Arrival,
  others: Visitor[]
) {
  const pair = [first, second];
  await Promise.all(pair.map((v) => walk(t, v, hill.center, 1)));
  first.room.send(HILL_BELL, { hp: 10 });
  second.room.send(HILL_BELL, false);
  await delay(350);
  assert.equal(first.room.state.hillPhase, "quiet");
  for (const v of pair) {
    v.room.send(HILL_BELL, true);
  }
  await t.waitFor(() =>
    assert.ok(others.every((v) => v.room.state.hillPhase === "gathering"))
  );
  await t.waitFor(
    () => assert.ok(pair.every((v) => v.room.state.hillHp === 20)),
    { timeout: 8000 }
  );
  first.room.send(HILL_LIGHT, true);
  second.room.send(HILL_LIGHT, { x: hill.beacon });
  await Promise.all(pair.map((v) => walk(t, v, hill.guardian - 24, 1)));
  assert.ok(pair.every((v) => !v.room.state.hillLit));
  for (const v of pair) {
    v.room.send(ATTACK, true);
  }
  await t.waitFor(() =>
    assert.ok(pair.every((v) => v.room.state.hillHp === 18))
  );
  await checkFull(t, others, second);
  await t.waitFor(() =>
    assert.ok(pair.every((v) => (v.self()?.hp ?? 100) < 100))
  );
}
async function checkFull(t: TestContext, others: Visitor[], observer: Active) {
  const last = others.at(-1);
  assert.ok(last);
  await Promise.all(
    others.map(async (v) => {
      v.room.send(ROUTE, "crossing");
      await t.waitFor(() => assert.equal(v.self()?.x, crossing.site));
      await walk(t, v, crossing.lookout, 1);
    })
  );
  const penultimate = others.at(-2);
  assert.ok(penultimate);
  await form(t, penultimate, last);
  const reserved = await Promise.all(
    others.slice(0, -2).map((v) => pass(t, v, "hill"))
  );
  await proposeHill(t, penultimate, last);
  await t.waitFor(() =>
    assert.equal(
      last.roster.at(-1)?.message,
      "Not enough seats. Wait together or try Lantern Walk."
    )
  );
  assert.equal(penultimate.passes.length + last.passes.length, 0);
  await delay(380);
  reserved.push(await pass(t, penultimate, "hill"));
  assert.equal(reserved.length, hill.seats - 2);
  const errors: string[] = [];
  last.room.onMessage<{ message: string }>(HOME_REPLY, (error) =>
    errors.push(error.message)
  );
  last.room.send(HOME, { action: "hill" });
  await t.waitFor(() =>
    assert.ok(errors.includes("Moonstone Hill is full. Try again later."))
  );
  await walk(t, last, crossing.site, -1);
  const [moved, replaced, lost] = others;
  const [unused, stale, accepted] = reserved;
  assert.ok(moved && replaced && lost && unused && stale && accepted);
  await walk(t, moved, crossing.site, -1);
  await assert.rejects(moved.client.consumeSeatReservation(unused, World));
  await walk(t, moved, crossing.lookout, 1);
  const fresh = await rejoin(t, replaced);
  await assert.rejects(replaced.client.consumeSeatReservation(stale, World));
  await fresh.leave();
  const destination = await lost.client.consumeSeatReservation<WorldState>(
    accepted,
    World
  );
  destination.reconnection.enabled = false;
  destination.onMessage("*", () => undefined);
  const visible = () => observer.room.state.players.has(destination.sessionId);
  await t.waitFor(() => assert.ok(visible()));
  await t.waitFor(() => assert.equal(destination.state.hillHp, 18));
  assert.equal(destination.state.hillMax, 20);
  // Connection drops after acceptance, before READY confirms delivery.
  await destination.leave();
  const restored = await rejoin(t, lost);
  assert.equal(restored.state.players.get(restored.sessionId)?.x, WALK_X);
  await t.waitFor(() => assert.ok(!visible()));
  await restored.leave();
}

async function rejoin(t: TestContext, v: Visitor) {
  const room = await v.client.joinOrCreate<WorldState>(ROOM, {}, World);
  room.reconnection.enabled = false;
  room.onMessage("*", () => undefined);
  room.send(READY, true);
  await t.waitFor(() => assert.ok(room.state.players.has(room.sessionId)));
  return room;
}
