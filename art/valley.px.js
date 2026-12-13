// The travel map reads west to east, like the silhouettes on the trail.
pal({
  k: "#19172e",
  b: "#34335e",
  d: "#51477a",
  v: "#8b699a",
  l: "#d48492",
  s: "#ffbc8f",
  w: "#fff4c4",
  n: "#19334d",
  t: "#21535a",
  m: "#2a7767",
  a: "#67a568",
  e: "#b6d671",
  f: "#614047",
  r: "#af4e48",
  g: "#ffca69",
  o: "#ed8851",
  c: "#66e4ce",
  i: "#4687ae",
  h: "#8761ad",
  u: "#b898d4",
});
const rows = Array.from({ length: 42 }, () =>
  Array.from({ length: 192 }, () => "b")
);
function block(x, y, width, height, color) {
  for (let dy = y; dy < y + height; dy += 1) {
    rows[dy]?.fill(color, Math.max(0, x), Math.min(x + width, 192));
  }
}
block(0, 5, 192, 6, "d");
block(0, 11, 192, 6, "v");
block(0, 17, 192, 7, "l");
block(0, 24, 192, 6, "s");
for (let j = 0; j < 39; j += 1) {
  block((j * 37) % 192, (j * 17) % 13, 1, 1, j % 3 ? "u" : "w");
}
for (let i = -5; i <= 5; i += 1) {
  const r = Math.round(Math.sqrt(27 - i * i));
  block(104 - r, i + 12, r * 2 + 1, 1, "w");
}
for (let x = 0; x < 192; x += 1) {
  const ridge = Math.floor(
    17 + 4 * Math.sin(x * 0.14) + 2 * Math.cos(x * 0.41)
  );
  block(x, ridge, 1, 28, "d");
  const top = Math.round(23 + 2 * Math.sin(x * 0.18) + Math.cos(x * 0.33));
  block(x, top, 1, 25, "n");
  const hill = Math.round(28 + 2 * Math.sin(x * 0.09) + Math.cos(x * 0.29));
  block(x, hill, 1, 16, "m");
  block(x, hill, 1, 1, "a");
  const path = Math.round(35 + Math.sin(x * 0.11) * 2 + Math.cos(x * 0.25));
  block(x, path - 1, 1, 4, "t");
  block(x, path, 1, 2, "g");
  block(x, path + 1, 1, 1, "o");
  if (x % 4 === 0) {
    block(x, path + 4, 2, 1, "a");
  }
}
function fir(x, y, height) {
  block(x - 1, y - height, 2, height, "n");
  for (let i = 0; i < height - 2; i += 1) {
    const r = Math.floor(i * 0.34);
    block(x - r, y - height + i, r * 2 + 1, 1, "n");
    block(x - r, y - height + i, Math.ceil(r * 0.7), 1, "t");
  }
}
for (const x of [1, 6, 37, 42, 49, 93, 97, 111, 135, 141, 148, 182, 189]) {
  fir(x, 29, 10 + ((x * 13) % 8));
}
function cabin(x, y, roof, edge) {
  block(x - 6, y - 9, 13, 10, "k");
  block(x - 5, y - 8, 11, 8, "f");
  block(x - 1, y - 5, 3, 6, "k");
  for (const offset of [-4, 3]) {
    block(x + offset, y - 6, 2, 3, "g");
    block(x + offset, y - 6, 2, 1, "w");
  }
  block(x + 3, y - 16, 3, 8, "k");
  for (let i = 0; i < 8; i += 1) {
    block(x - i - 1, y - 15 + i, i * 2 + 3, 1, "k");
    block(x - i, y - 15 + i, i * 2 + 1, 1, roof);
    block(x - i, y - 15 + i, i + 1, 1, edge);
  }
  block(x - 1, y - 11, 3, 3, "k");
  block(x, y - 10, 1, 1, "w");
}
cabin(59, 28, "h", "u");
cabin(73, 30, "m", "c");
cabin(87, 29, "r", "o");
cabin(27, 30, "o", "g");
block(13, 19, 3, 12, "f");
for (let i = -6; i <= 6; i += 1) {
  const r = Math.round(Math.sqrt(42 - i * i));
  block(14 - r, i + 20, 2 * r + 1, 1, "t");
  block(14 - r, i + 19, 2 * r, 1, i < -3 ? "e" : "a");
}
for (const x of [10, 13, 17]) {
  block(x, x % 2 ? 17 : 20, 2, 2, "r");
}
for (let x = 24; x < 43; x += 4) {
  block(x, 32, 3, 2, "f");
  block(x + 1, 30, 1, 2, "e");
}
block(122, 18, 2, 13, "f");
for (let i = 0; i < 2; i += 1) {
  block(117, 19 + i * 4, 12, 3, "k");
  block(117 + i * 2, 20 + i * 4, 10, 1, "g");
}
for (let i = -11; i <= 11; i += 1) {
  const y = Math.abs(i);
  block(165 + i, 11 + y, 1, 20 - y, "k");
  block(165 + i, 12 + y, 1, 3, "h");
  if (y < 6) {
    block(165 + i, 24 + y, 1, 7 - y, "d");
  }
  if (y < 4) {
    block(165 + i, 17 + y, 1, 7 - y * 2, "c");
  }
}
block(165, 18, 1, 4, "w");
for (let x = 0; x < 192; x += 1) {
  block(x, 40 + ((x * 7) % 3), 1, 3, "n");
}
sprite("valley", {}, rows.map((row) => row.join("")).join("\n"));
