import assert from "node:assert/strict";
import { test } from "node:test";
import { COLUMNS, TILE } from "@rpg/protocol";
import { gathering } from "../src/gathering.ts";
import { generate } from "../src/terrain.ts";

for (const [prop, material] of [
  ["T", "wood"],
  ["F", "fiber"],
  ["B", "stone"],
  ["G", "crystal"],
] as const) {
  test(`gather and respawn ${material} on the saved map`, async (context) => {
    context.mock.timers.enable({ apis: ["Date"], now: 1000 });
    const { props } = generate("maanweide-1");
    const world = gathering(props);
    const node = Array.from(props).findIndex(
      (value, index) =>
        value === prop &&
        ((index % COLUMNS) % 7 === 1) === (material === "stone")
    );
    assert.ok(node >= 0);
    const player = {
      x: ((node % COLUMNS) + 0.5) * TILE,
      y: (Math.floor(node / COLUMNS) + Number(prop === "G")) * TILE,
      grounded: true,
    };
    assert.equal(world.target(node, player), material);
    assert.equal(world.target(node, { ...player, grounded: false }), undefined);
    assert.equal(
      world.target(node, { ...player, y: player.y + TILE }),
      undefined
    );
    const actor = { inventory: {}, account: undefined };
    const view = new Map<string, string>();
    await world.act(actor, node, null, material);
    const version = world.sync(Date.now(), -1, view);
    const drop = view.get(String(node));
    assert.ok(drop);
    await world.act(actor, node, drop, material);
    assert.deepEqual(actor.inventory, { [material]: 1 });
    const picked = world.sync(Date.now(), version, view);
    assert.equal(view.get(String(node)), "");
    context.mock.timers.tick(25_000);
    world.sync(Date.now(), picked, view);
    assert.equal(view.size, 0);
    await world.act(actor, node, null, material);
    await world.act(actor, node, drop, material);
    assert.deepEqual(actor.inventory, { [material]: 1 });
    context.mock.timers.tick(25_000);
    world.sync(Date.now(), -1, view);
    assert.equal(view.size, 0);
  });
}
