import type { Inventory, Player, Profile, Training } from "@rpg/protocol";
import { maxHealth, points, profile } from "@rpg/protocol";

type Hero = InstanceType<typeof Player>;

export async function train(
  hero: Hero,
  bag: Inventory,
  work: Training,
  save: (next: Profile) => Promise<boolean>
) {
  const { weapon, armor, strength, vitality } = hero;
  const next = profile.parse({ weapon, armor, strength, vitality });
  if (work.action === "upgrade") {
    if (points(hero) <= 0) {
      return "Earn another level first.";
    }
    next[work.stat] += 1;
  } else {
    const error = equip(next, bag, work);
    if (error) {
      return error;
    }
  }
  if (!(await save(next))) {
    return "Session expired.";
  }
  const increase = maxHealth(next) - maxHealth(hero);
  Object.assign(hero, next);
  if (hero.hp) {
    hero.hp += increase;
  }
  return bag;
}

function equip(
  next: Profile,
  bag: Inventory,
  work: Extract<Training, { action: "equip" }>
) {
  const { item, wear } = work;
  if (!bag[item]) {
    return "Craft this item first.";
  }
  const slot =
    item === "thorn" || item === "oak" || item === "lunar" ? "weapon" : "armor";
  if (!wear && next[slot] !== item) {
    return "That item is not equipped.";
  }
  if (item === "thorn" || item === "oak" || item === "lunar") {
    next.weapon = wear ? item : "";
  } else {
    next.armor = wear ? item : "";
  }
  return "";
}
