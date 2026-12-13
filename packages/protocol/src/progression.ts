import { z } from "zod";
import { RELICS } from "./hollow.ts";

export const GEAR = ["oak", "lunar", "woven", "scale"] as const;
export const INGREDIENTS = [
  "wood",
  "fiber",
  "stone",
  "crystal",
  "core",
] as const;
export const profile = z.strictObject({
  weapon: z.enum(["", "oak", "lunar", "thorn"]),
  armor: z.enum(["", "woven", "scale", "shell", "mantle"]),
  strength: z.int().min(0).max(9),
  vitality: z.int().min(0).max(9),
});
export type Profile = z.infer<typeof profile>;
export const starter: Profile = {
  weapon: "",
  armor: "",
  strength: 0,
  vitality: 0,
};
export const trainIntent = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("equip"),
    item: z.enum([...GEAR, ...RELICS]),
    wear: z.boolean(),
  }),
  z.strictObject({
    action: z.literal("upgrade"),
    stat: z.enum(["strength", "vitality"]),
  }),
]);
export type Training = z.infer<typeof trainIntent>;

export function threshold(level: number) {
  return 5 * level * (level - 1);
}
export function levelOf(xp: number) {
  return Math.min(10, Math.floor((1 + Math.sqrt(1 + 0.8 * xp)) / 2));
}
export function points(hero: {
  xp: number;
  strength: number;
  vitality: number;
}) {
  return levelOf(hero.xp) - 1 - hero.strength - hero.vitality;
}
export function maxHealth(hero: { vitality: number }) {
  return 100 + 15 * hero.vitality;
}
export function damage(hero: {
  weapon: string;
  strength: number;
  edge?: number;
  meal?: string;
}) {
  const bonus =
    (hero.weapon ? (hero.edge ?? 0) : 0) + (hero.meal === "soup" ? 2 : 0);
  if (hero.weapon === "thorn") {
    return 8 + hero.strength + bonus;
  }
  const basic = hero.weapon === "oak" ? 2 : 1;
  const base = hero.weapon === "lunar" ? 5 : basic;
  return base + hero.strength + bonus;
}
export function defense(armor: string, lining = 0, meal = "") {
  const food = meal === "tart" ? 4 : 0;
  const bonus = lining * 2 + food;
  if (armor === "mantle") {
    return 10 + bonus;
  }
  if (armor === "shell") {
    return 16 + bonus;
  }
  if (armor === "scale") {
    return 12 + bonus;
  }
  return armor === "woven" ? 5 + bonus : food;
}
export const ELITE_HP = 12;
export const ELITE_XP = 30;
