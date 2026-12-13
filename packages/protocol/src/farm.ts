import { schema, t } from "@colyseus/schema";
import { z } from "zod";
import { guides, villagers } from "./quests.ts";

export const FARM = "farm";
export const FARMED = "farmed";
export const ROUTE = "route";
export const ROUTED = "routed";
export const gateX = 4376;
export const lots = [
  214, 199, 184, 156, 141, 126, 111, 96, 81, 66, 40, 25, 10,
] as const;
export const crops = ["carrot", "pumpkin"] as const;
export const fruit = ["cherry", "peach", "apple", "pear"] as const;
export const produce = [...crops, ...fruit] as const;
export const meals = ["soup", "tart"] as const;
export const furniture = ["bench", "planter"] as const;
export const goodsFromFarm = [
  ...produce,
  ...meals,
  ...furniture,
  "deed",
] as const;
export const growSeconds = { carrot: 8, pumpkin: 18 };
export const seasons = [
  { name: "Spring", fruit: "cherry" },
  { name: "Summer", fruit: "peach" },
  { name: "Autumn", fruit: "apple" },
  { name: "Winter", fruit: "pear" },
] as const;
export function season(now: number) {
  return seasons[Math.floor(now / 2400) % 4] ?? seasons[0];
}
export const Plot = schema(
  {
    title: t.string(),
    revision: t.uint32(),
    left: t.string(),
    right: t.string(),
    leftAt: t.uint32(),
    rightAt: t.uint32(),
    pickAt: t.uint32(),
    bench: t.boolean(),
    planter: t.boolean(),
  },
  "Plot"
);
export type Garden = InstanceType<typeof Plot>;
const lot = z.int().min(1).max(lots.length);
const bed = z.enum(["left", "right"]);
export const farmIntent = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("claim"), plot: lot }),
  z.strictObject({
    action: z.literal("plant"),
    plot: lot,
    bed,
    crop: z.enum(crops),
  }),
  z.strictObject({ action: z.literal("water"), plot: lot, bed }),
  z.strictObject({ action: z.literal("harvest"), plot: lot, bed }),
  z.strictObject({ action: z.literal("pick"), plot: lot }),
  z.strictObject({
    action: z.literal("decorate"),
    place: z.boolean(),
    plot: lot,
    item: z.enum(furniture),
  }),
  z.strictObject({ action: z.literal("cook"), plot: lot, item: z.enum(meals) }),
  z.strictObject({ action: z.literal("eat"), plot: lot, item: z.enum(meals) }),
]);
export type FarmIntent = z.infer<typeof farmIntent>;
export const routeIntent = z.union([
  z.enum(["meadow", "hollow", ...villagers]),
  lot,
]);
export type Route = z.infer<typeof routeIntent>;
export function destination(route: Route) {
  if (typeof route === "number") {
    return (lots[route - 1] ?? 0) * 16 + 8;
  }
  if (route === "meadow") {
    return 4104;
  }
  if (route === "hollow") {
    return gateX;
  }
  return guides[route].x + 16;
}
export function plotAt(x: number) {
  return lots.findIndex((column) => Math.abs(x - (column * 16 + 8)) < 104) + 1;
}
export function surfaceY(skyline: string, x: number) {
  return (skyline.charCodeAt(Math.floor(x / 16)) - 32) * 16;
}
export const foodSeconds = 120;
