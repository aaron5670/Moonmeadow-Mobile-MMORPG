import type { Direction, Player } from "@rpg/protocol";
import {
  HALF_WIDTH,
  HEIGHT,
  INPUT_TIMEOUT_MS,
  jump,
  movement,
  solid,
  TILE,
  WORLD_WIDTH,
} from "@rpg/protocol";

import type { Terrain } from "./terrain.ts";
export interface Body {
  player: InstanceType<typeof Player>;
  vy: number;
}

export function acceptMove(
  body: Body & { axis: Direction; expires: number },
  raw: unknown,
  now: number
) {
  const input = movement.safeParse(raw);
  if (!input.success) {
    return false;
  }
  body.expires = now + INPUT_TIMEOUT_MS;
  const command = input.data;
  if (typeof command === "number") {
    body.axis = command;
    return false;
  }
  body.axis = command.axis;
  body.player.moveId = command.seq;
  if (command.jump && body.player.grounded) {
    jump(body);
    return true;
  }
  return false;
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
