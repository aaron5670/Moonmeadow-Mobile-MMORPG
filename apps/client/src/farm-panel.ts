import type {
  FarmIntent,
  Garden,
  Inventory,
  Player,
  WorldState,
} from "@rpg/protocol";
import {
  crops,
  fruit,
  furniture,
  growSeconds,
  meals,
  produce,
  season,
} from "@rpg/protocol";

type Hero = InstanceType<typeof Player>;
type Send = (intent: FarmIntent) => void;
export function part(tag: string, text: string) {
  const el = document.createElement(tag);
  el.textContent = text;
  return el;
}
export function action(text: string, choose: () => void, disabled = false) {
  const el = document.createElement("button");
  el.type = "button";
  el.textContent = text;
  el.disabled = disabled;
  el.onclick = choose;
  return el;
}
export function picture(key: string) {
  const icon = document.createElement("img");
  icon.src = `/assets/${key}.png`;
  icon.alt = "";
  return icon;
}
export function display(item: string) {
  return `${item.charAt(0).toUpperCase()}${item.slice(1)}`;
}
function row(icon: string, title: string, hint: string) {
  const line = part("div", "");
  line.className = "farm-line";
  const info = part("strong", title);
  info.append(part("small", hint));
  line.append(picture(icon), info);
  return line;
}
function countdown(at: number) {
  const clock = part("small", "");
  clock.setAttribute("data-until", String(at));
  return clock;
}
function bedRow(bed: "left" | "right", farm: Garden, now: number, send: Send) {
  const crop = farm[bed];
  const at = bed === "left" ? farm.leftAt : farm.rightAt;
  const name = `${display(bed)} bed`;
  if (!crop) {
    const line = row("sprout", name, "Choose seeds");
    for (const kind of crops) {
      const choice = action(display(kind), () =>
        send({ action: "plant", bed, crop: kind })
      );
      choice.setAttribute("aria-label", `Plant ${kind} in ${bed} bed`);
      line.append(choice);
    }
    return line;
  }
  const line = row(crop, display(crop), name);
  if (!at) {
    line.append(
      action(
        `Water · ${growSeconds[crop === "carrot" ? "carrot" : "pumpkin"]}s`,
        () => send({ action: "water", bed })
      )
    );
  } else if (now < at) {
    line.append(countdown(at));
  } else {
    line.append(action("Harvest ×2", () => send({ action: "harvest", bed })));
  }
  return line;
}
function orchard(farm: Garden, now: number, send: Send) {
  const { name, fruit: key } = season(now);
  const line = row(key, `${display(key)} tree`, `${name} · Regrows in 60s`);
  if (farm.pickAt > now) {
    line.append(countdown(farm.pickAt));
  } else {
    line.append(action(`Pick ${key}`, () => send({ action: "pick" })));
  }
  return line;
}
function kitchen(bag: Inventory, hero: Hero, send: Send) {
  const lines = part("section", "");
  for (const item of meals) {
    const soup = item === "soup";
    const meal = soup ? "Carrot soup" : "Orchard tart";
    const hint = soup ? "1 carrot · +2 ATK" : "1 pumpkin + 1 fruit · +4 DEF";
    const ready = soup
      ? bag.carrot
      : bag.pumpkin && fruit.some((key) => bag[key]);
    const line = row(item, `${meal} ×${bag[item] ?? 0}`, hint);
    line.append(
      action("Cook", () => send({ action: "cook", item }), !ready),
      action(
        "Eat",
        () => send({ action: "eat", item }),
        !bag[item] || Boolean(hero.meal)
      )
    );
    lines.append(line);
  }
  lines.append(
    part(
      "p",
      "Meals last two minutes. Eat one before you leave for the Hollow."
    )
  );
  return lines;
}
function workshop(farm: Garden, bag: Inventory, send: Send) {
  const lines = part("section", "");
  for (const item of furniture) {
    const material = item === "bench" ? "wood" : "fiber";
    const owned = farm[item] || bag[item];
    const hint = owned
      ? "Crafted"
      : `Needs 1 ${material} · You have ${bag[material] ?? 0}`;
    const line = row(item, display(item), hint);
    const build = bag[item] ? "Place" : "Craft & place";
    const place = !farm[item];
    line.append(
      action(
        farm[item] ? "Pack up" : build,
        () => send({ action: "decorate", item, place }),
        !(owned || bag[material])
      )
    );
    lines.append(line);
  }
  return lines;
}
export type Page = "Garden" | "Kitchen" | "Workshop";
export function farmPanel(
  state: WorldState,
  hero: Hero,
  bag: Inventory,
  send: Send,
  page: Page,
  change: (page: Page) => void
) {
  const farm = state.gardens.get("yard");
  const panel = part("section", "");
  const current = season(state.epoch);
  panel.append(part("small", `${current.name} · ${bag.gold ?? 0} gold`));
  if (!farm) {
    return panel;
  }
  const tabs = part("div", "");
  tabs.className = "farm-tabs";
  for (const tab of ["Garden", "Kitchen", "Workshop"] as const) {
    const button = action(tab, () => change(tab));
    button.setAttribute("aria-pressed", String(tab === page));
    tabs.append(button);
  }
  panel.append(tabs);
  if (page === "Garden") {
    panel.append(
      bedRow("left", farm, state.epoch, send),
      bedRow("right", farm, state.epoch, send),
      orchard(farm, state.epoch, send)
    );
  } else if (page === "Kitchen") {
    panel.append(kitchen(bag, hero, send));
  } else {
    panel.append(workshop(farm, bag, send));
  }
  const count = produce
    .filter((key) => bag[key])
    .map((key) => `${display(key)} ×${bag[key]}`)
    .join(" · ");
  if (count) {
    panel.append(part("p", count));
  }
  panel.append(
    part("small", "Sell your harvest to Mira or Elara in Willowbrook.")
  );
  return panel;
}
