import type { Inventory, Player, WorldState } from "@rpg/protocol";
import {
  atGate,
  CHESTS,
  chestAt,
  DEPTH,
  ENTRY,
  inside,
  MELEE_REACH,
  MOONSTEP_REACH,
  ROOMS,
  radius,
} from "@rpg/protocol";
import type Phaser from "phaser";
import { flash } from "./combat";

type Hero = InstanceType<typeof Player>;

function shrine(g: Phaser.GameObjects.Graphics, x: number) {
  const hue = x >= 4224 ? 0xff_8c_70 : 0x55_cf_c4;
  for (let i = 0; i < 7; i += 1) {
    const y = 16 + i * 8;
    g.fillStyle(0x20_1e_3d)
      .fillRect(x, y, 12, 7)
      .fillRect(x + 54, y, 10, 7);
    g.fillStyle(0x31_2a_4b)
      .fillRect(x, y, 3, 7)
      .fillRect(x + 61, y, 3, 7);
    g.fillStyle(0x19_1a_35).fillRect(x + 12, y, 42, 7 - i);
    g.fillStyle(0x28_25_48).fillRect(
      x + i * 5,
      -96,
      4,
      4 + ((i * 33 + x) % 16)
    );
  }
  for (let r = 16; r > 0; r -= 3) {
    g.fillStyle(hue, 0.055).fillCircle(x + 32, -56, r);
  }
  for (let i = -5; i <= 5; i += 1) {
    const w = 5 - Math.abs(i);
    g.fillStyle(hue).fillRect(x + 32 - w, -56 + i * 2, w + 1, 2);
    g.fillStyle(0xff_f2_bd).fillRect(x + 32, -56 + i * 2, w, 2);
  }
  for (let i = 0; i < 13; i += 1) {
    g.fillStyle(hue, 0.45).fillRect(
      x + 8 + ((i * 17 + x) % 48),
      -8 - ((i * 31 + x) % 37),
      1,
      1
    );
  }
}
function cavern(scene: Phaser.Scene) {
  const hall = scene.add.container(0, DEPTH).setDepth(0.1).setVisible(false);
  const g = scene.add.graphics();
  hall.add(g);
  g.fillStyle(0x10_10_26).fillRect(3550, -350, 1100, 650);
  for (let x = 3840; x < 4352; x += 64) {
    g.fillStyle(0x21_20_41).fillRect(x, -96, 64, 96);
    for (let j = 0; j < 7; j += 1) {
      g.fillStyle(0x13_16_34).fillRect(
        x + 6 + j * 3,
        -58 - j * 4,
        52 - j * 6,
        58 + j * 4
      );
      g.fillStyle(0x43_39_67)
        .fillRect(x + 5 + j * 3, -59 - j * 4, 3, 5)
        .fillRect(x + 56 - j * 3, -59 - j * 4, 3, 5);
    }
    g.fillStyle(0x36_32_59)
      .fillRect(x, -94, 6, 94)
      .fillRect(x + 58, -94, 6, 94);
    g.fillStyle(0x64_55_83)
      .fillRect(x + 1, -85, 2, 79)
      .fillRect(x, -64, 9, 3)
      .fillRect(x + 55, -64, 9, 3);
    shrine(g, x);
    g.fillStyle(0x29_47_60).fillRect(x, -5, 64, 6);
    for (let i = 0; i < 4; i += 1) {
      const left = x + i * 16;
      g.fillStyle(0x38_36_59).fillRect(left, 0, 15, 9);
      g.fillStyle(0x79_e2_ce).fillRect(left, 0, 15, 2);
      g.fillStyle(0x25_25_46).fillRect(left + 4, 10, 15, 6);
    }
    hall.add(
      scene.add
        .image(x + 4, 0, "spire")
        .setOrigin(0.5, 1)
        .setAlpha(0.72)
    );
    hall.add(
      scene.add
        .image(x + 43, -96, "spire")
        .setOrigin(0.5, 0)
        .setFlipY(true)
        .setAlpha(0.48)
    );
  }
  return hall;
}
function seals(scene: Phaser.Scene, hall: Phaser.GameObjects.Container) {
  return ROOMS.map((room) => {
    const gate = scene.add.graphics();
    const x = room.x + 26;
    gate.fillStyle(0x10_10_26).fillRect(x - 7, -96, 14, 34);
    gate.fillStyle(0x50_41_6b).fillRect(x - 10, -65, 20, 5);
    gate.fillStyle(0xdb_98_58).fillRect(x - 9, -62, 18, 1);
    hall.add(gate);
    const bars = scene.add.graphics();
    for (let i = -1; i <= 1; i += 1) {
      bars.fillStyle(0x58_43_70).fillRect(x + i * 5 - 1, -60, 3, 60);
      bars.fillStyle(0xd0_83_78).fillRect(x + i * 5, -60, 1, 60);
    }
    bars.fillStyle(0x24_18_39).fillRect(x - 6, -30, 13, 13);
    bars
      .fillStyle(0xff_b4_63)
      .fillRect(x - 3, -25, 7, 6)
      .fillRect(x - 2, -28, 5, 4);
    bars.fillStyle(0x61_34_54).fillRect(x, -24, 1, 3);
    hall.add(bars);
    return bars;
  });
}

function encounter(scene: Phaser.Scene) {
  const hall = cavern(scene);
  const locks = seals(scene, hall);
  let stage = -1;
  const foe = scene.add.image(0, 0, "wing").setOrigin(0.5, 1).setDepth(1.35);
  const zone = scene.add
    .rectangle(0, DEPTH, 1, 1, 0xff_55_65)
    .setOrigin(0.5, 1)
    .setDepth(0.7);
  const chests = CHESTS.map((chest) => {
    const image = scene.add.image(chest.x, 0, "chest").setOrigin(0.5, 1);
    hall.add(image);
    return { chest, image };
  });
  let hp = 0;
  let recoilUntil = 0;
  let pulse = 0;
  function hide() {
    stage = -1;
    hall.setVisible(false);
    foe.setVisible(false);
    zone.setVisible(false);
    hp = 0;
  }
  hide();
  function drawChests(bag: Inventory) {
    for (const { chest, image } of chests) {
      image.setVisible(stage >= chest.stage);
      const key = bag[chest.item] ? "opened" : "chest";
      if (image.texture.key !== key) {
        image.setTexture(key);
      }
    }
  }
  function drawHall(state: WorldState, bag: Inventory) {
    if (!hall.visible) {
      ({ pulse } = state);
    }
    if (stage !== state.stage) {
      const previous = ROOMS[stage];
      if (previous && state.stage > stage) {
        flash(scene, "mana-burst", previous.x, DEPTH);
      }
      ({ stage } = state);
      for (const [index, bars] of locks.entries()) {
        bars.setVisible(index >= stage);
      }
    }
    hall.setVisible(true);
    drawChests(bag);
    if (pulse !== state.pulse) {
      flash(scene, "mana-burst", state.aim, DEPTH);
      ({ pulse } = state);
    }
  }
  function draw(state: WorldState, time: number, bag: Inventory) {
    drawHall(state, bag);
    const current = ROOMS[state.stage];
    foe.setVisible(Boolean(current));
    zone.setVisible(Boolean(state.tell));
    if (!current) {
      hp = 0;
      return;
    }
    if (foe.texture.key !== current.sprite) {
      foe.setTexture(current.sprite);
      hp = 0;
      recoilUntil = 0;
    }
    if (hp > state.foeHp) {
      recoilUntil = time + 180;
    }
    hp = state.foeHp;
    const recoil = Math.max(0, (recoilUntil - time) / 180);
    const beat = Math.sin(time * 0.008);
    const lift = state.stage === 0 ? 10 + beat * 5 : 0;
    foe
      .setPosition(current.x + Math.round(4 * recoil), DEPTH - Math.round(lift))
      .setScale(1 - 0.2 * recoil, 1 + beat * 0.06 + 0.12 * recoil);
    if (state.tell) {
      foe.setTint(0xff_b4_9e);
      zone
        .setPosition(state.aim, DEPTH)
        .setScale(radius(state.tell) * 2, state.tell === "roots" ? 56 : 7)
        .setAlpha(0.65 + 0.15 * Math.sin(time * 0.021));
    } else {
      foe.clearTint();
    }
  }
  return { draw, hide };
}

function instruction(state: WorldState, hero: Hero) {
  const room = ROOMS[state.stage];
  if (!room) {
    return hero.x >= 4310 ? "Hollow cleared" : "Hollow cleared · Chest →";
  }
  const distance = room.x - hero.x;
  let cue = distance > MELEE_REACH ? "Moonstep!" : "Attack!";
  if (distance > MOONSTEP_REACH) {
    cue = "Move right →";
  }
  if (state.tell === "quake") {
    cue = "Quake…";
  }
  if (state.tell === "jump") {
    cue = "Jump now!";
  }
  if (state.tell === "roots") {
    cue = "Leave red!";
  }
  return `${room.name} · ${state.foeHp}/${room.hp} · ${cue}`;
}
function interaction(hero: Hero, state: WorldState, bag: Inventory) {
  if (!(hero.hp && hero.grounded)) {
    return "";
  }
  if (atGate(hero)) {
    return "Crystal Hollow";
  }
  if (!inside(hero)) {
    return "";
  }
  const chest = chestAt(hero.x, state.stage);
  if (chest && !bag[chest.item]) {
    return "Open chest";
  }
  if (hero.x <= ENTRY + 24 || hero.x >= 4310) {
    return "Return home";
  }
  return "";
}
export function hollowView(
  scene: Phaser.Scene,
  send: (action: "gate" | "open") => void,
  signal: AbortSignal
) {
  const button = document.querySelector<HTMLButtonElement>("#explore");
  const status = document.querySelector<HTMLElement>("#encounter");
  const notice = document.querySelector<HTMLElement>("#treasure");
  if (!(button && status && notice)) {
    throw new Error("Missing Hollow controls");
  }
  const view = encounter(scene);
  let inventory: Inventory = {};
  let until = 0;
  let action: "gate" | "open" = "gate";
  let ready = 0;
  function reset() {
    if (button && status && notice) {
      button.hidden = true;
      status.hidden = true;
      notice.hidden = true;
    }
    inventory = {};
    view.hide();
    until = 0;
  }
  signal.addEventListener("abort", reset, { once: true });
  const drawAction = (state: WorldState, hero: Hero, time: number) => {
    const label = interaction(hero, state, inventory);
    if (button.textContent !== label || button.hidden === Boolean(label)) {
      action = label === "Open chest" ? "open" : "gate";
      button.textContent = label;
      button.hidden = !label;
    }
    const blocked = Boolean(hero.swing) || time < ready;
    if (button.disabled !== blocked) {
      button.disabled = blocked;
    }
  };
  const use = () => {
    if (!(button.hidden || button.disabled)) {
      ready = scene.time.now + 525;
      send(action);
    }
  };
  button.addEventListener("click", use, { signal });
  window.addEventListener(
    "keydown",
    (event) => {
      if (
        event.code === "KeyR" &&
        !event.repeat &&
        !document.querySelector("dialog[open]")
      ) {
        use();
      }
    },
    { signal }
  );
  return {
    reset,
    items(bag: Inventory) {
      inventory = bag;
    },
    prize(item: unknown) {
      const chest = CHESTS.find((entry) => entry.item === item);
      if (!chest) {
        return;
      }
      flash(scene, "heal", chest.x, DEPTH);
      notice.textContent = `+${chest.name} · +${chest.xp} XP · Backpack → Gear`;
      until = scene.time.now + 3200;
    },
    draw(state: WorldState, hero: Hero, time: number) {
      drawAction(state, hero, time);
      const active = inside(hero);
      const hideLoot = time >= until || !active;
      if (notice.hidden !== hideLoot) {
        notice.hidden = hideLoot;
      }
      if (!active) {
        if (!status.hidden) {
          view.hide();
          status.hidden = true;
        }
        return;
      }
      if (status.hidden) {
        status.hidden = false;
      }
      const text = instruction(state, hero);
      if (status.textContent !== text) {
        status.textContent = text;
      }
      view.draw(state, time, inventory);
    },
  };
}
