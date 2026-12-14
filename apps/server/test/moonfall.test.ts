import assert from "node:assert/strict";
import { test } from "node:test";
import { DEPTH, forest, Player, World } from "@rpg/protocol";
import { Moonfall } from "../src/moonfall.ts";

test("the bell, battle and aftermath are shared, claims are personal", async () => {
  const event = new Moonfall();
  const world = new World();
  const second = new World();
  const player = new Player();
  Object.assign(player, {
    hp: 100,
    grounded: true,
    x: forest.bridge,
    y: DEPTH,
  });
  const actor = { player, inventory: { wood: 3 }, account: undefined };
  assert.equal(await event.act(actor, "ring", 100), "Move closer to the bell.");
  for (const n of [1, 2, 3]) {
    // biome-ignore lint/performance/noAwaitInLoops: Each section needs the previous committed state.
    await event.act(actor, "build", 100 + n);
    event.sync(second, 100 + n);
    assert.equal(second.bridge, n);
  }
  player.x = forest.bell;
  await event.act(actor, "ring", 108);
  event.sync(world, 109);
  assert.equal(world.phase, "falling");
  event.sync(second, 114);
  assert.equal(second.phase, "battle");
  player.x = forest.guardian - 20;
  player.swing = 1;
  event.hit(player, 100, 115);
  event.sync(world, 116);
  assert.equal(world.phase, "afterglow");
  player.x = forest.star;
  player.swing = 0;
  const late = { ...actor, inventory: {} };
  assert.equal(
    await event.act(actor, "claim", 117),
    "Starbloom unlocked · Starwarden mantle · 15 gold · 1 moon shard"
  );
  const saved = { ...actor.inventory };
  assert.equal(
    await event.act(actor, "claim", 118),
    "Already collected this Moonfall."
  );
  assert.deepEqual(actor.inventory, saved);
  assert.equal(
    await event.act(late, "claim", 120),
    "Starbloom unlocked · Starwarden mantle · 15 gold · 1 moon shard"
  );
  event.sync(second, 1000);
  assert.equal(second.phase, "quiet");
  assert.equal(second.bridge, 3);
});

test("the broken bridge blocks jumps, Lumi finds a single Echo and quiet returns after a timeout", async () => {
  const event = new Moonfall();
  const world = new World();
  const player = new Player();
  const actor = { player, account: undefined, inventory: { wood: 3 } };
  Object.assign(player, {
    x: forest.bridge + 32,
    y: DEPTH - 16,
    hp: 100,
    grounded: false,
  });
  event.limit(player, 100);
  assert.equal(player.x, forest.bridge + 16);
  assert.equal(
    await event.act(actor, "build", 101),
    "Land and finish your attack first."
  );
  Object.assign(player, { x: forest.berries, y: DEPTH, grounded: true });
  await event.act(actor, "feed", 102);
  player.x = forest.falls;
  assert.equal(await event.act(actor, "play", 103), "Finish the bridge first.");
  player.x = forest.bridge;
  await event.act(actor, "build", 104);
  await event.act(actor, "build", 105);
  await event.act(actor, "build", 106);
  player.x = forest.falls;
  await event.act(actor, "play", 107);
  player.x = forest.ledge;
  assert.equal(
    await event.act(actor, "echo", 108),
    "Move closer to the trail marker."
  );
  player.y -= 32;
  await event.act(actor, "echo", 109);
  await event.act(actor, "echo", 110);
  assert.deepEqual(actor.inventory, { built: 3, bond: 3, echo: 1, shards: 1 });
  Object.assign(player, { x: forest.bell, y: DEPTH });
  await event.act(actor, "ring", 111);
  assert.equal(
    await event.act(actor, "ring", 112),
    "A Moonfall is already underway."
  );
  event.sync(world, 118.6);
  assert.equal(world.wave, "jump");
  event.sync(world, 119);
  assert.equal(world.wave, "strike");
  event.sync(world, 235);
  assert.equal(world.phase, "quiet");
  player.x = forest.star;
  assert.equal(
    await event.act(actor, "claim", 236),
    "Defeat the Starwarden first."
  );
});

test("each section uses a carried beam first and otherwise costs one wood", async () => {
  const event = new Moonfall();
  const player = new Player();
  Object.assign(player, { hp: 100, grounded: true, x: forest.logs, y: DEPTH });
  const actor = { player, inventory: { wood: 1 }, account: undefined };
  assert.equal(await event.act(actor, "salvage", 10), "Beam picked up!");
  assert.equal(
    await event.act(actor, "salvage", 11),
    "Carry the beam to the bridge."
  );
  assert.deepEqual(actor.inventory, { wood: 1, timber: 1 });
  player.x = forest.bridge;
  assert.equal(await event.act(actor, "build", 12), "Section built!");
  assert.deepEqual(actor.inventory, { wood: 1, built: 1 });
  assert.equal(await event.act(actor, "build", 13), "Section built!");
  assert.deepEqual(actor.inventory, { built: 2 });
  assert.equal(
    await event.act(actor, "build", 14),
    "Bring wood or salvage a beam to the west."
  );
  const observer = new World();
  event.sync(observer, 15);
  assert.equal(observer.bridge, 2);
});
