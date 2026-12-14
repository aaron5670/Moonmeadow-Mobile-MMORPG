import assert from "node:assert/strict";
import { test } from "node:test";
import { animateMovement, appearance, Player } from "@rpg/protocol";
import { defaults } from "../src/character.ts";

test("reject malformed names, invalid layer rows and client-owned animation fields", () => {
  const valid = { ...defaults(1), name: "Míra" };
  assert.ok(appearance.safeParse(valid).success);
  for (const invalid of [
    { name: "" },
    { name: "<b>" },
    { name: "123" },
    { name: "abcdefghijklmnop" },
    { hair: 3 },
    { scarf: 5 },
    { skin: -1 },
    { fabric: 1.5 },
    { left: true },
    { frame: 10 },
    { sessionId: "other" },
  ]) {
    assert.equal(appearance.safeParse({ ...valid, ...invalid }).success, false);
  }
});
test("animation follows server displacement, velocity, blocked steps and idle time", () => {
  const player = new Player({
    ...defaults(0),
    frame: 0,
    x: 0,
    y: 0,
    left: false,
    foxX: 0,
    foxY: 0,
    foxRest: false,
    happy: false,
    weapon: "",
    armor: "",
    strength: 0,
    vitality: 0,
    hp: 100,
    xp: 0,
    laureate: false,
    edge: 0,
    lining: 0,
    meal: "",
    fedUntil: 0,
    swing: 0,
    attackId: 0,
    dashFrom: 0,
    impactX: 0,
    impactY: 0,
    moveId: 0,
    vy: 0,
    healWait: 0,
    grounded: true,
  });
  const body = { player, vy: 0, stride: 0 };
  for (let i = 0; i < 8; i += 1) {
    const { x } = player;
    player.x -= 6;
    animateMovement(body, x, 0);
    assert.equal(player.left, true);
    assert.ok(player.frame >= 2 && player.frame <= 9);
  }
  animateMovement(body, player.x, 0);
  assert.equal(player.frame, 0);
  animateMovement(body, player.x, 560);
  assert.equal(player.frame, 1);
  player.grounded = false;
  body.vy = -50;
  animateMovement(body, player.x, 700);
  assert.equal(player.frame, 10);
  body.vy = 30;
  animateMovement(body, player.x, 800);
  assert.equal(player.frame, 11);
});
