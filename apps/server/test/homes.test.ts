import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { monitorEventLoopDelay } from "node:perf_hooks";
import type { TestContext } from "node:test";
import { after, before, test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { matchMaker } from "@colyseus/core";
import type { SeatReservation } from "@colyseus/sdk";
import { Client, Protocol } from "@colyseus/sdk";
import type {
  DirectoryQuery,
  FarmIntent,
  HomeIntent,
  HomeReply,
  Household,
  Inventory,
  WindowUpdate,
  WorldState,
} from "@rpg/protocol";
import {
  ATTACK,
  DOOR,
  EVICTED,
  FARM,
  FARMED,
  fruit,
  growSeconds,
  HEAL,
  HOME,
  HOME_REPLY,
  HOME_ROOM,
  HOME_X,
  HOME_Y,
  HOUSEHOLD,
  homeReply,
  household,
  INVENTORY,
  JOURNAL,
  JUMP,
  layout,
  MOVE,
  PARTY,
  PEOPLE,
  partyReply,
  peopleReply,
  READY,
  REPLACED,
  ROOM,
  roomAt,
  SIGNAL,
  STREAM,
  signalCue,
  TRANSFER,
  TRAVELLED,
  transferSeat,
  WALK_X,
  World,
} from "@rpg/protocol";
import { defaults } from "../src/character.ts";
import { Convoy } from "../src/convoy.ts";
import { Housing } from "../src/housing.ts";
import { previewAccounts } from "../src/preview.ts";
import { createGameServer } from "../src/server.ts";

// Colyseus matchmaking is process-wide. All scenarios use this one ephemeral server.
const server = createGameServer(undefined, previewAccounts("test"));
let origin: string;
before(async () => {
  await server.listen(0, "127.0.0.1");
  const address = server.transport.server?.address();
  assert.ok(address && typeof address === "object");
  origin = `http://127.0.0.1:${address.port}`;
});
after(() => server.gracefullyShutdown(false));

async function account(name: string, previous = "") {
  const request = previous
    ? { action: "upgrade", password: randomUUID() }
    : { action: "guest", look: { ...defaults(0), name } };
  const response = await fetch(`${origin}/guest`, {
    method: "POST",
    headers: { origin, cookie: previous, "Content-Type": "application/json" },
    body: JSON.stringify(request),
  });
  assert.equal(response.status, previous ? 200 : 201);
  assert.deepEqual(await response.json(), {
    name,
    registered: Boolean(previous),
  });
  const cookie = response.headers.get("set-cookie")?.split(";")[0];
  assert.ok(cookie);
  return {
    client: new Client(origin, { headers: { origin, cookie } }),
    cookie,
  };
}

function meadow(client: Client) {
  return client.joinOrCreate<WorldState>(ROOM, {}, World);
}

async function play(t: TestContext, client: Client, joining = meadow(client)) {
  const room = await joining;
  room.reconnection.enabled = false;
  t.after(async () => {
    await room.leave();
  });
  const replies: HomeReply[] = [];
  const parties: ReturnType<typeof partyReply.parse>[] = [];
  room.onMessage<unknown>(PARTY, (raw) => parties.push(partyReply.parse(raw)));
  const panels: ReturnType<typeof peopleReply.parse>[] = [];
  room.onMessage<unknown>(PEOPLE, (raw) => panels.push(peopleReply.parse(raw)));
  const passes: SeatReservation[] = [];
  const bags: Inventory[] = [];
  const supplies: Household[] = [];
  room.onMessage<unknown>(HOUSEHOLD, (raw) =>
    supplies.push(household.parse(raw))
  );
  const farmed: string[] = [];
  const terrain: WindowUpdate[] = [];
  const closed: number[] = [];
  const hidden: string[] = [];
  const self = () => room.state.players.get(room.sessionId);
  const yard = () => room.state.gardens.get("yard");
  // Count the actual first full state frame, excluding handshake and terrain.
  const receive = room.connection.events.onmessage;
  let stateBytes = 0;
  room.connection.events.onmessage = (event: { data: ArrayBuffer }) => {
    if (new Uint8Array(event.data)[0] === Protocol.ROOM_STATE) {
      stateBytes = event.data.byteLength;
    }
    receive?.(event);
  };
  room.onLeave((code) => closed.push(code));
  room.onMessage<unknown>(HOME_REPLY, (raw) => {
    const reply = homeReply.parse(raw);
    if (reply.action === "hidden") {
      hidden.push(reply.id);
    } else {
      replies.push(reply);
    }
  });
  room.onMessage<SeatReservation>(TRANSFER, (pass) => {
    transferSeat.parse(pass);
    passes.push(pass);
  });
  room.onMessage<Inventory>(INVENTORY, (bag) => bags.push(bag));
  room.onMessage(JOURNAL, () => undefined);
  room.onMessage<string>(FARMED, (message) => farmed.push(message));
  room.onMessage<WindowUpdate>(STREAM, (update) => terrain.push(update));
  const next = <T>(messages: T[], label: string) =>
    t.waitFor(
      () => {
        const result = messages.shift();
        const error = replies.find((reply) => reply.action === "error");
        assert.ok(
          result !== undefined,
          error?.message ?? `Waiting for ${label}`
        );
        return result;
      },
      { interval: 5, timeout: 3000 }
    );
  room.send(READY, true);
  const info = await next(replies, HOME_REPLY);
  assert.equal(info.action, "info");
  const chunks = await next(terrain, STREAM);
  await t.waitFor(() => assert.ok(self()));
  const home = room.name === HOME_ROOM;
  assert.equal(room.state.area, home ? "home" : "meadow");
  assert.equal(room.state.gardens.size, home ? 1 : 0);
  assert.ok(stateBytes > 0);
  if (home) {
    assert.equal(chunks.keep.length, 2);
    assert.equal(room.state.slimes.size, 0);
    assert.equal(room.state.habitats.size, 0);
    assert.ok(yard());
    assert.equal("owner" in (yard() ?? {}), false);
  }
  return {
    t,
    client,
    room,
    self,
    yard,
    info: info.info,
    bags,
    supplies,
    stateBytes,
    closed,
    hidden,
    passes,
    panels,
    parties,
    party(intent?: unknown) {
      if (intent) {
        room.send(PARTY, intent);
      }
      return next(parties, PARTY);
    },
    people(intent: unknown = { action: "list" }) {
      room.send(PEOPLE, intent);
      return next(panels, PEOPLE);
    },
    reply(intent?: unknown) {
      if (intent) {
        room.send(HOME, intent);
      }
      return next(replies, HOME_REPLY);
    },
    reserve(intent: HomeIntent) {
      room.send(HOME, intent);
      return next(passes, TRANSFER);
    },
    farm(intent: FarmIntent) {
      room.send(FARM, intent);
      return next(farmed, FARMED);
    },
  };
}

type Session = Awaited<ReturnType<typeof play>>;
const start = { action: "create", visibility: "public" } as const;
const browse = { action: "list", mode: "browse" } as const;

async function trip(source: Session, intent: HomeIntent) {
  const name = source.self()?.name;
  const pass = await source.reserve(intent);
  const destination = await play(
    source.t,
    source.client,
    source.client.consumeSeatReservation<WorldState>(pass, World)
  );
  await source.t.waitFor(() => assert.deepEqual(source.closed, [TRAVELLED]));
  assert.equal(destination.self()?.name, name);
  return destination;
}

async function directory(source: Session, query: DirectoryQuery) {
  const reply = await source.reply(query);
  assert.equal(reply.action, "list");
  assert.deepEqual(reply.query, query);
  return reply.homes;
}

async function sleeping(t: TestContext) {
  await t.waitFor(
    async () => {
      assert.equal((await matchMaker.query({ name: HOME_ROOM })).length, 0);
    },
    { timeout: 3000 }
  );
}

async function players(t: TestContext, count: number, prefix: string) {
  // /guest limits concurrent account creation separately from room joins.
  const guests: Client[] = [];
  for (let index = 0; index < count; index += 1) {
    // biome-ignore lint/performance/noAwaitInLoops: respect the guest endpoint concurrency budget.
    const { client } = await account(`${prefix}${index}`);
    guests.push(client);
  }
  return Promise.all(guests.map((client) => play(t, client)));
}

test("fourteen simultaneous owners get distinct rooms and bounded discovery", async (t) => {
  const { client } = await account("Scout");
  const observer = await play(t, client);
  const owners = await players(t, 14, "Owner");
  await t.waitFor(() => assert.equal(observer.room.state.players.size, 15));
  const lag = monitorEventLoopDelay({ resolution: 1 });
  lag.enable();
  const elapsed: number[] = [];
  const homes = await Promise.all(
    owners.map(async (owner) => {
      const begin = performance.now();
      const home = await trip(owner, start);
      elapsed.push(performance.now() - begin);
      return home;
    })
  );
  lag.disable();
  assert.equal(new Set(homes.map((home) => home.room.roomId)).size, 14);
  assert.equal((await matchMaker.query({ name: HOME_ROOM })).length, 14);
  assert.ok(
    homes.every((home) => home.info.owner && home.room.state.players.size === 1)
  );
  await t.waitFor(() => assert.equal(observer.room.state.players.size, 1));
  assert.equal(observer.room.state.gardens.size, 0);
  assert.deepEqual(observer.passes, []);
  const first = await directory(observer, browse);
  assert.equal(first.length, 12);
  assert.deepEqual(await observer.reply(browse), {
    action: "error",
    message: "Wait a moment and try again.",
  });
  await delay(560);
  const second = await directory(observer, {
    ...browse,
    after: first.at(-1)?.id,
  });
  assert.equal(second.length, 2);
  assert.equal(new Set([...first, ...second].map((home) => home.id)).size, 14);
  await Promise.all(homes.map((home) => home.room.leave()));
  await sleeping(t);
  await observer.room.leave();
  const fresh = await play(t, client);
  assert.equal(fresh.room.state.players.size, 1);
  await fresh.room.leave();
  t.diagnostic(
    `Loopback preview, n=14 concurrent solo rooms, request through READY and source close. Max (nearest-rank p95/p99) ${Math.max(...elapsed).toFixed(1)} ms, event loop p99 ${(lag.percentile(99) / 1e6).toFixed(1)} ms. Solo meadow full frames before/after 14 saves: ${observer.stateBytes}/${fresh.stateBytes} B. No homes left running.`
  );
});

test("private orchard survives disposal, account upgrade and duplicate creation", async (t) => {
  const guest = await account("Robin");
  const owner = await play(t, guest.client);
  const observer = await play(t, (await account("Finch")).client);
  const seen: boolean[] = [];
  observer.room.onStateChange((state) => {
    const present = Array.from(state.players.values()).some(
      (player) => player.name === "Robin"
    );
    if (seen.at(-1) !== present) {
      seen.push(present);
    }
  });
  await t.waitFor(() => assert.deepEqual(seen, [true]));
  // Fixture a wound on the authoritative body to distinguish a transfer from a respawn.
  const source = matchMaker.getLocalRoomById(owner.room.roomId).state;
  assert.ok(source instanceof World);
  const hero = source.players.get(owner.room.sessionId);
  assert.ok(hero);
  hero.hp = 23;
  owner.room.send(HEAL, true);
  await t.waitFor(() => assert.equal(owner.self()?.hp, 63));
  const home = await trip(owner, { action: "create", visibility: "private" });
  assert.equal(home.info.visibility, "private");
  assert.equal(home.self()?.x, HOME_X - 64);
  assert.equal(home.self()?.y, HOME_Y);
  assert.equal(home.self()?.hp, 63);
  assert.deepEqual(await directory(observer, { ...browse, name: "Robin" }), []);
  assert.equal(
    await home.farm({ action: "plant", bed: "left", crop: "carrot" }),
    ""
  );
  await delay(240);
  assert.equal(await home.farm({ action: "water", bed: "left" }), "");
  const ripe = Date.now() + growSeconds.carrot * 1000;
  await delay(400);
  const landed = await trip(home, { action: "return" });
  await t.waitFor(() => assert.ok((landed.self()?.healWait ?? 0) > 0));
  assert.equal(landed.self()?.hp, 63);
  await t.waitFor(() => assert.deepEqual(seen, [true, false, true]));
  await landed.room.leave();
  await t.waitFor(() => assert.deepEqual(seen, [true, false, true, false]));
  await sleeping(t);
  const upgraded = await account("Robin", guest.cookie);
  const restored = await play(t, upgraded.client);
  assert.equal(restored.info.visibility, "private");
  assert.notEqual(restored.self()?.x, HOME_X - 64);
  await delay(Math.max(0, ripe - Date.now()));
  const reopened = await trip(restored, start);
  assert.notEqual(reopened.room.roomId, home.room.roomId);
  assert.equal(reopened.info.visibility, "private");
  assert.equal(reopened.yard()?.left, "carrot");
  assert.equal(await reopened.farm({ action: "harvest", bed: "left" }), "");
  await delay(240);
  assert.equal(
    await reopened.farm({ action: "harvest", bed: "left" }),
    "Plant seeds first."
  );
  assert.equal(reopened.bags.at(-1)?.carrot, 2);
  await delay(240);
  assert.equal(await reopened.farm({ action: "cook", item: "soup" }), "");
  await delay(240);
  assert.equal(await reopened.farm({ action: "eat", item: "soup" }), "");
  await t.waitFor(() => assert.equal(reopened.self()?.meal, "soup"));
  const deadline = reopened.self()?.fedUntil;
  const back = await trip(reopened, { action: "return" });
  assert.equal(back.self()?.x, WALK_X);
  assert.equal(back.self()?.meal, "soup");
  assert.equal(back.self()?.fedUntil, deadline);
  assert.equal(back.bags.at(-1)?.carrot, 1);
  assert.equal(back.bags.at(-1)?.soup, undefined);
  await t.waitFor(() =>
    assert.deepEqual(seen, [true, false, true, false, true, false, true])
  );
  assert.equal(observer.room.state.gardens.size, 0);
  assert.deepEqual(observer.bags, [{}]);
  await Promise.all([back.room.leave(), observer.room.leave()]);
  await sleeping(t);
});

const closedGate = {
  action: "settings",
  visibility: "private",
  motif: "spire",
} as const;
const unavailable = { action: "error", message: "This home is unavailable." };

test("offline visits share one orchard across meadows and privacy revokes all access", async (t) => {
  const owner = await account("Fern");
  const home = await trip(await play(t, owner.client), start);
  await home.room.leave();
  await sleeping(t);
  const first = await play(t, (await account("Pip")).client);
  const { client } = await account("Poppy");
  const second = await play(
    t,
    client,
    client.create<WorldState>(ROOM, {}, World)
  );
  assert.notEqual(first.room.roomId, second.room.roomId);
  const find = { ...browse, name: "fErN" };
  const [entry] = await directory(first, find);
  assert.ok(entry);
  assert.equal(entry.name, "Fern");
  assert.deepEqual(await directory(second, find), [entry]);
  const visit = { action: "visit", id: entry.id } as const;
  const [a, b] = await Promise.all([trip(first, visit), trip(second, visit)]);
  assert.equal(a.room.roomId, b.room.roomId);
  assert.notEqual(a.room.roomId, home.room.roomId);
  assert.equal(a.info.owner, false);
  await t.waitFor(() => assert.equal(a.room.state.players.size, 2));
  a.room.send(ATTACK, true);
  a.room.send(MOVE, 1);
  a.room.send(JUMP, true);
  const watching = () => b.room.state.players.get(a.room.sessionId);
  await t.waitFor(() => assert.equal(watching()?.grounded, false));
  assert.equal(watching()?.swing, 0);
  const host = await trip(await play(t, owner.client), { action: "enter" });
  assert.equal(host.room.roomId, a.room.roomId);
  assert.equal(host.info.owner, true);
  assert.equal((await a.reply(closedGate)).action, "error");
  assert.equal(
    await b.farm({ action: "pick" }),
    "Only the owner can tend this farm."
  );
  const plant = { action: "plant", bed: "left", crop: "pumpkin" } as const;
  assert.equal(await host.farm(plant), "");
  await t.waitFor(() => assert.equal(b.yard()?.left, "pumpkin"));
  assert.deepEqual(b.bags, [{}]);
  const dropped = await trip(
    await play(t, (await account("Nox")).client),
    visit
  );
  const token = dropped.room.reconnectionToken;
  await dropped.room.leave(false);
  await t.waitFor(() => assert.equal(host.room.state.players.size, 3));
  const late = await play(t, (await account("Bramble")).client);
  const pin = { action: "favorite", id: entry.id, pin: true } as const;
  assert.deepEqual(await late.reply(pin), pin);
  const pinned = await directory(late, { action: "list", mode: "favorites" });
  assert.deepEqual(pinned, [{ ...entry, pinned: true }]);
  const pass = await late.reserve(visit);
  const saved = await host.reply(closedGate);
  assert.equal(saved.action, "info");
  assert.equal(saved.info.visibility, "private");
  await t.waitFor(() => assert.deepEqual(late.hidden, [entry.id]));
  await t.waitFor(() => assert.equal(host.room.state.players.size, 1));
  const returns = await Promise.all(
    [a, b].map(async (visitor) => {
      await t.waitFor(() => assert.deepEqual(visitor.closed, [EVICTED]));
      assert.deepEqual(await visitor.reply(), { action: "ended" });
      const safe = await play(t, visitor.client);
      assert.equal(safe.self()?.x, WALK_X);
      return safe;
    })
  );
  const [back] = returns;
  assert.ok(back);
  assert.deepEqual(await directory(back, find), []);
  await delay(380);
  assert.deepEqual(await back.reply(visit), unavailable);
  assert.deepEqual(back.passes, []);
  await delay(1050);
  const open = await host.reply({ ...closedGate, visibility: "public" });
  assert.equal(open.action, "info");
  assert.equal(open.info.visibility, "public");
  await assert.rejects(
    late.client.consumeSeatReservation<WorldState>(pass, World)
  );
  await assert.rejects(dropped.client.reconnect<WorldState>(token, World));
  const again = await trip(back, visit);
  assert.equal(again.room.roomId, host.room.roomId);
  await Promise.all(
    [host, late, again, ...returns].map((player) => player.room.leave())
  );
  await sleeping(t);
});

test("seven visitors, including a reservation and a reconnect hold, still leave space for the owner", async (t) => {
  const { client } = await account("Maple");
  const started = await trip(await play(t, client), start);
  await started.room.leave();
  await sleeping(t);
  const [pending, eighth, ...group] = await players(t, 8, "Visitor");
  assert.ok(pending && eighth);
  const [entry] = await directory(pending, { ...browse, name: "Maple" });
  assert.ok(entry);
  const visit = { action: "visit", id: entry.id } as const;
  const [pass, ...visitors] = await Promise.all([
    pending.reserve(visit),
    ...group.map((source) => trip(source, visit)),
  ]);
  const [first, other] = visitors;
  assert.ok(first && other);
  const token = first.room.reconnectionToken;
  await first.room.leave(false);
  await t.waitFor(() => assert.equal(other.room.state.players.size, 5));
  const full = {
    action: "error",
    message: "This home is full. Try again later.",
  };
  assert.deepEqual(await eighth.reply(visit), full);
  assert.deepEqual(eighth.closed, []);
  const host = await trip(await play(t, client), { action: "enter" });
  const last = await play(
    t,
    pending.client,
    pending.client.consumeSeatReservation<WorldState>(pass, World)
  );
  await assert.rejects(eighth.client.reconnect<WorldState>(token, World));
  const rejoined = await play(
    t,
    first.client,
    first.client.reconnect<WorldState>(token, World)
  );
  assert.equal(first.room.sessionId, rejoined.room.sessionId);
  await t.waitFor(() => assert.equal(host.room.state.players.size, 8));
  assert.equal((await matchMaker.query({ name: HOME_ROOM })).length, 1);
  await delay(380);
  assert.deepEqual(await eighth.reply(visit), full);
  assert.deepEqual(eighth.passes, []);
  await Promise.all(
    [host, last, eighth, rejoined, ...visitors].map((p) => p.room.leave())
  );
  await sleeping(t);
});

test("forged requests and superseded passes cannot move a character", async (t) => {
  const { client } = await account("Luna");
  const source = await play(t, client);
  assert.deepEqual(
    await source.reply({ ...start, owner: source.room.sessionId }),
    unavailable
  );
  assert.deepEqual(source.passes, []);
  const airborne = await source.reserve(start);
  source.room.send(JUMP, true);
  await t.waitFor(() => assert.equal(source.self()?.grounded, false));
  await assert.rejects(
    client.consumeSeatReservation<WorldState>(airborne, World)
  );
  await t.waitFor(() => assert.equal(source.self()?.grounded, true));
  assert.deepEqual(source.closed, []);
  const expired = await source.reserve({ action: "enter" });
  const check = t.mock.method(Housing.prototype, "valid", () =>
    Promise.resolve(false)
  );
  await assert.rejects(
    client.consumeSeatReservation<WorldState>(expired, World)
  );
  assert.equal(check.mock.callCount(), 1);
  check.mock.restore();
  assert.deepEqual(source.closed, []);
  await delay(400);
  const pass = await source.reserve({ action: "enter" });
  const replacement = await play(t, client);
  await t.waitFor(() => assert.deepEqual(source.closed, [REPLACED]));
  await assert.rejects(client.consumeSeatReservation<WorldState>(pass, World));
  assert.equal(replacement.room.state.players.size, 1);
  assert.ok(replacement.self());
  const home = await trip(replacement, { action: "enter" });
  const intruder = await account("Sage");
  await assert.rejects(
    intruder.client.create<WorldState>(HOME_ROOM, {}, World)
  );
  await assert.rejects(
    intruder.client.joinById<WorldState>(home.room.roomId, {}, World)
  );
  assert.equal(home.room.state.players.size, 1);
  await home.room.leave();
  await sleeping(t);
});

test("failed orchard and access saves leave the published home unchanged", async (t) => {
  const claims = t.mock.method(Housing.prototype, "claim");
  const host = await trip(await play(t, (await account("Elm")).client), start);
  const housing = claims.mock.calls[0]?.this;
  assert.ok(housing instanceof Housing);
  claims.mock.restore();
  const visitor = await play(t, (await account("Ivy")).client);
  const [entry] = await directory(visitor, { ...browse, name: "Elm" });
  assert.ok(entry);
  const watching = await trip(visitor, { action: "visit", id: entry.id });
  const revision = watching.yard()?.revision;
  t.mock.method(housing.store, "save", () => Promise.resolve(false), {
    times: 1,
  });
  t.mock.method(housing.store, "settings", () => Promise.resolve(false), {
    times: 1,
  });
  assert.equal(
    await host.farm({ action: "pick" }),
    "Farm save rejected. Reconnect and try again."
  );
  assert.deepEqual(await host.reply(closedGate), {
    action: "error",
    message: "Home settings could not be saved.",
  });
  assert.deepEqual(host.bags, [{}]);
  assert.equal((await housing.store.get(entry.id))?.visibility, "public");
  assert.equal(watching.yard()?.revision, revision);
  assert.deepEqual(watching.closed, []);
  await delay(240);
  assert.equal(await host.farm({ action: "pick" }), "");
  await t.waitFor(() => assert.ok(watching.yard()?.pickAt));
  assert.deepEqual(watching.bags, [{}]);
  await Promise.all([watching.room.leave(), host.room.leave()]);
  await sleeping(t);
});

test("cottage visits share decor, reject stale or remote writes and protect chest contents", async (t) => {
  const owner = await account("Sorrel");
  const home = await trip(await play(t, owner.client), start);
  const scout = await play(t, (await account("Petal")).client);
  const [entry] = await directory(scout, { ...browse, name: "Sorrel" });
  assert.ok(entry);
  const guest = await trip(scout, { action: "visit", id: entry.id });
  const arrange = {
    action: "arrange",
    room: 1,
    slot: 2,
    item: "sofa",
    revision: 1,
  } as const;
  assert.equal(await home.farm(arrange), "Go to the right room first.");
  await delay(390);
  guest.room.send(DOOR, { from: 0, to: 2 });
  assert.deepEqual(await guest.reply(), {
    action: "error",
    message: "That room is unavailable.",
  });
  const received: string[] = [];
  const own: string[] = [];
  home.room.onMessage<unknown>(SIGNAL, (raw) =>
    own.push(signalCue.parse(raw).kind)
  );
  guest.room.onMessage<unknown>(SIGNAL, (raw) =>
    received.push(signalCue.parse(raw).kind)
  );
  home.room.send(SIGNAL, "nope");
  home.room.send(SIGNAL, { kind: "help", from: guest.room.sessionId });
  home.room.send(SIGNAL, "help");
  home.room.send(SIGNAL, "coming");
  await t.waitFor(() => assert.deepEqual(received, ["help"]));
  home.room.send(DOOR, { from: 0, to: 1 });
  assert.deepEqual(await home.reply(), { action: "door" });
  const location = (player: Session) =>
    roomAt(player.self() ?? { x: 0, y: 500 });
  await t.waitFor(() => assert.equal(location(home), 1));
  guest.room.send(SIGNAL, "coming");
  await t.waitFor(() => assert.deepEqual(received, ["help", "coming"]));
  await delay(390);
  assert.deepEqual(own, ["help"]);
  guest.room.send(DOOR, { from: 0, to: 1 });
  assert.deepEqual(await guest.reply(), { action: "door" });
  await t.waitFor(() => assert.equal(location(guest), 1));
  home.room.send(SIGNAL, "mute");
  await delay(3050);
  guest.room.send(SIGNAL, "thanks");
  await t.waitFor(() =>
    assert.deepEqual(received, ["help", "coming", "thanks"])
  );
  assert.equal(await home.farm(arrange), "");
  assert.deepEqual(own, ["help"]);
  await t.waitFor(() =>
    assert.equal(
      layout.parse(JSON.parse(guest.yard()?.layout ?? "[]"))[0]?.slots[2],
      "sofa"
    )
  );
  assert.equal(
    await guest.farm({ ...arrange, revision: 2, item: "bed" }),
    "Only the owner can tend this farm."
  );
  await delay(240);
  assert.equal(
    await home.farm({ ...arrange, item: "bed" }),
    "Your home has changed. Try again."
  );
  home.room.send(DOOR, { from: 1, to: 0 });
  assert.deepEqual(await home.reply(), { action: "door" });
  await delay(240);
  assert.equal(await home.farm({ action: "pick" }), "");
  const item = seasonFromBag(home.bags.at(-1));
  await delay(380);
  home.room.send(DOOR, { from: 0, to: 1 });
  assert.deepEqual(await home.reply(), { action: "door" });
  const store = {
    action: "store",
    room: 1,
    item,
    deposit: true,
    revision: 3,
  } as const;
  assert.equal(await home.farm(store), "");
  assert.deepEqual(home.bags.at(-1), {});
  assert.deepEqual(home.supplies.at(-1)?.chests, [{ [item]: 1 }]);
  assert.equal(
    await guest.farm({ ...store, deposit: false, revision: 4 }),
    "Only the owner can tend this farm."
  );
  await t.waitFor(() => assert.equal(guest.yard()?.revision, 4));
  assert.ok(!JSON.stringify(guest.yard()).includes(item));
  assert.deepEqual(guest.supplies, []);
  assert.deepEqual(guest.bags, [{}]);
  await Promise.all([home.room.leave(), guest.room.leave()]);
  await sleeping(t);
  const offline = await trip(await play(t, scout.client), {
    action: "visit",
    id: entry.id,
  });
  await delay(390);
  offline.room.send(DOOR, { from: 0, to: 1 });
  assert.deepEqual(await offline.reply(), { action: "door" });
  await t.waitFor(() => assert.equal(location(offline), 1));
  assert.equal(offline.yard()?.layout, home.yard()?.layout);
  assert.deepEqual(offline.supplies, []);
  const reopened = await trip(await play(t, owner.client), { action: "enter" });
  assert.equal(reopened.room.roomId, offline.room.roomId);
  await offline.room.leave();
  assert.deepEqual(reopened.supplies.at(-1)?.chests, [{ [item]: 1 }]);
  assert.equal(reopened.yard()?.layout, home.yard()?.layout);
  await reopened.room.leave();
  await sleeping(t);
});
function seasonFromBag(bag: Inventory | undefined) {
  const item = fruit.find((key) => bag?.[key]);
  assert.ok(item);
  return item;
}

test("a block removes only the target visitor and cancels held access", async (t) => {
  const owner = await account("Oakley");
  const host = await trip(await play(t, owner.client), start);
  const [a, b, c] = await players(t, 3, "Berry");
  assert.ok(a && b && c);
  const query = { ...browse, name: "Oakley" };
  const [entry] = await directory(a, query);
  assert.ok(entry);
  const visit = { action: "visit", id: entry.id } as const;
  const [visitor, other, held] = await Promise.all([
    trip(a, visit),
    trip(b, visit),
    trip(c, visit),
  ]);
  await t.waitFor(() => assert.equal(host.room.state.players.size, 4));
  assert.equal((await visitor.people()).host, "Oakley");
  assert.equal(
    (await host.people({ action: "block", name: "Berry0", extra: true }))
      .message,
    "Invalid player request."
  );
  assert.equal(
    (await host.people({ action: "block", name: "Ghost" })).message,
    "Refresh the player list and try again."
  );
  const blocked = await host.people({ action: "block", name: "Berry0" });
  assert.deepEqual(blocked.blocked, ["Berry0"]);
  assert.equal(blocked.message, "Berry0 blocked.");
  await t.waitFor(() => assert.deepEqual(visitor.closed, [EVICTED]));
  const token = held.room.reconnectionToken;
  await held.room.leave(false);
  await t.waitFor(() => assert.equal(host.room.state.players.size, 2));
  await delay(550);
  assert.equal(
    (await host.people({ action: "block", name: "Berry2" })).message,
    "Berry2 blocked."
  );
  await assert.rejects(held.client.reconnect<WorldState>(token, World));
  const safe = await play(t, visitor.client);
  assert.equal(safe.self()?.x, WALK_X);
  assert.deepEqual(await directory(safe, query), []);
  await delay(390);
  assert.deepEqual(await safe.reply(visit), unavailable);
  assert.deepEqual(other.panels, []);
  assert.equal(other.room.state.players.size, 2);
  assert.deepEqual(other.closed, []);
  assert.equal((await other.people()).host, "Oakley");
  await host.room.leave();
  assert.equal(
    (await other.people({ action: "block", name: "Oakley" })).message,
    "Oakley blocked."
  );
  await t.waitFor(() => assert.deepEqual(other.closed, [EVICTED]));
});

test("nearby policy survives login, removes signals both ways and invalidates a pass even after unblock", async (t) => {
  const owner = await account("Sprig");
  const home = await trip(await play(t, owner.client), start);
  await home.room.leave();
  const host = await play(t, owner.client);
  const [guest, observer] = await players(t, 2, "Wren");
  assert.ok(guest && observer);
  const query = { ...browse, name: "Sprig" };
  const [entry] = await directory(guest, query);
  assert.ok(entry);
  const visit = { action: "visit", id: entry.id } as const;
  const pass = await guest.reserve(visit);
  await t.waitFor(() => assert.equal(host.room.state.players.size, 3));
  assert.ok((await host.people()).nearby.includes("Wren0"));
  assert.equal(
    (await host.people({ action: "block", name: "Wren0" })).message,
    "Wren0 blocked."
  );
  await t.waitFor(() => assert.deepEqual(guest.hidden, [entry.id]));
  const watch = (session: Session) => {
    const cues: string[] = [];
    session.room.onMessage<unknown>(SIGNAL, (raw) =>
      cues.push(signalCue.parse(raw).kind)
    );
    return cues;
  };
  const mine = watch(host);
  const theirs = watch(guest);
  const others = watch(observer);
  host.room.send(SIGNAL, "help");
  guest.room.send(SIGNAL, "thanks");
  await t.waitFor(() => assert.equal(others.length, 2));
  assert.deepEqual(mine, ["help"]);
  assert.deepEqual(theirs, ["thanks"]);
  await host.room.leave();
  const back = await play(t, owner.client);
  assert.deepEqual((await back.people()).blocked, ["Wren0"]);
  assert.equal(
    (await back.people({ action: "unblock", name: "Wren0" })).message,
    "Wren0 unblocked."
  );
  await assert.rejects(
    guest.client.consumeSeatReservation<WorldState>(pass, World)
  );
  await delay(550);
  assert.deepEqual(await directory(guest, query), [entry]);
});

async function partyGuest(t: TestContext, name: string) {
  return play(t, (await account(name)).client);
}
async function offer(from: Session, target: Session) {
  const name = target.self()?.name;
  assert.equal(
    (await from.party({ action: "invite", name })).message,
    `Invited ${name} for 30 seconds.`
  );
  const invite = await target.party();
  assert.equal(invite.offer?.name, from.self()?.name);
  assert.deepEqual(invite.members, []);
  assert.ok(invite.offer?.token);
  return { action: "accept", token: invite.offer.token };
}

test("party consent ends on a block even without a home and cannot be replayed", async (t) => {
  const host = await partyGuest(t, "Jasper");
  const guestA = await partyGuest(t, "Basil");
  assert.equal(
    (await host.party({ action: "invite", name: "Basil", bad: true })).message,
    "Invalid party request."
  );
  const first = await offer(host, guestA);
  assert.equal(
    (await guestA.party({ ...first, action: "decline" })).message,
    "Invitation declined."
  );
  assert.equal((await host.party()).message, "Basil declined.");
  const second = await offer(host, guestA);
  assert.equal((await guestA.party(first)).offer?.token, second.token);
  await host.people();
  assert.equal(
    (await host.people({ action: "block", name: "Basil" })).message,
    "Basil blocked."
  );
  assert.equal((await guestA.party()).offer, undefined);
  assert.equal((await guestA.party(second)).message, "Invitation unavailable.");
  assert.equal(
    (await host.party({ action: "invite", name: "Basil" })).message,
    "Invitation unavailable."
  );
  assert.equal(
    (await guestA.party({ action: "invite", name: "Jasper" })).message,
    "Invitation unavailable."
  );
});

test("last party seat is atomic, leader succeeds in join order, a new device cannot inherit consent", async (t) => {
  const host = await partyGuest(t, "SorrelII");
  const one = await partyGuest(t, "Mint");
  const two = await partyGuest(t, "Juniper");
  const three = await partyGuest(t, "Fennel");
  const four = await partyGuest(t, "Clove");
  const observer = await partyGuest(t, "Bay");
  const first = await offer(host, one);
  assert.equal((await one.party(first)).members.length, 2);
  await host.party();
  assert.equal((await one.party(first)).message, "Invitation unavailable.");
  assert.equal(
    (await one.party({ action: "disband" })).message,
    "Party action unavailable."
  );
  await two.party(await offer(host, two));
  await host.party();
  await one.party();
  const a = await offer(host, three);
  const b = await offer(host, four);
  const result = await Promise.all([three.party(a), four.party(b)]);
  assert.deepEqual(
    result
      .map((reply) => reply.members.length)
      .sort((left, right) => left - right),
    [0, 4]
  );
  assert.equal((await host.party()).members.length, 4);
  await one.party();
  await two.party();
  await two.party({ action: "ready", value: true });
  assert.equal((await host.party()).members[2]?.ready, true);
  await one.party();
  assert.equal((await host.party({ action: "leave" })).members.length, 0);
  assert.equal((await one.party()).members[0]?.name, "Mint");
  await two.party();
  const replacement = await play(t, one.client);
  await t.waitFor(() => assert.ok(one.closed.includes(REPLACED)));
  const roster = (await two.party()).members;
  assert.equal(roster.length, 2);
  assert.equal(roster[0]?.name, "Juniper");
  assert.equal(roster[0]?.ready, true);
  assert.equal((await two.party({ action: "disband" })).members.length, 0);
  assert.deepEqual(replacement.parties, []);
  assert.deepEqual(observer.parties, []);
  assert.equal("party" in observer.room.state, false);
});

test("an unanswered party offer expires on the server", async (t) => {
  const from = await partyGuest(t, "Anise");
  const to = await partyGuest(t, "Cumin");
  const intent = await offer(from, to);
  await t.waitFor(() => assert.ok(to.parties.length), {
    interval: 100,
    timeout: 35_000,
  });
  assert.equal((await to.party()).message, "Invitation expired.");
  assert.equal((await to.party(intent)).message, "Invitation unavailable.");
});

async function pairUp(t: TestContext, a: string, b: string) {
  const leader = await partyGuest(t, a);
  const partner = await partyGuest(t, b);
  await partner.party(await offer(leader, partner));
  await leader.party();
  return { leader, partner };
}

async function propose(
  leader: Session,
  partner: Session,
  destination = "walk"
) {
  const proposal = await leader.party({ action: "propose", destination });
  const { trip: vote } = await partner.party();
  assert.ok(vote);
  assert.deepEqual(vote, proposal.trip);
  assert.equal(vote.destination, destination);
  assert.equal(vote.count, 0);
  const confirm = { action: "confirm", token: vote.token };
  assert.equal((await leader.party(confirm)).trip?.confirmed, true);
  assert.equal((await partner.party()).trip?.confirmed, false);
  assert.equal(leader.passes.length, 0);
  return confirm;
}
async function reserveTogether(leader: Session, partner: Session) {
  const confirm = await propose(leader, partner);
  await partner.party(confirm);
  assert.equal((await leader.party()).trip?.count, 2);
  const seats = await Promise.all(
    [leader, partner].map((s) =>
      s.t.waitFor(() => {
        const pass = s.passes.shift();
        assert.ok(pass);
        return pass;
      })
    )
  );
  const [a, b] = seats;
  assert.ok(a && b);
  assert.equal(a.roomId, b.roomId);
  return { a, b, token: confirm.token };
}

test("party trip expires if only one member connects and rejects a stale writer on retry", async (t) => {
  const { leader, partner } = await pairUp(t, "Berry", "Flora");
  const { a, b } = await reserveTogether(leader, partner);
  await assert.rejects(leader.client.consumeSeatReservation(a, World));
  await assert.rejects(partner.client.consumeSeatReservation(b, World));
  assert.equal((await partner.party()).message, "Trip interrupted. Try again.");
  assert.ok(leader.self() && partner.self());
  await leader.party();
  const next = await reserveTogether(leader, partner);
  const stale = t.mock.method(
    Housing.prototype,
    "valid",
    () => Promise.resolve(false),
    { times: 1 }
  );
  await Promise.all([
    assert.rejects(leader.client.consumeSeatReservation(next.a, World)),
    assert.rejects(partner.client.consumeSeatReservation(next.b, World)),
  ]);
  assert.equal(stale.mock.callCount(), 1);
  assert.equal((await partner.party()).message, "Trip failed. Try again.");
  assert.equal(leader.closed.length + partner.closed.length, 0);
});

test("party trip from a private home reunites at Lantern Walk without sharing home access or a second writer", async (t) => {
  const { leader, partner } = await pairUp(t, "Cricket", "Harper");
  const home = await trip(partner, { action: "create", visibility: "private" });
  await home.party();
  assert.equal(
    (await leader.party({ action: "propose", destination: "home" })).message,
    "Invalid party request."
  );
  await assert.rejects(leader.client.joinById(home.room.roomId, {}, World));
  await delay(380);
  const { a, b } = await reserveTogether(leader, home);
  const [one, two] = await Promise.all([
    play(t, leader.client, leader.client.consumeSeatReservation(a, World)),
    home.client.consumeSeatReservation<WorldState>(b, World),
  ]);
  two.reconnection.enabled = false;
  two.onMessage("*", () => undefined);
  await t.waitFor(() => assert.ok(one.room.state.players.has(two.sessionId)));
  assert.equal(one.self()?.x, WALK_X);
  assert.equal((await one.party()).members.length, 2);
  await t.waitFor(() => assert.deepEqual(home.closed, [TRAVELLED]));
  await t.waitFor(() => assert.deepEqual(leader.closed, [TRAVELLED]));
  await two.leave();
  const restored = await play(t, partner.client);
  assert.equal(restored.self()?.x, WALK_X);
  await t.waitFor(() => assert.ok(!one.room.state.players.has(two.sessionId)));
  await assert.rejects(home.client.consumeSeatReservation(b, World));
});

test("party trip declines after reservation, stale confirmation and leader drop cancel travel", async (t) => {
  const { leader, partner } = await pairUp(t, "Daylily", "Toffee");
  const { a, b, token } = await reserveTogether(leader, partner);
  assert.equal(
    (await partner.party({ action: "cancel", token })).message,
    "Trip cancelled."
  );
  await leader.party();
  await assert.rejects(leader.client.consumeSeatReservation(a, World));
  await assert.rejects(partner.client.consumeSeatReservation(b, World));
  assert.ok(leader.self() && partner.self());
  const confirm = await propose(leader, partner, "hill");
  assert.equal(
    (await partner.party({ action: "confirm", token })).message,
    "Trip unavailable."
  );
  await partner.party(confirm);
  await leader.party();
  assert.equal(
    (await partner.party()).message,
    "Everyone must stand at the open Moonstone Hill gate."
  );
  await leader.party();
  await propose(leader, partner);
  leader.room.connection.close();
  assert.equal(
    (await partner.party()).message,
    "A player disconnected. Trip cancelled."
  );
  assert.equal(partner.passes.length, 0);
});

test("party trip releases all waiters if the second destination cannot be staged", {
  timeout: 2000,
}, async () => {
  let published = false;
  const convoy = new Convoy({ current: () => true, end: () => undefined }, 2);
  const requests = [0, 1].map(() =>
    convoy.arrive((index) =>
      Promise.resolve(() => {
        if (index === 1) {
          throw new Error("Cannot construct actor");
        }
        return () => {
          published = true;
          return () => Promise.resolve();
        };
      })
    )
  );
  await Promise.all(
    requests.map((request) =>
      assert.rejects(request, { message: "Trip cancelled" })
    )
  );
  assert.equal(published, false);
});
