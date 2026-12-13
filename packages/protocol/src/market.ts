import { z } from "zod";
import { DEPTH } from "./hollow.ts";
import type { Inventory } from "./index.ts";
import { produce } from "./produce.ts";
import type { Villager } from "./quests.ts";
import { villagers } from "./quests.ts";
export const TRADE = "trade";
export const TRADED = "traded";
export const extras = [
  "gold",
  "potion",
  "edge",
  "lining",
  ...villagers,
] as const;
const wares = [
  "wood",
  "fiber",
  "stone",
  "crystal",
  "potion",
  ...produce,
] as const;
export const shops = {
  mira: {
    x: 2560,
    title: "Moon Market",
    gift: "fiber",
    stock: ["fiber", "wood", "stone", "crystal"],
  },
  bram: {
    x: 5120,
    title: "Ember Forge",
    gift: "stone",
    stock: ["stone", "wood"],
  },
  elara: {
    x: 5632,
    title: "Dew Apothecary",
    gift: "fiber",
    stock: ["potion", "fiber", "crystal"],
  },
} as const;
export function shopAt(hero: { x: number; y: number }) {
  if (hero.y <= DEPTH - 112) {
    return;
  }
  return villagers.find((id) => Math.abs(hero.x - shops[id].x) <= 80);
}
export const tradeIntent = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("enter"), id: z.enum(villagers) }),
  z.strictObject({ action: z.literal("leave") }),
  z.strictObject({ action: z.literal("buy"), item: z.enum(wares) }),
  z.strictObject({ action: z.literal("sell"), item: z.enum(wares) }),
  z.strictObject({
    action: z.literal("forge"),
    item: z.enum(["edge", "lining"]),
  }),
  z.strictObject({ action: z.literal("gift") }),
  z.strictObject({ action: z.literal("drink") }),
]);
export type Trade = z.infer<typeof tradeIntent>;
export type Goods = (typeof wares)[number];
export const resale = {
  egg: 5,
  wool: 9,
  carrot: 2,
  pumpkin: 5,
  cherry: 4,
  peach: 4,
  apple: 4,
  pear: 4,
  fiber: 3,
  wood: 5,
  stone: 6,
  crystal: 10,
  potion: 2,
};
export const potionHp = 55;
export function price(
  item: Goods | "edge" | "lining",
  id: Villager,
  bag: Inventory
) {
  const discount = (bag[id] ?? 0) >= 3 ? 1 : 0;
  if (item === "edge" || item === "lining") {
    return 12 * ((bag[item] ?? 0) + 1) - discount;
  }
  return resale[item] + 2 - discount;
}
