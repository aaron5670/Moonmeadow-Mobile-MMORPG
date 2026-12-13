// 16px icons in GEAR order followed by the Moon core.
pal({
  r: "#bc3459",
  o: "#fe7965",
  k: "#18162e",
  d: "#733e46",
  a: "#be7049",
  y: "#ffce77",
  w: "#fff4bd",
  s: "#797798",
  l: "#c4c6de",
  m: "#66edc4",
  g: "#258f8b",
  p: "#a788ff",
  v: "#594391",
});
const sword = [
  "...........kkkk.",
  "..........kywak.",
  ".........kywaak.",
  "........kywaak..",
  ".......kywaak...",
  "......kywaak....",
  "..kk.kywaak.....",
  "..kykywaak......",
  "...kwyaak.......",
  "....kmkk........",
  "...kdkkyk.......",
  "..kdkk.kk.......",
  ".kykk...........",
  ".kk.............",
];
const vest = [
  "...kkk....kkk...",
  "..kwwykkkkwwyk..",
  ".kyyaaddddayyak.",
  ".kyaayaaaaaayak.",
  ".kkkaayyyyaakkk.",
  "...kayayayaak...",
  "...kyaywyayak...",
  "...kayaayayak...",
  "...kayayayaak...",
  "...kddddddddk...",
  "...kyyywwyyak...",
  "...kadddddaak...",
  "....kkkkkkkk....",
];
const core = [
  ".......kk.......",
  "......kwwk......",
  ".....kwmpvk.....",
  "....kwmppvvk....",
  "...kwmppppvvk...",
  "..kwmppwwppvvk..",
  "..kmppwwwwppvk..",
  "..kgvppwwpppgk..",
  "...kgvpppppgk...",
  "....kgvpppgk....",
  ".....kgvpgk.....",
  "......kmgk......",
  ".......kk.......",
];
const shell = vest.map((row) =>
  row.replaceAll("a", "g").replaceAll("y", "m").replaceAll("d", "v")
);
const thorn = sword.map((row) =>
  row.replaceAll("a", "r").replaceAll("y", "o").replaceAll("g", "a")
);
const mantle = [
  "...kkk....kkk...",
  "..kymgkkkkgmyk..",
  ".kyppvywwyvppyk.",
  "kypppvkyykvpppyk",
  "kkvvvmkyykmvvvkk",
  "..kvvvmwwmvvvk..",
  "..kvppkwwkppvk..",
  "..kvppvmmvppvk..",
  "..kvppvvvvppvk..",
  ".kkvppvvvpppvkk.",
  ".kyvvppvvppvvyk.",
  ".kyyvvvkkvvvyyk.",
  ".kkkkkk..kkkkkk.",
];
const frames = [
  sword,
  sword.map((row) => row.replaceAll("a", "g").replaceAll("y", "m")),
  vest,
  vest.map((row) =>
    row
      .replaceAll("a", "v")
      .replaceAll("y", "p")
      .replaceAll("d", "g")
      .replaceAll("w", "m")
  ),
  core,
  shell,
  thorn,
  mantle,
];
sprite(
  "gear",
  {},
  Array.from({ length: 16 }, (_, i) =>
    frames.map((frame) => frame[i - 1] ?? "................").join("")
  ).join("\n")
);
sprite(
  "crown",
  {},
  `
..kk...kk...kk..
..kyk.kyyk.kyk..
..kwwkywwkywwk..
..kyyyyyyyyyyk..
...kaaywwyaak...
...kkkkkkkkkk...
..kppmppppppvk..
.kpmwpppppppvvk.
.kpmpppkpppkpvk.
.kpppppkkppkkvk.
kppppppwkpvwkvvk
kpvppppppppppvvk
kvvppppmwwmppvvk
kvvvpppgmmgpvvvk
.kvvvvvvvvvvvvk.
..kkkkkkkkkkkk..
`
);
