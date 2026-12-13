import type {
  FarmIntent,
  Inventory,
  Player,
  Route,
  WorldState,
} from "@rpg/protocol";
import {
  destination,
  goodsFromFarm,
  guides,
  lots,
  plotAt,
  season,
  shops,
  villagers,
} from "@rpg/protocol";
import type Phaser from "phaser";
import { flash } from "./combat";
import type { Page } from "./farm-panel";
import { action, display, farmPanel, part, picture } from "./farm-panel";
import { fields } from "./fields";

type Hero = InstanceType<typeof Player>;
function routeRow(
  icon: string,
  title: string,
  hint: string,
  choose: () => void
) {
  const button = action("", choose);
  button.className = "route";
  const info = part("strong", title);
  info.append(part("small", hint));
  button.append(picture(icon), info, part("span", "›"));
  return button;
}
const roles = {
  mira: "Goods & produce",
  bram: "Gear upgrades",
  elara: "Potions & produce",
};
function illustration(x: number) {
  const strip = part("div", "");
  strip.className = "valley";
  const places = [
    { name: "Fields", end: 3632, at: 13 },
    { name: "Willowbrook", end: 3970, at: 38 },
    { name: "Moonmeadow", end: 4310, at: 64 },
    { name: "Hollow", end: Number.POSITIVE_INFINITY, at: 86 },
  ];
  const here = places.find((place) => x < place.end);
  if (here) {
    const pin = part("span", "▼");
    pin.style.left = `${here.at}%`;
    pin.setAttribute("aria-label", `Current area · ${here.name}`);
    strip.append(pin);
  }
  return strip;
}
function mapView(
  state: WorldState,
  bag: Inventory,
  go: (route: Route) => void
) {
  const panel = part("section", "");
  panel.className = "destinations";
  const farms = part("section", "");
  const town = part("section", "");
  const free =
    lots.findIndex((_, index) => !state.plots.has(String(index + 1))) + 1;
  const plot = bag.deed ?? free;
  const weather = season(state.epoch);
  farms.append(part("h2", "Western fields"));
  if (plot) {
    farms.append(
      routeRow(
        "cottage",
        bag.deed ? "My homestead" : "Available farmland",
        `Plot ${plot} · ${weather.name} orchard`,
        () => go(plot)
      )
    );
  } else {
    farms.append(
      part("small", "All plots are claimed. Choose a farm to visit.")
    );
  }
  const directory = document.createElement("select");
  directory.setAttribute("aria-label", "Visit a plot");
  directory.add(new Option("Visit another plot…", ""));
  for (let i = 0; i < lots.length; i += 1) {
    directory.add(
      new Option(
        `${i + 1} · ${state.plots.get(String(i + 1))?.title ?? "Available"}`,
        String(i + 1)
      )
    );
  }
  directory.onchange = () => {
    if (directory.value) {
      go(Number(directory.value));
    }
  };
  farms.append(
    directory,
    part("h2", "Eastern trail"),
    routeRow("sprout", "Moonmeadow", "Trail sign · Survey stones", () =>
      go("meadow")
    ),
    routeRow("spire", "Crystal Hollow", "Dungeon entrance", () => go("hollow"))
  );
  town.append(part("h2", "Willowbrook"));
  for (const id of villagers) {
    town.append(
      routeRow(id, shops[id].title, `${guides[id].name} · ${roles[id]}`, () =>
        go(id)
      )
    );
  }
  panel.append(farms, town);
  return panel;
}
function plotLabel(state: WorldState, plot: number, bag: Inventory) {
  if (bag.deed === plot) {
    return "Tend farm";
  }
  if (state.plots.has(String(plot))) {
    return "Visit farm";
  }
  return bag.deed ? `Plot ${plot}` : `Claim plot ${plot}`;
}
function required<T extends HTMLElement>(id: string) {
  const el = document.querySelector<T>(id);
  if (!el) {
    throw new Error(`Missing ${id}`);
  }
  return el;
}
export function atlas(
  scene: Phaser.Scene,
  ride: (route: Route) => void,
  farm: (intent: FarmIntent) => void,
  signal: AbortSignal
) {
  const worldView = fields(scene, (plot) => {
    // Phaser can also receive pointerup from a touch on the modal above the cottage.
    if (!(dialog.open || open.hidden) && (!plot || plot === local())) {
      show(plot);
    }
  });
  const dialog = required<HTMLDialogElement>("#atlas");
  const view = required("#atlas-page");
  const status = required("#atlas-status");
  const open = required<HTMLButtonElement>("#travel");
  const tend = required<HTMLButtonElement>("#tend");
  const buff = required("#meal");
  const pantry = required("#pantry");
  let world: WorldState | undefined;
  let hero: Hero | undefined;
  let bag: Inventory = {};
  let active = 0;
  let page: Page = "Garden";
  let lastSecond = -1;
  let pending: FarmIntent | undefined;
  let travelling = false;
  let ready = 0;
  let drawnRevision = -1;
  let drawnSeason = "";
  let drawnMeal = "";
  function revision(state: WorldState) {
    return active
      ? (state.plots.get(String(active))?.revision ?? 0)
      : state.plots.size;
  }
  const choose = (route: Route) => {
    if (travelling) {
      return;
    }
    travelling = true;
    ride(route);
  };
  const send = (intent: FarmIntent) => {
    if (pending) {
      return;
    }
    pending = intent;
    farm(intent);
  };
  function clocks() {
    if (!world) {
      return;
    }
    for (const node of view.querySelectorAll<HTMLElement>("[data-until]")) {
      const left = Number(node.getAttribute("data-until")) - world.epoch;
      if (left <= 0) {
        render();
        return;
      }
      node.textContent = `Ready in ${left}s`;
    }
  }
  function render() {
    if (!(world && hero)) {
      return;
    }
    drawnRevision = revision(world);
    drawnSeason = season(world.epoch).name;
    drawnMeal = hero.meal;
    const bar = part("div", "");
    bar.className = "topline";
    const title = active
      ? (world.plots.get(String(active))?.title ?? "Homestead")
      : "Travel map";
    bar.append(part("h1", title));
    if (active) {
      bar.append(action("Map", () => show(0)));
    }
    bar.append(action("Close", () => dialog.close()));
    const panel = active
      ? farmPanel(world, hero, bag, active, send, page, (tab) => {
          page = tab;
          status.textContent = "";
          render();
        })
      : mapView(world, bag, choose);
    view.replaceChildren(bar, panel);
    if (!active) {
      view.insertBefore(illustration(hero.x), panel);
    }
    clocks();
  }
  function show(plot: number) {
    if (
      !(world && hero) ||
      (!dialog.open && document.querySelector("dialog[open]"))
    ) {
      return;
    }
    page = "Garden";
    active = plot;
    status.textContent = "";
    render();
    if (!dialog.open) {
      dialog.showModal();
    }
    dialog.scrollTo(0, 0);
  }
  function local() {
    if (!hero || hero.y > 480) {
      return 0;
    }
    return plotAt(hero.x);
  }
  open.addEventListener("click", () => show(0), { signal });
  tend.addEventListener("click", () => show(local()), { signal });
  window.addEventListener(
    "keydown",
    (event) => {
      if (event.repeat || document.querySelector("dialog[open]")) {
        return;
      }
      if (event.code === "KeyM" && !open.hidden) {
        show(0);
      }
      if (event.code === "KeyG" && !open.hidden && local()) {
        show(local());
      }
    },
    { signal }
  );
  function reset() {
    dialog.close();
    hero = undefined;
    world = undefined;
    bag = {};
    pending = undefined;
    travelling = false;
    open.hidden = true;
    tend.hidden = true;
    buff.hidden = true;
    buff.textContent = "";
    pantry.textContent = "";
    lastSecond = -1;
    ready = 0;
  }
  signal.addEventListener("abort", reset, { once: true });
  function farmed(error: string) {
    const intent = pending;
    pending = undefined;
    ready = scene.time.now + 235;
    if (error || !intent) {
      status.textContent = error;
      render();
      return;
    }
    const messages = {
      claim: "Your land is ready.",
      plant: "Seeds planted. Water this bed to start growth.",
      water: "Watered. Growth continues while you’re away.",
      harvest: "Harvested two crops.",
      pick: "Fruit picked.",
      cook: "Meal ready to eat.",
      eat: "Food buff active.",
      decorate: "Furniture updated.",
    };
    status.textContent = messages[intent.action];
    render();
    if (
      intent.action === "harvest" ||
      intent.action === "eat" ||
      intent.action === "claim"
    ) {
      dialog.close();
      flash(scene, "healing-bloom", destination(intent.plot), hero?.y ?? 0);
    }
    return intent.action;
  }
  function actions(state: WorldState, player: Hero) {
    const hide = player.y > 480 || !player.hp;
    if (open.hidden !== hide) {
      open.hidden = hide;
    }
    const plot = local();
    const hidden = hide || !plot || !player.grounded;
    if (tend.hidden !== hidden) {
      tend.hidden = hidden;
    }
    if (!hidden) {
      const label = plotLabel(state, plot, bag);
      if (tend.textContent !== label) {
        tend.textContent = label;
      }
    }
    return plot;
  }
  function timers(state: WorldState, player: Hero) {
    if (lastSecond === state.epoch && buff.hidden === !player.meal) {
      return;
    }
    lastSecond = state.epoch;
    buff.hidden = !player.meal;
    if (player.meal) {
      buff.textContent = `${player.meal === "soup" ? "+2 ATK" : "+4 DEF"} · ${Math.max(0, player.fedUntil - state.epoch)}s`;
    } else if (buff.textContent) {
      buff.textContent = "";
    }
    if (dialog.open) {
      clocks();
    }
  }
  return {
    reset,
    farmed,
    items(next: Inventory) {
      bag = next;
      if (dialog.open) {
        render();
      }
      pantry.textContent = goodsFromFarm
        .filter((key) => next[key] && key !== "deed")
        .map((key) => `${display(key)} ×${next[key]}`)
        .join(" · ");
    },
    routed(error: string) {
      travelling = false;
      ready = scene.time.now + 365;
      if (error) {
        status.textContent = error;
      } else {
        dialog.close();
      }
    },
    draw(state: WorldState, player: Hero, time: number) {
      world = state;
      hero = player;
      worldView(state);
      const plot = actions(state, player);
      timers(state, player);
      if (!dialog.open) {
        return;
      }
      if (active && active !== plot) {
        dialog.close();
        return;
      }
      if (
        drawnRevision !== revision(state) ||
        drawnSeason !== season(state.epoch).name ||
        drawnMeal !== player.meal
      ) {
        render();
      }
      const busy = Boolean(pending) || travelling || time < ready;
      if (view.inert !== busy) {
        view.inert = busy;
      }
    },
  };
}
