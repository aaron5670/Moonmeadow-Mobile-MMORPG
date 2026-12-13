import assert from "node:assert/strict";
import { test } from "node:test";
import { COLUMNS, FLOOR, TILE } from "@rpg/protocol";
import { gathering } from "../src/gathering.ts";
import { generate } from "../src/terrain.ts";
import { workshop } from "../src/workshop.ts";

const level = generate("maanweide-1");
const node = (FLOOR / TILE) * COLUMNS + COLUMNS / 2;
const owner = { id: "builder", writer: "a" };
const guest = { id: "visitor", writer: "b" };

test("only one builder can occupy a tile and only its owner can pack it", async () => {
  const bench = workshop(level);
  const bag = { wood: 1, stone: 1 };
  assert.equal(
    typeof (await bench.apply(
      { action: "craft", item: "lantern" },
      node,
      bag,
      owner
    )),
    "string"
  );
  assert.deepEqual(bag, { wood: 1, stone: 1 });
  const fire = await bench.apply(
    { action: "craft", item: "fire" },
    node,
    bag,
    owner
  );
  assert.deepEqual(fire, { fire: 1 });
  const place = { action: "place", item: "fire" } as const;
  assert.equal(
    typeof (await bench.apply(place, node + 3, fire, owner)),
    "string"
  );
  const [first, second] = await Promise.all([
    bench.apply(place, node, fire, owner),
    bench.apply(place, node, fire, guest),
  ]);
  assert.deepEqual(first, {});
  assert.equal(typeof second, "string");
  assert.equal(
    typeof (await bench.apply({ action: "pack" }, node, {}, guest)),
    "string"
  );
  assert.deepEqual(
    await bench.apply({ action: "pack" }, node, {}, owner),
    fire
  );
  assert.equal(
    typeof (await bench.apply({ action: "pack" }, node, {}, owner)),
    "string"
  );
  const lamp = await bench.apply(
    { action: "craft", item: "lantern" },
    node,
    { wood: 1, crystal: 1 },
    guest
  );
  assert.deepEqual(lamp, { lantern: 1 });
  assert.deepEqual(
    await bench.apply({ action: "place", item: "lantern" }, node, lamp, guest),
    {}
  );
});

for (const [tool, item, ingredients] of [
  ["basket", "fiber", { fiber: 2 }],
  ["axe", "wood", { wood: 1, stone: 1 }],
] as const) {
  test(`${tool} doubles matching pickups once`, async () => {
    const bench = workshop(level);
    const craft = { action: "craft", item: tool } as const;
    const inventory = await bench.apply(craft, node, ingredients, owner);
    assert.ok(typeof inventory !== "string");
    assert.equal(
      typeof (await bench.apply(
        craft,
        node,
        { ...inventory, ...ingredients },
        owner
      )),
      "string"
    );
    const world = gathering(level.props);
    const target = item === "wood" ? level.props.indexOf("T") : node;
    const actor = { account: undefined, inventory };
    await world.act(actor, target, null, item);
    const view = new Map<string, string>();
    world.sync(Date.now(), -1, view);
    const drop = view.get(String(target));
    assert.ok(drop);
    await world.act(actor, target, drop, item);
    await world.act(actor, target, drop, item);
    assert.equal(inventory[item], 2);
  });
}

test("gear recipes consume cores once and preserve partial ingredients on rejection", async () => {
  const bench = workshop(level);
  const work = { action: "craft", item: "scale" } as const;
  const poor = { stone: 1 };
  assert.equal(typeof (await bench.apply(work, node, poor, owner)), "string");
  assert.deepEqual(poor, { stone: 1 });
  const gear = await bench.apply(work, node, { stone: 2, core: 2 }, owner);
  assert.deepEqual(gear, { stone: 1, core: 1, scale: 1 });
  assert.equal(typeof (await bench.apply(work, node, gear, owner)), "string");
  assert.deepEqual(gear, { stone: 1, core: 1, scale: 1 });
});
