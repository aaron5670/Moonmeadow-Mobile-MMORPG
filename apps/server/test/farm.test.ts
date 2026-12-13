import assert from "node:assert/strict";
import { test } from "node:test";
import {
  DEPTH,
  damage,
  defense,
  farmIntent,
  Player,
  season,
  shops,
  World,
} from "@rpg/protocol";
import { homesteads } from "../src/farm.ts";
import { exchange } from "../src/market.ts";

test("plots reject stolen harvests, invalid timestamps and unwatered crops", async () => {
  const land = homesteads();
  const owner = { id: "owner", writer: "a" };
  const visitor = { id: "visitor", writer: "b" };
  const claim = { plot: 1, action: "claim" } as const;
  const harvest = { plot: 1, action: "harvest", bed: "left" } as const;
  assert.equal(farmIntent.safeParse({ ...harvest, now: 999 }).success, false);
  const bag = await land.apply(owner, {}, claim, "Fern", 10);
  assert.deepEqual(bag, { deed: 1 });
  assert.equal(
    typeof (await land.apply(visitor, {}, claim, "Ash", 10)),
    "string"
  );
  assert.equal(
    typeof (await land.apply(owner, bag, { ...claim, plot: 2 }, "Fern", 10)),
    "string"
  );
  await land.apply(
    owner,
    bag,
    { ...harvest, action: "plant", crop: "carrot" },
    "Fern",
    12
  );
  assert.equal(
    typeof (await land.apply(owner, bag, harvest, "Fern", 40)),
    "string"
  );
  await land.apply(owner, bag, { ...harvest, action: "water" }, "Fern", 42);
  assert.equal(
    typeof (await land.apply(owner, bag, harvest, "Fern", 43)),
    "string"
  );
  assert.equal(
    typeof (await land.apply(visitor, bag, harvest, "Ash", 60)),
    "string"
  );
  const rewards = await land.apply(owner, bag, harvest, "Fern", 60);
  assert.deepEqual(rewards, { deed: 1, carrot: 2 });
  assert.equal(
    typeof (await land.apply(owner, rewards, harvest, "Fern", 61)),
    "string"
  );
  assert.notEqual(season(0).fruit, season(2400).fruit);
});

test("fruit rotates by season, cooking spends ingredients and meals improve stats", async () => {
  const farm = homesteads();
  const owner = { id: "Fern", writer: "a" };
  const bag = await farm.apply(
    owner,
    { pumpkin: 1 },
    { action: "claim", plot: 4 },
    "Fern",
    100
  );
  assert.deepEqual(bag, { deed: 4, pumpkin: 1 });
  const pick = { action: "pick", plot: 4 } as const;
  const spring = await farm.apply(owner, bag, pick, "Fern", 2399);
  assert.deepEqual(spring, { ...bag, cherry: 1 });
  assert.equal(
    typeof (await farm.apply(owner, spring, pick, "Fern", 2400)),
    "string"
  );
  const summer = await farm.apply(owner, spring, pick, "Fern", 2459);
  assert.deepEqual(summer, { ...spring, peach: 1 });
  const cook = { plot: 4, action: "cook", item: "tart" } as const;
  const meal = await farm.apply(owner, summer, cook, "Fern", 2460);
  assert.deepEqual(meal, { peach: 1, deed: 4, tart: 1 });
  assert.equal(
    typeof (await farm.apply(owner, meal, cook, "Fern", 2461)),
    "string"
  );
  const eat = { ...cook, action: "eat" } as const;
  const fed = await farm.apply(owner, meal, eat, "Fern", 2462);
  assert.deepEqual(fed, { peach: 1, deed: 4 });
  assert.equal(
    typeof (await farm.apply(owner, fed, eat, "Fern", 2463)),
    "string"
  );
  assert.equal(defense("", 0, "tart"), 4);
  assert.equal(defense("woven", 2, "tart"), 13);
  assert.equal(damage({ weapon: "oak", strength: 1, meal: "soup" }), 5);
  const hero = new Player();
  Object.assign(hero, { hp: 80, grounded: true, x: shops.elara.x, y: DEPTH });
  const sell = { action: "sell", item: "peach" } as const;
  assert.deepEqual(exchange(hero, fed, sell), { gold: 4, deed: 4 });
  assert.equal(
    typeof exchange(hero, { gold: 55 }, { ...sell, action: "buy" }),
    "string"
  );
  hero.x = shops.bram.x;
  assert.equal(typeof exchange(hero, fed, sell), "string");
});

test("crafting, packing and placing a bench updates the shared farm exactly once", async () => {
  const farm = homesteads();
  const hero = { id: "Fern", writer: "a" };
  const bag = await farm.apply(
    hero,
    { wood: 1 },
    { action: "claim", plot: 2 },
    "Fern",
    42
  );
  assert.deepEqual(bag, { deed: 2, wood: 1 });
  const intent = {
    plot: 2,
    action: "decorate",
    item: "bench",
    place: true,
  } as const;
  const [built, raced] = await Promise.all([
    farm.apply(hero, bag, intent, "Fern", 43),
    farm.apply(hero, bag, intent, "Fern", 43),
  ]);
  assert.deepEqual(built, { deed: 2 });
  assert.equal(typeof raced, "string");
  const world = new World();
  const version = farm.sync(-1, world);
  assert.equal(world.plots.get("2")?.bench, true);
  const packed = await farm.apply(
    hero,
    built,
    { ...intent, place: false },
    "Fern",
    44
  );
  assert.deepEqual(packed, { deed: 2, bench: 1 });
  farm.sync(version, world);
  assert.equal(world.plots.get("2")?.bench, false);
  assert.deepEqual(await farm.apply(hero, packed, intent, "Fern", 45), built);
});
