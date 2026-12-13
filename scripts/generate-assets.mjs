import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync } from "node:fs";

const out = ".tools/rendered";
for (const source of [
  "scout",
  "adventurers",
  "mobile",
  "terrain",
  "materials",
  "workshop",
  "life",
  "slime",
  "gear",
  "hollow",
  "villagers",
  "village",
  "farm",
  "lantern-walk",
  "valley",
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
  "cottage",
  "moon-gate",
  "moon-crest",
  "walk-lantern",
  "valley",
  "spring",
  "summer",
  "autumn",
  "winter",
  "soup",
  "tart",
  "bench",
  "planter",
  "sprout",
  "carrot",
  "pumpkin",
  "cherry",
  "peach",
  "apple",
  "pear",
  "moon-echo",
  "moonfox-180",
  "moonfox-192",
  "moonfox-512",
  "rucksack",
  "journal",
  "map",
  "market",
  "forge",
  "clinic",
  "potion",
  "mira",
  "bram",
  "elara",
  "crown",
  "wing",
  "beetle",
  "bloom",
  "spire",
  "opened",
  "chest",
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
execFileSync(process.execPath, ["art/moonstep.mjs"], { stdio: "inherit" });
const fx = ".tools/pixelfx";
for (const [id, palette] of /** @type {const} */ ([
  [
    "nature/healing-bloom",
    [
      "#0c1828",
      "#19413c",
      "#237553",
      "#49ae67",
      "#8fe86a",
      "#cef77f",
      "#fff8ab",
      "#fffde5",
    ],
  ],
  [
    "pickups/coin-spin",
    [
      "#21142b",
      "#55243b",
      "#8e3f36",
      "#ce6b38",
      "#fda747",
      "#ffdb69",
      "#fff9bd",
      "#ffffff",
    ],
  ],
  [
    "ui/quest-complete",
    [
      "#17132f",
      "#493056",
      "#91424b",
      "#db723f",
      "#ffae47",
      "#ffda75",
      "#fff6c1",
      "#ffffff",
    ],
  ],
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
  [
    "melee/double-slash",
    [
      "#272149",
      "#5439a7",
      "#7662eb",
      "#9981ff",
      "#64e7fa",
      "#ccffff",
      "#ffffff",
    ],
  ],
  [
    "arcane/mana-burst",
    [
      "#240f36",
      "#6e234e",
      "#bd385e",
      "#f05b61",
      "#ff9871",
      "#ffd884",
      "#fff6ca",
      "#ffffff",
    ],
  ],
  [
    "melee/thrust",
    [
      "#42153b",
      "#822543",
      "#c73758",
      "#fa6c62",
      "#ffa655",
      "#ffe09d",
      "#ffffff",
    ],
  ],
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
