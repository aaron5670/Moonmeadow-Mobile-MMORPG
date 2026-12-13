import type { Appearance, Player, WorldState } from "@rpg/protocol";
import { appearance } from "@rpg/protocol";
import type { Body } from "./physics.ts";

export function defaults(slot: number): Appearance {
  return {
    name: `Scout${slot + 1}`,
    skin: slot % 4,
    hair: slot % 3,
    hairColor: slot % 5,
    outfit: slot % 3,
    fabric: (slot + 1) % 5,
    scarf: slot % 5,
  };
}
const reserved = /^scout\d+$/iu;
export function changeLook(
  player: InstanceType<typeof Player>,
  players: WorldState["players"],
  raw: unknown
) {
  const result = appearance.safeParse(raw);
  if (!result.success) {
    return "Check your name and appearance.";
  }
  const look = result.data;
  const name = look.name.toLowerCase();
  if (reserved.test(name) && name !== player.name.toLowerCase()) {
    return "That name is reserved.";
  }
  for (const other of players.values()) {
    if (other !== player && other.name.toLowerCase() === name) {
      return "That name is already taken.";
    }
  }
  return look;
}

// The atlas uses two idle frames, four walking, four running and two airborne.
export function animate(
  body: Body & { stride: number },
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
