import assert from "node:assert/strict";
import { test } from "node:test";
import { setImmediate } from "node:timers/promises";
import { FLOOR, MAX_HP, Player, SLIME_HP, World } from "@rpg/protocol";
import { combat, fighter, hurt } from "../src/combat.ts";
import { colliders, generate } from "../src/terrain.ts";

function encounter() {
  const world = new World();
  const battle = combat(world, colliders(generate("maanweide-1").tiles));
  const slime = world.slimes.get("263");
  assert.ok(slime);
  const hero = new Player();
  Object.assign(hero, {
    x: slime.x - 16,
    y: slime.y,
    grounded: true,
    weapon:"", armor:"", strength:0,vitality:0,hp: MAX_HP,
    xp: 10,
  });
  world.players.set("scout", hero);
  const timers = fighter();
  const tokens: string[] = [];
  function step(now: number) {
    battle.step(
      now,
      50,
      (player) => hurt(player, timers, now),
      async (player, token) => {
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
  assert.equal(hero.hp, MAX_HP);
  hero.grounded = true;
  step(1500);
  step(2050);
  hurt(hero, timers, 2051);
  assert.equal(hero.hp, 80);
  battle.heal(hero, timers, 2052);
  assert.equal(hero.hp, MAX_HP);
  hurt(hero, timers, 3052);
  battle.heal(hero, timers, 3053);
  assert.equal(hero.hp, 80);
  battle.heal(hero, timers, 10_052);
  assert.equal(hero.hp, MAX_HP);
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
  assert.equal(hero.hp, MAX_HP);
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
