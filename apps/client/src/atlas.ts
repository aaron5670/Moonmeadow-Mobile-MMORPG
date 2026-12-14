import type {
  DirectoryQuery,
  DoorIntent,
  FarmIntent,
  HomeInfo,
  HomeIntent,
  HomeReply,
  HomeSummary,
  Household,
  Inventory,
  Player,
  Route,
  WorldState,
} from "@rpg/protocol";
import {
  goodsFromFarm,
  HOME_X,
  inCrossing,
  inForest,
  positions,
  ROOM_Y,
  roomAt,
  roomCenter,
  roomNames,
  season,
  WALK_X,
} from "@rpg/protocol";
import type Phaser from "phaser";
import { flash } from "./combat";
import { cottageView } from "./cottage";
import { cottagePanel, initialSelection } from "./cottage-panel";
import { directory } from "./directory";
import type { Page } from "./farm-panel";
import { farmPanel } from "./farm-panel";
import { fields, nearbyLantern } from "./fields";
import {
  createPanel,
  homeView,
  illustration,
  mapView,
  settingsPanel,
} from "./home-panel";
import { action, display, part } from "./panel-elements";

type Hero = InstanceType<typeof Player>;
const headings = {
  map: "Travel map",
  create: "Start my homestead",
  farm: "Tend farm",
  cottage: "Cottage",
  homes: "Visit homes",
  settings: "Home settings",
};
type Screen = keyof typeof headings;
function required<T extends HTMLElement>(id: string) {
  const el = document.querySelector<T>(id);
  if (!el) {
    throw new Error(`Missing ${id}`);
  }
  return el;
}
function animalMessage(intent: Extract<FarmIntent, { action: "care" }>) {
  if (intent.task === "collect") {
    return intent.animal === "hen" ? "Egg collected." : "Wool collected.";
  }
  return intent.task === "adopt"
    ? `${display(intent.animal)} adopted.`
    : `${display(intent.animal)} fed.`;
}
function title(state: WorldState, info: HomeInfo) {
  const name = state.gardens.get("yard")?.title ?? "Homestead";
  return info.owner ? name : `Visiting ${name}`;
}
function canFarm(player: Hero, info: HomeInfo) {
  return (
    !roomAt(player) &&
    info.owner &&
    player.grounded &&
    Math.abs(player.x - HOME_X) <= 144
  );
}
export function atlas(
  scene: Phaser.Scene,
  ride: (route: Route) => void,
  farm: (intent: FarmIntent) => void,
  signal: AbortSignal,
  sendHome: (intent: HomeIntent) => void,
  sendDoor: (intent: DoorIntent) => void
) {
  const dialog = required<HTMLDialogElement>("#atlas");
  const view = required("#atlas-page");
  const status = required("#atlas-status");
  const open = required<HTMLButtonElement>("#travel");
  const tend = required<HTMLButtonElement>("#tend");
  const location = required("#home-location");
  const buff = required("#meal");
  const pantry = required("#pantry");
  const worldView = fields(scene, gate, interact, () => {
    if (!document.querySelector("dialog[open]")) {
      door(1);
    }
  });
  const cottage = cottageView(scene, (chest) => {
    if (!document.querySelector("dialog[open]")) {
      openRoom(chest);
    }
  });
  let chosen = initialSelection();
  let supplies: Household | undefined;
  function door(to: number) {
    if (!(hero && world?.area === "home") || travelling || pending) {
      return;
    }
    travelling = true;
    sendDoor({ from: roomAt(hero), to });
  }
  function openRoom(chest = false) {
    chosen = initialSelection();
    if (chest && info?.owner) {
      chosen.tab = "Chest";
    }
    show("cottage");
  }
  const homes = directory(request);
  let info: HomeInfo | undefined;
  let world: WorldState | undefined;
  let hero: Hero | undefined;
  let bag: Inventory = {};
  let active: Screen = "map";
  let page: Page = "Garden";
  let lastSecond = -1;
  let pending: FarmIntent | undefined;
  let travelling = false;
  let ready = 0;
  let drawnCrossing = -1;
  let drawnPhase = "";
  let drawnRevision = -1;
  let drawnSeason = "";
  let drawnMeal = "";
  let walk: HomeSummary[] = [];
  let walkDay = -1;
  let query: DirectoryQuery | undefined;
  let lookupAt = 0;

  function choose(route: Route) {
    if (travelling) {
      return;
    }
    travelling = true;
    ride(route);
  }
  function request(intent: HomeIntent) {
    if (travelling) {
      return;
    }
    status.textContent = "";
    if (intent.action === "list") {
      query = intent;
      return;
    }
    travelling = true;
    sendHome(intent);
  }
  function send(intent: FarmIntent) {
    if (pending) {
      return;
    }
    pending = intent;
    farm(intent);
  }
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
  function panel(state: WorldState, player: Hero, details: HomeInfo) {
    switch (active) {
      case "cottage":
        return cottagePanel({
          room: roomAt(player),
          rooms: cottage.rooms,
          revision: drawnRevision,
          bag,
          data: details.owner ? supplies : undefined,
          send,
          door,
          selection: chosen,
          render: () => {
            status.textContent = "";
            render();
          },
        });
      case "farm":
        return farmPanel(
          state,
          player,
          bag,
          send,
          page,
          (tab) => {
            page = tab;
            status.textContent = "";
            render();
          },
          supplies,
          () => door(1)
        );
      case "settings":
        return settingsPanel(details, request);
      case "create":
        return createPanel(request);
      case "homes":
        return homes.panel;
      default:
        if (state.area === "home") {
          return homeView(
            details,
            player.grounded && Math.abs(player.x - HOME_X) <= 144,
            Boolean(roomAt(player)),
            () => (roomAt(player) ? openRoom() : door(1)),
            () => show("farm"),
            () => show("settings"),
            request
          );
        }
        return mapView(
          state,
          details,
          bag,
          inForest(player) || inCrossing(player),
          choose,
          () => show("create"),
          () => browse(),
          request
        );
    }
  }
  function render() {
    if (!(world && hero && info)) {
      return;
    }
    drawnCrossing = world.crossing;
    drawnPhase = world.hillPhase;
    drawnRevision = world.gardens.get("yard")?.revision ?? 0;
    drawnSeason = season(world.epoch).name;
    drawnMeal = hero.meal;
    const bar = part("div", "");
    bar.className = "topline";
    const heading =
      world.area === "home" && (active === "map" || active === "farm")
        ? title(world, info)
        : headings[active];
    bar.append(
      part(
        "h1",
        active === "cottage" ? (roomNames[roomAt(hero)] ?? heading) : heading
      )
    );
    if (active !== "map") {
      bar.append(action("Map", () => show("map")));
    }
    bar.append(action("Close", () => dialog.close()));
    const next = panel(world, hero, info);
    view.replaceChildren(bar, next);
    if (
      active === "map" &&
      world.area !== "home" &&
      !inForest(hero) &&
      !inCrossing(hero)
    ) {
      view.insertBefore(illustration(hero.x), next);
    }
    clocks();
  }
  function show(screen: Screen) {
    if (
      !(world && hero && info) ||
      (!dialog.open && document.querySelector("dialog[open]"))
    ) {
      return;
    }
    page = "Garden";
    active = screen;
    status.textContent = "";
    render();
    if (!dialog.open) {
      dialog.showModal();
    }
    view
      .querySelector<HTMLElement>("section button:enabled")
      ?.focus({ preventScroll: true });
    dialog.scrollTo(0, 0);
  }
  dialog.addEventListener(
    "keydown",
    (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        dialog.close();
      }
    },
    { signal }
  );
  function browse(home?: HomeSummary) {
    homes.start(home);
    show("homes");
  }
  function gate(home?: HomeSummary) {
    // A touch on a modal can also deliver pointerup to the canvas below.
    if (open.hidden || document.querySelector("dialog[open]")) {
      return;
    }
    if (home) {
      browse(home);
    } else {
      show("map");
    }
  }
  function interact() {
    if (
      dialog.open ||
      open.hidden ||
      !hero ||
      !info ||
      !world ||
      document.querySelector("dialog[open]")
    ) {
      return;
    }
    if (world.area === "home") {
      if (roomAt(hero)) {
        openRoom();
      } else if (canFarm(hero, info)) {
        show("farm");
      } else {
        show("map");
      }
      return;
    }
    gate(nearbyLantern(hero.x, walk));
  }
  open.addEventListener("click", () => show("map"), { signal });
  tend.addEventListener(
    "click",
    () => {
      if (world?.area === "home" && !info?.owner && hero && !roomAt(hero)) {
        request({ action: "return" });
      } else {
        interact();
      }
    },
    { signal }
  );
  window.addEventListener(
    "keydown",
    (event) => {
      if (event.repeat || document.querySelector("dialog[open]")) {
        return;
      }
      if (event.code === "KeyM" && !open.hidden) {
        show("map");
      }
      if (event.code === "KeyG" && !tend.hidden) {
        interact();
      }
    },
    { signal }
  );

  function reset() {
    dialog.close();
    view.replaceChildren();
    view.inert = false;
    worldView.reset();
    cottage.reset();
    supplies = undefined;
    hero = undefined;
    world = undefined;
    info = undefined;
    bag = {};
    pending = undefined;
    query = undefined;
    lookupAt = 0;
    walk = [];
    walkDay = -1;
    travelling = false;
    open.hidden = true;
    tend.hidden = true;
    tend.disabled = false;
    location.textContent = "";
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
      arrange: "Furniture updated.",
      finish: "Room redecorated.",
      expand: "New room ready.",
      store: "Chest updated.",
      care: intent.action === "care" ? animalMessage(intent) : "",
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
    if (intent.action === "arrange" && hero) {
      dialog.close();
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        flash(
          scene,
          "collect-burst",
          roomCenter(intent.room) + (positions[intent.slot] ?? 0),
          ROOM_Y
        );
      }
    }
    if (intent.action === "harvest" || intent.action === "eat") {
      dialog.close();
      flash(scene, "healing-bloom", hero?.x ?? HOME_X, hero?.y ?? 0);
    }
    return intent.action;
  }
  function receive(reply: HomeReply) {
    switch (reply.action) {
      case "door":
        travelling = false;
        ready = scene.time.now + 365;
        dialog.close();
        break;
      case "info":
        ({ info } = reply);
        travelling = false;
        if (dialog.open && active === "settings") {
          render();
          status.textContent = "Home settings saved.";
          ready = scene.time.now + 1010;
        }
        break;
      case "list":
        if (reply.query.mode === "walk") {
          walk = reply.homes;
        } else {
          homes.show(reply.query, reply.homes);
        }
        break;
      case "favorite":
        travelling = false;
        homes.pin(reply.id, reply.pin);
        walkDay = -1;
        break;
      case "hidden":
        homes.hide(reply.id);
        walk = walk.filter((home) => home.id !== reply.id);
        walkDay = -1;
        break;
      case "error":
        // A failed scenery lookup must never interrupt a walk or open a dialog.
        if (!(travelling || (dialog.open && active === "homes"))) {
          return;
        }
        travelling = false;
        if (!dialog.open) {
          show("map");
        }
        status.textContent = reply.message;
        break;
      default:
        break;
    }
  }
  function discover(state: WorldState, player: Hero, time: number) {
    if (state.area !== "meadow" || time < lookupAt || travelling) {
      return;
    }
    if (query) {
      if (dialog.open && active === "homes") {
        sendHome(query);
        lookupAt = time + 560;
      }
      query = undefined;
      return;
    }
    const day = Math.floor(state.epoch / 86_400);
    if (player.x > WALK_X + 275 || player.x < WALK_X - 1100 || player.y > 480) {
      walkDay = -1;
    } else if (!dialog.open && day !== walkDay) {
      walkDay = day;
      sendHome({ action: "list", mode: "walk" });
      lookupAt = time + 560;
    }
  }
  function nearby(state: WorldState, player: Hero, details: HomeInfo) {
    if (!player.grounded) {
      return "";
    }
    if (state.area === "home") {
      if (roomAt(player)) {
        return "Cottage rooms";
      }
      if (!details.owner) {
        return "Return to Willowbrook";
      }
      return canFarm(player, details) ? "Tend farm" : "";
    }
    if (Math.abs(player.x - WALK_X) <= 40) {
      return "Lantern Walk";
    }
    const home = nearbyLantern(player.x, walk);
    return home ? `Visit ${home.name}` : "";
  }
  function actions(state: WorldState, player: Hero) {
    const hide =
      state.area === "hill" ||
      (player.y > 480 && !inForest(player) && !inCrossing(player)) ||
      !player.hp ||
      !info;
    if (open.hidden !== hide) {
      open.hidden = hide;
    }
    const label =
      hide || !info || inForest(player) ? "" : nearby(state, player, info);
    if (tend.hidden !== !label) {
      tend.hidden = !label;
    }
    const waiting =
      state.area === "home" &&
      !info?.owner &&
      (travelling || scene.time.now < ready);
    if (tend.disabled !== waiting) {
      tend.disabled = waiting;
    }
    if (tend.textContent !== label) {
      tend.textContent = label;
    }
    showLocation(state, player);
  }
  function showLocation(state: WorldState, player: Hero) {
    if (state.area === "home" && info) {
      const room = roomAt(player);
      const name = room
        ? `${title(state, info)} · ${roomNames[room]}`
        : title(state, info);
      const text =
        info.owner && info.visibility
          ? `${name} · ${display(info.visibility)}`
          : name;
      if (location.textContent !== text) {
        location.textContent = text;
      }
    }
  }
  function timers(state: WorldState, player: Hero) {
    if (
      dialog.open &&
      active === "map" &&
      (drawnCrossing !== state.crossing || drawnPhase !== state.hillPhase)
    ) {
      render();
    }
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
    arrived() {
      ready = scene.time.now + 365;
    },
    farmed,
    home: receive,
    get isOwner() {
      return info?.owner;
    },
    storage(next: Household) {
      supplies = next;
      if (dialog.open && (active === "cottage" || active === "farm")) {
        render();
      }
    },
    items(next: Inventory) {
      bag = next;
      if (dialog.open && active === "farm") {
        render();
      }
      pantry.textContent = goodsFromFarm
        .filter((key) => next[key])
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
      discover(state, player, time);
      const garden = state.gardens.get("yard");
      if (garden) {
        cottage.draw(garden, roomAt(player));
      }
      if (state.area !== "hill" && !(state.area === "home" && roomAt(player))) {
        worldView.draw(state, walk);
      }
      actions(state, player);
      timers(state, player);
      if (!dialog.open) {
        return;
      }

      if (active === "farm" && info && !canFarm(player, info)) {
        dialog.close();
        return;
      }
      if (
        (active === "farm" || active === "cottage") &&
        (drawnRevision !== state.gardens.get("yard")?.revision ||
          drawnSeason !== season(state.epoch).name ||
          drawnMeal !== player.meal)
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
