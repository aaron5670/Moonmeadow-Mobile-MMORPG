import type { Player, WorldState } from "@rpg/protocol";
import {
  COLUMNS,
  DAY_MS,
  forest,
  Habitat,
  HOME_WIDTH,
  inForest,
  TILE,
  WORLD_WIDTH,
} from "@rpg/protocol";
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

function open(terrain: Terrain, x: number, y: number) {
  const tile = terrain(Math.floor(x / TILE), Math.floor((y - 6) / TILE));
  return tile === "0" || tile === "c" || tile === "9";
}

function supported(terrain: Terrain, x: number, y: number) {
  const tile = terrain(Math.floor(x / TILE), Math.floor(y / TILE));
  return tile !== undefined && tile !== "0" && tile !== "c";
}
export function followFox(
  player: InstanceType<typeof Player>,
  terrain: Terrain,
  dt: number,
  previousX: number,
  width: number = WORLD_WIDTH,
  bond = 0
) {
  const guide =
    bond === 2 &&
    inForest(player) &&
    player.x > forest.falls - 35 &&
    player.x < forest.ledge;
  const side = player.left && !guide ? 1 : -1;
  // The garden beds sit just outside the path on either side of the owner.
  const gap = width === HOME_WIDTH ? 13 : 22;
  let target = guide
    ? Math.min(forest.ledge, player.x + 32)
    : player.x + side * gap;
  if (
    !open(terrain, target, player.y) ||
    (player.grounded && !supported(terrain, target, player.y))
  ) {
    target = player.x - side * gap;
  }
  if (
    !open(terrain, target, player.y) ||
    (player.grounded && !supported(terrain, target, player.y))
  ) {
    target = player.x;
  }
  target = Math.max(9, Math.min(width - 9, target));
  const step = Math.min(100, dt) * 0.105;
  const x = player.foxX + Math.max(-step, Math.min(step, target - player.foxX));
  const y =
    player.foxY +
    Math.max(-step * 2, Math.min(step * 2, player.y - player.foxY));
  const floating = !open(terrain, x, y) || Math.abs(y - player.y) > 42;
  player.foxX = floating ? target : x;
  player.foxY = floating ? player.y : y;
  player.foxRest =
    previousX === player.x &&
    player.grounded &&
    target === player.foxX &&
    player.foxY === player.y;
}
