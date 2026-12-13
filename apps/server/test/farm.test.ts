import assert from "node:assert/strict";
import { test } from "node:test";
import type { FarmIntent, Inventory } from "@rpg/protocol";
import {
  DEPTH,
  damage,
  defense,
  farmIntent,
  HOME_X,
  Player,
  season,
  shops,
} from "@rpg/protocol";
import { cultivate, furnish, newGarden } from "../src/farm.ts";
import { exchange } from "../src/market.ts";

function orchard(initial: Inventory = {}) {
  let garden = newGarden("Fern");
  let bag = initial;
  return (intent: FarmIntent, now: number) => {
    const result = cultivate(garden, bag, intent, now);
    if (typeof result === "string") {
      return result;
    }
    ({ garden, bag } = result);
    return bag;
  };
}

test("unwatered crops, forged fields and a second harvest grant nothing", () => {
  const farm = orchard();
  const harvest = { action: "harvest", bed: "left" } as const;
  assert.equal(farmIntent.safeParse({ ...harvest, now: 999 }).success, false);
  assert.equal(
    farmIntent.safeParse({ ...harvest, owner: "Fern" }).success,
    false
  );
  assert.deepEqual(
    farm({ action: "plant", bed: "left", crop: "carrot" }, 12),
    {}
  );
  assert.equal(farm(harvest, 40), "This crop is not ripe.");
  assert.deepEqual(farm({ action: "water", bed: "left" }, 42), {});
  assert.equal(farm(harvest, 43), "This crop is not ripe.");
  assert.deepEqual(farm(harvest, 60), { carrot: 2 });
  assert.equal(farm(harvest, 61), "Plant seeds first.");
  assert.notEqual(season(0).fruit, season(2400).fruit);
});

test("fruit rotates by season, cooking spends ingredients and meals improve stats", () => {
  const farm = orchard({ pumpkin: 1 });
  const pick = { action: "pick" } as const;
  assert.deepEqual(farm(pick, 2399), { pumpkin: 1, cherry: 1 });
  assert.equal(farm(pick, 2400), "Fruit is still growing.");
  assert.deepEqual(farm(pick, 2459), { pumpkin: 1, cherry: 1, peach: 1 });
  const cook = { action: "cook", item: "tart" } as const;
  assert.deepEqual(farm(cook, 2460), { peach: 1, tart: 1 });
  assert.equal(farm(cook, 2461), "You need a pumpkin and one fruit.");
  const eat = { ...cook, action: "eat" } as const;
  const fed = farm(eat, 2462);
  assert.deepEqual(fed, { peach: 1 });
  assert.equal(farm(eat, 2463), "Cook that meal first.");
  assert.equal(defense("", 0, "tart"), 4);
  assert.equal(defense("woven", 2, "tart"), 13);
  assert.equal(damage({ weapon: "oak", strength: 1, meal: "soup" }), 5);
  const hero = new Player();
  Object.assign(hero, { hp: 80, grounded: true, x: shops.elara.x, y: DEPTH });
  const sell = { action: "sell", item: "peach" } as const;
  assert.deepEqual(exchange(hero, fed, sell), { gold: 4 });
  assert.equal(
    typeof exchange(hero, { gold: 55 }, { ...sell, action: "buy" }),
    "string"
  );
  hero.x = shops.bram.x;
  assert.equal(typeof exchange(hero, fed, sell), "string");
});

test("bench and free placement use inventory once and preserve the landing", () => {
  const farm = orchard({ wood: 1 });
  const bench = { action: "decorate", item: "bench", place: true } as const;
  assert.deepEqual(farm(bench, 42), {});
  assert.equal(farm(bench, 43), "Furniture already updated.");
  assert.deepEqual(farm({ ...bench, place: false }, 44), { bench: 1 });
  assert.deepEqual(farm(bench, 45), {});
  const garden = newGarden("Fern");
  const place = { action: "place", item: "fire" } as const;
  assert.equal(
    furnish(garden, { fire: 1 }, place, HOME_X, "owner"),
    "Keep the cottage, garden and gate clear."
  );
  const built = furnish(garden, { fire: 1 }, place, 320, "owner");
  assert.ok(typeof built !== "string");
  assert.deepEqual(built.garden.buildings, { "20": "fire" });
  assert.deepEqual(built.bag, {});
  assert.deepEqual(garden.buildings, {});
  assert.equal(
    furnish(built.garden, built.bag, place, 320, "owner"),
    "This spot is occupied."
  );
  assert.deepEqual(
    furnish(built.garden, built.bag, { action: "pack" }, 320, "owner"),
    { garden, bag: { fire: 1 } }
  );
});
