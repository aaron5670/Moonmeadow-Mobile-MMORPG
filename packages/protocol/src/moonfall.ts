import { z } from "zod";
import { DEPTH } from "./hollow.ts";

export const MOONFALL = "moonfall";
export const TRAIL = "trail";
export const moonIntent = z.enum([
  "feed",
  "salvage",
  "build",
  "play",
  "echo",
  "ring",
  "claim",
  "craft",
]);
export type MoonIntent = z.infer<typeof moonIntent>;
export const discoveries = [
  "bond",
  "timber",
  "built",
  "echo",
  "lastStar",
  "shards",
  "starlight",
] as const;
export const forest = {
  start: 1024,
  end: 2048,
  berries: 1072,
  logs: 1176,
  bridge: 1256,
  falls: 1472,
  ledge: 1584,
  bell: 1736,
  guardian: 1872,
  star: 1976,
};
export const spans = 3;
export const keeperHp = 22;
export const MOON_STATE = "moonState";
export const moonState = z.strictObject({
  phase: z.enum(["quiet", "falling", "battle", "afterglow"]),
  starTime: z.int().nonnegative(),
  keeper: z.int().min(0).max(keeperHp),
  wave: z.enum(["", "jump", "strike"]),
});
export type MoonState = z.infer<typeof moonState>;
export const quietMoon: MoonState = {
  phase: "quiet",
  starTime: 0,
  keeper: 0,
  wave: "",
};
export function inForest(hero: { x: number; y: number }) {
  return hero.y > 119 * 16 && hero.x >= forest.start && hero.x < forest.end;
}
export function beside(hero: { x: number; y: number }, x: number, y = DEPTH) {
  return hero.y === y && Math.abs(hero.x - x) <= 30;
}
export const echoText =
  "A city glimmers upside down in the pool. A voice whispers, “When the last bell rings, we’ll find our way home.”";
