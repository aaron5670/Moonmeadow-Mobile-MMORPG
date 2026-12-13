// Tile IDs on the wire correspond to strip position + 1. Zero is air.
pal({
  k: "#17162f",
  d: "#30213c",
  b: "#513047",
  c: "#734052",
  s: "#985765",
  m: "#214555",
  g: "#2f7367",
  h: "#50a578",
  l: "#9cdd94",
  p: "#302947",
  v: "#474162",
  a: "#625a7e",
  t: "#807594",
  y: "#ffda87",
  o: "#d88047",
});
const soil = [
  "bbbccbbddbbbbbbc",
  "bbbbbdddbbbccbbb",
  "dbbbbdbbbcccccbd",
  "dddccbbbbbcccbbd",
  "bbcccsbbbdbbbbbb",
  "bbbccbbdddbbbbbb",
  "dbbbbdddccccbbbd",
  "dddbbbbcccsccbdd",
  "bbbccbbbccccbbbd",
  "bbcccbbbdbbbddbb",
  "bbbbbbdddbbddbbb",
  "bdddbbbccbbbbbcc",
  "ddddbbccccbbbccc",
  "bbbbbbccbbddbbbc",
  "bbccbbbbbdddbbbb",
  "bbbccbbbdddbbccc",
];
const stone = [
  "ppvvvvppppaaaavv",
  "pvvvvvvppvvvvvvv",
  "vvvvvvvppvvvvvvv",
  "vvvvvvppppvvvvvp",
  "ppvvvppaaapppppp",
  "ppppppavvvvppaaa",
  "vvaappvvvvvvpvvv",
  "vvvvvppvvvvvpvvv",
  "vvvvvpppvvvppvvv",
  "vvvvppppppppppvv",
  "pppppaaaavvppppp",
  "pppvvvvvvvvvppaa",
  "vvppvvvvvvvvpavv",
  "vvvppvvvvvvvpvvv",
  "vvvppppvvvppppvv",
  "ppppaaapppppppvv",
];
const grass = [
  "llhllllhhlllhhll",
  "hhhhllhhhlhhhhhl",
  "gghhhgghhhggghhh",
  "mmghggmghggmmghg",
  "ddmggddmmgdddmgd",
  "bbdmdbbbdmdbbbdb",
];
const ore = [
  "vvyyooppvvvvpvvv",
  "vvoooppvvvvvpvyv",
  "vvooppppvvvppyov",
  "vvvvpppppppppoov",
];
const tiles = [
  [...grass, ...soil.slice(6)],
  [
    ...grass.map((row) => row.slice(5) + row.slice(0, 5)),
    ...soil.slice(6).reverse(),
  ],
  soil,
  [...soil].reverse(),
  stone,
  [...stone].reverse(),
  [...stone.slice(0, 6), ...ore, ...stone.slice(10)],
  [...grass, ...stone.slice(6, 14), "ppvppppvppppvppp", "kkkkkkkkkkkkkkkk"],
];
sprite(
  "terrain",
  {},
  soil.map((_, i) => tiles.map((tile) => tile[i]).join("")).join("\n")
);
