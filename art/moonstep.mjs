// Offline PixelFX sheets. Coordinates are native meadow pixels, facing right.
import { fit, Rng, TAU } from "../.tools/pixelfx/src/core/index.js";
import {
  contactSheet,
  renderFrames,
  save,
  spriteSheet,
} from "../.tools/pixelfx/tools/lib/fxlib.mjs";

function bake(name, size, origin, frames, palette, draw) {
  const meta = {
    name,
    size,
    origin,
    duration: frames / 30,
    fps: 30,
    loop: false,
    bg: "dark",
    options: { palette, seed: 17 },
  };
  const mod = {
    meta,
    draw(p, t, options) {
      if (t < meta.duration) {
        draw(
          p,
          t / meta.duration,
          fit(options.palette, 5),
          new Rng(options.seed)
        );
      }
    },
  };
  const fx = { id: name, meta, mod };
  const rendered = renderFrames(fx);
  save(
    `.tools/rendered/_preview/${name}.png`,
    contactSheet(fx, rendered, { zoom: 4, width: 1150 })
  );
  save(
    `apps/client/public/assets/${name}.png`,
    spriteSheet(fx, rendered, name).png
  );
}

// The moon splits into a warm corona and a shower of tiny falling stars.
function halo(p, t, c, rng) {
  const heat = Math.max(0, 1 - t * 3);
  const reach = 1 - (1 - t) ** 4;
  p.glow(0, 0, 19, c[2], 0.65 * (1 - t) ** 3);
  for (let i = 0; i < 7; i += 1) {
    const radius = 4 + reach * rng.range(8, 13);
    const start = (i * TAU) / 7 + t * 0.6;
    for (let j = 0; j < 10 * (1 - t * 1.9); j += 1) {
      const angle = start + j * 0.075;
      p.dot(
        Math.cos(angle) * radius,
        Math.sin(angle) * radius,
        c[t < 0.18 ? 3 : 1],
        1 - t
      );
    }
  }
  for (let i = 0; i < 21; i += 1) {
    const a = (i * TAU) / 21 + rng.range(-0.2, 0.2);
    const distance = rng.range(12, 23);
    const dx = Math.cos(a) * distance + 6;
    const dy = Math.sin(a) * distance * 0.8 - 3;
    const x = dx * reach;
    const y = dy * reach + 15 * t * t;
    const life = 1 - t / rng.range(0.55, 1);
    if (life > 0) {
      p.line(
        x,
        y,
        x - 0.24 * dx * Math.min(1, life * 1.6),
        y - 0.24 * dy * Math.min(1, life * 1.6),
        c[2],
        life
      );
      p.dot(x, y, c[3], Math.min(1, life * 4));
      if (i % 4 === 0 && life > 0.3 && life < 0.7) {
        p.line(x - 1, y, x + 1, y, c[2]);
        p.line(x, y - 1, x, y + 1, c[3]);
        p.px(x, y, c[4]);
      }
    }
  }
  if (heat > 0) {
    const size = heat * (t === 0 ? 9 : 14);
    for (let j = -Math.floor(size); j <= size; j += 1) {
      const w = Math.round(4 * heat * (1 - Math.abs(j) / size) ** 3);
      p.line(j, -w, j, w, c[3]);
      p.line(-w, j, w, j, c[4]);
    }
    p.line(-13 * heat, 0, 20 * heat, 0, c[2]);
    p.line(-10 * heat, 0, 14 * heat, 0, c[4]);
    p.glow(0, 0, 7, c[4], heat * 0.68);
  }
}

// A tapered ribbon of compressed air. No impact star on an empty swing.
function gust(p, t, c) {
  const head = Math.min(1, t * 6 + 0.22);
  const tail = Math.max(0, t * 1.5 - 0.45);
  for (let i = 0; i < 2; i += 1) {
    for (let a = tail; a < head; a += 0.012) {
      const u = (a - tail) / (head - tail);
      const x = 2 + a * 19 - i * 3;
      const y = 4 - Math.sin(a * 2.7) * 6 - a * 2 + i * 4;
      const w = Math.sin(u * Math.PI) ** 0.7 * (1 - t) * (3 - i);
      p.line(x, y, x, y + w, c[1], 1 - t);
      p.glow(x, y, 4, c[2], 0.06 * (1 - t));
      p.dot(x, y, c[4 - 2 * i], 1 - t * t);
      if (w > 1.5) {
        p.dot(x, y + 1, c[3], 1 - t);
      }
    }
  }
}
bake(
  "moon-halo",
  [64, 48],
  [26, 24],
  12,
  ["#983253", "#fc7338", "#ffb035", "#ffea81", "#ffffee"],
  halo
);
bake(
  "palm-gust",
  [32, 24],
  [4, 12],
  7,
  ["#324789", "#3976bc", "#50d6e5", "#9cfff5", "#ffffff"],
  gust
);
