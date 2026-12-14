import type { BellNote, QuestIntent } from "@rpg/protocol";
import { bellPattern, guides, surfaceY } from "@rpg/protocol";
import type Phaser from "phaser";
import type { Nameplate } from "./avatar";
import { flash } from "./combat";

const notes = {
  moon: { label: "☾ Moon", pitch: 1.5 },
  star: { label: "★ Star", pitch: 1.12 },
  wave: { label: "≈ Wave", pitch: 0.84 },
};

export function bellPage(
  solved: boolean,
  near: boolean,
  shell: boolean,
  play: (pitch: number) => void,
  send: (intent: QuestIntent) => void
) {
  const page = document.createElement("section");
  page.className = "bell-page";
  const title = document.createElement("h2");
  title.textContent = "Bram’s bell";
  const line = document.createElement("p");
  page.append(title, line);
  if (solved) {
    line.textContent =
      "Bell clue · A second bell answered from under the water. Someone on the far shore knows our call.";
  } else if (!shell) {
    line.textContent =
      "Find the Gloom shell in the first chest in Crystal Hollow.";
  } else if (near) {
    line.textContent = "Bram taps the shell. Repeat the notes.";
    const pattern = document.createElement("div");
    pattern.textContent = bellPattern
      .map((note) => notes[note].label)
      .join(" → ");
    const entry = document.createElement("output");
    const keys = document.createElement("div");
    const attempt: BellNote[] = [];
    entry.textContent = "Your reply · — — —";
    for (const note of ["moon", "star", "wave"] as const) {
      const key = document.createElement("button");
      key.type = "button";
      key.textContent = notes[note].label;
      key.onclick = () => {
        play(notes[note].pitch);
        const [first, second] = attempt;
        attempt.push(note);
        entry.textContent = attempt
          .map((value) => notes[value].label)
          .join(" → ");
        if (first && second) {
          for (const item of keys.querySelectorAll("button")) {
            item.disabled = true;
          }
          send({ id: "bell", notes: [first, second, note] });
        }
      };
      keys.append(key);
    }
    page.append(pattern, entry, keys);
  } else {
    line.textContent =
      "Bring the Gloom shell to Bram at Ember Forge. You can wear it.";
  }
  return page;
}

export function forgeBell(scene: Phaser.Scene, play: (pitch: number) => void) {
  const x = guides.bram.x - 22;
  const bell = scene.add.graphics().setDepth(0.96).setVisible(false);
  bell
    .fillStyle(0x24_15_30)
    .fillRect(-2, -8, 4, 3)
    .fillRect(-5, -6, 10, 9)
    .fillRect(-7, 1, 14, 4)
    .fillRect(-2, 5, 4, 2)
    .fillStyle(0xbc_63_33)
    .fillRect(-4, -4, 8, 7)
    .fillStyle(0xff_d8_76)
    .fillRect(-3, -5, 6, 2)
    .fillRect(-4, -3, 3, 5)
    .fillRect(-6, 2, 12, 2)
    .fillRect(-1, 5, 2, 1);
  const reply = scene.add
    .text(guides.bram.x + 16, 0, "The bell answers!", {
      fontFamily: "monospace",
      fontSize: "10px",
      color: "#ffe89c",
      backgroundColor: "#19172dee",
      padding: { x: 4, y: 2 },
    })
    .setOrigin(0.5, 1)
    .setDepth(3)
    .setVisible(false);
  const notice = { x: reply.x, y: 0, width: reply.width };
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let until = 0;
  return {
    reset() {
      until = 0;
      reply.setVisible(false);
      bell.setVisible(false);
    },
    ring() {
      if (!bell.visible || scene.time.now < until) {
        return;
      }
      until = scene.time.now + 2000;
      play(0.72);
      if (!motion.matches) {
        flash(scene, "moon-halo", x, bell.y);
      }
    },
    draw(skyline: string, away: boolean, time: number, placed: Nameplate[]) {
      bell.setVisible(!away);
      const active = !away && time < until;
      reply.setVisible(active);
      if (away) {
        return false;
      }
      const y = surfaceY(skyline, guides.bram.x) - 38;
      bell
        .setPosition(x, y)
        .setAngle(
          active && !motion.matches ? Math.sin((until - time) / 85) * 14 : 0
        );
      if (active) {
        reply.setY(y - 36);
        notice.y = reply.y - reply.height / 2;
        placed.push(notice);
      }
      return active;
    },
  };
}
