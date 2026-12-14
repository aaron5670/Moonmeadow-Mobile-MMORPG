import { z } from "zod";
import { crossing } from "./crossing.ts";
import { DEPTH } from "./hollow.ts";

export const HILL_ROOM = "moonstone_hill_v3";
export const hill = {
  gate: 6456,
  center: 6656,
  guardian: 6732,
  radius: 90,
  ground: 384,
  seats: 8,
  beacon: 6600,
  shelter: 6692,
  width: 13,
} as const;

export function byHillGate(
  hero: { x: number; y: number; grounded: boolean },
  onHill: boolean,
  revision: number
) {
  if (!hero.grounded) {
    return false;
  }
  if (onHill) {
    return hero.y === hill.ground && Math.abs(hero.x - hill.gate) <= 40;
  }
  return (
    revision === crossing.sections &&
    hero.y === DEPTH &&
    Math.abs(hero.x - crossing.lookout) <= 26
  );
}

export const HILL_BELL = "hillBell";
export function atHillBell(hero: { x: number; y: number; grounded: boolean }) {
  return (
    hero.grounded &&
    hero.y === hill.ground &&
    Math.abs(hero.x - hill.center) <= 26
  );
}

export const HILL_LIGHT = "hillLight";
export const HILL_CREDIT = "hillCredit";
export const CHRONICLE = "chronicle";
export const sealRequest = z.union([z.literal("read"), z.uuid()]);
export const sealBook = z.strictObject({
  pending: z.uuid().nullable(),
  seals: z.int().nonnegative(),
  last: z.int().nonnegative(),
});
export type SealBook = z.infer<typeof sealBook>;
export function byBeacon(hero: { x: number; y: number; grounded: boolean }) {
  return (
    hero.grounded &&
    hero.y === hill.ground &&
    Math.abs(hero.x - hill.beacon) <= 20
  );
}
export function sheltered(x: number) {
  return Math.abs(x - hill.shelter) <= hill.width;
}
