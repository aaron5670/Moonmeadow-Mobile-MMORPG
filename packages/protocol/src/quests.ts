import { z } from "zod";
import { DEPTH, ENTRY } from "./hollow.ts";
import type { Inventory } from "./index.ts";

export const QUEST = "quest";
export const JOURNAL = "journal";
export const villagers = ["mira", "bram", "elara"] as const;
export type Villager = (typeof villagers)[number];
export const guides = {
  mira: { name: "Mira", x: 4072, y: 384, xp: 15 },
  bram: { name: "Bram", x: 4136, y: 384, xp: 25 },
  elara: { name: "Elara", x: ENTRY + 28, y: DEPTH, xp: 60 },
};
export const landmarks = { west: 4040, east: 4168 };
export const questIntent = z.strictObject({
  id: z.enum(villagers),
  action: z.enum(["accept", "claim"]),
});
export type QuestIntent = z.infer<typeof questIntent>;
const phase = z.enum(["available", "active", "done"]);
export const journal = z.strictObject({
  mira: phase,
  bram: phase,
  elara: phase,
  west: z.boolean(),
  east: z.boolean(),
});
export type Journal = z.infer<typeof journal>;
export interface JournalUpdate {
  book: Journal;
  earned?: Villager;
  error?: string;
}
export function blankJournal(): Journal {
  return {
    mira: "available",
    bram: "available",
    elara: "available",
    west: false,
    east: false,
  };
}
export function nearby(
  hero: { x: number; y: number; hp: number; grounded: boolean },
  id: Villager
) {
  const guide = guides[id];
  return (
    hero.hp > 0 &&
    hero.grounded &&
    hero.y === guide.y &&
    Math.abs(hero.x - guide.x) <= 38
  );
}
export function fulfilled(book: Journal, id: Villager, bag: Inventory) {
  if (id === "mira") {
    return book.west && book.east;
  }
  return Boolean(bag[id === "bram" ? "shell" : "thorn"]);
}
