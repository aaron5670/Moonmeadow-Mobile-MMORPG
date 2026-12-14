import { z } from "zod";
import { atGate, DEPTH, ROOMS } from "./hollow.ts";
import type { Inventory } from "./index.ts";
import { FLOOR } from "./movement.ts";

export const QUEST = "quest";
export const BELL_REPLY = "bell-reply";
const bellNote = z.enum(["wave", "moon", "star"]);
export type BellNote = z.infer<typeof bellNote>;
export const bellPattern = ["star", "wave", "moon"] as const;
export const JOURNAL = "journal";
export const villagers = ["mira", "bram", "elara"] as const;
export type Villager = (typeof villagers)[number];
export const guides = {
  mira: { name: "Mira", x: 3800, xp: 15 },
  bram: { name: "Bram", x: 3896, xp: 25 },
  elara: { name: "Elara", x: 3704, xp: 60 },
};
export const landmarks = { west: 4040, east: 4168 };
export const POND_X = 4136;
export function atPond(hero: { x: number; y: number; hp: number }) {
  return hero.hp > 0 && hero.y === FLOOR && Math.abs(hero.x - POND_X) <= 40;
}
export function atReflection(hero: {
  x: number;
  y: number;
  hp: number;
  grounded: boolean;
}) {
  return (
    hero.hp > 0 &&
    hero.grounded &&
    hero.y === FLOOR &&
    Math.abs(hero.x - landmarks.east) <= 22
  );
}
const lumiChoice = z.enum(["food", "wait", "reflection"]);
export type LumiChoice = z.infer<typeof lumiChoice>;
export function sproutSite(
  hero: { x: number; y: number; hp: number; grounded: boolean },
  stage: number
) {
  if (!(hero.hp > 0 && hero.grounded)) {
    return;
  }
  if (atGate(hero)) {
    return "pollen";
  }
  return stage === ROOMS.length &&
    hero.y === DEPTH &&
    Math.abs(hero.x - ROOMS[2].x) <= 32
    ? "roots"
    : undefined;
}
const beds = z.enum(["garden", "window"]);
const chapterSchema = z.strictObject({
  version: z.literal(1),
  lumi: lumiChoice.optional(),
  sprout: beds.or(z.literal("carried")).optional(),
  bell: z.literal(true).optional(),
  shore: z.enum(["aftermath", "traces"]).optional(),
  landmark: z.literal("tower").optional(),
  origin: z.enum(["jump", "inspect", "done"]),
  paused: z.boolean(),
});
export type Chapter = z.infer<typeof chapterSchema>;
export function hasThreeClues(chapter: Chapter | undefined) {
  return Boolean(
    chapter?.landmark &&
      chapter.bell &&
      (chapter.sprout === "garden" || chapter.sprout === "window")
  );
}
export const questIntent = z.union([
  z.strictObject({ id: z.literal("shore"), action: z.literal("combine") }),
  z.strictObject({
    id: z.literal("sprout"),
    action: beds.or(z.literal("examine")),
  }),
  z.strictObject({
    id: z.literal("bell"),
    notes: z.tuple([bellNote, bellNote, bellNote]),
  }),
  z.strictObject({
    id: z.literal("reflection"),
    action: z.enum(["pine", "tower", "arch"]),
  }),
  z.strictObject({ id: z.literal("lumi"), action: lumiChoice }),
  z.strictObject({
    id: z.literal("origin"),
    action: z.enum(["start", "skip", "resume", "inspect", "replay"]),
  }),
  z.strictObject({
    id: z.enum(villagers),
    action: z.enum(["accept", "claim"]),
  }),
]);
export type QuestIntent = z.infer<typeof questIntent>;
const phase = z.enum(["available", "active", "done"]);
export const journal = z.strictObject({
  chapter: chapterSchema.optional(),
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
export function firstJournal(): Journal {
  return {
    ...blankJournal(),
    chapter: { version: 1, origin: "jump", paused: false },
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
    hero.y <= 480 &&
    Math.abs(hero.x - guide.x) <= 38
  );
}
export function fulfilled(book: Journal, id: Villager, bag: Inventory) {
  if (id === "mira") {
    return book.west && book.east;
  }
  return Boolean(bag[id === "bram" ? "shell" : "thorn"]);
}
