import { ROOM_Y, roomCenter, roomNumber } from "./cottage.ts";
import type { Direction } from "./index.ts";

export const TILE = 16;
export const FLOOR = 24 * TILE;
export const COLUMNS = 512;
export const ROWS = 128;
export const WORLD_WIDTH = COLUMNS * TILE;

export const STEP_MS = 1000 / 30;
export const INPUT_TIMEOUT_MS = 400;
export type Terrain = (column: number, row: number) => string | undefined;
interface Body {
  player: { x: number; y: number; grounded: boolean };
  vy: number;
}
export function indoorGround(column: number, row: number) {
  const center = roomCenter(roomNumber(column * TILE));
  return row >= ROOM_Y / TILE || Math.abs(column * TILE + 8 - center) > 112
    ? "1"
    : "0";
}

export const HALF_WIDTH = 6;
export const HEIGHT = 17;
const GRAVITY = 600;
export const WALK_SPEED = 72;

export function jump(body: Body) {
  if (body.player.grounded) {
    body.player.grounded = false;
    body.vy = -212;
  }
}

export function solid(id: string | undefined) {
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
  const x = Math.max(
    10,
    Math.min(width - 10, player.x + axis * WALK_SPEED * dt)
  );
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
  player.grounded = false;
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

// The atlas uses two idle frames, four walking, four running and two airborne.
export function animateMovement(
  body: Body & { stride: number; player: { frame: number; left: boolean } },
  previousX: number,
  time: number
) {
  const { player } = body;
  const distance = player.x - previousX;
  if (distance !== 0) {
    player.left = distance < 0;
  }
  if (!player.grounded) {
    player.frame = body.vy < 0 ? 10 : 11;
    body.stride = 0;
  } else if (distance === 0) {
    body.stride = 0;
    player.frame = Math.floor(time / 560) % 2;
  } else {
    body.stride += Math.abs(distance);
    player.frame =
      body.stride < 24
        ? 2 + Math.floor(body.stride / 6)
        : 6 + (Math.floor((body.stride - 24) / 5) % 4);
  }
}
