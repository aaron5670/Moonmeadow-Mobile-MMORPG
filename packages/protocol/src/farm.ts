import { schema, t } from "@colyseus/schema";
import { z } from "zod";
import { WALK_X } from "./homes.ts";
import { guides, villagers } from "./quests.ts";

export const FARM = "farm";
export const FARMED = "farmed";
export const ROUTE = "route";
export const ROUTED = "routed";
export const gateX = 4376;
export const crops = ["carrot", "pumpkin"] as const;
export const fruit = ["cherry", "peach", "apple", "pear"] as const;
export const produce = [...crops, ...fruit] as const;
export const meals = ["soup", "tart"] as const;
export const furniture = ["bench", "planter"] as const;
export const goodsFromFarm = [...produce, ...meals, ...furniture] as const;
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

const bed = z.enum(["left", "right"]);
export const farmIntent = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("plant"),

    bed,
    crop: z.enum(crops),
  }),
  z.strictObject({ action: z.literal("water"), bed }),
  z.strictObject({ action: z.literal("harvest"), bed }),
  z.strictObject({ action: z.literal("pick") }),
  z.strictObject({
    action: z.literal("decorate"),
    place: z.boolean(),

    item: z.enum(furniture),
  }),
  z.strictObject({ action: z.literal("cook"), item: z.enum(meals) }),
  z.strictObject({ action: z.literal("eat"), item: z.enum(meals) }),
]);
export type FarmIntent = z.infer<typeof farmIntent>;
export const routeIntent = z.enum(["meadow", "hollow", "walk", ...villagers]);
export type Route = z.infer<typeof routeIntent>;
export function destination(route: Route) {
  if (route === "walk") {
    return WALK_X;
  }
  if (route === "meadow") {
    return 4104;
  }
  if (route === "hollow") {
    return gateX;
  }
  return guides[route].x + 16;
}
export function surfaceY(skyline: string, x: number) {
  return (skyline.charCodeAt(Math.floor(x / 16)) - 32) * 16;
}
export const foodSeconds = 120;
