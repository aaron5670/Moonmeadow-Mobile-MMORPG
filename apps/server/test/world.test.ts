import assert from "node:assert/strict";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { Client } from "@colyseus/sdk";
import type {
  Inventory,
  JournalUpdate,
  WindowUpdate,
  WorldState,
} from "@rpg/protocol";
import {
  ATTACK,
  COLUMNS,
  DEPTH,
  DRESS,
  DRESSED,
  destination,
  FARM,
  FARMED,
  FLOOR,
  forest,
  GATHER,
  gateX,
  HEAL,
  HOLLOW,
  INVENTORY,
  JOURNAL,
  JUMP,
  MOONFALL,
  MOVE,
  PET,
  QUEST,
  READY,
  ROOM,
  ROUTE,
  ROUTED,
  STREAM,
  shops,
  TILE,
  TRADE,
  TRADED,
  TRAIL,
  WORK,
  WORKED,
  WORLD_WIDTH,
  World,
} from "@rpg/protocol";
import { defaults } from "../src/character.ts";
import { Regions } from "../src/chunks.ts";
import { createGameServer } from "../src/server.ts";
import { generate, worldSeed } from "../src/terrain.ts";

async function until(condition: () => boolean) {
  for (let attempt = 0; attempt < 120; attempt += 1) {
    if (condition()) {
      return;
    }
    // biome-ignore lint/performance/noAwaitInLoops: poll successive network patches until both clients agree.
    await delay(25);
  }
  assert.fail("Timed out waiting for a state patch");
}

test("two clients see only server-authoritative movement and departure", {
  timeout: 18_000,
}, async (context) => {
  const server = createGameServer();
  await server.listen(0, "127.0.0.1");
  context.after(() => server.gracefullyShutdown(false));
  const address = server.transport.server?.address();
  assert.ok(address && typeof address === "object");
  const url = `http://127.0.0.1:${address.port}`;
  const response = await fetch(`${url}/health`);
  assert.deepEqual(await response.json(), { ok: true });
  const join = () => new Client(url).joinOrCreate<WorldState>(ROOM, {}, World);
  const first = await join();
  const second = await join();
  assert.equal(first.roomId, second.roomId);
  await until(
    () => second.state.players.size === 2 && first.state.players.size === 2
  );
  const fox = () => second.state.players.get(first.sessionId);
  await until(() => fox()?.foxRest === true);
  assert.equal(fox()?.foxX, WORLD_WIDTH / 2 + TILE / 2 - 22);
  assert.ok(first.state.habitats.size > 0);
  assert.deepEqual(
    first.state.habitats.toJSON(),
    second.state.habitats.toJSON()
  );
  const { tick } = first.state;
  first.send(PET, { owner: second.sessionId });
  await until(
    () => second.state.tick !== tick && first.state.tick === second.state.tick
  );
  assert.equal(fox()?.happy, false);
  first.send(PET, true);
  await until(() => fox()?.happy === true);
  assert.equal(second.state.players.get(second.sessionId)?.happy, false);
  first.send(ATTACK, { target: "263", damage: 999 });
  first.send(HEAL, 100);
  await delay(120);
  assert.equal(fox()?.swing, 0);
  assert.equal(fox()?.hp, 100);
  first.send(ATTACK, true);
  await until(() => fox()?.swing === 1);
  assert.equal(second.state.slimes.get("263")?.hp, 3);
  assert.equal(second.state.players.get(second.sessionId)?.hp, 100);
  const node = (FLOOR / TILE) * COLUMNS + COLUMNS / 2;
  const nodeKey = String(node);
  const bags: Inventory[] = [{}, {}];
  first.onMessage<Inventory>(INVENTORY, (bag) => {
    bags[0] = bag;
  });
  second.onMessage<Inventory>(INVENTORY, (bag) => {
    bags[1] = bag;
  });
  first.send(GATHER, { node, drop: null, quantity: 999 });
  first.send(GATHER, { node: node + 4, drop: null });
  await delay(120);
  assert.equal(second.state.harvested.size, 0);
  first.send(GATHER, { node, drop: null });
  await until(() => Boolean(second.state.harvested.get(nodeKey)));
  const drop = second.state.harvested.get(nodeKey);
  assert.equal(first.state.harvested.get(nodeKey), drop);
  await delay(270);
  first.send(GATHER, { node, drop });
  second.send(GATHER, { node, drop });
  const total = () => bags.reduce((sum, bag) => sum + (bag.fiber ?? 0), 0);
  await until(
    () =>
      total() === 1 &&
      [first, second].every(
        (client) => client.state.harvested.get(nodeKey) === ""
      )
  );
  await delay(270);
  second.send(GATHER, { node, drop });
  await delay(100);
  assert.equal(total(), 1);
  const builder = bags[0]?.fiber ? first : second;
  const observer = builder === first ? second : first;
  const workReplies: string[] = [];
  builder.onMessage<string>(WORKED, (message) => workReplies.push(message));
  builder.send(WORK, { action: "craft", item: "banner", free: true });
  await until(() => workReplies.length === 1);
  assert.ok(workReplies[0]);
  assert.equal(total(), 1);
  builder.send(WORK, { action: "craft", item: "banner" });
  await until(() => workReplies.length === 2 && total() === 0);
  assert.equal(workReplies[1], "");
  builder.send(WORK, { action: "place", item: "banner" });
  await until(() => observer.state.buildings.size === 1);
  assert.equal(
    observer.state.buildings.get(String(node + Number(builder === second))),
    "banner"
  );
  builder.send(WORK, { action: "pack" });
  await until(
    () => observer.state.buildings.size === 0 && workReplies.length === 4
  );
  assert.equal(bags[Number(builder === second)]?.banner, 1);
  builder.send(WORK, { action: "equip", item: "lunar", wear: true });
  builder.send(WORK, { action: "upgrade", stat: "strength", points: 50 });
  await until(() => workReplies.length === 6);
  assert.ok(workReplies[4]);
  assert.ok(workReplies[5]);
  const seen = () => observer.state.players.get(builder.sessionId);
  assert.equal(seen()?.weapon, "");
  assert.equal(seen()?.strength, 0);
  // The rejected equip also starts the 250 ms action cooldown.
  await delay(275);
  const plant = node + 1;
  builder.send(GATHER, { node: plant, drop: null });
  await until(() => Boolean(observer.state.harvested.get(String(plant))));
  builder.send(GATHER, {
    node: plant,
    drop: observer.state.harvested.get(String(plant)),
  });
  await until(() => total() === 1);
  builder.send(WORK, { action: "craft", item: "woven" });
  await until(() => workReplies.length === 7);
  assert.equal(workReplies[6], "");
  builder.send(WORK, { action: "equip", item: "woven", wear: true });
  await until(() => seen()?.armor === "woven");
  assert.equal(bags[Number(observer === second)]?.woven, undefined);
  const replies: string[] = [];
  first.onMessage<string>(DRESSED, (message) => replies.push(message));
  const look = {
    name: "Luna",
    hair: 2,
    hairColor: 3,
    skin: 3,
    scarf: 1,
    outfit: 2,
    fabric: 4,
  };
  first.send(DRESS, look);
  await until(
    () =>
      replies.length === 1 &&
      second.state.players.get(first.sessionId)?.name === "Scout1"
  );
  assert.equal(replies[0], "Character setup is permanent.");
  const errors: string[] = [];
  second.onMessage<string>(DRESSED, (message) => errors.push(message));
  second.send(DRESS, { ...look, name: "lUnA" });
  await until(() => errors.length === 1);
  assert.equal(errors[0], "Character setup is permanent.");
  assert.equal(first.state.players.get(second.sessionId)?.name, "Scout2");
  const position = () => second.state.players.get(first.sessionId)?.x ?? -1;
  const start = WORLD_WIDTH / 2 + TILE / 2;
  first.send(MOVE, { x: 9999 });
  first.send(MOVE, 42);
  first.send(MOVE, { axis: 1, seq: 65_536, jump: true });
  first.send(MOVE, { axis: -1, seq: 1, jump: false, x: 9000 });
  first.send(JUMP, { y: 0 });
  await delay(180);
  assert.equal(position(), start);
  const observed = () => second.state.players.get(first.sessionId);
  assert.equal(observed()?.y, FLOOR);
  assert.equal(observed()?.moveId, 0);
  const stamp = second.state.simulationMs;
  first.send(MOVE, { axis: 0, seq: 1, jump: true });
  await until(() => (observed()?.y ?? FLOOR) < FLOOR - 10);
  assert.equal(observed()?.grounded, false);
  assert.equal(observed()?.frame, 10);
  assert.equal(observed()?.moveId, 1);
  assert.ok((observed()?.vy ?? 0) < 0);
  assert.ok(second.state.simulationMs > stamp);
  const late = await join();
  late.onMessage(INVENTORY, () => undefined);
  await until(
    () => late.state.players.get(first.sessionId)?.grounded === false
  );
  for (const client of [first, second, late]) {
    const player = client.state.players.get(first.sessionId);
    assert.ok(player);
    for (const [key, value] of Object.entries(defaults(0))) {
      assert.equal(Reflect.get(player, key), value);
    }
  }
  const regions = new Regions(generate(worldSeed));
  const entries: JournalUpdate[] = [];
  const observedBook: JournalUpdate[] = [];
  first.onMessage<JournalUpdate>(JOURNAL, (update) => entries.push(update));
  second.onMessage<JournalUpdate>(JOURNAL, (update) =>
    observedBook.push(update)
  );
  late.onMessage(JOURNAL, () => undefined);
  const updates: WindowUpdate[][] = [];
  for (const client of [first, second, late]) {
    const messages: WindowUpdate[] = [];
    updates.push(messages);
    client.onMessage<WindowUpdate>(STREAM, (patch) => messages.push(patch));
    client.send(READY, { x: 0, y: 0 });
  }
  await delay(100);
  assert.deepEqual(updates, [[], [], []]);
  for (const client of [first, second, late]) {
    client.send(READY, true);
    client.send(READY, true);
  }
  await until(() => updates.every((messages) => messages.length === 1));
  assert.deepEqual(updates, [
    [regions.window(8, 0, [])],
    [regions.window(8, 0, [])],
    [regions.window(7, 0, [])],
  ]);
  first.send(JUMP, true);
  await until(
    () =>
      observed()?.grounded === true &&
      first.state.players.get(first.sessionId)?.grounded === true
  );
  assert.equal(observed()?.y, FLOOR);
  await late.leave();
  await until(() => second.state.players.size === 2);
  first.send(DRESS, { ...look, name: "Broken", frame: 8, x: 9000 });
  await until(() => replies.length === 2);
  assert.ok(replies[1]);
  assert.equal(observed()?.name, "Scout1");
  first.send(QUEST, { id: "mira", action: "claim", xp: 999 });
  await until(() => entries.length === 2);
  assert.ok(entries[1]?.error);
  first.send(MOVE, { axis: 1, seq: 2, jump: false });
  await until(() => position() > start);
  assert.equal(observed()?.moveId, 2);
  await until(() => (observed()?.frame ?? 0) >= 6);
  assert.equal(observed()?.left, false);
  await delay(600);
  assert.ok((observed()?.frame ?? 10) < 2);
  const stopped = position();
  assert.ok(stopped < start + 40);
  await delay(180);
  assert.equal(position(), stopped);
  assert.equal(first.state.players.get(first.sessionId)?.x, stopped);
  first.send(MOVE, -1);
  await delay(240);
  first.send(MOVE, -1);
  await until(() => updates[0]?.length === 2);
  assert.deepEqual(
    updates[0]?.[1],
    regions.window(7, 0, regions.window(8, 0, []).keep)
  );
  assert.equal(updates[1]?.length, 1);
  assert.equal(observed()?.left, true);
  await until(() => fox()?.foxRest === true);
  const resting = fox();
  assert.ok(resting);
  assert.ok(Math.abs(resting.foxX - position() - 22) < 1);
  const results: string[] = [];
  const routes: string[] = [];
  for (const client of [first, second]) {
    client.onMessage<string>(ROUTED, (error) => routes.push(error));
    client.onMessage<string>(FARMED, (reply) => results.push(reply));
  }
  first.send(FARM, { action: "claim", plot: 1 });
  second.send(FARM, { action: "plant", bed: "left", crop: "pumpkin" });
  await until(() => results.length === 2);
  assert.ok(
    results.every((message) => message === "Travel to your homestead first.")
  );
  for (const client of [first, second]) {
    assert.equal(client.state.area, "meadow");
    assert.equal(client.state.gardens.size, 0);
    assert.equal("plots" in client.state, false);
    client.send(ROUTE, "walk");
  }
  assert.equal(
    bags.some((bag) => "deed" in bag),
    false
  );
  await until(
    () =>
      position() === destination("walk") &&
      first.state.players.get(second.sessionId)?.x === destination("walk")
  );
  await delay(400);
  first.send(ROUTE, "mira");
  second.send(ROUTE, "hollow");
  await until(
    () =>
      position() === destination("mira") &&
      second.state.players.get(second.sessionId)?.x === gateX
  );
  await delay(240);
  first.send(QUEST, { id: "mira", action: "accept" });
  await until(() => entries[2]?.book.mira === "active");
  assert.equal(observedBook.length, 1);
  assert.equal(observedBook[0]?.book.mira, "available");
  assert.equal(observed()?.xp, 0);
  second.send(HOLLOW, { action: "open", item: "thorn" });
  second.send(HOLLOW, "open");
  second.send(HOLLOW, "gate");
  const guest = () => first.state.players.get(second.sessionId);
  await until(() => guest()?.y === DEPTH);
  assert.equal(guest()?.xp, 0);
  assert.equal(bags[1]?.thorn, undefined);
  second.send(MOVE, 1);
  await delay(300);
  second.send(MOVE, 1);
  await until(() => (guest()?.x ?? 0) >= 3910);
  second.send(MOVE, 0);
  second.send(ATTACK, { dashFrom: 3910, impactX: 3968 });
  await delay(100);
  assert.equal(guest()?.swing, 0);
  const dashStart = guest()?.x;
  assert.ok(dashStart && dashStart >= 3904 && dashStart < 3936);
  second.send(HOLLOW, "open");
  second.send(ATTACK, true);
  second.send(ATTACK, true);
  await until(() => first.state.foeHp === 2 && second.state.foeHp === 2);
  for (const client of [first, second]) {
    const scout = client.state.players.get(second.sessionId);
    assert.equal(scout?.dashFrom, dashStart);
    assert.equal(scout?.impactX, 3968);
    assert.equal(scout?.impactY, DEPTH);
    assert.equal(scout?.attackId, 1);
    assert.equal(scout?.x, guest()?.x);
    assert.ok(scout && scout.x > dashStart && scout.x <= dashStart + 32);
  }
  assert.equal(bags[1]?.shell, undefined);
  assert.equal(first.state.stage, 0);
  const trades: string[] = [];
  first.onMessage<string>(TRADED, (message) => trades.push(message));
  first.send(TRADE, { action: "buy", item: "wood", gold: 50 });
  await until(() => trades.length === 1);
  assert.ok(trades[0]);
  first.send(TRADE, { action: "enter", id: "mira" });
  await until(() => observed()?.x === shops.mira.x - 28);
  assert.equal(observed()?.y, DEPTH);
  assert.equal("gold" in (observed() ?? {}), false);
  assert.equal(bags[1]?.gold, undefined);
  const trailReplies: string[] = [];
  first.onMessage<string>(TRAIL, (message) => trailReplies.push(message));
  first.send(MOONFALL, { action: "build", wood: 99 });
  first.send(MOONFALL, "claim");
  await until(() => trailReplies.length === 2);
  assert.deepEqual(trailReplies, [
    "Try again in a moment.",
    "Move closer to the trail marker.",
  ]);
  assert.equal("bridge" in second.state, false);
  assert.equal("keeper" in second.state, false);
  assert.equal(bags[1]?.built, undefined);
  await delay(225);
  first.send(TRADE, { action: "leave" });
  await until(() => observed()?.x === destination("mira"));
  assert.deepEqual(routes, ["", "", "", ""]);
  first.send(ROUTE, "moonstone");
  await until(() => routes.includes("Discover the waterfall Echo first."));
  await delay(400);
  assert.equal(observed()?.x, destination("mira"));
  first.send(ROUTE, "forest");
  await until(() => observed()?.x === forest.berries);
  first.send(MOONFALL, "feed");
  first.send(MOONFALL, "feed");
  await until(() => bags[0]?.bond === 1 && trailReplies.length === 4);
  assert.equal(bags[1]?.bond, undefined);
  assert.ok(
    trailReplies.includes("Lumi trusts you. Play together at the waterfall.")
  );
  assert.equal("bond" in (observed() ?? {}), false);
  await first.leave();
  await until(() => second.state.players.size === 1);
  assert.equal(second.state.players.has(first.sessionId), false);
  await second.leave();
});
