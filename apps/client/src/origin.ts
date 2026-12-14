import type { Chapter, LumiChoice, Player, QuestIntent } from "@rpg/protocol";
import { atPond, FLOOR, POND_X } from "@rpg/protocol";
import type Phaser from "phaser";
import { flash } from "./combat";

type Hero = InstanceType<typeof Player>;

export const memories: Record<LumiChoice, string> = {
  food: "Lumi brings you a berry.",
  wait: "Lumi sits quietly beside you.",
  reflection: "Lumi taps your reflection.",
};

function pond(scene: Phaser.Scene) {
  const water = scene.add.graphics().setPosition(POND_X, FLOOR).setDepth(0.92);
  water
    .fillStyle(0x13_20_39)
    .fillRect(-20, -2, 40, 9)
    .fillRect(-16, -4, 32, 13)
    .fillStyle(0x39_91_9a)
    .fillRect(-19, -1, 38, 7)
    .fillRect(-15, -3, 30, 11)
    .fillStyle(0x21_46_68)
    .fillRect(-17, 0, 34, 5)
    .fillRect(-12, -2, 24, 9)
    .fillStyle(0x77_ea_d5)
    .fillRect(-13, 1, 7, 1)
    .fillRect(8, 4, 7, 1)
    .fillRect(-9, 6, 6, 1)
    .fillStyle(0x24_4a_44)
    .fillRect(-18, -10, 2, 10)
    .fillRect(17, -7, 2, 8)
    .fillStyle(0xef_aa_68)
    .fillRect(-18, -12, 2, 4)
    .fillRect(17, -9, 2, 4)
    .fillStyle(0xff_df_84)
    .fillRect(-1, -3, 3, 10)
    .fillRect(-4, 1, 9, 2)
    .fillStyle(0xff_f7_cc)
    .fillRect(0, -5, 1, 10)
    .fillRect(-2, 1, 5, 1);
  return water;
}

function prints(scene: Phaser.Scene) {
  const trail = scene.add.graphics().setPosition(POND_X, FLOOR).setDepth(0.97);
  trail.fillStyle(0xd0_fd_ff);
  for (const [x, y] of [
    [7, 4],
    [14, 1],
    [21, 4],
    [28, 1],
  ] as const) {
    trail
      .fillRect(x, y, 2, 2)
      .fillRect(x + 2, y - 1, 1, 1)
      .fillRect(x + 3, y + 1, 1, 1);
  }
  return trail;
}

function greeting(chapter: Chapter | undefined) {
  if (chapter?.origin !== "done" && !(chapter?.paused && chapter.lumi)) {
    return "";
  }
  return chapter?.lumi ? memories[chapter.lumi] : "Meet Lumi · Journal (Q)";
}
function guide(hero: Hero, chapter: Chapter | undefined) {
  if (
    !chapter ||
    chapter.paused ||
    chapter.origin === "done" ||
    !hero.hp ||
    Math.abs(hero.x - POND_X) > 300 ||
    hero.y > 480
  ) {
    return "";
  }
  if (Math.abs(hero.x - POND_X) > 40) {
    return hero.x < POND_X
      ? "Follow the star to the pond →"
      : "← Follow the star to the pond";
  }
  if (chapter.origin === "jump") {
    return "Jump (▲) by the pond star";
  }
  return hero.grounded ? "Inspect reflection (T)" : "Land by the star";
}

export function fallingStar(
  scene: Phaser.Scene,
  send: (intent: QuestIntent) => void,
  signal: AbortSignal
) {
  const water = pond(scene);
  const trail = prints(scene);
  const spirit = scene.add
    .image(POND_X, FLOOR - 5, "moon-echo")
    .setOrigin(0.5, 1)
    .setDepth(0.96)
    .setAlpha(0.85);
  const bar = document.querySelector<HTMLElement>("#origin");
  const lead = document.querySelector<HTMLElement>("#origin-lead");
  const inspect = document.querySelector<HTMLButtonElement>("#inspect-star");
  const skip = document.querySelector<HTMLButtonElement>("#skip-star");
  if (!(bar && lead && inspect && skip)) {
    throw new Error("Missing pond controls");
  }
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let shown = false;
  let message = "";
  let until = 0;
  let previous = "";
  const reset = () => {
    shown = false;
    message = "";
    bar.hidden = true;
    water.setVisible(false);
    spirit.setVisible(false);
    trail.setVisible(false);
  };
  reset();
  inspect.addEventListener(
    "click",
    () => send({ id: "origin", action: "inspect" }),
    { signal }
  );
  skip.addEventListener("click", () => send({ id: "origin", action: "skip" }), {
    signal,
  });
  function drawPond(near: boolean, chapter: Chapter | undefined) {
    const reveal = Boolean(near && chapter?.lumi);
    if (reveal && !spirit.visible && !motion.matches) {
      flash(scene, "moon-halo", POND_X, FLOOR - 6);
    }
    spirit.setVisible(reveal);
    trail.setVisible(reveal);
    if (!shown && near && chapter?.origin === "jump" && !chapter.paused) {
      shown = true;
      if (!motion.matches) {
        flash(scene, "star-fall", POND_X, FLOOR).setScale(0.52).setDepth(0.96);
      }
    }
  }
  return {
    reset,
    interact() {
      if (!(bar.hidden || inspect.hidden)) {
        inspect.click();
      }
    },
    sync(
      before: Chapter | undefined,
      after: Chapter | undefined,
      error?: string
    ) {
      if (error && !bar.hidden) {
        message = error;
        until = scene.time.now + 2300;
      } else if (before?.origin === "inspect" && after?.origin === "done") {
        message = "The star sinks. Lumi watches the water.";
        until = scene.time.now + 5200;
        if (!motion.matches) {
          flash(scene, "collect-burst", POND_X, FLOOR);
        }
      } else if (after?.origin === "jump" && before?.origin !== "jump") {
        shown = false;
        message = "";
      }
    },
    draw(
      hero: Hero,
      chapter: Chapter | undefined,
      time: number,
      away: boolean
    ) {
      water.setVisible(!away);
      const near = !away && atPond(hero);
      drawPond(near, chapter);
      const note = near && time < until ? message : "";
      const meet = near ? greeting(chapter) : "";
      const label = away ? "" : note || meet || guide(hero, chapter);
      const canInspect =
        near &&
        hero.grounded &&
        !note &&
        chapter?.origin === "inspect" &&
        !chapter.paused;
      if (
        previous === label &&
        bar.hidden === !label &&
        inspect.hidden === !canInspect
      ) {
        return;
      }
      previous = label;
      bar.hidden = !label;
      lead.textContent = canInspect ? "" : label;
      lead.hidden = canInspect;
      inspect.hidden = !canInspect;
      skip.hidden = Boolean(note || meet);
    },
  };
}
