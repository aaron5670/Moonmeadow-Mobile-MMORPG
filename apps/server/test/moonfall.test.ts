import assert from "node:assert/strict";
import { test } from "node:test";
import { DEPTH, forest, Player } from "@rpg/protocol";
import { Moonfall } from "../src/moonfall.ts";

test("bridge, bell, guardian and loot belong to the adventurer", async () => {
  const event = new Moonfall();
  const other = new Moonfall();
  const player = new Player();
  Object.assign(player, {
    hp: 100,
    grounded: true,
    x: forest.bridge,
    y: DEPTH,
  });
  const actor = { player, inventory: { wood: 3 }, account: undefined };
  const guest = { player: new Player(), inventory: {}, account: undefined };
  Object.assign(guest.player, {
    hp: 100,
    grounded: true,
    x: forest.bell,
    y: DEPTH,
  });
  assert.equal(await event.act(actor, "ring", 100), "Move closer to the bell.");
  for (const n of [1, 2, 3]) {
    // biome-ignore lint/performance/noAwaitInLoops: Each section needs the previous committed state.
    await event.act(actor, "build", 100 + n);
  }
  assert.deepEqual(actor.inventory, { built: 3 });
  assert.equal(await other.act(guest, "ring", 107), "Finish the bridge first.");
  other.limit(guest, 107);
  assert.equal(guest.player.x, forest.bridge + 16);
  player.x = forest.bell;
  await event.act(actor, "ring", 108);
  assert.equal(event.view(109).phase, "falling");
  assert.equal(other.view(109).phase, "quiet");
  guest.inventory = { built: 3 };
  guest.player.x = forest.bell;
  await other.act(guest, "ring", 110);
  assert.equal(event.view(114).phase, "battle");
  for (const hero of [guest.player, player]) {
    hero.x = forest.guardian - 20;
    hero.swing = 1;
  }
  other.hit(guest.player, 1, 114);
  assert.equal(other.view(114).keeper, 21);
  assert.equal(event.view(114).keeper, 22);
  event.hit(player, 100, 115);
  assert.equal(event.view(116).phase, "afterglow");
  assert.equal(other.view(116).phase, "battle");
  for (const hero of [guest.player, player]) {
    hero.x = forest.star;
    hero.swing = 0;
  }
  assert.equal(
    await other.act(guest, "claim", 117),
    "Defeat the Starwarden first."
  );
  assert.deepEqual(guest.inventory, { built: 3 });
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
  assert.equal(event.view(1000).phase, "quiet");
});

test("the broken bridge blocks jumps, Lumi finds a single Echo and quiet returns after a timeout", async () => {
  const event = new Moonfall();
  const player = new Player();
  const actor = { player, account: undefined, inventory: { wood: 3 } };
  Object.assign(player, {
    x: forest.bridge + 32,
    y: DEPTH - 16,
    hp: 100,
    grounded: false,
  });
  event.limit(actor, 100);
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
  assert.equal(event.view(118.6).wave, "jump");
  assert.equal(event.view(119).wave, "strike");
  player.x = forest.guardian - 20;
  assert.equal(event.shockwave(player, 119), true);
  assert.equal(event.shockwave(player, 119.2), false);
  player.grounded = false;
  assert.equal(event.shockwave(player, 124), false);
  player.grounded = true;
  assert.equal(event.shockwave(player, 124.2), false);
  assert.equal(event.shockwave(player, 129), true);
  assert.equal(event.view(235).phase, "quiet");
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
  assert.deepEqual(actor.inventory, { built: 2 });
});
