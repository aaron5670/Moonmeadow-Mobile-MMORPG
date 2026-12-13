import type { FarmIntent, Household, Inventory, Layout } from "@rpg/protocol";
import {
  additions,
  animals,
  floors,
  furnishings,
  livestock,
  positions,
  roomNames,
  storable,
  unlocked,
  walls,
} from "@rpg/protocol";
import { floorKeys, wallKeys } from "./cottage";
import {
  action,
  countdown,
  display,
  part,
  picture,
  row,
} from "./panel-elements";

type Send = (intent: FarmIntent) => void;
export function animalPanel(
  data: Household,
  bag: Inventory,
  revision: number,
  now: number,
  send: Send
) {
  const panel = part("section", "");
  for (const animal of animals) {
    const { food, product, seconds } = livestock[animal];
    const at = data[animal];
    const line = row(
      animal,
      display(animal),
      `1 ${food} → 1 ${product} · ${seconds}s`
    );
    const care = { action: "care", animal, revision } as const;
    if (at === null) {
      line.append(
        action(`Adopt ${animal}`, () => send({ ...care, task: "adopt" }))
      );
    } else if (!at) {
      line.append(
        action(
          `Feed ${food}`,
          () => send({ ...care, task: "feed" }),
          !bag[food]
        )
      );
    } else if (at > now) {
      line.append(countdown(at));
    } else {
      line.append(
        action(`Collect ${product}`, () => send({ ...care, task: "collect" }))
      );
    }
    panel.append(line);
  }
  panel.append(
    part(
      "p",
      "Grow feed in the garden. Each meal yields one item, even while you’re away."
    )
  );
  return panel;
}
type Tab = "Rooms" | "Furniture" | "Finishes" | "Chest";
interface Selection {
  slot: number;
  tab: Tab;
}
interface Context {
  bag: Inventory;
  data: Household | undefined;
  door: (to: number) => void;
  render: () => void;
  revision: number;
  room: number;
  rooms: Layout;
  selection: Selection;
  send: Send;
}
function tabs<T extends string>(
  keys: readonly T[],
  current: T | undefined,
  choose: (key: T, index: number) => void
) {
  const group = part("div", "");
  group.className = "farm-tabs";
  for (const [index, key] of keys.entries()) {
    const button = action(key, () => choose(key, index));
    button.setAttribute("aria-pressed", String(key === current));
    group.append(button);
  }
  return group;
}
function roomList(
  panel: HTMLElement,
  { room, rooms, revision, door, send, bag, data }: Context
) {
  for (const [index, name] of roomNames.entries()) {
    if (index > rooms.length) {
      break;
    }
    const here = index === room;
    const line = row(
      index ? "cottage" : "sprout",
      name,
      here ? "You are here" : ""
    );
    if (!here) {
      line.append(
        action(index ? `Go to ${name}` : "Leave cottage", () => door(index))
      );
    }
    panel.append(line);
  }
  const addition = additions[rooms.length - 1];
  if (!(data && addition)) {
    return;
  }
  const { name, cost } = addition;
  const count = bag[cost] ?? 0;
  const line = row(cost, `Add ${name}`, `2 ${cost}s · You have ${count}`);
  line.append(
    action(
      `Build ${name}`,
      () => send({ action: "expand", room, revision }),
      count < 2
    )
  );
  panel.append(line);
}
function storage(
  panel: HTMLElement,
  { data, room, revision, send, bag }: Context
) {
  const chest = data?.chests[room - 1];
  if (!chest) {
    return;
  }
  panel.append(
    part(
      "small",
      "Only you can open this chest. Move one item at a time, up to 99 per stack."
    )
  );
  const keys = storable.filter((item) => bag[item] || chest[item]);
  if (!keys.length) {
    panel.append(
      part("p", "Bring materials, potions, meals or produce to store here.")
    );
  }
  for (const item of keys) {
    const line = part("div", "");
    line.className = "farm-line";
    const title = part("strong", display(item));
    title.append(
      part("small", `Bag ×${bag[item] ?? 0} · Chest ×${chest[item] ?? 0}`)
    );
    line.append(title);
    for (const deposit of [true, false]) {
      const label = deposit ? "Store" : "Take";
      const disabled = deposit
        ? !bag[item] || chest[item] === 99
        : !chest[item];
      const button = action(
        label,
        () => send({ action: "store", item, deposit, room, revision }),
        disabled
      );
      button.setAttribute("aria-label", `${label} ${item}`);
      line.append(button);
    }
    panel.append(line);
  }
}
function arrange(
  panel: HTMLElement,
  { selection, room, revision, render, send, bag }: Context,
  decor: Layout[number]
) {
  panel.append(
    part(
      "small",
      "Select a spot from left to right, then choose a piece. You can redecorate for free."
    )
  );
  const spots = part("div", "");
  spots.className = "spots";
  const { slot } = selection;
  for (const [index, item] of decor.slots.entries()) {
    const button = action(String(index + 1), () => {
      selection.slot = index;
      render();
    });
    button.setAttribute("aria-pressed", String(slot === index));
    button.setAttribute("aria-label", `Spot ${index + 1} · ${item || "empty"}`);
    if (item) {
      button.prepend(picture(item));
    }
    spots.append(button);
  }
  const palette = part("div", "");
  palette.className = "pieces";
  const selected = decor.slots[slot];
  const set = (item: Layout[number]["slots"][number]) =>
    send({ action: "arrange", room, revision, slot, item });
  for (const item of furnishings) {
    if (!unlocked(item, bag)) {
      continue;
    }
    const button = action(
      item === "tea" ? "Tea table" : display(item),
      () => set(item),
      selected === item
    );
    button.prepend(picture(item));
    palette.append(button);
  }
  panel.append(
    spots,
    palette,
    action("Clear spot", () => set(""), !selected)
  );
}
function preview(decor: Layout[number], selected?: number) {
  const container = part("div", "");
  container.className = "room-preview";
  container.setAttribute("aria-hidden", "true");
  container.append(
    picture(wallKeys[decor.wall] ?? "cedar"),
    picture(floorKeys[decor.floor] ?? "planks")
  );
  for (const [index, x] of positions.entries()) {
    const item = decor.slots[index];
    const spot = part("span", "");
    spot.style.left = `${50 + x / 2.4}%`;
    if (selected === index) {
      spot.className = "selected";
    }
    if (item) {
      spot.append(picture(item));
    }
    container.append(spot);
  }
  const coffer = part("span", "");
  coffer.style.left = "90%";
  coffer.append(picture("coffer"));
  container.append(coffer);
  return container;
}
export function cottagePanel(context: Context) {
  const { selection, room, rooms, revision, send, data, render } = context;
  const panel = part("section", "");
  const decor = rooms[room - 1];
  if (!decor) {
    return panel;
  }
  if (!data) {
    panel.append(part("small", "Only the owner can make changes here."));
    roomList(panel, context);
    return panel;
  }
  panel.append(
    tabs<Tab>(
      ["Rooms", "Furniture", "Finishes", "Chest"],
      selection.tab,
      (key) => {
        selection.tab = key;
        render();
      }
    )
  );
  switch (selection.tab) {
    case "Rooms":
      roomList(panel, context);
      break;
    case "Chest":
      storage(panel, context);
      break;
    case "Furniture":
      panel.append(preview(decor, selection.slot));
      arrange(panel, context, decor);
      break;
    case "Finishes":
      panel.append(preview(decor));
      for (const surface of ["wall", "floor"] as const) {
        const choices = surface === "wall" ? walls : floors;
        panel.append(
          part("h2", display(surface)),
          tabs(choices, choices[decor[surface]], (_, style) =>
            send({ action: "finish", room, revision, surface, style })
          )
        );
      }
      break;
    default:
      break;
  }
  return panel;
}
export function initialSelection(): Selection {
  return { slot: 2, tab: "Rooms" };
}
