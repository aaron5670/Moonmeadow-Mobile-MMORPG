import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { crossing, crossingIntent, DEPTH, Player } from "@rpg/protocol";
import { Crossing } from "../src/crossing.ts";

function builder(wood = 2) {
  return {
    inventory: { wood },
    player: Object.assign(new Player(), {
      x: crossing.site,
      y: DEPTH,
      grounded: true,
      hp: 100,
    }),
    account: undefined,
  };
}
test("a public socket accepts one in-range wood and a unique request", async () => {
  const site = new Crossing();
  const a = builder(),
    b = builder();
  const request = { revision: 0, requestId: randomUUID() };
  assert.equal(
    crossingIntent.safeParse({ ...request, wood: 1 }).success,
    false
  );
  assert.equal(
    await site.build(builder(0), request),
    "Gather 1 wood from the trees on the left."
  );
  a.player.x -= 50;
  assert.equal(await site.build(a, request), "Move closer to the crossing.");
  a.player.x = crossing.site;
  assert.equal(await site.build(a, request), "Section fitted!");
  assert.equal(
    await site.build(a, { ...request, revision: 1 }),
    "That request was already used."
  );
  assert.equal(await site.build(b, request), "The crossing has changed.");
  assert.equal(a.inventory.wood, 1);
  assert.equal(b.inventory.wood, 2);
  assert.equal(site.revision, 1);
});

test("failed persistence leaves the public site and the bag untouched", async () => {
  const site = new Crossing({
    initial: 0,
    read: () => Promise.resolve(0),
    fit: () => Promise.reject(new Error("save failed")),
  });
  const hero = {
    ...builder(),
    account: { id: randomUUID(), writer: randomUUID() },
  };
  await assert.rejects(
    site.build(hero, { revision: 0, requestId: randomUUID() }),
    { message: "save failed" }
  );
  assert.equal(hero.inventory.wood, 2);
  assert.equal(site.revision, 0);
});
