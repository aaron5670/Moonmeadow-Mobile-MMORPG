// Rows: 4 bodies, 3 x 5 hairstyles, 3 x 5 outfits and 5 scarves.
// Columns: breathe, walk, run, ascend, descend. Feet anchored at (12,20).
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
  new Array(12 * 24).fill(".")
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
function frame(f) {
  const bob = [0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 0, 0][f];
  const lean = f >= 6 && f < 11 ? 1 : 0;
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
  for (let dye = 0; dye < 5; dye += 1) {
    for (let model = 0; model < 3; model += 1) {
      draw(4 + model * 5 + dye, dye, 6 + lean, 1 + bob, heads[model]);
      draw(19 + model * 5 + dye, dye, 8, 11 + bob, shirts[model]);
    }
    const end = [0, 1, 0, 1, 2, 1, 2, 1, 2, 1, 0, 3][f];
    draw(34 + dye, dye, 1, 10 - end, [
      "..kkkk.",
      "kkllmmk",
      "kmmhhhk",
      ".kkk..k",
    ]);
    draw(34 + dye, dye, 5, 9 + bob, [
      ".kkkkkkkkkkk.",
      "kmlmmmmllmmmk",
      "khhhhhhmmhhk.",
      "kmmkkkkkkkk..",
    ]);
  }
}
for (let f = 0; f < 12; f += 1) {
  frame(f);
}
sprite("adventurers", {}, atlas.map((row) => row.join("")).join("\n"));
