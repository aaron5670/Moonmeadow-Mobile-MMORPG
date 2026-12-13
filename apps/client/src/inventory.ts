import type { Inventory, Material, Work } from "@rpg/protocol";
import { MATERIALS } from "@rpg/protocol";

import { labels, workshopHud } from "./workshop";

function icon(index: number) {
  const sprite = document.createElement("span");
  sprite.className = "material-icon";
  sprite.style.backgroundPositionX = `${-32 * index}px`;
  sprite.setAttribute("aria-hidden", "true");
  return sprite;
}

export function inventoryHud(
  gather: (node: number, drop: string | null) => void,
  onHarvest: () => void,
  work: (intent: Work) => boolean,
  signal: AbortSignal
) {
  const bar = document.querySelector("#hotbar");
  const button = document.querySelector<HTMLButtonElement>("#gather");
  const bag = document.querySelector<HTMLDialogElement>("#inventory");
  const openButton = document.querySelector("#bag");
  const list = bag?.querySelector("ul");
  if (!(bar && button && bag && list && openButton)) {
    throw new Error("Missing inventory controls");
  }
  const workshop = workshopHud(bag, list, work, signal);
  const options = { signal };
  const open = (item?: Material) => {
    if (document.querySelector("dialog[open]")) {
      return;
    }
    workshop.page(false);
    bag.showModal();
    if (item) {
      list.querySelector<HTMLElement>(`[data-item=${item}]`)?.focus();
    }
  };
  openButton.addEventListener("click", () => open(), options);
  bag
    .querySelector("button")
    ?.addEventListener("click", () => bag.close(), options);
  signal.addEventListener(
    "abort",
    () => {
      bag.close();
      bar.replaceChildren();
      list.replaceChildren();
    },
    { once: true }
  );
  const slots = MATERIALS.map((item, index) => {
    const slot = document.createElement("button");
    slot.type = "button";
    slot.addEventListener("click", () => open(item), options);
    const count = document.createElement("span");
    slot.append(icon(index), count);
    bar.append(slot);

    const row = document.createElement("li");
    row.setAttribute("data-item", item);
    row.tabIndex = -1;
    const total = document.createElement("span");
    row.append(icon(index), labels[item], total);
    list.append(row);
    return { item, slot, count, total };
  });
  let target:
    | { node: number; drop: string | null; material: Material }
    | undefined;
  const interact = () => {
    if (target) {
      gather(target.node, target.drop);
    }
  };
  button.addEventListener("click", interact, options);
  window.addEventListener(
    "keydown",
    (event) => {
      if (event.repeat || document.querySelector("dialog[open]")) {
        return;
      }
      if (event.code === "KeyE" && target) {
        event.preventDefault();
        interact();
      } else if (event.code === "KeyI") {
        open();
      } else if (event.code.startsWith("Digit")) {
        const item = MATERIALS[Number(event.code.slice(5)) - 1];
        if (item) {
          open(item);
        }
      }
    },
    options
  );

  return {
    access(home: boolean, owner: boolean) {
      bag.close();
      workshop.access(home, owner);
    },
    reply: workshop.reply,
    sync: workshop.sync,
    location: workshop.location,
    items(inventory: Inventory) {
      workshop.update(inventory);
      for (const { item, slot, count, total } of slots) {
        const quantity = inventory[item] ?? 0;
        slot.setAttribute("aria-label", `${labels[item]}, ${quantity}`);
        slot.setAttribute("data-empty", String(quantity === 0));
        const text = quantity > 999 ? "999+" : String(quantity);
        count.textContent = text;
        total.textContent = String(quantity);
      }
    },
    target(next: typeof target) {
      if (next?.node === target?.node && next?.drop === target?.drop) {
        return;
      }
      if (next?.drop && target?.node === next.node && !target.drop) {
        onHarvest();
      }
      target = next;
      button.hidden = !next;
      if (next) {
        button.textContent = `${next.drop ? "Pick up" : "Gather"} ${labels[next.material].toLowerCase()}`;
        button.title = "E";
      }
    },
  };
}
