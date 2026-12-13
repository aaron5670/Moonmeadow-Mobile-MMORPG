// Rows: 4 bodies, 3 x 5 hairstyles, 3 x 5 outfits and 5 scarves.
// Columns: breathe, walk, run, ascend, descend, coil, dash, reach, lift, finish. Feet anchored at (12,20).
const colors = {
  k: "#18162d",
  p: "#3b3151",
  b: "#955040",
  g: "#ffce70",
  w: "#fff0b0",
};
const dyes = [
  ["#933445", "#f05b46", "#ffae62"],
  ["#22516a", "#329b9a", "#89f2cf"],
  ["#563d85", "#9462c6", "#e7adff"],
  ["#965034", "#ed9d39", "#ffe38a"],
  ["#324569", "#5183cd", "#95dbfc"],
  ["#ae593f", "#f1a767", "#ffe0a2"],
  ["#843e33", "#c3744d", "#f0ae73"],
  ["#532732", "#92503e", "#c98152"],
  ["#c07b68", "#ffcca0", "#fff1d2"],
];
const symbols = "ABCDEFGHIJKLMNOPQRSTUVWXYZz";
for (const [i, ramp] of dyes.entries()) {
  for (const [j, color] of ramp.entries()) {
    colors[symbols[i * 3 + j]] = color;
  }
}
pal(colors);
const atlas = Array.from({ length: 39 * 20 }, () =>
  new Array(17 * 24).fill(".")
);
const heads = [
  [
    "...kkkkkk...",
    ".kkhllllhkk.",
    "khlmmmmmmmhk",
    "kmmhkkhmmhhk",
    "khhk..kkk...",
    "khk.........",
    ".kk.........",
  ],
  [
    ".......kk...",
    ".kk.kkkmlk..",
    ".kmkmllmmkk.",
    "kkmllmmmmmhk",
    "khmmhkkhhkk.",
    "khhhk..kk...",
    ".khk........",
  ],
  [
    "...kkkkkk...",
    ".kkllmmmmkk.",
    "kkmmmhhlmmmk",
    "khmmhk.khhkk",
    "kmmhk...kk..",
    "kmhhk.......",
    "kmhhk.......",
    "khmhk.......",
    "khhk........",
    "kmhk........",
    "khhk........",
    ".kk.........",
  ],
];
const shirts = [
  ["kllmmmmmk", "klmmmhhmk", "kmhhgghhk", "khhhgghhk", ".kkkkkkk."],
  ["kllmmmllk", "klwlllglk", "klgglgglk", "khhhghhhk", ".kkkkkkk."],
  [
    "klmlmlmlk",
    "klmmgmmhk",
    "klhmmmlhk",
    "klhhmlmhk",
    "khmmgmhhk",
    "khkk.kkhk",
  ],
];
const legs = ["kppkkppk", "kpbkkpbk", "kbbkkbbbk", "kkkkkkkkk"];
const steps = [
  ["..kppkkppk..", ".kpbkkkpbk..", "kbbbk..kbbbk", "kkkk...kkkkk"],
  ["..kppkppk...", ".kbbkkpbk...", ".kkkkkbbbk..", ".....kkkkk.."],
  ["..kppkkppk..", ".kpbkkkpbk..", "kbbbk..kbbbk", "kkkk...kkkkk"],
  ["....kppppk..", "....kpbkbbk.", "....kbbbkkk.", "....kkkk...."],
];
const strides = [
  ["..kppkkppk..", ".kppk..kppk.", "kbbk....kbbk", "kkk.....kkkk"],
  ["..kppkppk...", "kbbkkkppk...", "kkkk.kbbbk..", ".....kkkkk.."],
  ["..kppkkppk..", ".kppk..kppk.", "kbbk....kbbk", "kkk.....kkkk"],
  ["....kppppkk.", "...kppkkbbk.", "..kbbbk.kkk.", "..kkkk......"],
];
// Head lean, shoulder drop, trailing hand X, lead hand X/Y, scarf lift.
const poses = [
  [-2, 2, 4, 14, 11, 0],
  [3, 2, 2, 16, 13, 3],
  [2, 1, 4, 20, 10, 4],
  [-1, 0, 5, 15, 5, 1],
  [2, 2, 4, 19, 14, 2],
];
const planted = [
  ".....kppppppk....",
  "...kkppkkkpppk...",
  ".kkbbkk...kbbbk..",
  "kkkkk.....kkkkkk.",
];
function frame(f) {
  const pose = poses[f - 12];

  const bob = pose?.[1] ?? [0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 0, 0][f];
  const lean = pose?.[0] ?? (f >= 6 && f < 11 ? 1 : 0);
  const swing = [0, 0, -1, 0, 1, 0, -2, 0, 2, 0, -2, 2][f];
  function draw(row, dye, x, y, pattern) {
    for (const [v, line] of pattern.entries()) {
      for (const [u, c] of [...line].entries()) {
        if (c === ".") {
          continue;
        }
        const tone = "hml".indexOf(c);
        atlas[row * 20 + y + v][f * 24 + x + u] =
          tone < 0 ? c : symbols[dye * 3 + tone];
      }
    }
  }
  for (let skin = 0; skin < 4; skin += 1) {
    draw(skin, 5 + skin, 7 + lean, 3 + bob, [
      "..kkkkkkk..",
      ".khmmmmmlk.",
      ".khmllllllk",
      "khmmllllllk",
      "khhmlmlkllk",
      ".khmmllklk.",
      "..khmmmmk..",
      "...kkkkk...",
    ]);
    if (pose) {
      draw(skin, 0, 4, 16, planted);
      draw(skin, 5 + skin, pose[2], 12 + bob, ["kkkk", "kmhk", "kkkk"]);
      draw(skin, 5 + skin, pose[3], pose[4], ["kkk", "klmk", "kmmk", "kkk"]);
      continue;
    }
    draw(skin, 5 + skin, 6 + swing, 12 + bob, ["kkk", "khk", "kmk", "kkk"]);
    draw(skin, 5 + skin, 15 - swing, 12 + bob, ["kkk", "kmk", "klk", "kkk"]);
    if (f < 2) {
      draw(skin, 0, 8, 16, legs);
    } else if (f < 6) {
      draw(skin, 0, 6, 16, steps[f - 2]);
    } else if (f < 10) {
      draw(skin, 0, 6, 16, strides[f - 6]);
    } else if (f === 10) {
      draw(skin, 0, 6, 16, [
        "..kppkkppkk.",
        "kkpbkkkbbbk.",
        "kbbbk.kkkkk.",
        "kkkk........",
      ]);
    } else {
      draw(skin, 0, 6, 16, [
        "..kppkkppk..",
        "..kpbkkpbk..",
        ".kbbbk.kbbk.",
        ".kkkk..kkkk.",
      ]);
    }
  }
  clothing(draw, f, lean, bob, pose);
}
function clothing(draw, f, lean, bob, pose) {
  for (let dye = 0; dye < 5; dye += 1) {
    for (let model = 0; model < 3; model += 1) {
      draw(4 + model * 5 + dye, dye, 6 + lean, 1 + bob, heads[model]);
      const cloth = 19 + model * 5 + dye;
      draw(cloth, dye, 8, 11 + Math.min(bob, 1), shirts[model]);
      if (pose) {
        draw(cloth, dye, pose[2] + 3, 12 + bob, ["kkkk", "khhk", "kkkk"]);
        if (f === 15) {
          draw(cloth, dye, 15, 8, ["kkk", "klk", "kmk", "khk", "kkk"]);
        } else {
          draw(cloth, dye, 15, pose[4] + 1, [
            "kkkkk",
            "kllmk",
            "khhhk",
            "kkkkk",
          ]);
        }
      }
    }
    const end = pose?.[5] ?? [0, 1, 0, 1, 2, 1, 2, 1, 2, 1, 0, 3][f];
    draw(34 + dye, dye, 1, 10 - end, [
      "..kkkk.",
      "kkllmmk",
      "kmmhhhk",
      ".kkk..k",
    ]);
    if (pose) {
      draw(34 + dye, dye, 3, 9 - end, [
        "..kkkk",
        "kkllmk",
        "kmmhhk",
        ".kkkmk",
        "...kmk",
        "....kk",
      ]);
    }
    draw(34 + dye, dye, 5, 9 + bob, [
      ".kkkkkkkkkkk.",
      "kmlmmmmllmmmk",
      "khhhhhhmmhhk.",
      "kmmkkkkkkkk..",
    ]);
  }
}
for (let f = 0; f < 17; f += 1) {
  frame(f);
}
sprite("adventurers", {}, atlas.map((row) => row.join("")).join("\n"));

// A single silhouette per echo keeps crowds cheap to draw. Cut it from the
// actual low travel pose so both planted boots and the scarf line up.
const shadow = atlas.slice(0, 20).map((_, y) => {
  const pixels = Array.from({ length: 24 }, (_pixel, x) =>
    [0, 4, 19, 34].some((row) => atlas[row * 20 + y][13 * 24 + x] !== ".")
      ? "N"
      : "."
  );
  for (let x = 0; x < 23; x += 1) {
    if (pixels[x] === "N" && pixels[x + 1] === ".") {
      pixels[x] = "O";
    }
  }
  return pixels.join("");
});
sprite("moon-echo", {}, shadow.join("\n"));
