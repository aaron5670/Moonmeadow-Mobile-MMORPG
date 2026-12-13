import type { Direction, Player } from "@rpg/protocol";
import { ROWS, TILE, WORLD_WIDTH } from "@rpg/protocol";

import type { Terrain } from "./terrain.ts";
export interface Body {
  player: InstanceType<typeof Player>;
  vy: number;
}
const HALF_WIDTH = 6;
const HEIGHT = 17;
const GRAVITY = 600;
const SPEED = 72;

export function jump(body: Body) {
  if (body.player.grounded) {
    body.player.grounded = false;
    body.vy = -212;
  }
}

function solid(id: string | undefined) {
  return id !== undefined && id !== "0" && id !== "c" && id !== "9";
}

function horizontal(
  body: Body,
  axis: Direction,
  dt: number,
  terrain: Terrain,
  width: number
) {
  const { player } = body;
  const x = Math.max(10, Math.min(width - 10, player.x + axis * SPEED * dt));
  const col = Math.floor((x + axis * HALF_WIDTH) / TILE);
  for (
    let row = Math.floor((player.y - HEIGHT) / TILE);
    row < Math.ceil(player.y / TILE);
    row += 1
  ) {
    if (solid(terrain(col, row))) {
      return (axis === 1 ? col : col + 1) * TILE - axis * HALF_WIDTH;
    }
  }
  return x;
}

function vertical(body: Body, dt: number, terrain: Terrain) {
  const { player } = body;
  // Limit falling speed so a 10 ms substep never crosses a full tile.
  body.vy = Math.min(body.vy + GRAVITY * dt, 360);
  const down = body.vy >= 0;
  const next = player.y + body.vy * dt;
  const row = Math.floor((down ? next : next - HEIGHT) / TILE);
  player.grounded = false;
  for (
    let col = Math.floor((player.x - HALF_WIDTH) / TILE);
    col < Math.ceil((player.x + HALF_WIDTH) / TILE);
    col += 1
  ) {
    const id = terrain(col, row);
    const landing = down && player.y <= row * TILE && id === "9";
    if (solid(id) || landing || row >= ROWS || row < 0) {
      body.vy = 0;
      player.grounded = down;
      return down ? row * TILE : (row + 1) * TILE + HEIGHT;
    }
  }
  return next;
}

export function advance(
  body: Body,
  axis: Direction,
  elapsedMs: number,
  terrain: Terrain,
  width: number = WORLD_WIDTH
) {
  for (
    let remaining = Math.min(100, elapsedMs);
    remaining > 0;
    remaining -= 10
  ) {
    const dt = Math.min(10, remaining) / 1000;
    if (axis !== 0) {
      body.player.x = horizontal(body, axis, dt, terrain, width);
    }
    body.player.y = vertical(body, dt, terrain);
  }
}

// Terrain is immutable for a room. Check every column swept by the standing
// body once, including the final stretch between the landing and the foe.
export function clearRun(
  player: Body["player"],
  targetX: number,
  terrain: Terrain
) {
  const left = Math.min(player.x, targetX) - HALF_WIDTH;
  const right = Math.max(player.x, targetX) + HALF_WIDTH;
  if (left < 0 || right > WORLD_WIDTH) {
    return false;
  }
  const floor = player.y / TILE;
  for (
    let col = Math.floor(left / TILE);
    col < Math.ceil(right / TILE);
    col += 1
  ) {
    const support = terrain(col, floor);
    if (!solid(support) && support !== "9") {
      return false;
    }
    for (
      let row = Math.floor((player.y - HEIGHT) / TILE);
      row < floor;
      row += 1
    ) {
      if (solid(terrain(col, row))) {
        return false;
      }
    }
  }
  return true;
}
