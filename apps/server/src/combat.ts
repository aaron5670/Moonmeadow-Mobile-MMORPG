import { randomUUID } from "node:crypto";
import type { Player, WorldState } from "@rpg/protocol";
import {
  damage as attackPower,
  COLUMNS,
  defense,
  ELITE_HP,
  FLOOR,
  inside,
  maxHealth,
  SLIME_HP,
  Slime,
  TILE,
  WORLD_WIDTH,
} from "@rpg/protocol";
import { hollow } from "./hollow.ts";
import type { Terrain } from "./terrain.ts";

type Hero = InstanceType<typeof Player>;
interface Nest {
  home: number;
  max: number;
  min: number;
  pending: boolean;
  ready: number;
  returnAt: number;
  slime: InstanceType<typeof Slime>;
  strike: number;
  token: string;
}
export function fighter() {
  return { power: 1, nextAttack: 0, hitAt: 0, healAt: 0, revive: 0, immune: 0 };
}
type Timers = ReturnType<typeof fighter>;

function nests(world: WorldState, terrain: Terrain) {
  const result: Nest[] = [];
  for (const side of [-1, 1]) {
    for (let distance = 7; distance < COLUMNS / 2 - 2; distance += 24) {
      const column = COLUMNS / 2 + side * distance;
      let row = 0;
      while (terrain(column, row) === "0") {
        row += 1;
      }
      const grass = (x: number) =>
        terrain(x, row) === "1" || terrain(x, row) === "2";
      if (!grass(column)) {
        continue;
      }
      let left = column;
      let right = column;
      while (left > column - 5 && grass(left - 1)) {
        left -= 1;
      }
      while (right < column + 5 && grass(right + 1)) {
        right += 1;
      }
      const home = (column + 0.5) * TILE;
      const elite = (distance - 7) % 72 === 24;
      const slime = new Slime({
        elite,
        x: home,
        y: row * TILE,
        hp: elite ? ELITE_HP : SLIME_HP,
        warning: false,
        drop: false,
      });
      world.slimes.set(String(column), slime);
      result.push({
        slime,
        home,
        min: (left + 0.5) * TILE,
        max: (right + 0.5) * TILE,
        strike: 0,
        ready: 0,
        returnAt: 0,
        token: "",
        pending: false,
      });
    }
  }
  return result;
}

function nearest(world: WorldState, nest: Nest, range: number) {
  let closest: Hero | undefined;
  let best = range;
  for (const hero of world.players.values()) {
    const dx = Math.abs(hero.x - nest.slime.x);
    if (hero.hp && hero.y === nest.slime.y && hero.grounded && dx <= best) {
      closest = hero;
      best = dx;
    }
  }
  return closest;
}

function target(all: Nest[], hero: Hero) {
  let best = 33;
  let victim: Nest | undefined;
  for (const nest of all) {
    const dx = Math.abs(nest.slime.x - hero.x);
    if (nest.slime.hp && nest.slime.y === hero.y && dx < best) {
      best = dx;
      victim = nest;
    }
  }
  return victim;
}

function hit(nest: Nest, now: number, power: number) {
  const { slime } = nest;
  slime.hp = Math.max(0, slime.hp - power);
  if (slime.hp === 0) {
    slime.warning = false;
    slime.drop = true;
    nest.token = randomUUID();
    nest.ready = now + 550;
    nest.returnAt = now + 18_000;
  }
}

function chase(nest: Nest, hero: Hero | undefined, now: number, dt: number) {
  const { slime } = nest;
  const dx = (hero?.x ?? nest.home) - slime.x;
  const step = Math.min(dt, 100) * 0.032;
  if (hero && Math.abs(dx) <= 18) {
    // Separate overlapping sprites on landing without crossing the attack arc.
    if (Math.abs(dx) < 14) {
      const offset = dx > 0 ? -14 : 14;
      slime.x = Math.min(nest.max, Math.max(nest.min, hero.x + offset));
    }
    slime.warning = true;
    nest.strike = now + 550;
    return;
  }
  slime.x = Math.min(
    nest.max,
    Math.max(nest.min, slime.x + Math.max(-step, Math.min(step, dx)))
  );
}

export function combat(world: WorldState, terrain: Terrain) {
  const all = nests(world, terrain);
  const dungeon = hollow(world);
  function attack(hero: Hero, timers: Timers, now: number) {
    if (!(hero.hp && hero.grounded) || now < timers.nextAttack) {
      return;
    }
    const victim = target(all, hero);
    const left =
      !inside(hero) && (victim ? victim.slime.x < hero.x : hero.left);
    hero.left = left;
    hero.swing = left ? -1 : 1;
    timers.nextAttack = now + 600;
    timers.power = attackPower(hero);
    timers.hitAt = now + 140;
  }
  function heal(hero: Hero, timers: Timers, now: number) {
    if (!hero.hp || hero.hp === maxHealth(hero) || now < timers.healAt) {
      return;
    }
    hero.hp = Math.min(maxHealth(hero), hero.hp + 40);
    timers.healAt = now + 8000;
    hero.healWait = 8;
  }
  function updateHero(hero: Hero, timers: Timers, now: number) {
    hero.healWait = Math.max(0, Math.ceil((timers.healAt - now) / 1000));
    if (hero.hp === 0) {
      if (now < timers.revive) {
        return;
      }
      hero.x = WORLD_WIDTH / 2 + TILE / 2;
      hero.y = FLOOR;
      hero.hp = maxHealth(hero);
      hero.grounded = true;
      hero.foxX = hero.x - 22;
      hero.foxY = hero.y;
      timers.immune = now + 2500;
    }
    if (timers.hitAt > 0 && now >= timers.hitAt) {
      timers.hitAt = 0;
      dungeon.hit(hero, timers.power);
      const victim = target(all, hero);
      if (
        victim &&
        hero.grounded &&
        (victim.slime.x - hero.x) * hero.swing >= 0
      ) {
        hit(victim, now, timers.power);
      }
    }
    if (now >= timers.nextAttack) {
      hero.swing = 0;
    }
  }
  function recover(
    nest: Nest,
    now: number,
    collect: (hero: Hero, token: string, elite: boolean) => Promise<boolean>
  ) {
    const { slime } = nest;
    if (now >= nest.returnAt) {
      slime.hp = slime.elite ? ELITE_HP : SLIME_HP;
      slime.drop = false;
      slime.x = nest.home;
      return;
    }
    if (!slime.drop) {
      return;
    }
    const hero = nearest(world, nest, 32);
    if (!hero) {
      return;
    }
    nest.pending = true;
    collect(hero, nest.token, slime.elite)
      .then((ok) => {
        if (ok) {
          slime.drop = false;
        }
      })
      .finally(() => {
        nest.pending = false;
        nest.ready = now + 1000;
      });
  }
  function step(
    now: number,
    dt: number,
    damage: (hero: Hero, elite: boolean) => void,
    collect: (hero: Hero, token: string, elite: boolean) => Promise<boolean>
  ) {
    for (const nest of all) {
      const { slime } = nest;
      if (nest.pending || now < nest.ready) {
        continue;
      }
      if (!slime.hp) {
        recover(nest, now, collect);
        continue;
      }
      const hero = nearest(world, nest, 80);
      if (!slime.warning) {
        chase(nest, hero, now, dt);
      } else if (now >= nest.strike) {
        slime.warning = false;
        nest.ready = now + 950;
        if (hero && Math.abs(hero.x - slime.x) <= 22) {
          damage(hero, slime.elite);
        }
      }
    }
  }
  return { attack, heal, updateHero, step, dungeon };
}

export function hurt(
  hero: Hero,
  timers: Timers,
  now: number,
  elite = false,
  power = elite ? 32 : 20
) {
  if (!hero.hp || now < timers.immune) {
    return;
  }
  timers.immune = now + 900;
  hero.hp = Math.max(
    0,
    hero.hp - Math.max(1, power - defense(hero.armor, hero.lining))
  );
  if (!hero.hp) {
    hero.swing = 0;
    timers.hitAt = 0;
    timers.revive = now + 3000;
  }
}
