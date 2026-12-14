import type {
  FarmIntent,
  Inventory,
  Player,
  Slime,
  Trade,
  WorldState,
} from "@rpg/protocol";
import {
  inside,
  lampOn,
  MATERIALS,
  nearLamp,
  ROOMS,
  shopAt,
} from "@rpg/protocol";
import type Phaser from "phaser";
import { audioMixer } from "./audio";

type Hero = InstanceType<typeof Player>;
type Enemy = InstanceType<typeof Slime>;
type Play = ReturnType<typeof audioMixer>["play"];
const farmSounds = {
  care: "pickup",
  arrange: "craft",
  finish: "craft",
  store: "chime",
  expand: "craft",
  plant: "gather",
  water: "water",
  pick: "pickup",
  harvest: "pickup",
  cook: "craft",
  eat: "heal",
  decorate: "craft",
} as const;
const tradeSounds = {
  enter: "chime",
  leave: "chime",
  buy: "coin",
  sell: "coin",
  forge: "craft",
  gift: "pickup",
} as const;

// Colyseus mutates each schema in place. Retain just the edges we can hear.
function snapshot(world: WorldState, hero: Hero) {
  const { happy, hp, attackId, xp } = hero;
  const { lights, stage, foeHp, tell } = world;
  return {
    happy,
    hp,
    attackId,
    xp,
    lights,
    stage,
    foeHp,
    tell,
    hollow: inside(hero),
  };
}
type Previous = ReturnType<typeof snapshot>;

function personal(play: Play, before: Previous, hero: Hero) {
  if (hero.swing && hero.attackId !== before.attackId) {
    const swingRate = hero.weapon ? 1 : 0.86;
    play("swing", hero.dashFrom ? 1.28 : swingRate);
  }
  if (hero.hp !== before.hp) {
    play(hero.hp < before.hp ? "hurt" : "heal");
  }
  if (hero.happy && !before.happy) {
    play("pet");
  }
  if (hero.xp > before.xp) {
    play("reward");
  }
}

function dungeon(play: Play, before: Previous, world: WorldState, hero: Hero) {
  if (before.hollow !== inside(hero)) {
    play("travel");
    return;
  }
  if (!before.hollow) {
    return;
  }
  const foe = ROOMS[before.stage];
  if (
    foe &&
    Math.abs(foe.x - hero.x) < 100 &&
    (world.stage > before.stage || world.foeHp < before.foeHp)
  ) {
    play("hit");
  }
  if (
    world.tell &&
    world.tell !== before.tell &&
    Math.abs(world.aim - hero.x) < 70
  ) {
    play("warn", world.tell === "jump" ? 1.25 : 1);
  }
}

export function gameAudio(scene: Phaser.Scene, signal: AbortSignal) {
  const { play, location } = audioMixer(scene, signal);
  const enemies = new WeakMap<Enemy, { hp: number; warning: boolean }>();
  let previous: Previous | undefined;
  let bag: Inventory | undefined;
  let distance = 0;
  let below = false;

  let lastX = Number.NaN;
  let grounded = false;
  function footsteps(
    x: number,
    pose: Pick<Hero, "grounded" | "frame">,
    hp: number
  ) {
    const travel = Math.abs(x - lastX);
    const landed = !grounded && pose.grounded;
    const jumped = grounded && pose.frame === 10;
    ({ grounded } = pose);
    lastX = hp ? x : Number.NaN;
    if (!(hp && Number.isFinite(travel)) || travel > 24) {
      distance = 0;
      return;
    }
    if (landed || !grounded) {
      distance = 0;
      if (landed) {
        play("land");
      } else if (jumped) {
        play("jump");
      }
      return;
    }
    distance += travel;
    if (distance >= 20) {
      distance %= 20;
      play("step", 0.91 + Math.random() * 0.18);
    }
  }

  function enemy(slime: Enemy, hero: Hero) {
    const dx = slime.x - hero.x;
    if (Math.abs(dx) > 80 || Math.abs(slime.y - hero.y) > 32) {
      enemies.delete(slime);
      return;
    }
    const last = enemies.get(slime);
    if (!(last && previous)) {
      enemies.set(slime, { hp: slime.hp, warning: slime.warning });
      return;
    }
    if (slime.hp < last.hp) {
      play("hit", slime.elite ? 0.84 : 1, dx / 160);
    }
    if (slime.warning && !last.warning && Math.abs(dx) < 36) {
      play("warn", 1, dx / 160);
    }
    last.hp = slime.hp;
    last.warning = slime.warning;
  }

  function sync(world: WorldState, hero: Hero) {
    // Separate thresholds keep a jump at the mouth of a shaft from changing tracks.
    below = !shopAt(hero) && hero.y > (below ? 480 : 512);
    location(below ? "music-hollow" : "music-meadow");
    if (previous) {
      personal(play, previous, hero);
      dungeon(play, previous, world, hero);
      const lamp = nearLamp(hero);
      if (
        lamp &&
        lampOn(previous.lights, lamp) !== lampOn(world.lights, lamp)
      ) {
        play("chime");
      }
    }
    for (const slime of world.slimes.values()) {
      enemy(slime, hero);
    }
    previous = snapshot(world, hero);
  }

  return {
    sync,
    footsteps,
    play,
    farm(action: FarmIntent["action"]) {
      play(farmSounds[action]);
    },
    trade(action: Trade["action"]) {
      if (action !== "drink") {
        play(tradeSounds[action]);
      }
    },
    items(next: Inventory) {
      const last = bag;
      if (
        last &&
        last.gold === next.gold &&
        MATERIALS.some((key) => (next[key] ?? 0) > (last[key] ?? 0))
      ) {
        play("pickup");
      }
      bag = next;
    },
    reset() {
      previous = undefined;
      lastX = Number.NaN;
      bag = undefined;
      distance = 0;
      below = false;
      location(undefined);
    },
  };
}
