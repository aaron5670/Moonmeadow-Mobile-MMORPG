import type { Appearance } from "@rpg/protocol";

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
