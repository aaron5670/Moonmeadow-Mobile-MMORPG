import type { FarmIntent, Inventory, WorldState } from "@rpg/protocol";
import { fruit, growSeconds, lots, Plot, season } from "@rpg/protocol";
import { z } from "zod";
import type { workshopStorage } from "./workshop.ts";

const crop = z.enum(["", "carrot", "pumpkin"]);
const timestamp = z.int().min(0).max(4_294_967_295);
const garden = z.strictObject({
  title: z.string().max(40),
  left: crop,
  right: crop,
  leftAt: timestamp,
  rightAt: timestamp,
  pickAt: timestamp,
  bench: z.boolean(),
  planter: z.boolean(),
});
type Garden = z.infer<typeof garden>;
export const deed = z.object({
  owner: z.uuid(),
  plot: z.int().min(1).max(lots.length),
  revision: z.int().positive(),
  garden,
});
export interface Planting {
  garden: Garden;
  plot: number;
  revision: number;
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
function tend(next: Garden, bag: Inventory, intent: BedAction, now: number) {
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
  next: Garden,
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
function change(next: Garden, bag: Inventory, intent: FarmIntent, now: number) {
  switch (intent.action) {
    case "claim":
      bag.deed = intent.plot;
      return "";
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
export function homesteads(
  store?: Awaited<ReturnType<typeof workshopStorage>>
) {
  const registry = new Map(store?.plots.map((row) => [row.plot, row]));
  const busy = new Set<number>();
  let version = 0;
  function prepare(
    owner: string,
    bag: Inventory,
    intent: FarmIntent,
    name: string
  ) {
    const { plot } = intent;
    const current = registry.get(plot);
    if (intent.action === "claim") {
      if (current) {
        return "Someone owns this plot.";
      }
      if (
        bag.deed ||
        Array.from(registry.values()).some((row) => row.owner === owner)
      ) {
        return "You already have a homestead.";
      }
      return {
        plot,
        owner,
        revision: 0,
        garden: garden.parse({
          title: `${name}’s farm`,
          left: "",
          right: "",
          leftAt: 0,
          rightAt: 0,
          pickAt: 0,
          bench: false,
          planter: false,
        }),
      };
    }
    if (!current || current.owner !== owner || bag.deed !== plot) {
      return "Only the owner can tend this farm.";
    }
    return { ...current, garden: { ...current.garden } };
  }
  return {
    sync(last: number, world: WorldState) {
      if (last === version) {
        return version;
      }
      for (const [number, row] of registry) {
        const key = String(number);
        const existing = world.plots.get(key);
        if (existing) {
          Object.assign(existing, row.garden);
          existing.revision = row.revision;
        } else {
          world.plots.set(
            key,
            new Plot({ ...row.garden, revision: row.revision })
          );
        }
      }
      return version;
    },
    async apply(
      account: { id: string; writer: string },
      current: Inventory,
      intent: FarmIntent,
      name: string,
      now: number
    ): Promise<Inventory | string> {
      const { plot } = intent;
      if (busy.has(plot)) {
        return "This plot is busy.";
      }
      const next = prepare(account.id, current, intent, name);
      if (typeof next === "string") {
        return next;
      }
      const bag = { ...current };
      const error = change(next.garden, bag, intent, now);
      if (error) {
        return error;
      }
      busy.add(plot);
      try {
        if (
          store &&
          !(await store.save(account, current, { bag, planting: next }))
        ) {
          return "Farm save rejected. Reconnect and try again.";
        }
        registry.set(plot, { ...next, revision: next.revision + 1 });
        version += 1;
        return bag;
      } finally {
        busy.delete(plot);
      }
    },
  };
}
