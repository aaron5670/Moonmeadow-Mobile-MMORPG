import type { FarmIntent, Inventory, Work } from "@rpg/protocol";
import { BUILDINGS, fruit, growSeconds, season, TILE } from "@rpg/protocol";
import { z } from "zod";
import { cottage, customize, starter } from "./cottage.ts";
import { workshopChange } from "./workshop.ts";

const crop = z.enum(["", "carrot", "pumpkin"]);
const timestamp = z.int().min(0).max(4_294_967_295);
export const garden = z.strictObject({
  cottage: cottage.default(starter),
  title: z.string().max(40),
  left: crop,
  right: crop,
  leftAt: timestamp,
  rightAt: timestamp,
  pickAt: timestamp,
  bench: z.boolean(),
  planter: z.boolean(),
  buildings: z.record(
    z.string().regex(/^(?:[0-9]|[1-5][0-9]|6[0-3])$/u),
    z.enum(BUILDINGS)
  ),
});
export type GardenData = z.infer<typeof garden>;
export function newGarden(name: string): GardenData {
  return {
    title: `${name}’s farm`,
    left: "",
    right: "",
    leftAt: 0,
    rightAt: 0,
    pickAt: 0,
    bench: false,
    planter: false,
    buildings: {},
    cottage: starter(),
  };
}
function use(bag: Inventory, item: keyof Inventory) {
  const count = bag[item] ?? 0;
  if (!count) {
    return false;
  }
  if (count === 1) {
    delete bag[item];
  } else {
    bag[item] = count - 1;
  }
  return true;
}
type BedAction = Extract<FarmIntent, { bed: string }>;
function tend(
  next: GardenData,
  bag: Inventory,
  intent: BedAction,
  now: number
) {
  const { bed } = intent;
  const planted = next[bed];
  const key = bed === "left" ? "leftAt" : "rightAt";
  const ready = next[key];
  if (intent.action === "plant") {
    if (planted) {
      return "This bed is occupied.";
    }
    next[bed] = intent.crop;
    return "";
  }
  if (!planted) {
    return "Plant seeds first.";
  }
  if (intent.action === "water") {
    if (ready) {
      return "Already watered.";
    }
    next[key] = now + growSeconds[planted];
    return "";
  }
  if (!ready || now < ready) {
    return "This crop is not ripe.";
  }
  bag[planted] = (bag[planted] ?? 0) + 2;
  next[bed] = "";
  next[key] = 0;
  return "";
}
function decorate(
  next: GardenData,
  bag: Inventory,
  { item, place }: Extract<FarmIntent, { action: "decorate" }>
) {
  if (next[item] === place) {
    return "Furniture already updated.";
  }
  if (next[item]) {
    bag[item] = 1;
  } else if (!use(bag, item)) {
    const material = item === "bench" ? "wood" : "fiber";
    if (!use(bag, material)) {
      return `Gather 1 ${material} first.`;
    }
  }
  next[item] = place;
  return "";
}
function cook(bag: Inventory, item: "soup" | "tart") {
  if (item === "soup") {
    if (!use(bag, "carrot")) {
      return "Harvest a carrot first.";
    }
  } else {
    const fresh = fruit.find((key) => bag[key]);
    if (!(fresh && use(bag, "pumpkin"))) {
      return "You need a pumpkin and one fruit.";
    }
    use(bag, fresh);
  }
  bag[item] = (bag[item] ?? 0) + 1;
  return "";
}
function change(
  next: GardenData,
  bag: Inventory,
  intent: FarmIntent,
  now: number
) {
  if ("revision" in intent) {
    next.cottage = structuredClone(next.cottage);
    return customize(next.cottage, bag, intent, now);
  }
  switch (intent.action) {
    case "pick": {
      if (now < next.pickAt) {
        return "Fruit is still growing.";
      }
      const key = season(now).fruit;
      bag[key] = (bag[key] ?? 0) + 1;
      next.pickAt = now + 60;
      return "";
    }
    case "decorate":
      return decorate(next, bag, intent);
    case "cook":
      return cook(bag, intent.item);
    case "eat":
      return use(bag, intent.item) ? "" : "Cook that meal first.";
    default:
      return tend(next, bag, intent, now);
  }
}

export function cultivate(
  current: GardenData,
  inventory: Inventory,
  intent: FarmIntent,
  now: number
) {
  const next = { ...current };
  const bag = { ...inventory };
  const error = change(next, bag, intent, now);
  return error || { garden: next, bag };
}
export function furnish(
  current: GardenData,
  inventory: Inventory,
  intent: Extract<Work, { action: "place" | "pack" | "craft" }>,
  x: number,
  owner: string
) {
  const column = Math.floor(x / TILE);
  if (intent.action === "place" && column >= 24 && column <= 41) {
    return "Keep the cottage, garden and gate clear.";
  }
  const item = current.buildings[column];
  const result = workshopChange(
    intent,
    inventory,
    column,
    owner,
    item ? { node: column, owner, item } : undefined
  );
  if (typeof result === "string") {
    return result;
  }
  const buildings = { ...current.buildings };
  if (result.placed) {
    buildings[column] = result.placed.item;
  }
  if (result.removed !== undefined) {
    delete buildings[column];
  }
  return { garden: { ...current, buildings }, bag: result.bag };
}
