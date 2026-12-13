import assert from "node:assert/strict";
import { test } from "node:test";
import { setImmediate } from "node:timers/promises";
import { FLOOR, Player, SLIME_HP, World } from "@rpg/protocol";
import { combat, fighter, hurt } from "../src/combat.ts";
import { train } from "../src/progression.ts";
import { colliders, generate } from "../src/terrain.ts";

function encounter(
  key = "263",
  terrain = colliders(generate("maanweide-1").tiles)
) {
  const world = new World();
  const battle = combat(world, terrain);
  const slime = world.slimes.get(key);
  assert.ok(slime);
  const crowned = slime.elite;
  const hero = new Player();
  Object.assign(hero, {
    x: slime.x - 16,
    y: slime.y,
    grounded: true,
    weapon: "",
    armor: "",
    strength: 0,
    vitality: 0,
    hp: 100,
    xp: 10,
    attackId: 0,
    dashFrom: 0,
    impactX: 0,
    impactY: 0,
  });
  world.players.set("scout", hero);
  const timers = fighter();
  const tokens: string[] = [];
  function step(now: number) {
    battle.step(
      now,
      50,
      (player, elite) => hurt(player, timers, now, elite),
      async (player, token, elite) => {
        assert.equal(elite, crowned);
        assert.equal(player, hero);
        tokens.push(token);
        await setImmediate();
        return true;
      }
    );
  }
  return { hero, timers, battle, slime, step, tokens };
}

test("jumping dodges the warned strike and healing respects its cooldown", () => {
  const { hero, timers, battle, slime, step } = encounter();
  step(0);
  assert.equal(slime.warning, true);
  hero.grounded = false;
  step(550);
  assert.equal(hero.hp, 100);
  hero.grounded = true;
  step(1500);
  step(2050);
  hurt(hero, timers, 2051);
  assert.equal(hero.hp, 80);
  battle.heal(hero, timers, 2052);
  assert.equal(hero.hp, 100);
  hurt(hero, timers, 3052);
  battle.heal(hero, timers, 3053);
  assert.equal(hero.hp, 80);
  battle.heal(hero, timers, 10_052);
  assert.equal(hero.hp, 100);
});

test("defeat cancels actions until a protected respawn with XP intact", () => {
  const { hero, timers, battle } = encounter();
  hero.hp = 20;
  battle.attack(hero, timers, 100);
  hurt(hero, timers, 101);
  battle.heal(hero, timers, 102);
  battle.attack(hero, timers, 1000);
  battle.updateHero(hero, timers, 3100);
  assert.equal(hero.hp, 0);
  assert.equal(hero.swing, 0);
  battle.updateHero(hero, timers, 3101);
  hurt(hero, timers, 3102);
  assert.equal(hero.hp, 100);
  assert.equal(hero.y, FLOOR);
  assert.equal(hero.xp, 10);
});

test("swings check range at impact, award once during concurrent ticks and slimes return", async () => {
  const { hero, timers, battle, slime, step, tokens } = encounter();
  battle.attack(hero, timers, 0);
  hero.x -= 40;
  battle.updateHero(hero, timers, 140);
  assert.equal(slime.hp, SLIME_HP);
  hero.x += 40;
  for (const now of [600, 1200, 1800]) {
    battle.attack(hero, timers, now);
    battle.attack(hero, timers, now + 100);
    battle.updateHero(hero, timers, now + 140);
  }
  assert.equal(slime.drop, true);
  step(2490);
  step(2540);
  await setImmediate();
  step(4000);
  assert.equal(tokens.length, 1);
  assert.equal(slime.drop, false);
  assert.equal(slime.hp, 0);
  step(19_940);
  assert.equal(slime.hp, SLIME_HP);
});

test("level points cannot be overspent or applied on a failed save", async () => {
  const { hero } = encounter();
  const vitality = { action: "upgrade", stat: "vitality" } as const;
  await train(hero, {}, vitality, async () => false);
  assert.equal(hero.hp, 100);
  await train(hero, {}, vitality, async () => true);
  assert.equal(hero.hp, 115);
  assert.equal(
    typeof (await train(hero, {}, vitality, async () => true)),
    "string"
  );
  assert.equal(hero.vitality, 1);
});

test("equipment replaces one slot, mitigates damage and defeats a crowned slime", async () => {
  const { hero, slime, timers, battle, step, tokens } = encounter("287");
  assert.equal(slime.elite, true);
  const bag = { oak: 1, lunar: 1, scale: 1 };
  const save = async () => true;
  await train(hero, bag, { action: "equip", item: "oak", wear: true }, save);
  await train(hero, bag, { action: "equip", item: "scale", wear: true }, save);
  await train(hero, bag, { action: "upgrade", stat: "strength" }, save);
  step(0);
  step(550);
  assert.equal(hero.hp, 80);
  battle.attack(hero, timers, 600);
  battle.updateHero(hero, timers, 740);
  assert.equal(slime.hp, 9);
  await train(hero, bag, { action: "equip", item: "lunar", wear: true }, save);
  assert.equal(hero.armor, "scale");
  assert.equal(hero.weapon, "lunar");
  for (const now of [1200, 1800]) {
    battle.attack(hero, timers, now);
    battle.updateHero(hero, timers, now + 140);
  }
  assert.equal(slime.hp, 0);
  step(2500);
  await setImmediate();
  assert.equal(tokens.length, 1);
  step(20_000);
  assert.equal(slime.hp, 12);
});

test("Moonstep closes at most two tiles in either direction and confirms one hit", () => {
  for (const dir of [-1, 1]) {
    const { battle, hero, slime, timers } = encounter("263", flat);
    const start = slime.x - dir * 64;
    hero.x = start;
    battle.attack(hero, timers, 0);
    assert.equal(hero.x, start);
    battle.updateHero(hero, timers, 100);
    assert.ok((hero.x - start) * dir > 0 && Math.abs(hero.x - start) < 32);
    battle.attack(hero, timers, 110);
    battle.updateHero(hero, timers, 199);
    assert.equal(hero.x, start + dir * 32);
    assert.equal(slime.hp, SLIME_HP);
    battle.updateHero(hero, timers, 200);
    battle.updateHero(hero, timers, 599);
    assert.equal(hero.impactX, slime.x);
    assert.equal(slime.hp, SLIME_HP - 1);
    assert.equal(hero.swing, dir);
    battle.attack(hero, timers, 600);
    assert.equal(hero.attackId, 2);
    assert.equal(hero.dashFrom, 0);
    assert.equal(hero.impactX, 0);
    battle.updateHero(hero, timers, 740);
    assert.equal(slime.hp, SLIME_HP - 2);
  }
});

function flat(_col: number, row: number) {
  return row < FLOOR / 16 ? "0" : "1";
}

test("Moonstep rejects walls, gaps, low ceilings and targets beyond four tiles", () => {
  for (const row of [22, 23, 24, 0]) {
    const obstacle = row === 24 ? "0" : "3";
    const { battle, hero, slime, timers } = encounter("263", (x, y) =>
      x === 261 && y === row ? obstacle : flat(x, y)
    );
    const start = slime.x - (row ? 56 : 65);
    hero.x = start;
    battle.attack(hero, timers, 0);
    battle.updateHero(hero, timers, 220);
    assert.equal(hero.x, start);
    assert.equal(hero.dashFrom, 0);
    assert.equal(slime.hp, SLIME_HP);
  }
});

test("jumping, falling in battle or losing the target interrupts Moonstep", () => {
  for (const reason of ["jump", "defeat", "gone"]) {
    const { battle, hero, slime, timers } = encounter("263", flat);
    hero.x = slime.x - 50;
    battle.attack(hero, timers, 0);
    battle.updateHero(hero, timers, 100);
    const stopped = hero.x;
    if (reason === "jump") {
      hero.grounded = false;
    }
    if (reason === "defeat") {
      hurt(hero, timers, 110, false, 100);
    }
    if (reason === "gone") {
      slime.hp = 0;
    }
    battle.updateHero(hero, timers, 125);
    hero.grounded = true;
    battle.updateHero(hero, timers, 240);
    assert.equal(hero.x, stopped);
    // The disabled Attack button, travel lock and server cooldown must agree.
    assert.equal(hero.swing, reason === "defeat" ? 0 : 1);
    battle.attack(hero, timers, 599);
    assert.equal(hero.attackId, 1);
    battle.updateHero(hero, timers, 600);
    assert.equal(hero.swing, 0);
    assert.equal(hero.impactX, 0);
    assert.equal(slime.hp, reason === "gone" ? 0 : SLIME_HP);
  }
});

test("a confirmed Moonstep survives an immediate jump or simultaneous defeat", () => {
  for (const defeated of [true, false]) {
    const { battle, hero, slime, timers } = encounter("263", flat);
    hero.x = slime.x + 48;
    battle.attack(hero, timers, 0);
    battle.updateHero(hero, timers, 200);
    if (defeated) {
      hurt(hero, timers, 200, false, 100);
    } else {
      hero.grounded = false;
      hero.y -= 9;
    }
    battle.updateHero(hero, timers, 235);
    assert.equal(hero.impactX, slime.x);
    assert.equal(hero.impactY, slime.y);
    assert.equal(hero.swing, -1);
    assert.equal(hero.dashFrom, slime.x + 48);
    assert.equal(slime.hp, SLIME_HP - 1);
    battle.updateHero(hero, timers, 600);
    assert.equal(hero.impactX, 0);
    assert.equal(hero.swing, 0);
  }
});

test("Moonstep tracks contact with a moving crowned slime on the eastern terrace", () => {
  const { battle, hero, slime, timers, step } = encounter("287");
  const home = slime.x;
  hero.x = home - 48;
  battle.attack(hero, timers, 0);
  for (const now of [50, 100, 150, 200]) {
    step(now);
    battle.updateHero(hero, timers, now);
  }
  assert.ok(slime.x < home);
  assert.equal(hero.impactX, slime.x);
  assert.equal(slime.hp, 11);
  assert.equal(slime.warning, true);
  step(750);
  assert.equal(hero.hp, 68);
});
