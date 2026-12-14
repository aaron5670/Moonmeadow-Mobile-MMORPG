import type { Player, Slime, WorldState } from "@rpg/protocol";
import { ATTACK, ELITE_HP, HEAL, maxHealth, SLIME_HP } from "@rpg/protocol";
import Phaser from "phaser";
import { Motion } from "./motion";

type Hero = InstanceType<typeof Player>;
const sheets = {
  "blunt-hit": {
    frameWidth: 128,
    frameHeight: 88,
    end: 27,
    x: 64,
    y: 72,
    scale: 0.26,
  },
  "star-fall": {
    frameWidth: 232,
    frameHeight: 172,
    end: 75,
    x: 124,
    y: 150,
    scale: 1,
  },
  "collect-burst": {
    frameWidth: 112,
    frameHeight: 108,
    end: 41,
    x: 56,
    y: 94,
    scale: 0.42,
  },
  "moon-halo": {
    frameWidth: 64,
    frameHeight: 48,
    end: 12,
    x: 26,
    y: 32,
    scale: 1,
  },
  "palm-gust": {
    frameWidth: 32,
    frameHeight: 24,
    end: 7,
    x: 4,
    y: 19,
    scale: 1,
  },
  "healing-bloom": {
    frameWidth: 124,
    frameHeight: 120,
    end: 99,
    x: 62,
    y: 108,
    scale: 0.46,
  },
  "quest-complete": {
    frameWidth: 204,
    frameHeight: 92,
    end: 78,
    x: 102,
    y: 46,
    scale: 0.82,
  },
  "mana-burst": {
    frameWidth: 208,
    frameHeight: 150,
    end: 54,
    x: 104,
    y: 124,
    scale: 0.47,
  },
  thrust: {
    frameWidth: 196,
    frameHeight: 76,
    end: 23,
    x: 34,
    y: 62,
    scale: 0.4,
  },
  "double-slash": {
    frameWidth: 164,
    frameHeight: 108,
    end: 24,
    x: 44,
    y: 92,
    scale: 0.43,
  },
  "sword-slash": {
    frameWidth: 136,
    frameHeight: 104,
    end: 23,
    x: 44,
    y: 92,
    scale: 0.43,
  },
  "hit-spark": {
    frameWidth: 136,
    frameHeight: 80,
    end: 15,
    x: 44,
    y: 64,
    scale: 0.37,
  },
  heal: {
    frameWidth: 80,
    frameHeight: 104,
    end: 57,
    x: 40,
    y: 92,
    scale: 0.44,
  },
};
export function loadCombat(scene: Phaser.Scene) {
  for (const key of ["wing", "beetle", "bloom", "spire", "chest", "opened"]) {
    scene.load.image(key, `/assets/${key}.png`);
  }
  scene.load.image("moon-echo", "/assets/moon-echo.png");
  scene.load.image("crown", "/assets/crown.png");
  scene.load.spritesheet("gear", "/assets/gear.png", {
    frameWidth: 16,
    frameHeight: 16,
  });
  scene.load.image("slime", "/assets/slime.png");
  for (const [key, info] of Object.entries(sheets)) {
    scene.load.spritesheet(key, `/assets/${key}.png`, info);
  }
}
export function flash(
  scene: Phaser.Scene,
  key: keyof typeof sheets,
  x: number,
  y: number,
  left = false
) {
  const sheet = sheets[key];
  if (!scene.anims.exists(key)) {
    scene.anims.create({
      key,
      frames: scene.anims.generateFrameNumbers(key, {
        start: 0,
        end: sheet.end,
      }),
      frameRate: 30,
    });
  }
  const fx = scene.add
    .sprite(x, y, key)
    .setOrigin(
      (left ? sheet.frameWidth - sheet.x : sheet.x) / sheet.frameWidth,
      sheet.y / sheet.frameHeight
    )
    .setScale(sheet.scale)
    .setFlipX(left)
    .setDepth(3.2);
  fx.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => fx.destroy());
  return fx.play(key);
}

function slimeView(scene: Phaser.Scene, elite: boolean) {
  const key = elite ? "crown" : "slime";
  const size = elite ? 1.3 : 1;
  const sprite = scene.add.image(0, 0, key).setOrigin(0.5, 1).setDepth(1.2);
  const health = scene.add
    .rectangle(0, 0, 16, 2, 0xff_65_87)
    .setOrigin(0)
    .setDepth(1.4);
  const warning = scene.add
    .text(0, 0, "!", {
      fontFamily: "monospace",
      fontSize: "11px",
      fontStyle: "bold",
      color: "#ffdf81",
      backgroundColor: "#531d48",
    })
    .setOrigin(0.5, 1)
    .setDepth(3.6);
  const loot = elite ? "gear" : "materials";
  const frame = elite ? 4 : 3;
  const capacity = elite ? ELITE_HP : SLIME_HP;
  let hp = 0;
  let recoilUntil = 0;
  let drop = false;
  const motion = new Motion();
  return {
    draw(
      slime: InstanceType<typeof Slime>,
      time: number,
      stamp: number,
      playTime: number
    ) {
      motion.push(slime.x, slime.y, stamp);
      const { x, y } = motion.sample(playTime);
      if (hp > slime.hp) {
        recoilUntil = time + 155;
      }
      ({ hp } = slime);
      if (drop !== slime.drop) {
        ({ drop } = slime);
        if (drop) {
          sprite.setTexture(loot, frame);
        } else {
          sprite.setTexture(key);
        }
      }
      const recoil = slime.hp ? Math.max(0, (recoilUntil - time) / 155) : 0;
      const bounce = Math.max(0, Math.sin(time * 0.009 + x * 0.03));
      const lift = slime.warning ? 0 : Math.round(bounce * 3);
      sprite
        .setVisible(hp > 0 || drop)
        .setPosition(x, y - lift)
        .setScale(
          size * (slime.warning ? 1.18 : 1) * (1 - 0.24 * recoil),
          size * (slime.warning ? 0.68 : 1) * (1 + 0.32 * recoil)
        );
      if (recoil > 0.67) {
        sprite.setTint(0xff_f1_ae).setTintMode(Phaser.TintModes.FILL);
      } else if (slime.warning) {
        sprite.setTint(0xff_aa_76).setTintMode(Phaser.TintModes.MULTIPLY);
      } else {
        sprite.clearTint();
      }
      warning.setVisible(slime.warning).setPosition(x, y - 18 * size);
      health
        .setVisible(hp > 0)
        .setPosition(x - 8, y - 21 * size)
        .setScale(hp / capacity, 1);
    },
    destroy() {
      sprite.destroy();
      warning.destroy();
      health.destroy();
    },
  };
}

function disable(button: HTMLButtonElement, disabled: boolean) {
  if (button.disabled !== disabled) {
    button.disabled = disabled;
  }
}

export function combatHud(
  scene: Phaser.Scene,
  send: (action: typeof ATTACK | typeof HEAL) => void,
  signal: AbortSignal
) {
  const attack = document.querySelector<HTMLButtonElement>("#attack");
  const heal = document.querySelector<HTMLButtonElement>("#heal");
  const hp = document.querySelector<HTMLProgressElement>("#hp");
  const stats = document.querySelector("#stats");
  const experience = document.createElement("span");
  const fallen = document.querySelector<HTMLElement>("#fallen");
  if (!(attack && heal && hp && stats && fallen)) {
    throw new Error("Missing combat controls");
  }
  const options = { signal };
  attack.addEventListener("click", () => send(ATTACK), options);
  heal.addEventListener("click", () => send(HEAL), options);
  window.addEventListener(
    "keydown",
    (event) => {
      if (
        attack.hidden ||
        event.repeat ||
        document.querySelector("dialog[open]")
      ) {
        return;
      }
      if (event.code === "KeyJ") {
        send(ATTACK);
      }
      if (event.code === "KeyH") {
        send(HEAL);
      }
    },
    options
  );
  const views = new Map<string, ReturnType<typeof slimeView>>();
  const reset = () => {
    for (const view of views.values()) {
      view.destroy();
    }
    views.clear();
    fallen.hidden = true;
    attack.disabled = true;
    heal.disabled = true;
    heal.hidden = true;
    stats.textContent = "";
  };
  signal.addEventListener("abort", reset, { once: true });
  function drawSlimes(
    world: WorldState,
    self: Hero,
    time: number,
    playTime: number
  ) {
    for (const [key, slime] of world.slimes) {
      if (
        Math.abs(slime.x - self.x) > 250 ||
        Math.abs(slime.y - self.y) > 240
      ) {
        views.get(key)?.destroy();
        views.delete(key);
        continue;
      }
      let view = views.get(key);
      if (!view) {
        view = slimeView(scene, slime.elite);
        views.set(key, view);
      }
      view.draw(slime, time, world.simulationMs, playTime);
    }
  }
  return {
    reset,
    draw(world: WorldState, self: Hero, time: number, playTime: number) {
      if (attack.hidden !== (world.area === "home")) {
        attack.hidden = world.area === "home";
      }
      if (world.area === "meadow") {
        drawSlimes(world, self, time, playTime);
      }
      const label = `${self.hp} HP · ${self.xp} XP`;
      const maximum = maxHealth(self);
      if (stats.textContent !== label || hp.max !== maximum) {
        experience.textContent = ` · ${self.xp} XP`;
        stats.replaceChildren(`${self.hp} HP`, experience);
        hp.max = maximum;
        hp.value = self.hp;
        heal.hidden = world.area === "home" || !self.hp || self.hp >= hp.max;
        fallen.hidden = self.hp !== 0;
        if (self.hp === 0) {
          document.querySelector<HTMLDialogElement>("dialog[open]")?.close();
        }
      }
      disable(
        attack,
        world.area === "home" || !(self.hp && self.grounded) || self.swing !== 0
      );
      disable(
        heal,
        world.area === "home" ||
          !self.hp ||
          self.hp === maximum ||
          self.healWait > 0
      );
      const text = self.healWait ? `${self.healWait}s` : "+ Heal";
      if (heal.textContent !== text) {
        heal.textContent = text;
      }
    },
  };
}
