import Phaser from "phaser";

type Context = CanvasRenderingContext2D;
export function pixel(
  ctx: Context,
  color: string,
  x: number,
  y: number,
  w = 1,
  h = 1
) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.floor(x), Math.floor(y), Math.floor(w), Math.floor(h));
}
function oval(
  ctx: Context,
  color: string,
  x: number,
  y: number,
  w: number,
  h: number
) {
  for (let dy = -h; dy <= h; dy += 1) {
    const dx = Math.round(w * Math.sqrt(1 - (dy / h) ** 2));
    pixel(ctx, color, x - dx, y + dy, dx * 2 + 1);
  }
}

export function glow(
  ctx: Context,
  x: number,
  y: number,
  r: number,
  color: string
) {
  const light = ctx.createRadialGradient(x, y, 0, x, y, r);
  light.addColorStop(0, `${color}99`);
  light.addColorStop(1, `${color}00`);
  ctx.fillStyle = light;
  ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
}

export function paint(
  scene: Phaser.Scene,
  key: string,
  w: number,
  h: number,
  draw: (ctx: Context) => void
) {
  const texture = scene.textures.createCanvas(key, w, h);
  if (!texture) {
    throw new Error(`Cannot create ${key}`);
  }
  texture.context.imageSmoothingEnabled = false;
  draw(texture.context);
  texture.refresh();
}

function sky(ctx: Context) {
  const gradient = ctx.createLinearGradient(0, 0, 0, 256);
  for (const [index, color] of [
    "#101331",
    "#242157",
    "#48408b",
    "#aa669c",
    "#ffac85",
  ].entries()) {
    gradient.addColorStop(index / 4, color);
  }
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 640, 512);
  const rng = new Phaser.Math.RandomDataGenerator(["stars"]);
  for (let i = 0; i < 470; i += 1) {
    const x = rng.between(0, 639);
    const y = rng.between(0, 210);
    pixel(ctx, i % 3 ? "#afaadd" : "#fff2c6", x, y);
    if (i % 27 === 0) {
      glow(ctx, x, y, 6, "#82bafa");
      pixel(ctx, "#fff2dc", x - 1, y, 3);
      pixel(ctx, "#fff2dc", x, y - 2, 1, 5);
    }
  }
  for (let i = 0; i < 22; i += 1) {
    const x = rng.between(0, 640);
    const y = rng.between(140, 224);
    for (let j = 0; j < 6; j += 1) {
      oval(
        ctx,
        "#ffb8ce20",
        x + rng.between(-29, 29),
        y + rng.between(-4, 4),
        rng.between(9, 27),
        rng.between(1, 4)
      );
    }
  }
}
function moon(ctx: Context) {
  glow(ctx, 64, 64, 62, "#ffcd89");
  glow(ctx, 64, 64, 36, "#fff3b7");
  oval(ctx, "#ffcb8f", 64, 64, 17, 17);
  oval(ctx, "#ffedb4", 63, 63, 16, 16);
  oval(ctx, "#fff6ce", 61, 61, 13, 13);
  for (const [x, y, r] of [
    [56, 59, 3],
    [59, 54, 1],
    [68, 70, 2],
    [72, 66, 3],
    [54, 66, 1],
  ] as const) {
    oval(ctx, "#ffe5ab", x, y, r, r);
  }
}

function ridge(ctx: Context, near: boolean) {
  const rng = new Phaser.Math.RandomDataGenerator([
    near ? "woods" : "mountains",
  ]);
  for (let x = 0; x < 640; x += 1) {
    const d = (Math.PI * 2 * x) / 640;
    const y = near
      ? 84 + 12 * Math.sin(d * 4) + 7 * Math.cos(d * 7)
      : 69 + 19 * Math.sin(d * 3) + 8 * Math.cos(d * 8) + 4 * Math.sin(d * 13);
    const color = near ? "#30285a" : "#655294";
    pixel(ctx, color, x, y, 1, 342);
    if (!near) {
      pixel(
        ctx,
        "#85649e",
        x,
        y,
        1,
        2 + Math.abs(12 * Math.cos(d * 8)) + rng.between(0, 3)
      );
      continue;
    }
    if (x % 4 === 0) {
      const h = rng.between(11, 43);
      for (let k = 0; k < h; k += 1) {
        const w = Math.floor(k * 0.17 * (0.6 + (k % 7) / 12));
        pixel(ctx, color, x - w, y - h + k, 2 * w + 1);
      }
    }
  }
}

function branches(
  ctx: Context,
  rng: Phaser.Math.RandomDataGenerator,
  pine: boolean
) {
  const x = 64;
  for (let y = 33; y < 128; y += 1) {
    const w = 3 + Math.max(0, y - 119);
    pixel(ctx, "#211b38", x - w, y, 2 * w + 1);
    pixel(ctx, "#59334a", x - w + 1, y, w + 1);
    pixel(ctx, "#90505a", x - w + 1, y, 2);
    if (y % 9 < 5) {
      pixel(ctx, "#39243f", x - 1, y);
    }
  }
  for (let i = 0; i < 24; i += 1) {
    pixel(ctx, "#33203a", x - i, 97 - i, 4, 5);
    pixel(ctx, "#442944", x + i, 84 - i, 4, 5);
  }
  const layers = pine ? 8 : 4;
  for (let level = layers - 1; level >= 0; level -= 1) {
    const cy = 24 + level * (pine ? 10 : 17);
    const radius = level === 0 ? 16 : 31;
    const reach = pine ? 6 + level * 4 : radius;
    for (let j = -reach; j <= reach; j += 6) {
      const y = cy + Math.abs(j) * (pine ? 0.48 : 0.19) + rng.between(-3, 3);
      const h = rng.between(8, 13);
      leaves(ctx, x + j, y, h, rng);
    }
  }
}

function leaves(
  ctx: Context,
  x: number,
  y: number,
  h: number,
  rng: Phaser.Math.RandomDataGenerator
) {
  oval(ctx, "#12283e", x, y, 10, h);
  oval(ctx, "#16505a", x, y - 3, 10, h - 2);
  oval(ctx, "#237870", x - 1, y - 6, 9, h - 4);
  oval(ctx, "#40a280", x - 2, y - 9, 7, h - 6);
  for (let k = 0; k < 8; k += 1) {
    pixel(
      ctx,
      k % 2 ? "#74cf91" : "#318679",
      x + rng.between(-8, 6),
      y - rng.between(7, h + 3),
      rng.between(1, 3),
      2
    );
  }
}
function lantern(ctx: Context, lit: boolean) {
  const box = (c: string, x: number, y: number, w: number, h: number) =>
    pixel(ctx, c, x, y, w, h);
  box("#251932", 61, 86, 6, 42);
  box("#985553", 62, 88, 2, 39);
  box("#41233c", 57, 91, 20, 4);
  box("#c17c58", 58, 91, 18, 1);
  box("#22182f", 71, 94, 2, 6);
  box("#20192c", 66, 99, 12, 16);
  if (lit) {
    box("#ff8b38", 68, 101, 8, 11);
    box("#fff5a2", 69, 102, 6, 8);
    glow(ctx, 72, 106, 28, "#ff982b");
    box("#fffaca", 71, 103, 3, 6);
  } else {
    box("#585177", 68, 101, 8, 11);
  }
  box("#342036", 59, 122, 10, 6);
}

function ruin(ctx: Context) {
  for (let y = 0; y < 7; y += 1) {
    pixel(ctx, "#2c2342", 56 + (y % 2), 120 - y * 8, 17, 8);
    pixel(ctx, "#706586", 57 + (y % 2), 120 - y * 8, 14, 6);
    pixel(ctx, "#9784a1", 57 + (y % 2), 120 - y * 8, 3, 6);
  }
  pixel(ctx, "#326d67", 53, 66, 24, 7);
  pixel(ctx, "#78d09b", 53, 66, 24, 2);
  glow(ctx, 64, 84, 20, "#41ffe2");
  for (let i = -5; i <= 5; i += 1) {
    pixel(ctx, "#beffda", 64 - Math.abs(i) / 2, 84 + i, Math.abs(i) + 1);
  }
}

function daylight(ctx: Context) {
  const gradient = ctx.createLinearGradient(0, 0, 0, 260);
  gradient.addColorStop(0, "#437cc4");
  gradient.addColorStop(0.65, "#82d5e0");
  gradient.addColorStop(1, "#fff2bf");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 640, 512);
  for (const [x, y] of [
    [85, 122],
    [260, 174],
    [385, 106],
    [496, 155],
  ] as const) {
    oval(ctx, "#fff6dcaa", x, y, 42, 4);
    oval(ctx, "#fff6dccc", x - 10, y - 4, 17, 7);
    oval(ctx, "#fff6dccc", x + 8, y - 2, 12, 5);
  }
}
export function scenery(scene: Phaser.Scene) {
  paint(scene, "day", 640, 512, daylight);
  paint(scene, "sun", 128, 128, (ctx) => {
    glow(ctx, 64, 64, 62, "#ffdd77");
    oval(ctx, "#ffdf84", 64, 64, 17, 17);
    oval(ctx, "#fffbd1", 64, 64, 15, 15);
  });
  paint(scene, "sky", 640, 512, sky);
  paint(scene, "moon", 128, 128, moon);
  paint(scene, "far", 640, 380, (ctx) => ridge(ctx, false));
  paint(scene, "near", 640, 380, (ctx) => ridge(ctx, true));
  for (const name of ["T", "P", "L", "R", "off"]) {
    paint(scene, name, 128, 128, (ctx) => {
      if (name === "L" || name === "off") {
        lantern(ctx, name === "L");
      } else if (name === "R") {
        ruin(ctx);
      } else {
        branches(
          ctx,
          new Phaser.Math.RandomDataGenerator([name]),
          name === "P"
        );
      }
    });
  }
  const backdrop = scene.add.image(0, 0, "sky").setOrigin(0.5, 0).setDepth(-10);
  const day = scene.add.image(0, 0, "day").setOrigin(0.5, 0).setDepth(-9.8);
  const sun = scene.add.image(0, 0, "sun").setDepth(-9);
  const orb = scene.add.image(0, 0, "moon").setDepth(-9);
  const layers = ["far", "near"].map((key, i) =>
    [0, 1].map(() =>
      scene.add
        .image(0, 0, key)
        .setOrigin(0)
        .setDepth(i - 8)
    )
  );
  return (
    x: number,
    y: number,
    width: number,
    height: number,
    phase: number,
    brightness: number
  ) => {
    backdrop.setPosition(x, y - 236);
    day.setPosition(x, y - 236).setAlpha(brightness);
    const arc = phase * Math.PI * 2;
    const dx = Math.sin(arc) * width * 0.36;
    const dy = Math.abs(Math.cos(arc)) * height * 0.18;
    sun.setPosition(x - dx, y - height * 0.14 - dy).setAlpha(brightness);
    orb.setPosition(x + dx, y - height * 0.14 - dy).setAlpha(1 - brightness);
    for (const [i, pair] of layers.entries()) {
      const start = x - 320 - ((x * (i === 0 ? 0.12 : 0.35)) % 640);
      for (const [j, image] of pair.entries()) {
        image.setPosition(Math.round(start) + 640 * j, y - 86 + i * 19);
      }
    }
  };
}
