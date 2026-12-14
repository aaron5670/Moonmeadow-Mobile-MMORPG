import { z } from "zod";
import { DEPTH } from "./hollow.ts";
import { TILE } from "./movement.ts";

export const CROSSING = "crossing";
export const crossing = {
  start: 176 * TILE,
  end: 208 * TILE,
  trees: [2904, 2952, 3000, 3048],
  site: 3128,
  lookout: 3272,
  sections: 3,
} as const;
export const crossingIntent = z.strictObject({
  revision: z.int().min(0).lt(crossing.sections),
  requestId: z.uuid(),
});
export type CrossingIntent = z.infer<typeof crossingIntent>;
export function inCrossing(hero: { x: number; y: number }) {
  return (
    hero.y > 119 * TILE && hero.x >= crossing.start && hero.x < crossing.end
  );
}
export function atWorksite(hero: { x: number; y: number; grounded: boolean }) {
  return (
    hero.grounded && hero.y === DEPTH && Math.abs(hero.x - crossing.site) <= 30
  );
}
export function limitCrossing(x: number, revision: number) {
  return revision < crossing.sections ? Math.min(x, crossing.site + 16) : x;
}
