import type { Journal, QuestIntent, sproutSite } from "@rpg/protocol";
import { DEPTH, gateX, guides, ROOMS, surfaceY } from "@rpg/protocol";
import type Phaser from "phaser";
import { flash } from "./combat";

export function sproutPage(
  book: Journal,
  site: ReturnType<typeof sproutSite>,
  thorn: boolean,
  nearElara: boolean,
  send: (intent: QuestIntent) => void
) {
  const page = document.createElement("section");
  page.className = "sprout-page";
  const title = document.createElement("h2");
  title.textContent = "Elara’s compass";
  const line = document.createElement("p");
  page.append(title, line);
  const control = (label: string, action: "examine" | "window" | "garden") => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.onclick = () => send({ id: "sprout", action });
    page.append(button);
  };
  const sprout = book.chapter?.sprout;
  if (sprout === "carried") {
    if (book.elara !== "done") {
      line.textContent = thorn
        ? "The sprout clings to a fleck of silver sand. Show Elara your Bloomthorn, then plant the sprout."
        : "Silver sand clings to the sprout. Take Bloomthorn from the last chest and show it to Elara.";
    } else if (nearElara) {
      line.textContent =
        "Silver sand clings to the roots. Elara asks where to plant the sprout.";
      control("By the window", "window");
      control("In the garden", "garden");
    } else {
      line.textContent =
        "Take the sprout to Elara at Dew Apothecary to plant it.";
    }
  } else if (sprout) {
    const place = sprout === "window" ? "window" : "garden";
    line.textContent =
      "Compass clue · From the " +
      place +
      ", the sprout bends west toward a shore that is no longer there. Follow it to Willowbrook crossing.";
  } else if (site === "roots") {
    line.textContent = "A silver sprout pushes through Elder Bloom’s roots.";
    control("Examine sprout", "examine");
  } else if (site === "pollen" && thorn) {
    line.textContent =
      "Pollen from Elder Bloom stirs beside your Bloomthorn. A silver sprout unfolds at the gate.";
    control("Examine sprout", "examine");
  } else {
    line.textContent = thorn
      ? "Find silver pollen at the Crystal Hollow gate. You can keep Bloomthorn equipped."
      : "Silver pollen leads into Crystal Hollow. After Elder Bloom falls, study the sprout by its roots or bring Bloomthorn back to this gate.";
  }
  return page;
}

export function compass(scene: Phaser.Scene) {
  const plant = scene.add.graphics().setDepth(0.98).setVisible(false);
  plant
    .fillStyle(0x10_20_33)
    .fillRect(-2, -14, 5, 14)
    .fillRect(-6, -11, 12, 6)
    .fillStyle(0x48_c7_98)
    .fillRect(-1, -12, 2, 12)
    .fillRect(-5, -10, 4, 3)
    .fillRect(1, -8, 4, 2)
    .fillStyle(0xc5_ff_f2)
    .fillRect(-5, -10, 3, 1)
    .fillRect(3, -9, 2, 1)
    .fillRect(-1, -18, 2, 7)
    .fillRect(-3, -16, 6, 3)
    .fillStyle(0xff_cd_6b)
    .fillRect(-1, -16, 2, 3);
  const pollen = scene.add.graphics().setDepth(0.98).setVisible(false);
  pollen
    .fillStyle(0xa6_ff_f6)
    .fillRect(-5, -5, 2, 2)
    .fillRect(3, -8, 2, 2)
    .fillRect(0, -14, 2, 2)
    .fillStyle(0xff_db_87)
    .fillRect(-3, -11, 1, 1)
    .fillRect(3, -3, 1, 1);
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let bendAt = 0;
  let pending = false;
  function bend(x: number, y: number, time: number, open: boolean) {
    if (motion.matches) {
      pending = false;
      bendAt = 0;
      return 1;
    }
    if (pending) {
      if (open) {
        return 0;
      }
      pending = false;
      bendAt = time;
      flash(scene, "heal", x, y);
    }
    return bendAt ? Math.min(1, (time - bendAt) / 800) : 1;
  }
  return {
    planted() {
      pending = true;
    },
    draw(
      book: Journal,
      stage: number,
      skyline: string,
      away: boolean,
      time: number,
      open: boolean
    ) {
      const sprout = book.chapter?.sprout;
      pollen.setVisible(!(away || sprout));
      if (pollen.visible) {
        pollen.setPosition(gateX + 20, surfaceY(skyline, gateX + 20));
      }
      const planted = sprout === "garden" || sprout === "window";
      plant.setVisible(
        !away && (planted || (!sprout && stage === ROOMS.length))
      );
      if (!plant.visible) {
        bendAt = 0;
        pending = false;
        return;
      }
      if (!planted) {
        plant.setPosition(ROOMS[2].x, DEPTH).setAngle(0);
        return;
      }
      const x = guides.elara.x + (sprout === "garden" ? -34 : -16);
      const y = surfaceY(skyline, x) - (sprout === "window" ? 21 : 0);
      const fraction = bend(x, y, time, open);
      plant.setPosition(x, y).setAngle(-48 * fraction);
    },
  };
}
