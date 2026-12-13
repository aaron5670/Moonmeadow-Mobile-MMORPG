pal({
  k: "#161329",
  d: "#33203b",
  b: "#633749",
  r: "#984450",
  s: "#d26149",
  o: "#f99850",
  g: "#ffd57e",
  w: "#fff4c2",
  v: "#224559",
  t: "#28717a",
  m: "#54bcaa",
  p: "#744a91",
  l: "#ba7ac3",
  a: "#484166",
  h: "#827294",
});
sprite(
  "potion",
  {},
  `
.....kkkkkk.....
.....kgoogk.....
.....kbbbbk.....
....khwwwwhk....
.....kw..hk.....
....kw....hk....
...kw..oo..hk...
..kw.orrrssohk..
..kworrwwrrrhk..
..kwrrwwwwrrhk..
..khsrrwwrrrhk..
..khbrrrrrrbhk..
...khbbbbbbhk...
....khhhhhhk....
.....kkkkkk.....
`
);
// Each roof uses three shades, with an inset timber frame and leaded glass.
function house(name, roof, sign) {
  const rows = Array.from({ length: 48 }, () => ".".repeat(48).split(""));
  function block(x, y, width, height, color) {
    for (let i = y; i < y + height; i += 1) {
      rows[i].fill(color, x, x + width);
    }
  }
  block(4, 17, 40, 31, "k");
  block(5, 18, 38, 28, "b");
  for (let y = 21; y < 45; y += 4) {
    block(6, y, 36, 3, "d");
  }
  for (const x of [6, 14, 32, 40]) {
    block(x, 22, 2, 23, "b");
    block(x, 23, 1, 18, "r");
  }
  for (const x of [8, 33]) {
    block(x, 28, 7, 12, "k");
    block(x + 1, 29, 5, 9, "o");
    block(x + 1, 29, 5, 5, "g");
    block(x + 1, 29, 2, 3, "w");
    block(x + 3, 29, 1, 9, "b");
    block(x, 33, 7, 1, "b");
    block(x - 1, 39, 9, 1, "r");
  }
  block(16, 25, 16, 23, "k");
  block(18, 26, 12, 21, "d");
  block(19, 27, 10, 20, "k");
  block(34, 2, 6, 14, "k");
  block(35, 3, 4, 11, "r");
  block(33, 2, 8, 2, "d");
  for (let i = 0; i < 5; i += 1) {
    const x = 13 - i * 3;
    const y = 2 + i * 4;
    block(x - 1, y, 50 - 2 * x, 6, "k");
    block(x, y + 1, 48 - 2 * x, 4, roof[0]);
    block(x + 1, y + 1, 46 - 2 * x, 2, roof[1]);
    for (let j = x + 2; j < 46 - x; j += 6) {
      block(j, y + 1, 3, 1, roof[2]);
      block(j - 1, y + 2, 1, 2, "d");
    }
  }
  block(17, 12, 14, 14, "k");
  block(18, 13, 12, 12, "o");
  block(19, 14, 10, 10, "d");
  sign.forEach((row, i) => {
    [...row].forEach((color, j) => {
      if (color !== ".") {
        block(20 + j, 15 + i, 1, 1, color);
      }
    });
  });
  sprite(name, {}, rows.map((row) => row.join("")).join("\n"));
}
house(
  "market",
  ["v", "t", "m"],
  [
    "..gggg..",
    ".gwgggo.",
    "gwgggggo",
    "gggwwggo",
    "gggwwggo",
    "oggggggo",
    ".oggggo.",
    "..oooo..",
  ]
);
house(
  "forge",
  ["b", "r", "s"],
  [
    ".....g..",
    "...g.go.",
    "..go..o.",
    ".ogo.ggo",
    ".ogggwgo",
    "sogwwggo",
    ".soggoo.",
    "..ssss..",
  ]
);
house(
  "clinic",
  ["a", "p", "l"],
  [
    "..oooo..",
    "...ww...",
    "...ww...",
    "..w..w..",
    ".wrrrrw.",
    ".wrwwrw.",
    ".wrrrrw.",
    "..wwww..",
  ]
);
house(
  "cottage",
  ["b", "o", "g"],
  [
    "...gg...",
    "...gg...",
    "..sgg...",
    "..gs.g..",
    ".gg.gg..",
    "..sgg...",
    "...g....",
    "...g....",
  ]
);
