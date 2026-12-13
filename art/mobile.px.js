// Moonfox in a moonlit sky. Keep the face inside the central maskable area.
pal({
  k: "#15152f",
  n: "#232044",
  v: "#393064",
  i: "#62559b",
  p: "#aa94dc",
  f: "#ffc4af",
  g: "#ffbe62",
  y: "#ffedac",
  w: "#fff8e4",
  l: "#d8dffe",
  b: "#8797d8",
  t: "#2ba698",
  a: "#80ffde",
  d: "#57304c",
  r: "#a8464b",
  o: "#e37748",
  c: "#833e36",
});
const fox = [
  "..kk..........kk..",
  "..kwk........kwk..",
  "..kwwk......kwwk..",
  "..kwpwkkkkkkwpwk..",
  "..kwifwllllwfiwk..",
  "..klpwwwbbwwwplk..",
  "..kwwwwbaabwwwwk..",
  ".klwwwwwttwwwwwlk.",
  "kwlwwkkwwwwkkwwlwk",
  ".kllwkkwwwwkkwllk.",
  "kwllwtawwwwatwllwk",
  ".kblwwwkkkkwwwlbk.",
  "..kbllwwkkwwllbk..",
  "...kkblwwwwlbkk...",
  ".....kkbllbkk.....",
  ".......kkkk.......",
];
for (const size of [180, 192, 512]) {
  const scale = Math.floor(size / 32);
  const inset = (size - scale * 32) / 2;
  const rows = Array.from({ length: 32 }, (_, y) =>
    Array.from({ length: 32 }, (_column, x) => {
      const moon = (x - 16) ** 2 + (y - 14) ** 2;
      if (moon <= 121) {
        return y < 10 ? "y" : "g";
      }
      if (moon <= 144) {
        return "i";
      }
      return y > 26 - Math.abs(16 - x) / 3 ? "n" : "v";
    })
  );
  function stamp(x, y, grid) {
    for (const [dy, row] of grid.entries()) {
      for (const [dx, color] of row.split("").entries()) {
        if (color !== ".") {
          rows[y + dy][x + dx] = color;
        }
      }
    }
  }
  stamp(7, 8, fox);
  for (const [x, y] of [
    [4, 10],
    [25, 4],
    [23, 23],
    [6, 22],
  ]) {
    stamp(x, y, [".y.", "ywy", ".y."]);
  }
  for (const [x, y] of [
    [7, 6],
    [3, 18],
    [21, 2],
    [13, 26],
    [28, 14],
  ]) {
    stamp(x, y, ["l"]);
  }
  const image = Array.from({ length: size }, (_, y) => {
    const row =
      rows[Math.max(0, Math.min(31, Math.floor((y - inset) / scale)))];
    return (
      row[0].repeat(inset) +
      row.map((color) => color.repeat(scale)).join("") +
      row[31].repeat(inset)
    );
  });
  sprite(`moonfox-${size}`, {}, image.join("\n"));
}
sprite(
  "rucksack",
  {},
  `
.....kkkkkk.....
....kgccccgk....
...kkckkkkckk...
..kggooooooogk..
.kgoooooooooock.
.kooggggggggock.
.koccccyyccccck.
.kcccccggccccck.
kkrooooccrroorkk
kgckkkkkkkkkkcgk
kockggggggggkcok
kockoooyyoookcok
kcckcccggccckcck
.kkkcccccccckkk.
...kkkkkkkkkk...
`
);
sprite(
  "journal",
  {},
  `
...kkkkkkkkkkk..
..kyyyyyyyyyygk.
.kgoooooooooock.
.kgrrrrrrrrrrck.
.kgrrrrryrrrrck.
.kgrrrrygyrrrck.
.kgrrrygygyrrck.
.kgrrrrygyrrrck.
.kgrrrrryrrrrck.
.kgrrrrrrrrrrck.
.kgccccccccccck.
.kckkkkkkkkkkk..
.kgywwwwwwwyyk..
..kggggttgggggk.
...kkkkatkkkkk..
.......a........
`
);
sprite(
  "map",
  {},
  `
..........kk....
.....kk..kygkk..
...kkyykkyyywgk.
.kkyyyggywayygk.
.kywtyggyyaaygk.
.kytttggyyyaygk.
.kyyyyggyyaaygk.
.kyyryggyayrygk.
.kyryrggayrrrgk.
.kyyyaggyyyrygk.
.kyyayggyyyoygk.
.kyayyggooyyygk.
.kyyygkkgyyykk..
.kggkk..kkgk....
..kk......k.....
`
);
