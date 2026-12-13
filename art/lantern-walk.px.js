// Timber Moonstone gate and wayside lantern. The lit panel holds a player's
// motif in game. Both sprites are anchored at the center of the grass line.
pal({
  k: "#17142e",
  d: "#372041",
  b: "#62374a",
  r: "#a75043",
  o: "#eb864c",
  g: "#ffd36e",
  w: "#fff5c3",
  v: "#19435b",
  t: "#277577",
  a: "#55b69d",
  m: "#8cffd4",
  u: "#dbffef",
  p: "#484168",
  h: "#877699",
  i: "#bca5bf",
});
function timber(name, half, height, paint) {
  const rows = Array.from({ length: height }, () => new Array(half).fill("."));
  function block(x, y, width, h, color) {
    for (let i = y; i < y + h; i += 1) {
      rows[i].fill(color, x, x + width);
    }
  }
  paint(block);
  sprite(name, { mx: true }, rows.map((row) => row.join("")).join("\n"));
}
function column(block, x, y) {
  block(x, y, 8, 35, "k");
  block(x + 1, y + 1, 6, 32, "b");
  block(x + 2, y + 2, 3, 28, "r");
  block(x + 5, y + 4, 1, 16, "o");
  for (const offset of [2, 17]) {
    block(x - 1, y + offset, 10, 4, "k");
    block(x, y + offset + 1, 8, 2, "p");
    block(x + 2, y + offset + 1, 3, 1, "h");
    block(x + 6, y + offset + 1, 1, 1, "g");
  }
  for (const offset of [23, 29]) {
    const inset = offset === 23 ? 1 : 0;
    block(x - 3 + inset, y + offset, 14 - inset * 2, 6, "k");
    block(x - 2 + inset, y + offset + 1, 12 - inset * 2, 5, "p");
    block(x - 1 + inset, y + offset + 1, 10 - inset * 2, 3, "h");
    block(x + 1, y + offset + 1, 4, 1, "i");
  }
}
timber("moon-gate", 32, 59, (block) => {
  column(block, 11, 24);
  for (let i = 0; i < 8; i += 1) {
    block(18 + i, 32 - i, 3, 2, "k");
    block(18 + i, 31 - i, 3, 1, "r");
    block(18 + i, 29 - i, 3, 2, "b");
  }
  block(3, 19, 29, 6, "k");
  block(4, 20, 28, 3, "b");
  block(6, 21, 26, 1, "r");
  // Faceted teal shingles and curved eaves.
  for (let i = 0; i < 6; i += 1) {
    const x = 22 - i * 4;
    const y = 4 + i * 3;
    block(x - 1, y, 33 - x, 5, "k");
    block(x, y + 1, 32 - x, 3, "v");
    block(x, y + 1, 32 - x, 1, "t");
    block(x, y + 1, 5, 1, "a");
    block(x + 2, y + 2, 1, 1, "t");
    block(x + 5, y + 2, 1, 2, "k");
  }
  block(1, 17, 3, 6, "k");
  block(2, 18, 1, 3, "g");
  block(3, 20, 29, 1, "o");
  block(18, 6, 3, 3, "k");
  block(19, 7, 1, 1, "g");
  // Suspended amber lanterns under the eaves.
  block(5, 23, 2, 6, "k");
  block(2, 28, 8, 11, "k");
  block(1, 29, 10, 2, "k");
  block(3, 29, 6, 1, "o");
  block(3, 31, 6, 6, "r");
  block(4, 31, 4, 5, "g");
  block(5, 32, 2, 3, "w");
  block(5, 39, 2, 3, "r");
  block(5, 40, 1, 1, "o");
  for (let y = -12; y <= 12; y += 1) {
    const w = 12 - Math.abs(y);
    block(31 - w, 14 + y, w + 1, 1, "k");
    if (w > 1) {
      block(33 - w, 14 + y, w - 1, 1, "g");
    }
    if (w > 2) {
      block(34 - w, 14 + y, w - 2, 1, "d");
    }
  }
});
sprite(
  "moon-crest",
  {},
  `
.....mm.....
...muu......
..muu....m..
.muu....mum.
.muu.....m..
muuu........
muuu.......m
.muuu.....mm
.muuuu..muum
..muuuuuuum.
...mmuuumm..
.....mmm....
`
);
timber("walk-lantern", 16, 50, (block) => {
  block(12, 21, 4, 29, "k");
  block(13, 21, 3, 27, "b");
  block(14, 32, 1, 14, "o");
  block(9, 43, 7, 7, "k");
  block(10, 44, 6, 5, "p");
  block(11, 44, 5, 3, "h");
  block(13, 44, 3, 1, "i");
  block(5, 9, 11, 24, "k");
  block(6, 10, 10, 21, "r");
  block(7, 11, 9, 18, "o");
  block(8, 12, 8, 15, "g");
  block(9, 13, 7, 12, "w");
  block(4, 30, 12, 4, "k");
  block(5, 31, 11, 1, "g");
  block(5, 32, 11, 1, "r");
  block(7, 34, 2, 4, "r");
  block(7, 35, 1, 2, "g");
  for (let i = 0; i < 4; i += 1) {
    const x = 13 - i * 3;
    block(x - 1, 1 + i * 2, 17 - x, 4, "k");
    block(x, 2 + i * 2, 16 - x, 2, "v");
    block(x, 2 + i * 2, 16 - x, 1, "a");
  }
  block(15, 0, 1, 3, "m");
  block(3, 10, 13, 1, "o");
});
