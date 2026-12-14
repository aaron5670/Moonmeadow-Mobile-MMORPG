import type { Inventory, MoonIntent, MoonState, Player } from "@rpg/protocol";
import {
  beside,
  DEPTH,
  echoText,
  forest,
  inForest,
  keeperHp,
  quietMoon,
  spans,
} from "@rpg/protocol";
import type Phaser from "phaser";
import { flash } from "./combat";
import { woodland } from "./forest";
import type { Motion } from "./motion";
import { part } from "./panel-elements";

type Hero = InstanceType<typeof Player>;
const labels = {
  feed: "Share berries",
  salvage: "Pick up beam",
  build: "Place beam",
  play: "Play with Lumi",
  echo: "Listen to Echo",
  ring: "Ring star bell",
  claim: "Collect fragment",
  craft: "Craft Starlight",
};
function actionLabel(action: MoonIntent | undefined, bag: Inventory) {
  if (action === "build" && !bag.timber) {
    return "Use 1 wood";
  }
  return action ? labels[action] : "";
}
function withNotice(guide: string, message: string, building: boolean) {
  return building ? `${guide}\n${message}` : message;
}
function interaction(
  hero: Hero,
  state: MoonState,
  bag: Inventory
): MoonIntent | undefined {
  if (!(hero.hp && hero.grounded)) {
    return;
  }
  if (!bag.bond && beside(hero, forest.berries)) {
    return "feed";
  }
  if ((bag.built ?? 0) < spans) {
    if (beside(hero, forest.logs) && !bag.timber) {
      return "salvage";
    }
    if (beside(hero, forest.bridge) && (bag.timber || bag.wood)) {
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
  state: MoonState,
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
function bridgeHint(hero: Hero, bag: Inventory) {
  if (beside(hero, forest.bridge) && (bag.timber || bag.wood)) {
    return bag.timber ? "Place your beam here" : "Build with 1 wood";
  }
  if (bag.timber) {
    return "Carrying a beam · Go to the lantern →";
  }
  if (beside(hero, forest.logs)) {
    return "Pick up a beam here";
  }
  if (bag.wood) {
    return "Wood ready · Go to the lantern →";
  }
  return hero.x > forest.logs ? "← Back to the logs" : "Walk to the logs →";
}

function directions(hero: Hero, state: MoonState, bag: Inventory) {
  const { x } = hero;
  if ((bag.built ?? 0) < spans) {
    return `Bridge ${bag.built ?? 0}/${spans}\n${bridgeHint(hero, bag)}`;
  }
  if (x <= forest.bridge + 32) {
    return "Bridge complete! Cross to the falls →";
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
function encounter(x: number, state: MoonState, bag: Inventory) {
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
    : "Ring the bell to face your Starwarden";
}
export function trailNotes(bag: Inventory) {
  const notes = part("section", "");
  notes.className = "trail-notes";
  notes.append(
    part("h2", "The First Moonfall"),
    part(
      "small",
      `Lumi · Bond ${bag.bond ?? 0}/3   ·   Your bridge ${bag.built ?? 0}/${spans}   ·   Moon shards ${bag.shards ?? 0}`
    )
  );
  notes.append(
    part(
      "p",
      "You can see other travelers here. Build your own bridge and defeat your own Starwarden."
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
function announce(state: MoonState, hero: Hero, bag: Inventory) {
  if (state.phase === "falling") {
    return "★ Moonfall! A star falls in Whispering Forest.";
  }
  if (inForest(hero)) {
    return directions(hero, state, bag);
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
  let state = quietMoon;
  let current: MoonIntent | undefined;
  let until = 0;
  let noticeX = 0;
  let playerX = 0;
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
    state = quietMoon;
    current = undefined;
    button.hidden = true;
    hint.textContent = "";
    ready = 0;
    until = 0;
    phase = "";
  };
  signal.addEventListener("abort", reset, { once: true });
  const updateButton = (time: number, hero: Hero) => {
    const label = actionLabel(current, bag);
    if (button.textContent !== label || button.hidden === Boolean(label)) {
      button.textContent = label;
      button.hidden = !label;
    }
    const disabled = Boolean(hero.swing) || time < ready;
    if (button.disabled !== disabled) {
      button.disabled = disabled;
    }
  };
  function sky(hero: Hero) {
    const outdoors = hero.y <= 480 || inForest(hero);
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
      noticeX = playerX;
      until = scene.time.now + 2450;
    },
    limit(x: number) {
      if ((bag.built ?? 0) < spans) {
        return Math.min(x, forest.bridge + 16);
      }
      return state.phase === "battle" && x < forest.guardian
        ? Math.min(x, forest.guardian - 20)
        : x;
    },
    encounter(next: MoonState) {
      state = next;
    },
    draw(hero: Hero, time: number, view: Motion) {
      playerX = hero.x;
      const active = inForest(hero);
      if (active) {
        woods ??= woodland(scene);
        woods.update(state, bag, time, !reduced.matches, view);
      } else if (woods) {
        woods.destroy();
        woods = undefined;
        until = 0;
      }
      sky(hero);
      current = active ? interaction(hero, state, bag) : undefined;
      updateButton(time, hero);
      const building = active && (bag.built ?? 0) < spans;
      if (building && Math.abs(playerX - noticeX) > 34) {
        until = 0;
      }
      const notice = time < until && !state.keeper;
      const guide = announce(state, hero, bag);
      const text = notice ? withNotice(guide, message, building) : guide;
      if (hint.classList.contains("building") !== building) {
        hint.classList.toggle("building", building);
      }

      if (hint.textContent !== text) {
        hint.textContent = text;
      }
    },
  };
}
