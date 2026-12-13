import type { Appearance, Player } from "@rpg/protocol";
import { FRAMES, levelOf } from "@rpg/protocol";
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

export interface Nameplate {
  width: number;
  x: number;
  y: number;
}
export class Avatar {
  private readonly sword: Phaser.GameObjects.Image;
  private readonly vest: Phaser.GameObjects.Image;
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
  private readonly bounds: Nameplate = { x: 0, y: 0, width: 0 };
  private readonly nameColor: string;
  constructor(scene: Phaser.Scene, local: boolean, pet: () => void) {
    this.nameColor = local ? "#91ffdc" : "#fff1c8";
    const depth = local ? 2.1 : 1.1;
    this.sword = scene.add
      .image(0, 0, "gear", 0)
      .setDepth(depth)
      .setVisible(false);
    this.vest = scene.add
      .image(0, 0, "gear", 2)
      .setDepth(depth)
      .setScale(0.55)
      .setVisible(false);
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
        color: this.nameColor,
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
      const armed = player.weapon === "lunar" ? "double-slash" : "sword-slash";
      const slash = player.weapon === "thorn" ? "thrust" : armed;
      const key = player.weapon ? slash : "hit-spark";
      flash(
        scene,
        key,
        player.x + (player.weapon ? 0 : 10 * this.swing),
        player.y,
        this.swing < 0
      );
      this.released = 0;
    }
    return 3 * this.swing;
  }
  private equipment(player: InstanceType<typeof Player>, lean: number) {
    const left = player.swing ? player.swing < 0 : player.left;
    const dir = left ? -1 : 1;
    const armor = player.armor === "scale" ? 3 : 2;
    const sword = player.weapon === "lunar" ? 1 : 0;
    this.vest
      .setVisible(Boolean(player.armor && player.hp))
      .setFrame(player.armor === "shell" ? 5 : armor)
      .setPosition(player.x + lean, player.y - 6);
    this.sword
      .setVisible(Boolean(player.weapon && player.hp))
      .setFrame(player.weapon === "thorn" ? 6 : sword)
      .setFlipX(left)
      .setPosition(player.x + lean + dir * 9, player.y - 9)
      .setAngle(dir * (lean ? 35 : -12));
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
    placed: Nameplate[]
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
        this.sword.setVisible(false);
        this.vest.setVisible(false);
        this.label.setVisible(false);
      }
    }
    if (!inView) {
      return;
    }
    const lean = this.fight(player);
    this.equipment(player, lean);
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
    this.nameplate(player);
    this.place(player.x, player.y, camera.zoom, placed);
  }
  private nameplate(player: InstanceType<typeof Player>) {
    const label = `${player.laureate ? "★ " : ""}${player.name} · L${levelOf(player.xp)}`;
    if (this.label.text !== label) {
      this.label
        .setText(label)
        .setColor(player.laureate ? "#ffdb79" : this.nameColor);
    }
  }
  private place(x: number, y: number, zoom: number, placed: Nameplate[]) {
    const { bounds } = this;
    bounds.x = x;
    bounds.width = this.label.width / zoom;
    bounds.y = y - 22;
    const height = 21 / zoom;
    for (let lane = 0; lane < 6; lane += 1) {
      if (
        !placed.some(
          (other) =>
            Math.abs(other.x - x) < (other.width + bounds.width) / 2 + 2 &&
            Math.abs(other.y - bounds.y) < height - 0.1
        )
      ) {
        this.label
          .setVisible(true)
          .setScale(1 / zoom)
          .setPosition(x, bounds.y);
        placed.push(bounds);
        return;
      }
      bounds.y -= height;
    }
    this.label.setVisible(false);
  }
  destroy() {
    this.sword.destroy();
    this.vest.destroy();
    this.fox.destroy();
    this.heart.destroy();
    for (const image of this.layers) {
      image.destroy();
    }
    this.label.destroy();
  }
}
