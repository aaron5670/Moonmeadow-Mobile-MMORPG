import type { Inventory, MoonIntent, Player, WorldState } from "@rpg/protocol";
import {
  beside,
  DEPTH,
  echoText,
  forest,
  inForest,
  keeperHp,
  roomAt,
  spans,
} from "@rpg/protocol";
import type Phaser from "phaser";
import { flash } from "./combat";
import { woodland } from "./forest";
import { part } from "./panel-elements";

type Hero = InstanceType<typeof Player>;
const labels = {
  feed: "Share berries",
  salvage: "Salvage beam",
  build: "Build bridge",
  play: "Play with Lumi",
  echo: "Listen to Echo",
  ring: "Ring star bell",
  claim: "Collect fragment",
  craft: "Craft Starlight",
};
function interaction(
  hero: Hero,
  state: WorldState,
  bag: Inventory
): MoonIntent | undefined {
  if (!(hero.hp && hero.grounded)) {
    return;
  }
  if (!bag.bond && beside(hero, forest.berries)) {
    return "feed";
  }
  if (state.bridge < spans) {
    if (beside(hero, forest.logs) && !bag.timber) {
      return "salvage";
    }
    if (beside(hero, forest.bridge)) {
      return "build";
    }
  }
  if (bag.bond === 1 && beside(hero, forest.falls)) {
    return "play";
  }
  if (bag.bond === 2 && beside(hero, forest.ledge, DEPTH - 32)) {
    return "echo";
  }
  return ruinsAction(hero, state, bag);
}
function ruinsAction(
  hero: Hero,
  state: WorldState,
  bag: Inventory
): MoonIntent | undefined {
  if (beside(hero, forest.bell)) {
    if (!bag.starlight && (bag.shards ?? 0) >= 2) {
      return "craft";
    }
    if (state.phase === "quiet") {
      return "ring";
    }
  }
  if (
    beside(hero, forest.star) &&
    state.phase === "afterglow" &&
    bag.lastStar !== state.starTime
  ) {
    return "claim";
  }
  return undefined;
}
function directions(x: number, state: WorldState, bag: Inventory) {
  if (state.bridge < spans) {
    const need = bag.timber || bag.wood;
    const search =
      x > forest.logs + 30 ? "← Salvage a beam" : "Find the fallen cedar →";
    const hint = need ? "Build to the east →" : search;
    return `Bridge ${state.bridge}/${spans} · ${hint}`;
  }
  if (x < forest.bell - 30) {
    if (!bag.bond) {
      return "Berries at the trailhead · Bell to the east →";
    }
    if (bag.bond === 1) {
      return x > forest.falls + 30
        ? "← Play at the falls"
        : "Follow Lumi to the falls →";
    }
    if (bag.bond === 2) {
      return x > forest.ledge + 30
        ? "← Jump to the teal ledge"
        : "Jump onto the teal ledge for an Echo →";
    }
    return "Follow the lights to the bell →";
  }
  return encounter(x, state, bag);
}
function encounter(x: number, state: WorldState, bag: Inventory) {
  if (state.phase === "battle") {
    const dodge = state.wave === "jump" ? "Jump now!" : "Attack up close";
    return `Starwarden ${state.keeper}/${keeperHp} · ${dodge}`;
  }
  if (state.phase === "afterglow") {
    if (bag.lastStar !== state.starTime) {
      return "The way is clear · Collect the fragment →";
    }
    return bag.starlight || !bag.echo
      ? "Open the map to return to the meadow"
      : "← Craft a lamp at the bell";
  }
  return x > forest.bell + 30
    ? "← Ring the bell to call a star"
    : "Ring the bell to start a shared Moonfall";
}
export function trailNotes(bag: Inventory) {
  const notes = part("section", "");
  notes.className = "trail-notes";
  notes.append(
    part("h2", "The First Moonfall"),
    part(
      "small",
      `Lumi · Bond ${bag.bond ?? 0}/3   ·   Bridge spans built ${bag.built ?? 0}   ·   Moon shards ${bag.shards ?? 0}`
    )
  );
  if (bag.echo) {
    notes.append(part("p", echoText));
  } else {
    notes.append(
      part(
        "p",
        [
          "Take the map to Whispering Forest. Share wild berries with Lumi.",
          "Play with Lumi at the waterfall beyond the bridge.",
          "Lumi found a hidden Echo. Jump onto the glowing shelf east of the falls.",
        ][bag.bond ?? 0] ?? ""
      )
    );
  }
  if (bag.lastStar) {
    notes.append(part("small", "★ Starbloom · Available in your cottage"));
  }
  notes.append(
    part(
      "small",
      bag.starlight
        ? "★ Starlight lamp · Available in your cottage"
        : "Craft a Starlight lamp at the bell with two moon shards."
    )
  );
  return notes;
}
function announce(state: WorldState, hero: Hero, bag: Inventory) {
  if (state.phase === "falling") {
    return "★ Moonfall! A star falls in Whispering Forest.";
  }
  if (inForest(hero)) {
    return directions(hero.x, state, bag);
  }
  if (
    state.home &&
    bag.lastStar !== state.starTime &&
    (state.phase === "battle" || state.phase === "afterglow")
  ) {
    return "★ Moonfall · Return to Willowbrook to join";
  }
  if (
    state.phase === "afterglow" &&
    hero.y <= 480 &&
    bag.lastStar !== state.starTime
  ) {
    return "★ Fragment ready · Map → Whispering Forest";
  }
  if (state.phase === "battle" && hero.y <= 480) {
    return "★ Starwarden awake · Map → Whispering Forest";
  }
  return "";
}
export function moonfallView(
  scene: Phaser.Scene,
  send: (action: MoonIntent) => void,
  chime: () => void,
  signal: AbortSignal
) {
  const button = document.querySelector<HTMLButtonElement>("#trail");
  const hint = document.querySelector<HTMLElement>("#moonfall");
  if (!(button && hint)) {
    throw new Error("Missing Moonfall controls");
  }
  const veil = scene.add
    .rectangle(0, 0, 430, 370, 0x68_31_b7, 0.38)
    .setDepth(0.56)
    .setVisible(false);
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  let woods: ReturnType<typeof woodland> | undefined;
  let bag: Inventory = {};
  let current: MoonIntent | undefined;
  let until = 0;
  let ready = 0;
  let message = "";
  let phase = "";
  let shower: Phaser.GameObjects.Sprite | undefined;
  const use = () => {
    if (
      current &&
      !button.disabled &&
      !document.querySelector("dialog[open]")
    ) {
      ready = scene.time.now + 335;
      send(current);
    }
  };
  button.addEventListener("click", use, { signal });
  window.addEventListener(
    "keydown",
    (event) => {
      if (event.code === "KeyR" && !event.repeat) {
        use();
      }
    },
    { signal }
  );
  const reset = () => {
    woods?.destroy();
    woods = undefined;
    shower?.destroy();
    shower = undefined;
    veil.setVisible(false);
    bag = {};
    current = undefined;
    button.hidden = true;
    hint.textContent = "";
    ready = 0;
    until = 0;
    phase = "";
  };
  signal.addEventListener("abort", reset, { once: true });
  function sky(state: WorldState, hero: Hero) {
    const outdoors =
      (hero.y <= 480 && !(state.home && roomAt(hero))) || inForest(hero);
    const falling = state.phase === "falling";
    veil.setVisible(outdoors && falling).setPosition(hero.x, hero.y - 34);
    if (falling && phase !== state.phase) {
      chime();
      if (!reduced.matches && outdoors) {
        shower = flash(scene, "star-fall", hero.x, hero.y);
      }
    }
    ({ phase } = state);
  }
  return {
    reset,
    items(items: Inventory) {
      bag = items;
    },
    notice(text: string) {
      message = text;
      until = scene.time.now + 2450;
    },
    draw(state: WorldState, hero: Hero, time: number) {
      const active = inForest(hero);
      if (active) {
        woods ??= woodland(scene);
        woods.update(state, bag, time, !reduced.matches);
      } else if (woods) {
        woods.destroy();
        woods = undefined;
        until = 0;
      }
      sky(state, hero);
      current = active ? interaction(hero, state, bag) : undefined;
      const label = current ? labels[current] : "";
      if (button.textContent !== label || button.hidden === Boolean(label)) {
        button.textContent = label;
        button.hidden = !label;
      }
      const disabled = Boolean(hero.swing) || time < ready;
      if (button.disabled !== disabled) {
        button.disabled = disabled;
      }
      const text =
        time < until && !state.keeper ? message : announce(state, hero, bag);
      if (hint.textContent !== text) {
        hint.textContent = text;
      }
    },
  };
}
