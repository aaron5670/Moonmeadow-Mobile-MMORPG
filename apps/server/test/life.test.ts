import assert from "node:assert/strict";
import { test } from "node:test";
import { DAY_MS, TILE, World } from "@rpg/protocol";
import { dayTick, habitats } from "../src/life.ts";
import { colliders, generate } from "../src/terrain.ts";

test("the shared clock wraps after forty minutes and survives a room restart", () => {
  assert.equal(dayTick(0), 0);
  assert.equal(dayTick(DAY_MS / 2), 12_000);
  assert.equal(dayTick(DAY_MS - 1), 23_999);
  assert.equal(dayTick(DAY_MS + 1234), dayTick(1234));
});
test("wildlife routes stay above continuous grass and avoid shafts", () => {
  const terrain = colliders(generate("maanweide-1").tiles);
  const world = new World();
  habitats(world, terrain);
  assert.ok(world.habitats.size > 10);
  for (const home of world.habitats.values()) {
    for (let x = home.x - home.span; x <= home.x + home.span; x += 1) {
      const column = Math.floor(x / TILE);
      assert.ok(["1", "2"].includes(terrain(column, home.y / TILE) ?? ""));
      assert.equal(terrain(column, home.y / TILE - 1), "0");
    }
  }
});
