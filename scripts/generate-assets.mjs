import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync } from "node:fs";

const out = ".tools/rendered";
for (const source of [
  "scout",
  "adventurers",
  "terrain",
  "materials",
  "workshop",
  "life",
  "slime",
  "gear",
]) {
  execFileSync(
    process.execPath,
    [
      ".tools/claude-pxl/bin/pxl.js",
      "build",
      `art/${source}.px.js`,
      "--out",
      out,
    ],
    { stdio: "inherit" }
  );
}
mkdirSync("apps/client/public/assets", { recursive: true });
for (const name of [
  "scout",
  "guest",
  "crown",
  "adventurers",
  "terrain",
  "materials",
  "workshop",
  "life",
  "slime",
  "gear",
]) {
  copyFileSync(
    `${out}/sprites/${name}.png`,
    `apps/client/public/assets/${name}.png`
  );
}

// Render only transparent effects, without the PixelFX demo actor.
const fx = ".tools/pixelfx";
for (const [id, palette] of /** @type {const} */ ([
  [
    "melee/sword-slash",
    [
      "#282055",
      "#36578e",
      "#339baa",
      "#58e4cc",
      "#9effdc",
      "#ffeab7",
      "#ffffff",
    ],
  ],
  ["melee/double-slash",["#272149","#5439a7","#7662eb","#9981ff","#64e7fa","#ccffff","#ffffff"]],
  [
    "holy/heal",
    [
      "#172436",
      "#1d4660",
      "#247f73",
      "#42c590",
      "#7bf5bc",
      "#caffcf",
      "#fffada",
      "#ffffff",
    ],
  ],
  [
    "impacts/hit-spark",
    [
      "#52234c",
      "#a43564",
      "#e96569",
      "#ff9554",
      "#ffcf70",
      "#fff6aa",
      "#ffffff",
    ],
  ],
])) {
  const [, name] = id.split("/");
  // Heal recolors the actor inside the effect itself, even with --no-actor.
  // Leave the actual character layers to Phaser.
  const actor =
    name === "heal"
      ? { x: 0, y: 0, mask: { w: 1, h: 1, data: [0] } }
      : undefined;
  execFileSync(
    process.execPath,
    [
      "tools/render.mjs",
      id,
      "--sheet",
      "--no-actor",
      "--opts",
      JSON.stringify({ seed: 17, palette, actor }),
    ],
    { cwd: fx, stdio: "inherit" }
  );
  copyFileSync(
    `${fx}/records/${id}/${name}.png`,
    `apps/client/public/assets/${name}.png`
  );
}
for (const file of ["LICENSE", "NOTICE.md"]) {
  copyFileSync(
    `${fx}/${file}`,
    `apps/client/public/assets/PixelFX-${file}.txt`
  );
}
