import type { Journal, Player, QuestIntent } from "@rpg/protocol";
import { atReflection, FLOOR, landmarks } from "@rpg/protocol";
import type Phaser from "phaser";
import { flash } from "./combat";

type Hero = InstanceType<typeof Player>;
const skyline = [
  ["pine", "Pine"],
  ["tower", "Bell tower"],
  ["arch", "Arch"],
] as const;

const paths = {
  pine: "M14 0h4v4h4v4h4v4h-4v4h4v4h4v6H18v6h-4v-6H2v-6h4v-4h4v-4H6V8h4V4h4Z",
  tower: "M14 0h4v2h4v4h4v4h4v2h-4v20H6V12H2v-2h4V6h4V2h4Z M12 14h8v8h-8Z",
  arch: "M0 32V16h4v-4h4V8h16v4h4v4h4v16h-8V18h-4v-2h-8v2H8v14Z",
};
function silhouettes(water: boolean) {
  const row = document.createElement("div");
  row.className = water ? "waterline" : "shoreline";
  row.setAttribute("role", "img");
  row.setAttribute(
    "aria-label",
    water
      ? "Water reflects a pine, a gap and an arch."
      : "Mira drew a pine, a bell tower and an arch."
  );
  for (const [shape] of skyline) {
    const ns = "http://www.w3.org/2000/svg";
    const mark = document.createElementNS(ns, "svg");
    mark.setAttribute("aria-hidden", "true");
    mark.setAttribute("width", "32");
    mark.setAttribute("height", "32");
    if (!water || shape !== "tower") {
      const path = document.createElementNS(ns, "path");
      path.setAttribute("fill-rule", "evenodd");
      path.setAttribute("d", paths[shape]);
      mark.append(path);
    }
    row.append(mark);
  }
  return row;
}

export function mapComparison(
  book: Journal,
  hero: Hero | undefined,
  send: (intent: QuestIntent) => void
) {
  const section = document.createElement("section");
  section.className = "reflection";
  const title = document.createElement("h2");
  const hint = document.createElement("p");
  title.textContent = "Mira’s map";
  section.append(title, silhouettes(false));
  const solved = book.chapter?.landmark;
  if (solved || (hero && atReflection(hero))) {
    section.append(silhouettes(true));
    if (solved) {
      hint.textContent =
        "Map clue · The bell tower is missing. Mira marked its place on the far shore. Ask Bram about the bell.";
    } else {
      hint.textContent = "Which landmark is missing from the water?";
      const choices = document.createElement("div");
      choices.className = "map-choices";
      for (const [action, label] of skyline) {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = label;
        button.onclick = () => send({ id: "reflection", action });
        choices.append(button);
      }
      section.append(hint, choices);
      return section;
    }
  } else {
    hint.textContent =
      "Travel to Moonmeadow. Walk right past the pond to the east stone and open this map there. Lumi will point the way.";
  }
  section.append(hint);
  return section;
}

export function reflection(scene: Phaser.Scene) {
  const x = landmarks.east;
  const pointer = scene.add.graphics().setDepth(2.4);
  pointer
    .fillStyle(0x14_22_39)
    .fillRect(-6, -2, 9, 5)
    .fillRect(0, -5, 3, 11)
    .fillRect(3, -3, 2, 7)
    .fillRect(5, -1, 2, 3);
  pointer
    .fillStyle(0x98_ff_e2)
    .fillRect(-5, -1, 8, 3)
    .fillRect(1, -3, 1, 7)
    .fillRect(2, -2, 2, 5)
    .fillRect(4, 0, 2, 1);
  const pool = scene.add.graphics().setPosition(x, FLOOR).setDepth(0.92);
  pool
    .fillStyle(0x1b_37_53)
    .fillRect(-11, 0, 23, 6)
    .fillRect(-7, 6, 15, 2)
    .fillStyle(0x98_ff_e2)
    .fillRect(-10, 1, 5, 1)
    .fillRect(3, 3, 7, 1)
    .fillRect(-6, 5, 9, 1);
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let wasNear = false;
  return (hero: Hero, book: Journal, away: boolean) => {
    const active = !away && book.mira === "done" && !book.chapter?.landmark;
    pool.setVisible(active);
    const near = active && atReflection(hero);
    if (near && !wasNear && !motion.matches) {
      flash(scene, "moon-halo", x, FLOOR).setScale(0.45);
    }
    wasNear = near;
    pointer.setVisible(
      active && hero.y <= FLOOR && Math.abs(hero.x - x) < 126 && !hero.happy
    );
    if (!pointer.visible) {
      return;
    }
    if (near) {
      pointer
        .setPosition(x, FLOOR - 21)
        .setRotation(Math.PI / 2)
        .setScale(1);
    } else {
      pointer
        .setPosition(hero.foxX, hero.foxY - 22)
        .setRotation(0)
        .setScale(hero.foxX > x ? -1 : 1, 1);
    }
  };
}
