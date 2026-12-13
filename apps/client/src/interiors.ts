import type { Villager } from "@rpg/protocol";
import { DEPTH, guides, shops, villagers } from "@rpg/protocol";
import type Phaser from "phaser";

const fronts = { mira: "market", bram: "forge", elara: "clinic" };
const accents = { mira: 0x32_8c_92, bram: 0xc6_53_45, elara: 0x94_63_ae };
export function loadShops(scene: Phaser.Scene) {
  for (const key of [...Object.values(fronts), "potion"]) {
    scene.load.image(key, `/assets/${key}.png`);
  }
  scene.load.spritesheet("coin-spin", "/assets/coin-spin.png", {
    frameWidth: 56,
    frameHeight: 56,
  });
}
type Ink = Phaser.GameObjects.Graphics;
function windowPane(g: Ink, x: number) {
  g.fillStyle(0x17_14_2a).fillRect(x - 2, -63, 26, 34);
  g.fillStyle(0x53_62_98).fillRect(x, -61, 22, 30);
  g.fillStyle(0xfd_e5_b0).fillRect(x + 4, -57, 5, 5);
  for (let i = 0; i < 5; i += 1) {
    g.fillStyle(0x31_40_67).fillRect(x + i * 4, -38 - i * 2, 5, 7 + i * 2);
  }
  g.fillStyle(0x30_1f_38)
    .fillRect(x + 10, -61, 2, 30)
    .fillRect(x, -48, 22, 2);
  g.fillStyle(0xaa_5e_48).fillRect(x - 4, -32, 30, 3);
}
function fireplace(g: Ink) {
  g.fillStyle(0x30_23_39).fillRect(-69, -82, 28, 69);
  for (let j = 0; j < 8; j += 1) {
    for (let i = 0; i < 3; i += 1) {
      g.fillStyle((j + i) % 2 ? 0x67_42_53 : 0x56_37_4d).fillRect(
        -68 + i * 9,
        -81 + j * 7,
        8,
        6
      );
    }
  }
  g.fillStyle(0x1e_13_25).fillRect(-70, -26, 30, 26);
  g.fillStyle(0xa5_62_4b).fillRect(-72, -29, 34, 4);
  for (let i = 0; i < 5; i += 1) {
    const height = 8 + ((i * 7) % 12);
    g.fillStyle(0xf2_63_36).fillRect(-67 + i * 5, -height, 5, height);
    g.fillStyle(0xff_cd_62).fillRect(-67 + i * 5, 5 - height, 5, height - 5);
  }
}
function shelves(
  scene: Phaser.Scene,
  hall: Phaser.GameObjects.Container,
  g: Ink,
  id: Villager
) {
  for (const shelf of [-59, -40]) {
    g.fillStyle(0x28_19_2a).fillRect(40, shelf, 30, 4);
    g.fillStyle(0xca_78_51).fillRect(39, shelf, 32, 1);
    for (let i = 0; i < 3; i += 1) {
      const frame = id === "bram" ? 2 : i;
      const item = scene.add
        .image(
          45 + i * 10,
          shelf,
          id === "elara" ? "potion" : "materials",
          id === "elara" ? undefined : frame
        )
        .setOrigin(0.5, 1)
        .setScale(0.64);
      hall.add(item);
    }
  }
}
export function facade(scene: Phaser.Scene, id: Villager) {
  return scene.add
    .image(guides[id].x, 0, fronts[id])
    .setOrigin(0.5, 1)
    .setScale(1.25)
    .setDepth(0.4);
}
function room(scene: Phaser.Scene, id: Villager) {
  const { x } = shops[id];
  const hue = accents[id];
  const hall = scene.add.container(x, DEPTH).setDepth(0.25).setVisible(false);
  const g = scene.add.graphics();
  hall.add(g);
  g.fillStyle(0x15_13_2b).fillRect(-360, -340, 720, 660);
  for (let i = -80; i < 80; i += 8) {
    g.fillStyle(i % 16 ? 0x55_30_47 : 0x60_35_49).fillRect(i, -88, 7, 88);
    g.fillStyle(0x93_50_49).fillRect(i, -86, 1, 80);
  }
  g.fillStyle(0x29_1e_34)
    .fillRect(-80, -86, 160, 8)
    .fillRect(-80, -12, 160, 12);
  for (const post of [-80, -35, 31, 76]) {
    g.fillStyle(0x29_1a_30).fillRect(post - 2, -84, 9, 84);
    g.fillStyle(0x9d_51_42).fillRect(post, -82, 3, 78);
  }
  for (let i = 0; i < 16; i += 1) {
    g.fillStyle(0x30_1e_32).fillRect(-80 + i * 3, -84 - i * 2, 160 - i * 6, 2);
    g.fillStyle(0xa0_5e_50)
      .fillRect(-80 + i * 3, -86 - i * 2, 4, 2)
      .fillRect(76 - i * 3, -86 - i * 2, 4, 2);
  }
  for (let i = 0; i < 6; i += 1) {
    const y = -86 - i * 5;
    const inset = i * 8;
    g.fillStyle(0x54_30_46).fillRect(-76 + inset, y, 152 - 2 * inset, 1);
  }
  g.fillStyle(0x9d_51_42).fillRect(-82, -84, 164, 3);
  g.fillStyle(0x1e_16_2e).fillRect(-14, -108, 28, 21);
  g.fillStyle(hue).fillRect(-12, -106, 24, 17);
  for (let i = 0; i < 11; i += 1) {
    const span = 5 - Math.abs(5 - i);
    g.fillStyle(0xff_da_80).fillRect(-span, -103 + i, span * 2 + 1, 1);
  }
  windowPane(g, -14);
  if (id === "bram") {
    fireplace(g);
  } else {
    windowPane(g, -65);
  }
  shelves(scene, hall, g, id);
  for (const lamp of [-28, 25]) {
    g.fillStyle(0x19_13_27)
      .fillRect(lamp, -80, 1, 23)
      .fillRect(lamp - 4, -57, 9, 14);
    for (let r = 23; r > 0; r -= 3) {
      g.fillStyle(0xff_ac_49, 0.06).fillCircle(lamp, -50, r);
    }
    g.fillStyle(0xff_9f_4f).fillRect(lamp - 3, -55, 7, 10);
    g.fillStyle(0xff_ec_9c).fillRect(lamp - 2, -54, 5, 8);
  }
  g.fillStyle(0x9c_5b_46).fillRect(-82, 0, 164, 5);
  g.fillStyle(0x41_23_37).fillRect(-82, 5, 164, 10);
  g.fillStyle(hue).fillRect(-43, -2, 86, 5);
  for (let i = -38; i <= 38; i += 6) {
    g.fillStyle(0xff_ce_81).fillRect(i, 0, 3, 1);
  }
  hall.add(scene.add.image(17, -7, id).setOrigin(0.5, 1));
  const counter = scene.add.graphics();
  counter.fillStyle(0x22_16_28).fillRect(1, -10, 49, 11);
  counter.fillStyle(0xbc_69_4e).fillRect(0, -11, 51, 3);
  counter.fillStyle(hue).fillRect(5, -8, 41, 7);
  counter.fillStyle(0xff_cc_79).fillRect(6, -6, 39, 1);
  hall.add(counter);
  const coin = scene.add
    .sprite(37, -10, "coin-spin")
    .setOrigin(0.5, 48 / 56)
    .setScale(0.65);
  hall.add(coin);
  return (active: boolean) => {
    hall.setVisible(active);
    if (active) {
      coin.play("coin-spin");
    } else {
      coin.stop();
    }
  };
}
export function storefronts(scene: Phaser.Scene) {
  if (!scene.anims.exists("coin-spin")) {
    scene.anims.create({
      key: "coin-spin",
      frames: scene.anims.generateFrameNumbers("coin-spin", {
        start: 0,
        end: 47,
      }),
      frameRate: 30,
      repeat: -1,
    });
  }
  const rooms = villagers.map((id) => ({ id, show: room(scene, id) }));
  return (current?: Villager) => {
    for (const entry of rooms) {
      entry.show(entry.id === current);
    }
  };
}
