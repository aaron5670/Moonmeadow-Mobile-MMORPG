import type {
  HomeInfo,
  HomeIntent,
  Inventory,
  Motif,
  Route,
  Visibility,
  WorldState,
} from "@rpg/protocol";
import {
  crossing,
  guides,
  motifs,
  season,
  shops,
  spans,
  villagers,
} from "@rpg/protocol";
import { action, display, part, picture } from "./panel-elements";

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
export function illustration(x: number) {
  const strip = part("div", "");
  strip.className = "valley";
  const places = [
    { name: "Lantern Walk", end: 3632, at: 13 },
    { name: "Willowbrook", end: 3970, at: 38 },
    { name: "Moonmeadow", end: 4310, at: 64 },
    { name: "Hollow", end: Number.POSITIVE_INFINITY, at: 86 },
  ];
  for (const here of places) {
    if (x >= here.end) {
      continue;
    }
    const pin = part("span", "▼");
    pin.style.left = `${here.at}%`;
    pin.setAttribute("aria-label", `Current area · ${here.name}`);
    strip.append(pin);
    break;
  }
  return strip;
}
type Send = (intent: HomeIntent) => void;
export function mapView(
  state: WorldState,
  info: HomeInfo,
  bag: Inventory,
  forest: boolean,
  go: (route: Route) => void,
  begin: () => void,
  browse: () => void,
  send: Send
) {
  const panel = part("section", "");
  panel.className = "destinations";
  const farms = part("section", "");
  const town = part("section", "");
  const weather = season(state.epoch);
  farms.append(part("h2", forest ? "Return path" : "Homesteads"));
  if (forest) {
    farms.append(
      routeRow("sprout", "Return to Moonmeadow", "Back to the trail sign", () =>
        go("meadow")
      )
    );
  } else if (info.visibility) {
    farms.append(
      routeRow(
        "cottage",
        "My homestead",
        `${weather.name} orchard · ${display(info.visibility)}`,
        () => send({ action: "enter" })
      )
    );
  } else {
    farms.append(
      routeRow(
        "cottage",
        "Start my homestead",
        "Grow crops · Cook · Decorate",
        begin
      )
    );
  }
  if (!forest) {
    farms.append(
      routeRow(
        "walk-lantern",
        "Visit homes",
        "Find a player or browse",
        browse
      ),
      part("h2", "Eastern trail"),
      routeRow("sprout", "Moonmeadow", "Trail sign · Survey stones", () =>
        go("meadow")
      )
    );
  }
  farms.append(
    routeRow("spire", "Crystal Hollow", "Dungeon entrance", () => go("hollow"))
  );
  town.append(
    part("h2", "Willowbrook"),
    routeRow("moon-gate", "Lantern Walk", "Follow the lights west", () =>
      go("walk")
    )
  );
  for (const id of villagers) {
    town.append(
      routeRow(id, shops[id].title, `${guides[id].name} · ${roles[id]}`, () =>
        go(id)
      )
    );
  }
  town.append(
    routeRow(
      "bridge-post",
      "Willowbrook crossing",
      state.crossing === crossing.sections
        ? `Open · Star lookout · Moonstone Hill · ${state.hillPhase}`
        : `Shared ${state.crossing}/3 · Gather 1 wood at the crossing`,
      () => go("crossing")
    )
  );
  const expedition = part("section", "");
  expedition.className = "expedition";
  const hint =
    (bag.built ?? 0) < spans
      ? `Your bridge · ${bag.built ?? 0}/${spans} spans`
      : "Your bridge · Open";
  expedition.append(
    part("h2", "The First Moonfall"),
    routeRow("skyshard", "Whispering Forest", hint, () => go("forest"))
  );
  if (bag.echo && bag.built === spans) {
    expedition.append(
      routeRow("belfry", "Bell Moonstone", "Travel straight to the ruins", () =>
        go("moonstone")
      )
    );
  }
  const trail = part("div", "");
  trail.className = "trail-map";
  for (const [key, name, known] of [
    ["cherry", "Berries", true],
    ["cascade", "Falls", bag.bond && bag.bond >= 2],
    ["belfry", "Bell", bag.echo || bag.lastStar],
    ["starbloom", "Impact", bag.lastStar],
  ] as const) {
    const mark = part("small", known ? name : "?");
    if (known) {
      mark.prepend(picture(key));
    }
    trail.append(mark);
  }
  expedition.append(trail);
  farms.append(expedition);
  panel.append(farms, town);
  return panel;
}
export function homeView(
  info: HomeInfo,
  inRange: boolean,
  inside: boolean,
  cottage: () => void,
  tend: () => void,
  settings: () => void,
  send: Send
) {
  const panel = part("section", "");
  if (inRange || inside) {
    panel.append(
      routeRow(
        "cottage",
        inside ? "Cottage rooms" : "Enter cottage",
        inside ? "Explore rooms or step outside" : "Step inside the Hearth",
        cottage
      )
    );
  } else {
    panel.append(part("p", "Walk closer to the cottage to enter."));
  }
  if (info.owner && info.visibility) {
    if (inRange && !inside) {
      panel.append(
        routeRow(
          "sprout",
          "Tend farm",
          "Garden · Animals · Kitchen · Workshop",
          tend
        )
      );
    }
    panel.append(
      routeRow(
        info.motif,
        "Home settings",
        `${display(info.visibility)} · ${display(info.motif)} lantern`,
        settings
      )
    );
  } else {
    panel.append(part("p", "Only the owner can make changes here."));
  }
  panel.append(
    routeRow("moon-gate", "Return to Willowbrook", "Back to Moonmeadow", () =>
      send({ action: "return" })
    )
  );
  return panel;
}
const publicHint =
  "Anyone can visit, even when you’re away. Only you can make changes.";
const privateHint =
  "Only you can enter. Your homestead stays out of the directory and Lantern Walk.";
function options<T extends string>(
  choices: readonly T[],
  current: T,
  choose: (choice: T) => void,
  icons = false
) {
  const group = part("div", "");
  group.className = "farm-tabs";
  for (const key of choices) {
    const button = action(display(key), () => {
      for (const row of group.children) {
        row.setAttribute("aria-pressed", String(row === button));
      }
      choose(key);
    });
    if (icons) {
      button.prepend(picture(key));
    }
    button.setAttribute("aria-pressed", String(key === current));
    group.append(button);
  }
  return group;
}
export function createPanel(send: Send) {
  let visibility: Visibility = "public";
  const panel = part("section", "");
  const hint = part("p", publicHint);
  panel.append(
    part(
      "p",
      "Your cottage comes with two garden beds, a kitchen and a seasonal fruit tree."
    ),
    part("h2", "Who can visit?"),
    options(["public", "private"], visibility, (choice) => {
      visibility = choice;
      hint.textContent = visibility === "public" ? publicHint : privateHint;
    }),
    hint,
    part("small", "You can change this later in Home settings."),
    action("Create and travel", () => send({ action: "create", visibility }))
  );
  return panel;
}
export function settingsPanel(info: HomeInfo, send: Send) {
  const panel = part("section", "");
  const open = info.visibility === "public";
  let motif: Motif = info.motif;
  function save(visibility: Visibility) {
    send({ action: "settings", visibility, motif });
  }
  const submit = action(
    "Save motif",
    () => save(open ? "public" : "private"),
    true
  );
  const choose = options(
    motifs,
    motif,
    (value) => {
      motif = value;
      submit.disabled = value === info.motif;
    },
    true
  );
  function closeGate() {
    panel.replaceChildren(
      part("h2", "Make private?"),
      part("p", "Current visitors will return to Willowbrook."),
      part("p", privateHint),
      action("Confirm", () => save("private")),
      action("Cancel", draw)
    );
    panel.querySelector("button")?.focus();
  }
  function draw() {
    panel.replaceChildren(
      part("h2", open ? "Public" : "Private"),
      part("p", open ? publicHint : privateHint),
      open
        ? action("Make private", closeGate)
        : action("Make public", () => save("public")),
      part("h2", "Lantern motif"),
      part("small", "Choose the symbol visitors see on Lantern Walk."),
      choose,
      submit
    );
  }
  draw();
  return panel;
}
