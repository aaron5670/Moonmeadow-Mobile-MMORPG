import { z } from "zod";
import type { Inventory } from "./index.ts";
import { meals, produce } from "./produce.ts";

export const DOOR = "door";
export const HOUSEHOLD = "household";
export const ROOM_Y = 160;
export const roomNames = ["Garden", "Hearth", "Sunroom", "Loft"] as const;
const firstRoom = 192;
const spacing = 320;
export const roomCenter = (room: number) => firstRoom + (room - 1) * spacing;
export const roomNumber = (x: number) =>
  1 + Math.round((x - firstRoom) / spacing);
// The three indoor collision boxes are above the clearing, out of jumping range.
export function roomAt(player: { x: number; y: number }) {
  return player.y <= ROOM_Y ? roomNumber(player.x) : 0;
}
const destination = z.int().min(0).max(3);
export const doorIntent = z.strictObject({
  from: destination,
  to: destination,
});
export type DoorIntent = z.infer<typeof doorIntent>;
export const furnishings = [
  "sofa",
  "bookcase",
  "fern",
  "bed",
  "tea",
  "lampstand",
  "starbloom",
  "starlight",
] as const;
export function unlocked(item: string, bag: Inventory) {
  if (item === "starbloom") {
    return Boolean(bag.lastStar);
  }
  if (item === "starlight") {
    return Boolean(bag.starlight);
  }
  return true;
}
export const walls = ["Cedar", "Lagoon", "Mulberry"] as const;
export const floors = ["Honey oak", "Slate", "Rosewood"] as const;
export const positions = [-80, -44, 36, 68] as const;
export const animals = ["hen", "sheep"] as const;
export const livestock = {
  hen: { food: "carrot", product: "egg", seconds: 12 },
  sheep: { food: "pumpkin", product: "wool", seconds: 20 },
} as const;
export const additions = [
  { name: "Sunroom", cost: "carrot" },
  { name: "Loft", cost: "pumpkin" },
] as const;
export const storable = [
  "wood",
  "fiber",
  "stone",
  "crystal",
  "core",
  "potion",
  ...produce,
  ...meals,
] as const;
export const chest = z.partialRecord(z.enum(storable), z.int().min(1).max(99));
const deadline = z.int().min(0).max(4_294_967_295).nullable();
export const household = z.strictObject({
  chests: z.array(chest).min(1).max(3),
  hen: deadline,
  sheep: deadline,
});
export type Household = z.infer<typeof household>;
const piece = z.enum(["", ...furnishings]);
const style = z.int().min(0).max(2);
export const roomDecor = z.strictObject({
  slots: z.tuple([piece, piece, piece, piece]),
  wall: style,
  floor: style,
});
export const layout = z.array(roomDecor).min(1).max(3);
export type Layout = z.infer<typeof layout>;
const revision = z.int().positive().max(4_294_967_295);
const edit = { room: z.int().min(1).max(3), revision };
export const cottageActions = [
  z.strictObject({
    action: z.literal("care"),
    animal: z.enum(animals),
    task: z.enum(["adopt", "feed", "collect"]),
    revision,
  }),
  z.strictObject({
    action: z.literal("arrange"),
    ...edit,
    slot: z.int().min(0).max(3),
    item: piece,
  }),
  z.strictObject({
    action: z.literal("finish"),
    ...edit,
    surface: z.enum(["wall", "floor"]),
    style,
  }),
  z.strictObject({ action: z.literal("expand"), ...edit }),
  z.strictObject({
    action: z.literal("store"),
    ...edit,
    item: z.enum(storable),
    deposit: z.boolean(),
  }),
] as const;
