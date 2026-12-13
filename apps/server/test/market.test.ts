import assert from "node:assert/strict";
import { test } from "node:test";
import {
  DEPTH,
  damage,
  defense,
  Player,
  shops,
  TILE,
  tradeIntent,
} from "@rpg/protocol";
import { carve } from "../src/hollow.ts";
import { applyPurchase, exchange } from "../src/market.ts";
import { colliders, generate } from "../src/terrain.ts";

test("merchants require presence and never accept client prices or trade relics", () => {
  const hero = new Player();
  Object.assign(hero, { hp: 80, x: 4104, y: 384, grounded: true });
  const sell = { action: "sell", item: "fiber" } as const;
  assert.equal(tradeIntent.safeParse({ ...sell, price: 999 }).success, false);
  assert.equal(
    tradeIntent.safeParse({ ...sell, item: "thorn" }).success,
    false
  );
  const bag = { fiber: 1 };
  assert.equal(typeof exchange(hero, bag, sell), "string");
  hero.x = shops.mira.x;
  hero.y = DEPTH;
  assert.deepEqual(exchange(hero, bag, sell), { gold: 3 });
  assert.deepEqual(bag, { fiber: 1 });
  assert.equal(
    typeof exchange(hero, bag, { action: "buy", item: "fiber" }),
    "string"
  );
  assert.equal(
    typeof exchange(hero, { gold: 50 }, { action: "buy", item: "potion" }),
    "string"
  );
  assert.deepEqual(exchange(hero, { fiber: 1, mira: 2 }, { action: "gift" }), {
    mira: 3,
  });
  assert.deepEqual(
    exchange(hero, { gold: 4, mira: 3 }, { action: "buy", item: "fiber" }),
    { fiber: 1, mira: 3 }
  );
});
test("smithing requires equipment and potions cannot revive or overfill HP", () => {
  const hero = new Player();
  Object.assign(hero, {
    hp: 80,
    x: shops.bram.x,
    y: DEPTH,
    grounded: true,
    vitality: 0,
    strength: 0,
    weapon: "",
    armor: "",
  });
  const deal = { action: "forge", item: "edge" } as const;
  assert.equal(typeof exchange(hero, { gold: 12 }, deal), "string");
  hero.weapon = "oak";
  hero.armor = "woven";
  const result = exchange(hero, { gold: 12, lining: 2 }, deal);
  assert.deepEqual(result, { edge: 1, lining: 2 });
  applyPurchase(hero, result, deal);
  assert.equal(damage(hero), 3);
  assert.equal(defense(hero.armor, hero.lining), 9);
  assert.equal(typeof exchange(hero, { gold: 90, edge: 3 }, deal), "string");
  const drink = { action: "drink" } as const;
  assert.deepEqual(exchange(hero, { potion: 2 }, drink), { potion: 1 });
  applyPurchase(hero, { potion: 1 }, drink);
  assert.equal(hero.hp, 100);
  assert.equal(typeof exchange(hero, { potion: 1 }, drink), "string");
  hero.hp = 0;
  applyPurchase(hero, {}, drink);
  assert.equal(hero.hp, 0);
});
const rock = /^[567]$/u;
test("all shop entrances are isolated from shafts and underground passages", () => {
  const level = generate("maanweide-1");
  const tile = colliders(carve(level).tiles);
  const bottom = DEPTH / TILE;
  for (const { x } of Object.values(shops)) {
    const col = x / TILE;
    for (let i = col - 5; i < col + 5; i += 1) {
      assert.match(tile(i, bottom) ?? "", rock);
      assert.match(tile(i, bottom - 7) ?? "", rock);
      assert.equal(tile(i, bottom - 1), "c");
    }
    for (let y = bottom - 6; y < bottom; y += 1) {
      assert.match(tile(col - 6, y) ?? "", rock);
      assert.match(tile(col + 5, y) ?? "", rock);
    }
  }
});
