import type { Player, WorldState } from "@rpg/protocol";
import {
  atGate,
  COLUMNS,
  crossing,
  DEPTH,
  ENTRY,
  FLOOR,
  forest,
  inside,
  MELEE_REACH,
  ROOMS,
  radius,
  shops,
  TILE,
  WORLD_WIDTH,
} from "@rpg/protocol";
import type { Body } from "./physics.ts";

type Hero = InstanceType<typeof Player>;

// The deepest generated tunnel stops at row 118. Leave row 119 intact.
export function carve(level: { tiles: string; props: string }) {
  const tiles = level.tiles.split("");
  const props = level.props.split("");
  for (const x of crossing.trees) {
    props[(DEPTH / TILE) * COLUMNS + Math.floor(x / TILE)] = "T";
  }
  for (let row = 120; row < DEPTH / TILE; row += 1) {
    tiles.fill(
      "c",
      row * COLUMNS + forest.start / TILE,
      row * COLUMNS + forest.end / TILE
    );
    if (row === DEPTH / TILE - 2) {
      const shelf = row * COLUMNS + forest.ledge / TILE;
      tiles.fill("9", shelf - 2, shelf + 2);
    }
    tiles.fill(
      "c",
      row * COLUMNS + crossing.start / TILE,
      row * COLUMNS + crossing.end / TILE
    );
    const start = row * COLUMNS + 240;
    tiles.fill("c", start, start + 32);
    for (const shop of Object.values(shops)) {
      const center = row * COLUMNS + shop.x / TILE;
      tiles.fill("c", center - 5, center + 5);
    }
  }
  return { ...level, tiles: tiles.join(""), props: props.join("") };
}

export function travel(body: Body) {
  const hero = body.player;
  const enter = atGate(hero);
  if (!(enter || (inside(hero) && (hero.x <= ENTRY + 24 || hero.x >= 4310)))) {
    return;
  }
  hero.x = enter ? ENTRY : WORLD_WIDTH / 2 + TILE / 2;
  hero.y = enter ? DEPTH : FLOOR;
  hero.foxX = hero.x - 16;
  hero.foxY = hero.y;
  body.vy = 0;
}

export function barrier(hero: Hero, state: WorldState) {
  const foe = ROOMS[state.stage];
  if (foe && inside(hero)) {
    hero.x = Math.min(hero.x, foe.x - 20);
  }
}

export function hollow(state: WorldState) {
  let ready = 0;
  let strike = 0;
  let turn = 0;
  let vacant = 0;
  function stage(index: number) {
    state.stage = index;
    state.foeHp = ROOMS[index]?.hp ?? 0;
    state.tell = "";
    state.aim = 0;
    ready = 0;
    turn = 0;
  }
  stage(0);
  state.pulse = 0;
  function hit(hero: Hero, power: number) {
    const foe = ROOMS[state.stage];
    if (
      !(foe && hero.hp && hero.grounded) ||
      hero.y !== DEPTH ||
      hero.swing !== 1 ||
      Math.abs(hero.x - foe.x) > MELEE_REACH
    ) {
      return;
    }
    hero.impactX = foe.x;
    hero.impactY = DEPTH;
    state.foeHp = Math.max(0, state.foeHp - power);
    if (!state.foeHp) {
      stage(state.stage + 1);
    }
  }
  function prepare(x: number, target: Hero, now: number) {
    const boss = state.stage === 2;
    const roots = state.stage === 0 || (boss && turn % 2 === 1);
    state.tell = roots ? "roots" : "quake";
    state.aim = roots ? target.x : x;
    strike = now + (boss && state.foeHp <= 9 ? 800 : 1100);
    turn += 1;
  }
  function impact(damage: (hero: Hero, power: number) => void, now: number) {
    const roots = state.tell === "roots";
    const power = [14, 22, 34][state.stage] ?? 0;
    for (const hero of state.players.values()) {
      if (!inside(hero) || Math.abs(hero.x - state.aim) > radius(state.tell)) {
        continue;
      }
      if (roots || hero.grounded) {
        damage(hero, power);
      }
    }
    state.pulse = (state.pulse + 1) % 65_536;
    state.tell = "";
    ready = now + (state.stage === 2 && state.foeHp <= 9 ? 1100 : 1750);
  }
  function idle(now: number) {
    if (!vacant) {
      vacant = now + 30_000;
    }
    if (now >= vacant) {
      stage(0);
      vacant = now + 30_000;
    }
    state.tell = "";
  }
  function step(now: number, damage: (hero: Hero, power: number) => void) {
    const target = front(state);

    if (!target) {
      idle(now);
      return;
    }
    vacant = 0;
    const foe = ROOMS[state.stage];
    if (!foe || now < ready) {
      return;
    }
    if (state.tell) {
      if (state.tell === "quake" && now >= strike - 450) {
        state.tell = "jump";
      }
      if (now >= strike) {
        impact(damage, now);
      }
    } else if (foe.x - target.x <= 65) {
      prepare(foe.x, target, now);
    }
  }
  return { hit, step };
}

function front(state: WorldState) {
  let target: Hero | undefined;
  for (const hero of state.players.values()) {
    if (hero.hp && inside(hero) && (!target || hero.x > target.x)) {
      target = hero;
    }
  }
  return target;
}
