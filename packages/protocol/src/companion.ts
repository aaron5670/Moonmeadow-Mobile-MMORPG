import { HOME_WIDTH } from "./homes.ts";
import { forest, inForest } from "./moonfall.ts";
import type { Terrain } from "./movement.ts";
import { TILE, WORLD_WIDTH } from "./movement.ts";

interface Walker {
  foxRest: boolean;
  foxX: number;
  foxY: number;
  grounded: boolean;
  left: boolean;
  x: number;
  y: number;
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
  player: Walker,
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
