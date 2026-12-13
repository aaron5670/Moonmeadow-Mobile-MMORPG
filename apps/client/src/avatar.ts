import type { Appearance, Player } from "@rpg/protocol";
import { FRAMES } from "@rpg/protocol";
import Phaser from "phaser";
import { flash } from "./combat";

// Keep row offsets in sync with art/adventurers.px.js.
export function rows(look: Appearance, target: number[] = []) {
  target[0] = look.skin;
  target[1] = 19 + look.outfit * 5 + look.fabric;
  target[2] = 4 + look.hair * 5 + look.hairColor;
  target[3] = 34 + look.scarf;
  return target;
}

export class Avatar {
  private readonly fox: Phaser.GameObjects.Image;
  private readonly heart: Phaser.GameObjects.Image;
  private readonly layers: Phaser.GameObjects.Image[];
  private readonly label: Phaser.GameObjects.Text;
  private readonly offsets: number[] = [];
  private readonly frames: number[] = [];
  private visible = true;
  private hp = -1;
  private swing = 0;
  private released = 0;
  private x = 0;
  private y = 0;
  private width = 0;
  constructor(scene: Phaser.Scene, local: boolean, pet: () => void) {
    this.fox = scene.add
      .image(0, 0, "life", 0)
      .setOrigin(0.5, 1)
      .setDepth(local ? 0.9 : 0.6);
    this.heart = scene.add
      .image(0, 0, "life", 4)
      .setOrigin(0.5, 1)
      .setDepth(2.9)
      .setVisible(false);
    if (local) {
      this.fox
        .setInteractive(
          new Phaser.Geom.Rectangle(0, -6, 24, 24),
          Phaser.Geom.Rectangle.Contains
        )
        .on(Phaser.Input.Events.POINTER_DOWN, pet);
    }
    this.layers = Array.from({ length: 4 }, () =>
      scene.add
        .image(0, 0, "adventurers")
        .setOrigin(0.5, 1)
        .setDepth(local ? 2 : 1)
    );
    this.label = scene.add
      .text(0, 0, "", {
        fontFamily: "monospace",
        fontSize: "12px",
        fontStyle: "bold",
        color: local ? "#91ffdc" : "#fff1c8",
        backgroundColor: "#19172dee",
        padding: { x: 5, y: 2 },
      })
      .setOrigin(0.5, 1)
      .setDepth(local ? 4 : 3);
  }
  private fight(player: InstanceType<typeof Player>) {
    const { scene } = this.fox;
    const { now } = scene.time;
    if (this.hp >= 0 && this.hp !== player.hp) {
      flash(
        scene,
        this.hp > player.hp ? "hit-spark" : "heal",
        player.x,
        player.y
      );
    }
    this.hp = player.hp;
    if (player.swing !== this.swing) {
      this.swing = player.swing;
      this.released = now + 85;
    }
    if (this.swing === 0) {
      return 0;
    }
    if (now < this.released) {
      return -2 * this.swing;
    }
    if (this.released > 0) {
      flash(scene, "sword-slash", player.x, player.y, this.swing < 0);
      this.released = 0;
    }
    return 3 * this.swing;
  }
  private companion(player: InstanceType<typeof Player>) {
    const rest = player.foxRest && !player.happy;
    const wave = Math.sin(this.fox.scene.time.now * 0.016);
    const lift = player.happy ? Math.abs(wave) * 6 : Math.max(0, wave) * 2;
    this.fox
      .setFrame(rest ? 1 : 0)
      .setFlipX(player.foxX > player.x)
      .setPosition(player.foxX, player.foxY - (rest ? 0 : Math.round(lift)));
    this.heart
      .setVisible(player.happy)
      .setPosition(player.foxX, player.foxY - 18);
  }
  sync(
    player: InstanceType<typeof Player>,
    camera: Phaser.Cameras.Scene2D.Camera,
    placed: Avatar[]
  ) {
    this.companion(player);
    const inView =
      Math.abs(player.x - camera.midPoint.x) <
        camera.width / (2 * camera.zoom) + 14 &&
      Math.abs(player.y - camera.midPoint.y) <
        camera.height / (2 * camera.zoom) + 24;
    if (this.visible !== inView) {
      this.visible = inView;
      for (const image of this.layers) {
        image.setVisible(inView);
      }
      if (!inView) {
        this.label.setVisible(false);
      }
    }
    if (!inView) {
      return;
    }
    const lean = this.fight(player);
    const height = lean ? 0.9 : 1;
    rows(player, this.offsets);
    let index = 0;
    for (const image of this.layers) {
      const frame = (this.offsets[index] ?? 0) * FRAMES + player.frame;
      if (frame !== this.frames[index]) {
        image.setFrame(frame);
        this.frames[index] = frame;
      }
      image
        .setPosition(player.x + lean, player.y)
        .setFlipX(player.swing ? player.swing < 0 : player.left)
        .setScale(1, player.hp === 0 ? 0.3 : height)
        .setAlpha(player.hp ? 1 : 0.5);
      index += 1;
    }
    if (this.label.text !== player.name) {
      this.label.setText(player.name);
    }
    this.place(player.x, player.y, camera.zoom, placed);
  }
  private place(x: number, y: number, zoom: number, placed: Avatar[]) {
    this.x = x;
    this.width = this.label.width / zoom;
    this.y = y - 22;
    const height = 21 / zoom;
    for (let lane = 0; lane < 4; lane += 1) {
      if (
        !placed.some(
          (other) =>
            Math.abs(other.x - x) < (other.width + this.width) / 2 + 2 &&
            Math.abs(other.y - this.y) < height - 0.1
        )
      ) {
        this.label
          .setVisible(true)
          .setScale(1 / zoom)
          .setPosition(x, this.y);
        placed.push(this);
        return;
      }
      this.y -= height;
    }
    this.label.setVisible(false);
  }
  destroy() {
    this.fox.destroy();
    this.heart.destroy();
    for (const image of this.layers) {
      image.destroy();
    }
    this.label.destroy();
  }
}
