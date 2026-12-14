import { z } from "zod";
import { roomAt } from "./cottage.ts";
import { inCrossing } from "./crossing.ts";
import { inside } from "./hollow.ts";
import { shopAt } from "./market.ts";
import { inForest } from "./moonfall.ts";

export const SIGNAL = "signal";
export const SIGNAL_MS = 3000;
export const signalKind = z.enum(["help", "coming", "thanks"]);
export const signalIntent = z.enum([...signalKind.options, "mute", "unmute"]);
export type SignalIntent = z.infer<typeof signalIntent>;
export const signalCue = z.strictObject({
  from: z.string().min(1).max(128),
  kind: signalKind,
  until: z.number().nonnegative(),
});

interface Point {
  x: number;
  y: number;
}
export function signalSpace(area: string, player: Point) {
  if (area === "home") {
    return roomAt(player);
  }
  if (area === "hill") {
    return "hill";
  }
  if (inCrossing(player)) {
    return "crossing";
  }
  if (inForest(player)) {
    return "forest";
  }
  if (inside(player)) {
    return "hollow";
  }
  return shopAt(player) ?? "meadow";
}

export function signalNearby(area: string, sender: Point, other: Point) {
  const dx = sender.x - other.x;
  const dy = sender.y - other.y;
  return (
    dx * dx + dy * dy <= 160 * 160 &&
    signalSpace(area, sender) === signalSpace(area, other)
  );
}
