import assert from "node:assert/strict";
import { test } from "node:test";
import { DEPTH, farmIntent, Player, shops } from "@rpg/protocol";
import { cultivate, garden, newGarden } from "../src/farm.ts";
import { exchange } from "../src/market.ts";

test("older gardens get independent cottages and rejected edits cannot mutate a save", () => {
  const { cottage, ...legacy } = newGarden("Fern");
  const home = garden.parse(legacy);
  assert.deepEqual(home.cottage, cottage);
  const place = {
    action: "arrange",
    room: 1,
    revision: 1,
    slot: 0,
    item: "sofa",
  } as const;
  assert.equal(farmIntent.safeParse({ ...place, slot: 4 }).success, false);
  assert.equal(
    farmIntent.safeParse({ ...place, owner: "Fern" }).success,
    false
  );
  for (const item of ["starbloom", "starlight"] as const) {
    const trophy = { ...place, item };
    assert.equal(
      cultivate(home, {}, trophy, 10),
      "Unlock this piece in Whispering Forest."
    );
    const unlocked = cultivate(
      home,
      { lastStar: 100, starlight: 1 },
      trophy,
      10
    );
    assert.ok(typeof unlocked !== "string");
    assert.equal(unlocked.garden.cottage.rooms[0]?.slots[0], item);
  }
  const result = cultivate(home, {}, place, 10);
  assert.ok(typeof result !== "string");
  assert.equal(result.garden.cottage.rooms[0]?.slots[0], "sofa");
  assert.deepEqual(home.cottage, cottage);
  const deposit = {
    action: "store",
    room: 1,
    revision: 2,
    item: "wood",
    deposit: true,
  } as const;
  assert.equal(
    farmIntent.safeParse({ ...deposit, item: "edge" }).success,
    false
  );
  assert.equal(
    farmIntent.safeParse({ ...deposit, quantity: -1 }).success,
    false
  );
  assert.equal(cultivate(home, {}, deposit, 10), "Your bag has none left.");
  const stored = cultivate(home, { wood: 1 }, deposit, 10);
  assert.ok(typeof stored !== "string");
  assert.deepEqual(stored.bag, {});
  assert.deepEqual(stored.garden.cottage.rooms[0]?.chest, { wood: 1 });
  assert.deepEqual(home.cottage, cottage);
  const take = { ...deposit, deposit: false };
  const empty = cultivate(stored.garden, {}, take, 10);
  assert.ok(typeof empty !== "string");
  assert.deepEqual(empty.bag, { wood: 1 });
  assert.equal(
    cultivate(empty.garden, empty.bag, take, 11),
    "The chest has none left."
  );
});

test("rooms cost produce and have separate storage and finishes", () => {
  const home = newGarden("Pip");
  const expand = { action: "expand", room: 1, revision: 1 } as const;
  assert.equal(cultivate(home, {}, expand, 1), "Bring 2 carrots.");
  const result = cultivate(home, { carrot: 2, pumpkin: 2 }, expand, 1);
  assert.ok(typeof result !== "string");
  assert.deepEqual(result.bag, { pumpkin: 2 });
  const loft = cultivate(result.garden, result.bag, { ...expand, room: 2 }, 2);
  assert.ok(typeof loft !== "string");
  assert.deepEqual(loft.bag, {});
  assert.equal(cultivate(loft.garden, {}, expand, 3), "All rooms are built.");
  const change = cultivate(
    loft.garden,
    {},
    { action: "finish", room: 3, revision: 3, surface: "wall", style: 0 },
    3
  );
  assert.ok(typeof change !== "string");
  assert.deepEqual(
    change.garden.cottage.rooms.map((r) => r.wall),
    [0, 1, 0]
  );
});

test("animals need feeding and one server deadline grants one collection", () => {
  const care = {
    action: "care",
    animal: "hen",
    task: "adopt",
    revision: 1,
  } as const;
  const home = newGarden("Rob");
  const adopted = cultivate(home, {}, care, 100);
  assert.ok(typeof adopted !== "string");
  const feed = { ...care, task: "feed" } as const;
  assert.equal(cultivate(adopted.garden, {}, feed, 100), "Bring 1 carrot.");
  const fed = cultivate(adopted.garden, { carrot: 1 }, feed, 100);
  assert.ok(typeof fed !== "string");
  assert.deepEqual(fed.bag, {});
  const collect = { ...care, task: "collect" } as const;
  assert.equal(cultivate(fed.garden, {}, collect, 101), "Not ready yet.");
  const slept = garden.parse(JSON.parse(JSON.stringify(fed.garden)));
  const result = cultivate(slept, {}, collect, 300);
  assert.ok(typeof result !== "string");
  assert.deepEqual(result.bag, { egg: 1 });
  assert.equal(
    cultivate(result.garden, result.bag, collect, 301),
    "Feed your hen first."
  );
});

test("sheep produce one tradable wool per pumpkin and the hen keeps its own timer", () => {
  const home = newGarden("Nova");
  home.cottage.hen = 140;
  home.cottage.sheep = 0;
  const care = { action: "care", animal: "sheep", revision: 1 } as const;
  const feed = { ...care, task: "feed" } as const;
  const fed = cultivate(home, { pumpkin: 2 }, feed, 100);
  assert.ok(typeof fed !== "string");
  assert.deepEqual(fed.bag, { pumpkin: 1 });
  assert.equal(fed.garden.cottage.sheep, 120);
  assert.equal(cultivate(fed.garden, fed.bag, feed, 110), "Already fed.");
  const wool = cultivate(
    fed.garden,
    fed.bag,
    { ...care, task: "collect" },
    120
  );
  assert.ok(typeof wool !== "string");
  assert.equal(wool.garden.cottage.hen, 140);
  assert.deepEqual(wool.bag, { pumpkin: 1, wool: 1 });
  const player = new Player();
  Object.assign(player, { hp: 80, grounded: true, x: shops.mira.x, y: DEPTH });
  assert.deepEqual(
    exchange(player, wool.bag, { action: "sell", item: "wool" }),
    { pumpkin: 1, gold: 9 }
  );
  assert.deepEqual(
    exchange(player, { egg: 1 }, { action: "sell", item: "egg" }),
    { gold: 5 }
  );
});

test("full stacks reject deposits and another room cannot withdraw them", () => {
  const home = newGarden("Fern");
  const extra = cultivate(
    home,
    { carrot: 2 },
    { action: "expand", room: 1, revision: 1 },
    0
  );
  assert.ok(typeof extra !== "string");
  const [room] = extra.garden.cottage.rooms;
  assert.ok(room);
  room.chest.fiber = 99;
  const deposit = {
    action: "store",
    room: 1,
    revision: 2,
    item: "fiber",
    deposit: true,
  } as const;
  assert.equal(
    cultivate(extra.garden, { fiber: 1 }, deposit, 1),
    "That stack is full."
  );
  assert.equal(
    cultivate(extra.garden, {}, { ...deposit, room: 2, deposit: false }, 1),
    "The chest has none left."
  );
  assert.equal(room.chest.fiber, 99);
});
