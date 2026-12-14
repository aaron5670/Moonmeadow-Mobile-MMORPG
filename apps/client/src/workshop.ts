import type { Inventory, Work } from "@rpg/protocol";
import { BUILDINGS, MATERIALS, recipes } from "@rpg/protocol";
import { equipment, gearNames } from "./gear";

const names = {
  ...gearNames,
  basket: "Gathering basket",
  axe: "Stone axe",
  banner: "Banner",
  fire: "Campfire",
  lantern: "Moon lantern",
};
export const labels = {
  wood: "Wood",
  fiber: "Plant fiber",
  stone: "Stone",
  crystal: "Crystal",
};

export function workshopHud(
  bag: HTMLDialogElement,
  list: HTMLElement,
  send: (work: Work) => boolean,
  signal: AbortSignal
) {
  const stock = bag.querySelector("#stock");
  const make = bag.querySelector("#make");
  const panel = bag.querySelector<HTMLElement>("#recipes");
  const message = bag.querySelector("#work-message");
  const pack = bag.querySelector<HTMLButtonElement>("#pack");
  if (!(stock && make && panel && message && pack)) {
    throw new Error("Missing workshop");
  }
  const gear = bag.querySelector("#gear");
  const sheet = bag.querySelector<HTMLFieldSetElement>("#equipment");
  if (!(sheet && gear)) {
    throw new Error("Missing gear panel");
  }
  let pending: Work | undefined;
  let editable = true;
  let inYard = false;
  let readyAt = 0;
  const submit = (work: Work) => {
    if (pending) {
      return;
    }
    pending = work;
    message.textContent = "Working…";
    if (!send(work)) {
      pending = undefined;
      message.textContent = "No connection.";
    }
  };
  const kit = equipment(sheet, submit, signal);
  const page = (crafting: boolean, showGear = false) => {
    gear.setAttribute("aria-pressed", String(showGear));
    sheet.hidden = !showGear;
    bag.scrollTop = 0;
    stock.setAttribute("aria-pressed", String(!(crafting || showGear)));
    make.setAttribute("aria-pressed", String(crafting));
    list.hidden = crafting || showGear;
    panel.hidden = !crafting;
    message.textContent = "";
  };
  gear.addEventListener("click", () => page(false, true), { signal });
  stock.addEventListener("click", () => page(false), { signal });
  make.addEventListener("click", () => page(true), { signal });
  pack.addEventListener("click", () => submit({ action: "pack" }), { signal });
  signal.addEventListener("abort", () => panel.replaceChildren(), {
    once: true,
  });
  const rows = (["basket", "axe", ...BUILDINGS] as const).map((item, index) => {
    const row = document.createElement("div");
    const icon = document.createElement("span");
    icon.className = "product";
    icon.style.backgroundPositionX = `${-32 * index}px`;
    const info = document.createElement("div");
    const title = document.createElement("strong");
    const cost = document.createElement("small");
    const recipe = recipes[item];
    cost.textContent = MATERIALS.filter((key) => recipe[key])
      .map((key) => `${recipe[key]}× ${labels[key].toLowerCase()}`)
      .join(" · ");
    info.append(title, cost);
    const craft = document.createElement("button");
    craft.type = "button";
    craft.textContent = "Craft";
    craft.setAttribute("aria-label", `Craft ${names[item].toLowerCase()}`);
    craft.addEventListener("click", () => submit({ action: "craft", item }));
    row.append(icon, info, craft);
    const building = BUILDINGS.find((key) => item === key);
    const place = document.createElement("button");
    if (building) {
      place.type = "button";
      place.textContent = "Place here";
      place.setAttribute(
        "aria-label",
        `Place ${names[item].toLowerCase()} here`
      );
      place.addEventListener("click", () =>
        submit({ action: "place", item: building })
      );
      row.append(place);
    } else {
      const bonus = document.createElement("small");
      bonus.textContent =
        item === "basket" ? "Double plant fiber" : "Double wood";
      info.append(bonus);
    }
    panel.append(row);
    return (inventory: Inventory) => {
      const count = inventory[item] ?? 0;
      const equipped = !building && count > 0;
      title.textContent = names[item] + (building ? ` × ${count}` : "");
      craft.textContent = equipped ? "Active" : "Craft";
      craft.disabled =
        equipped ||
        MATERIALS.some((key) => (inventory[key] ?? 0) < (recipe[key] ?? 0));
      place.hidden = !count;
    };
  });
  return {
    page,
    access(home: boolean, owner: boolean) {
      editable = !home || owner;
      inYard = home && owner;
      readyAt = 0;
      panel.inert = false;
      pack.disabled = false;
      make.toggleAttribute("hidden", !editable);
      gear?.toggleAttribute("hidden", home);
      pack.hidden = true;
      page(false);
    },
    sync: kit.sync,
    update(inventory: Inventory) {
      kit.items(inventory);
      for (const update of rows) {
        update(inventory);
      }
    },
    location(value: string | undefined) {
      if (readyAt && performance.now() >= readyAt) {
        readyAt = 0;
        panel.inert = false;
        pack.disabled = false;
      }
      const item = BUILDINGS.find((key) => key === value);
      const hidden = !(editable && item);
      if (pack.hidden !== hidden) {
        pack.hidden = hidden;
      }
      if (item) {
        const label = `Pack up ${names[item].toLowerCase()}`;
        if (pack.textContent !== label) {
          pack.textContent = label;
        }
      }
    },
    reply(error: string) {
      const work = pending;
      pending = undefined;
      message.textContent = error;
      if (!error && work) {
        // The home server shares one cooldown across craft, place and pack.
        if (inYard) {
          readyAt = performance.now() + 260;
          panel.inert = true;
          pack.disabled = true;
        }
        if (work.action === "craft") {
          message.textContent = `${names[work.item]} crafted.`;
        } else if (work.action === "equip" || work.action === "upgrade") {
          kit.cooldown();
          message.textContent =
            work.action === "upgrade" ? "Stat upgraded." : "Equipment updated.";
        } else {
          bag.close();
        }
      }
    },
  };
}
