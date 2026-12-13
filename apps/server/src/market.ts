import type { Inventory, Player, Trade, Villager } from "@rpg/protocol";
import {
  DEPTH,
  maxHealth,
  nearby,
  potionHp,
  price,
  produce,
  resale,
  shopAt,
  shops,
} from "@rpg/protocol";
import type { Body } from "./physics.ts";
import type { Point } from "./storage.ts";

type Hero = InstanceType<typeof Player>;
type Deal = Exclude<Trade, { action: "enter" | "leave" }>;

function spend(bag: Inventory, item: keyof Inventory, count = 1) {
  const left = (bag[item] ?? 0) - count;
  if (left < 0) {
    return false;
  }
  if (left) {
    bag[item] = left;
  } else {
    delete bag[item];
  }
  return true;
}
function gift(id: Villager, bag: Inventory) {
  const { gift: material } = shops[id];
  if ((bag[id] ?? 0) >= 3) {
    return "Already close friends.";
  }
  if (!spend(bag, material)) {
    return `Bring one ${material}.`;
  }
  bag[id] = (bag[id] ?? 0) + 1;
  return bag;
}
function validate(
  hero: Hero,
  bag: Inventory,
  id: Villager,
  deal: Exclude<Deal, { action: "drink" | "gift" }>
) {
  const shop = shops[id];
  const { item } = deal;
  if (deal.action === "forge") {
    if (id !== "bram") {
      return "Visit Bram.";
    }
    if (!(deal.item === "edge" ? hero.weapon : hero.armor)) {
      return "Equip the matching gear first.";
    }
    if ((bag[item] ?? 0) >= 3) {
      return "Fully upgraded.";
    }
  } else if (
    deal.action === "sell" &&
    id !== "bram" &&
    produce.some((key) => key === item)
  ) {
    return "";
  } else if (!shop.stock.some((key) => key === item)) {
    return "Not stocked here.";
  }
  return "";
}
export function exchange(
  hero: Hero,
  current: Inventory,
  deal: Deal
): Inventory | string {
  const bag = { ...current };
  if (!hero.hp) {
    return "Wait until you recover.";
  }
  if (deal.action === "drink") {
    if (hero.hp >= maxHealth(hero)) {
      return "Already at full health.";
    }
    return spend(bag, "potion") ? bag : "No potions left.";
  }
  const id = shopAt(hero);
  if (!(id && hero.grounded)) {
    return "Visit the shop first.";
  }
  if (deal.action === "gift") {
    return gift(id, bag);
  }
  const error = validate(hero, bag, id, deal);
  if (error) {
    return error;
  }
  const { item } = deal;
  if (deal.action === "sell") {
    if (!spend(bag, deal.item)) {
      return "Nothing to sell.";
    }
    bag.gold = (bag.gold ?? 0) + resale[deal.item];
  } else {
    if (!spend(bag, "gold", price(item, id, bag))) {
      return "Not enough gold.";
    }
    bag[item] = (bag[item] ?? 0) + 1;
  }
  return bag;
}
export function applyPurchase(hero: Hero, bag: Inventory, deal: Deal) {
  hero.edge = bag.edge ?? 0;
  hero.lining = bag.lining ?? 0;
  if (deal.action === "drink" && hero.hp) {
    hero.hp = Math.min(maxHealth(hero), hero.hp + potionHp);
  }
}
export function doorway(
  body: Body & { outside: Point | undefined; axis: number },
  intent: Extract<Trade, { action: "enter" | "leave" }>
) {
  const hero = body.player;
  if (!(hero.grounded && hero.hp) || hero.swing) {
    return "Stand still on the ground.";
  }
  if (intent.action === "enter") {
    if (!nearby(hero, intent.id)) {
      return "Walk closer to the villager.";
    }
    body.outside = { x: hero.x, y: hero.y };
    hero.x = shops[intent.id].x - 28;
    hero.y = DEPTH;
  } else {
    if (!(body.outside && shopAt(hero))) {
      return "Already outside.";
    }
    Object.assign(hero, body.outside);
    body.outside = undefined;
  }
  hero.foxX = hero.x - 16;
  hero.foxY = hero.y;
  body.axis = 0;
  body.vy = 0;
  return "";
}
