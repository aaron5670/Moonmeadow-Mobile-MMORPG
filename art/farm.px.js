// Side-view homestead props. Seasonal crowns share the same branch anchors.
pal({
  k: "#161630",
  d: "#36203b",
  b: "#683547",
  r: "#a94e45",
  o: "#f28a42",
  g: "#ffcf64",
  w: "#fff2c3",
  v: "#1b4051",
  t: "#216965",
  m: "#429768",
  a: "#8bce6c",
  e: "#c9ed81",
  p: "#823866",
  l: "#d45d87",
  s: "#ffabc0",
  f: "#ee4354",
  h: "#784995",
  j: "#718fc3",
  i: "#91dedf",
  u: "#dbf6ed",
});
function icon(name, rows) {
  sprite(name, {}, rows.join("\n"));
}
icon("carrot", [
  "........kk....",
  "...kk..kak.kk.",
  "..keak.kmkkak.",
  "...kmkkmtkamk.",
  "....ktmmtmtk..",
  "....kkttkkk...",
  "...kggook.....",
  "...kgorrok....",
  "..kgoooork....",
  "..kgrroork....",
  ".kgooorrk.....",
  ".kgoorkk......",
  ".koork........",
  ".kork.........",
  "..kk..........",
]);
icon("pumpkin", [
  "......kk..kk....",
  ".....kmk.kaak...",
  "......kmkamk....",
  "...kkkkmtkkkk...",
  "..kogggrggrrok..",
  ".kggoorggorrogk.",
  "kggoorggoorrogok",
  "kgoorggooorrooek",
  "kororgoooorrrook",
  "krorrgoooororork",
  "krrorrooorroorrk",
  ".krorrrorrrorrk.",
  "..kkrrrorrorkk..",
  "....kkkkkkkk....",
]);
icon("sprout", [
  ".........kkk..",
  "..kkk...keak..",
  ".keamk.kamk...",
  "..kmmtkmtk....",
  "...kkkmkk.....",
  "......tk......",
  "......tk......",
]);
icon("bench", [
  ".kkkkkkkkkkkkkkkkkkk.",
  ".kgooooooooooooooork.",
  ".krrrbrrrrrrrrbrrrbk.",
  ".kkkkkkkkkkkkkkkkkkk.",
  "..kbk...........kbk..",
  "kkkkkkkkkkkkkkkkkkkkk",
  "kgggoooooooooooooorok",
  "krrbrrrrrrrrrrrrrbbbk",
  "kkkkkkkkkkkkkkkkkkkkk",
  ".kork...........krbk.",
  ".krbk...........kbbk.",
  ".kkkk...........kkkk.",
]);
icon("planter", [
  ".......ss.......",
  "..g...sgls..ss..",
  ".gwg...ll..sgls.",
  "..o.m..t..a.ll..",
  "...tat.t.mt.t...",
  "..m.tmttmtmtma..",
  "...ttttmttttt...",
  "kkkkkkkkkkkkkkkk",
  "kgoooooooogooork",
  "krrrrrrrrrrrrrbk",
  ".kbbbrbbbbbrbbk.",
  ".krorrrrrorrbbk.",
  "..kbbbbbbbbbbk..",
  "..kkkkkkkkkkkk..",
]);
icon("soup", [
  "....u....u....",
  "...i....i.....",
  "....i....i....",
  "..kkkkkkkkkk..",
  ".kgooammoggrk.",
  "kwwggoggggwwuk",
  "kiuwwwwwwwuiik",
  ".kjiiiiiiiijk.",
  "..kjjjjjjjjk..",
  "...kkkkkkkk...",
]);
icon("tart", [
  "......kk......",
  ".....kafk.....",
  "....kkffkk....",
  "..kkggggggkk..",
  ".kgororgorogk.",
  "kggroogroorggk",
  "korogogogorork",
  ".kbbbbbbbbbbk.",
  "..kkkkkkkkkk..",
]);
function fruit(name, c1, c2) {
  icon(
    name,
    [
      "....ak....",
      "...eak....",
      "....kt....",
      "..kkkkkk..",
      ".ksscccrk.",
      "kwscccccrk",
      "kscccccbrk",
      "kcccscbbrk",
      ".krccbbbk.",
      "..krrbbk..",
      "...kkkk...",
    ].map((row) => row.replaceAll("s", c1).replaceAll("c", c2))
  );
}
fruit("cherry", "s", "f");
fruit("peach", "g", "o");
fruit("apple", "w", "r");
fruit("pear", "e", "a");
function tree(name, palette) {
  const rows = Array.from({ length: 55 }, () => ".".repeat(52).split(""));
  function block(x, y, width, height, color) {
    for (let dy = 0; dy < height; dy += 1) {
      rows[y + dy].fill(color, x, x + width);
    }
  }
  for (let i = 0; i < 21; i += 1) {
    const dx = 23 + Math.round(Math.sin(i / 4) * 1.5);
    block(dx, 34 + i, 8, 1, "k");
    block(dx + 1, 34 + i, 5, 1, "b");
    block(dx + 1, 34 + i, 2, 1, "r");
    if (i < 11) {
      block(12 + i, 34 + i, 5, 2, "d");
      block(36 - i, 34 + i, 4, 2, "d");
    }
  }
  block(17, 53, 18, 2, "d");
  for (const [x, y, radius] of [
    [15, 29, 13],
    [36, 29, 13],
    [26, 33, 10],
    [25, 17, 14],
    [11, 22, 10],
    [39, 23, 11],
    [24, 24, 10],
    [18, 14, 9],
    [30, 11, 10],
  ]) {
    for (let i = -radius; i <= radius; i += 1) {
      const extent = Math.floor(Math.sqrt(radius * radius - i * i));
      const shade = Math.min(
        3,
        Math.max(0, Math.floor(1.75 - (i * 2) / radius))
      );
      block(x - extent, y + i, extent * 2 + 1, 1, palette[shade]);
    }
    for (let i = 0; i < 16; i += 1) {
      const dx = x + ((i * 7) % (radius + 4)) - 6;
      const dy = y + ((i * 13) % radius) - radius + 2;
      block(dx, dy, 3, 2, palette[2 + (i % 2)]);
    }
  }
  icon(
    name,
    rows.map((row) => row.join(""))
  );
}
tree("spring", "phls");
tree("summer", "vtma");
tree("autumn", "brog");
tree("winter", "vjiu");
