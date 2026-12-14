import { randomUUID } from "node:crypto";
import type { Player, WorldState } from "@rpg/protocol";
import {
  damage as attackPower,
  COLUMNS,
  CONTACT_MS,
  DEPTH,
  defense,
  ELITE_HP,
  FLOOR,
  forest,
  hill,
  inForest,
  inside,
  MELEE_REACH,
  MOONSTEP_MS,
  MOONSTEP_REACH,
  maxHealth,
  ROOMS,
  SLIME_HP,
  Slime,
  TILE,
  WORLD_WIDTH,
} from "@rpg/protocol";
import type { Guardian } from "./guardian.ts";
import { hollow } from "./hollow.ts";
import { Moonfall } from "./moonfall.ts";
import { clearRun } from "./physics.ts";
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
interface Dash {
  distance: number;
  nest: Nest | undefined;
  stage: number;
}

interface Timers {
  dash: Dash | undefined;
  healAt: number;
  hitAt: number;
  immune: number;
  moon: Moonfall;
  nextAttack: number;
  power: number;
  revive: number;
}

export function fighter(moon = new Moonfall()): Timers {
  return {
    moon,
    dash: undefined,
    power: 1,
    nextAttack: 0,
    hitAt: 0,
    healAt: 0,
    revive: 0,
    immune: 0,
  };
}

function nests(world: WorldState, terrain: Terrain) {
  const result: Nest[] = [];
  // The western bank is reserved for Willowbrook and its farms.
  for (let distance = 7; distance < COLUMNS / 2 - 2; distance += 24) {
    const column = COLUMNS / 2 + distance;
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

function target(all: Nest[], hero: Hero, range: number) {
  let best = range;
  let victim: Nest | undefined;
  for (const nest of all) {
    const dx = Math.abs(nest.slime.x - hero.x);
    if (nest.slime.hp && nest.slime.y === hero.y && dx <= best) {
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

export function combat(
  world: WorldState,
  terrain: Terrain,
  guardian?: Guardian
) {
  const all = world.area === "hill" ? [] : nests(world, terrain);
  const dungeon = hollow(world);
  function attack(hero: Hero, timers: Timers, now: number) {
    if (!(hero.hp && hero.grounded) || now < timers.nextAttack) {
      return;
    }
    const victim = target(all, hero, MOONSTEP_REACH);
    const x = aim(world, hero, victim, timers.moon);
    const left = !inside(hero) && (x === undefined ? hero.left : x < hero.x);
    hero.left = left;
    hero.swing = left ? -1 : 1;
    hero.attackId = (hero.attackId + 1) % 65_536;
    hero.impactX = 0;
    hero.impactY = 0;
    hero.dashFrom = 0;
    timers.nextAttack = now + 600;
    timers.power = attackPower(hero);
    timers.hitAt = now + CONTACT_MS;
    timers.dash = undefined;
    if (x === undefined) {
      return;
    }
    const gap = Math.abs(x - hero.x);
    if (
      gap > MELEE_REACH &&
      gap <= MOONSTEP_REACH &&
      clearRun(hero, x, terrain)
    ) {
      hero.dashFrom = hero.x;
      timers.dash = {
        stage: world.stage,
        nest: victim,
        distance: Math.min(2 * TILE, gap - 21),
      };
      timers.hitAt = now + MOONSTEP_MS;
    }
  }
  function bossActive(hero: Hero, timers: Timers, dash: Dash) {
    if (guardian) {
      return world.hillHp > 0;
    }
    return inForest(hero)
      ? timers.moon.view(world.epoch).keeper > 0
      : world.stage === dash.stage;
  }
  function strike(hero: Hero, timers: Timers, now: number) {
    const { dash } = timers;
    if (dash) {
      const alive = dash.nest
        ? dash.nest.slime.hp > 0
        : bossActive(hero, timers, dash);
      if (!(hero.grounded && alive)) {
        // Cancel travel and contact, keeping swing as the cooldown indicator.
        timers.dash = undefined;
        timers.hitAt = 0;
        hero.dashFrom = 0;
        return false;
      }
      // A low pose for 50 ms, 90 ms of travel, then plant before contact.
      const elapsed = now - timers.hitAt + MOONSTEP_MS;
      const progress = Math.min(1, Math.max(0, (elapsed - 50) / 90));
      hero.x = hero.dashFrom + hero.swing * dash.distance * progress;
    }
    if (now < timers.hitAt) {
      return Boolean(dash);
    }
    timers.hitAt = 0;
    timers.dash = undefined;
    if (guardian) {
      guardian.hit(hero, timers.power, now);
    } else if (inForest(hero)) {
      timers.moon.hit(hero, timers.power, world.epoch);
    } else if (inside(hero)) {
      dungeon.hit(hero, timers.power);
    } else {
      strikeSlime(all, hero, dash, now, timers.power);
    }
    return Boolean(dash);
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
    if (now >= timers.nextAttack && hero.swing) {
      cancelAttack(hero, timers);
    }
    if (hero.hp === 0) {
      if (now < timers.revive) {
        return;
      }
      hero.x = world.area === "hill" ? hill.gate : WORLD_WIDTH / 2 + TILE / 2;
      hero.y = FLOOR;
      hero.hp = maxHealth(hero);
      hero.grounded = true;
      hero.foxX = hero.x - 22;
      hero.foxY = hero.y;
      timers.immune = now + 2500;
    }
    return timers.hitAt > 0 && strike(hero, timers, now);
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

export function cancelAttack(hero: Hero, timers: Timers) {
  hero.swing = 0;
  hero.dashFrom = 0;
  hero.impactX = 0;
  hero.impactY = 0;
  timers.hitAt = 0;
  timers.dash = undefined;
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
    hero.hp - Math.max(1, power - defense(hero.armor, hero.lining, hero.meal))
  );
  if (!hero.hp) {
    if (!hero.impactX) {
      cancelAttack(hero, timers);
    }
    timers.revive = now + 3000;
  }
}

function aim(
  world: WorldState,
  hero: Hero,
  victim: Nest | undefined,
  moon: Moonfall
) {
  if (world.area === "hill") {
    return world.hillHp ? hill.guardian : undefined;
  }
  const foe = inside(hero) && hero.y === DEPTH ? ROOMS[world.stage] : undefined;
  const x =
    inForest(hero) && moon.view(world.epoch).keeper
      ? forest.guardian
      : (foe?.x ?? victim?.slime.x);
  return x;
}

function strikeSlime(
  all: Nest[],
  hero: Hero,
  dash: Dash | undefined,
  now: number,
  power: number
) {
  const victim = target(all, hero, MELEE_REACH);
  if (
    victim &&
    (!dash || victim === dash.nest) &&
    hero.grounded &&
    (victim.slime.x - hero.x) * hero.swing >= 0
  ) {
    hero.impactX = victim.slime.x;
    hero.impactY = victim.slime.y;
    hit(victim, now, power);
  }
}
