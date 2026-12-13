import type { Inventory, Player, Work } from "@rpg/protocol";
import {
  damage,
  defense,
  GEAR,
  INGREDIENTS,
  levelOf,
  maxHealth,
  points,
  RELICS,
  recipes,
  threshold,
} from "@rpg/protocol";

export const gearNames = {
  shell: "Gloom shell",
  mantle: "Starwarden mantle",
  thorn: "Bloomthorn",
  oak: "Oak sword",
  lunar: "Moon sword",
  woven: "Woven vest",
  scale: "Scale armor",
};
const bonuses = {
  shell: "Blocks 16 damage",
  mantle: "Blocks 10 damage",
  thorn: "8 base damage",
  oak: "2 base damage",
  lunar: "5 base damage",
  woven: "Blocks 5 damage",
  scale: "Blocks 12 damage",
};
const allGear = [...GEAR, ...RELICS] as const;
type Hero = InstanceType<typeof Player>;

function control(label: string, run: () => void) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = label;
  button.addEventListener("click", run);
  return button;
}
function gearRow(
  item: (typeof allGear)[number],
  index: number,
  submit: (work: Work) => void
) {
  const row = document.createElement("div");
  row.className = "gear-row";
  const icon = document.createElement("span");
  icon.className = "gear-icon";
  icon.style.backgroundPositionX = `${-32 * (index >= 4 ? index + 1 : index)}px`;
  const title = document.createElement("strong");
  title.textContent = gearNames[item];
  const info = document.createElement("div");
  const cost = document.createElement("small");
  const bonus = document.createElement("small");
  bonus.textContent = bonuses[item];
  info.append(title, bonus, cost);
  const product = GEAR.find((key) => item === key);
  const recipe = product ? recipes[product] : {};
  const ingredients = INGREDIENTS.filter((key) => recipe[key]);
  let owned = false;
  let wearing = false;
  const action = control("Craft", () => {
    if (owned) {
      submit({ action: "equip", item, wear: !wearing });
    } else if (product) {
      submit({ action: "craft", item: product });
    }
  });
  row.append(icon, info, action);
  return {
    row,
    update(hero: Hero, bag: Inventory) {
      owned = Boolean(bag[item]);
      row.hidden = !(product || owned);
      wearing = hero.weapon === item || hero.armor === item;
      row.classList.toggle("worn", wearing);
      const available = owned ? "Equip" : "Craft";
      const verb = wearing ? "Remove" : available;
      action.textContent = verb;
      action.setAttribute(
        "aria-label",
        `${verb} ${gearNames[item].toLowerCase()}`
      );
      action.disabled =
        !owned &&
        ingredients.some((key) => (bag[key] ?? 0) < (recipe[key] ?? 0));
      cost.hidden = owned;
      cost.textContent = ingredients
        .map((key) => `${bag[key] ?? 0}/${recipe[key]} ${key}`)
        .join(" · ");
    },
  };
}
export function equipment(
  panel: HTMLFieldSetElement,
  submit: (work: Work) => void,
  signal: AbortSignal
) {
  panel.disabled = false;
  const rank = document.createElement("strong");
  const progress = document.createElement("progress");
  progress.setAttribute("aria-label", "Level progress");
  const stats = document.createElement("div");
  const upgrades = document.createElement("div");
  const strength = control("+1 Strength", () =>
    submit({ action: "upgrade", stat: "strength" })
  );
  const vitality = control("+1 Vitality", () =>
    submit({ action: "upgrade", stat: "vitality" })
  );
  upgrades.className = "upgrades";
  upgrades.append(strength, vitality);
  const choices = document.createElement("small");
  const slots = document.createElement("div");
  slots.className = "slots";
  const rows = allGear.map((item, index) => gearRow(item, index, submit));
  const hint = document.createElement("small");
  hint.textContent =
    "Hunt crowned slimes for Moon cores. Look near X 3608 or 4600.";
  const summary = document.createElement("div");
  const items = document.createElement("div");
  summary.append(rank, progress, stats, upgrades, choices, slots, hint);
  items.append(...rows.map(({ row }) => row));
  panel.append(summary, items);
  let cooldown = 0;
  signal.addEventListener(
    "abort",
    () => {
      clearTimeout(cooldown);
      panel.replaceChildren();
    },
    { once: true }
  );
  let bag: Inventory = {};
  let player: Hero | undefined;
  let last = "";
  function draw(hero: Hero) {
    const level = levelOf(hero.xp);
    const next = threshold(level + 1);
    const free = points(hero);
    rank.textContent = `Level ${level} · ${hero.xp}${level < 10 ? `/${next}` : ""} XP · ${free} pt${free === 1 ? "" : "s"}`;
    progress.max = next - threshold(level);
    progress.value = level === 10 ? progress.max : hero.xp - threshold(level);
    stats.textContent = `${damage(hero)} ATK   ·   ${defense(hero.armor, hero.lining, hero.meal)} DEF   ·   ${maxHealth(hero)} max HP`;
    strength.disabled = free < 1;
    vitality.disabled = free < 1;
    strength.textContent = `Strength ${hero.strength} +`;
    vitality.textContent = `Vitality ${hero.vitality} +`;
    choices.textContent = "+1 damage or +15 HP per point · Permanent";
    const weapon = allGear.find((key) => key === hero.weapon);
    const armor = allGear.find((key) => key === hero.armor);
    slots.textContent = `Weapon · ${weapon ? gearNames[weapon] : "Empty"}\nArmor  · ${armor ? gearNames[armor] : "Empty"}\nMoon cores · ${bag.core ?? 0}`;
    for (const row of rows) {
      row.update(hero, bag);
    }
  }
  return {
    cooldown() {
      panel.disabled = true;
      clearTimeout(cooldown);
      cooldown = window.setTimeout(() => {
        panel.disabled = false;
      }, 275);
    },
    items(value: Inventory) {
      bag = value;
      if (player) {
        draw(player);
      }
    },
    sync(hero: Hero) {
      player = hero;
      const key = `${hero.xp}:${hero.strength}:${hero.vitality}:${hero.weapon}:${hero.armor}:${hero.edge}:${hero.lining}:${hero.meal}`;
      if (last !== key) {
        last = key;
        draw(hero);
      }
    },
  };
}
