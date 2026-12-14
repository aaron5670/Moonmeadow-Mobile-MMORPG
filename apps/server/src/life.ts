import type { WorldState } from "@rpg/protocol";
import { COLUMNS, DAY_MS, Habitat, TILE } from "@rpg/protocol";
import type { Terrain } from "./terrain.ts";

export function dayTick(now: number) {
  return Math.floor((now % DAY_MS) / 100);
}

// Every home spans a flat, unbroken stretch of grass. Keep shafts clear.
export function habitats(world: WorldState, terrain: Terrain) {
  for (let start = 0; start < COLUMNS; start += 16) {
    let best = 0;
    let length = 0;
    let last = -1;
    let center = 0;
    let floor = 0;
    for (let x = start; x < start + 16; x += 1) {
      let y = 0;
      while (terrain(x, y) === "0") {
        y += 1;
      }
      const tile = terrain(x, y);
      if (tile !== "1" && tile !== "2") {
        length = 0;
        continue;
      }
      length = y === last ? length + 1 : 1;
      last = y;
      if (length > best) {
        best = length;
        center = (x + 1 - length / 2) * TILE;
        floor = y * TILE;
      }
    }
    if (best >= 3) {
      world.habitats.set(
        String(start),
        new Habitat({
          x: center,
          y: floor,
          span: Math.min(56, ((best - 1) * TILE) / 2),
          rabbit: start % 32 === 0,
        })
      );
    }
  }
}
