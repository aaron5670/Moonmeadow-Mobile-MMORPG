// Whispering Forest. The distant canopy repeats every 512 px, floor at y=212.
pal({
  k: "#100f25",
  d: "#181836",
  n: "#23204b",
  b: "#34316a",
  p: "#534b89",
  h: "#9077c5",
  l: "#d7a1fc",
  t: "#13304a",
  v: "#174b5a",
  j: "#246674",
  m: "#2d9384",
  e: "#79ce99",
  a: "#98f8cf",
  i: "#6adeee",
  w: "#fff9df",
  g: "#ffda84",
  o: "#ed9250",
  r: "#bb5354",
  s: "#743a50",
  u: "#423157",
});
function star(c, x, y, color) {
  c.rect(x - 1, y, 3, 1, color);
  c.rect(x, y - 2, 1, 5, color);
  c.rect(x, y, 1, 1, "w");
}
function leaves(c, x, y, r, base, rim) {
  for (let i = 0; i < 8; i += 1) {
    const xx = x + Math.round(r * Math.sin(i * 2.19));
    const yy = y + Math.round(r * 0.6 * Math.cos(i * 2.19));
    const size = Math.round(r * (0.5 + (i % 3) * 0.13));
    c.circ(xx, yy, size, rim);
    c.circ(xx, yy - 2, size, base);
  }
}
function trunk(c, x, y, width, base, rim) {
  for (let j = 0; j < y; j += 1) {
    const bend = Math.round(4 * Math.sin(j / 29 + x) + 3 * Math.cos(j / 18));
    const taper = Math.floor(width * Math.max(0, 1 - (y - j) / 27) ** 2);
    const left = x + bend - taper;
    c.rect(left, j, width + 2 * taper, 1, base);
    c.rect(left, j, Math.ceil(width / 6), 1, rim);
    if (j % 41 < 33) {
      c.rect(left + Math.floor(width * 0.6), j, 1, 1, rim);
    }
  }
}
sprite("whisper", { w: 512, h: 384 }, (c) => {
  let seed = 41;
  const rand = (n) => {
    seed = (seed * 16_807) % 2_147_483_647;
    return seed % n;
  };
  c.rect(0, 0, 512, 384, "d");
  for (const [y, color] of [
    [48, "n"],
    [80, "b"],
    [116, "p"],
    [144, "h"],
    [177, "p"],
  ]) {
    c.rect(0, y, 512, 212 - y, color);
  }
  for (let i = 0; i < 84; i += 1) {
    const x = rand(512),
      y = rand(155);
    if (i % 11) {
      c.rect(x, y, 1, 1, "l");
    } else {
      star(c, x, y, "g");
    }
  }
  for (const x of [115, 355]) {
    c.circ(x, 133, 33, "p");
    c.circ(x, 133, 24, "h");
    c.circ(x, 133, 17, "l");
    c.circ(x, 133, 14, "w");
    c.circ(x + 5, 128, 12, "h");
  }
  for (let x = 0; x < 512; x += 1) {
    const y = Math.round(163 - 8 * Math.sin(x / 16) - 4 * Math.cos(x / 9));
    c.rect(x, y, 1, 212 - y, "b");
    if (rand(4) === 1) {
      const size = rand(17);
      c.rect(x, y - size, 3, size + 3, "b");
    }
  }
  canopy(c, rand);
});
function canopy(c, rand) {
  for (let i = 0; i < 34; i += 1) {
    const x = rand(512);
    trunk(c, x, 212, 3 + rand(7), "n", "b");
    leaves(c, x, rand(96), 16 + rand(15), "n", "b");
  }
  for (const x of [14, 64, 174, 223, 285, 404, 473]) {
    trunk(c, x, 212, 12 + rand(12), "d", "u");
    for (let j = 0; j < 46; j += 1) {
      const y = 114 + Math.round(j * 0.75) + rand(2);
      c.rect(x - 40 + j, y, 6, 6, "d");
      c.rect(x + 58 - j, y - 20, 6, 6, "d");
    }
    leaves(c, x, 91 + rand(20), 34, "t", "v");
    leaves(c, x, 80, 40, "d", "t");
  }
  for (let i = 0; i < 45; i += 1) {
    const x = rand(512),
      top = 98 + rand(29),
      len = 12 + rand(52);
    c.rect(x, top, 1, len, "v");
    for (let j = 0; j < len; j += 5) {
      c.rect(x + (j % 2 ? 0 : -2), top + j, 3, 2, j % 3 ? "v" : "j");
    }
    if (i % 4 === 0) {
      star(c, x, top + len, "g");
    }
  }
  floor(c, rand);
}
function floor(c, rand) {
  for (let x = 0; x < 512; x += 10) {
    leaves(c, x, 199 + rand(11), 7 + rand(7), "v", "j");
    leaves(c, x, 209, 6 + rand(4), "t", "v");
  }
  c.rect(0, 212, 512, 172, "k");
  for (let x = 0; x < 512; x += 1) {
    const deep = rand(15) + 8;
    c.rect(x, 212, 1, deep, "t");
    c.rect(x, 212, 1, rand(5) + 4, "v");
    c.rect(x, 212 - rand(3), 1, 4, rand(2) ? "m" : "j");
    if (rand(5) === 0) {
      c.rect(x, 212, 2, 1, "e");
    }
    if (rand(7) === 0) {
      c.rect(x, 207 - rand(6), 2, 2, rand(2) ? "l" : "g");
    }
    if (rand(3) === 0) {
      c.rect(x, 224 + rand(48), 3, 2, "d");
    }
  }
}
sprite("cascade", { w: 54, h: 105 }, (c) => {
  for (let i = 0; i < 5; i += 1) {
    c.rect(i * 10, 0, 12, 105, "t");
    c.rect(i * 10 + 2, 0, 8, 105, "j");
    c.rect(i * 10 + 2, 0, 2, 105, "m");
    for (let j = 0; j < 4; j += 1) {
      c.rect(i * 10 + 2 + j, ((j + 3) * 17 + i * 31) % 89, 1, 11, "i");
    }
  }
  for (let x = 2; x < 54; x += 5) {
    c.circ(x, 102, 4, "a");
  }
});
sprite("belfry", { w: 44, h: 54 }, (c) => {
  for (const x of [4, 32]) {
    c.rect(x, 12, 8, 42, "k");
    c.rect(x + 1, 13, 6, 40, "b");
    c.rect(x + 1, 13, 2, 40, "h");
    for (const y of [17, 38, 47]) {
      c.rect(x - 2, y, 12, 5, "n");
      c.rect(x - 2, y, 12, 1, "l");
    }
  }
  for (let y = 0; y < 14; y += 1) {
    c.rect(20 - y, 1 + y, 4 + 2 * y, 3, "k");
    c.rect(21 - y, y, 2 + y * 2, 2, "j");
  }
  c.rect(0, 12, 44, 4, "k");
  c.rect(0, 12, 44, 1, "a");
  star(c, 22, 7, "g");
  c.rect(21, 15, 2, 9, "s");
  c.circ(22, 35, 3, "o");
  c.circ(22, 27, 8, "s");
  c.circ(22, 27, 7, "o");
  c.rect(15, 27, 15, 7, "o");
  c.rect(17, 25, 3, 7, "g");
  c.rect(12, 33, 21, 3, "s");
  c.rect(12, 33, 21, 1, "g");
  star(c, 23, 27, "g");
});
function icon(name, rows) {
  sprite(name, { outline: "k" }, rows.join("\n"));
}
icon("starbloom", [
  ".........w.........",
  "....a...awa...i....",
  "....ia...a...ia....",
  "...miij..t..jii....",
  "..aajjt..t..tvjaa..",
  ".immmt.bbtbb.tmmmi.",
  "..jjt.bhhlhhb.tjj..",
  "......bhhwhhb......",
  "..jjt.bhlglhb.tjj..",
  ".immmt.bhphb.tmmmi.",
  "..aajjt.bpb.tvjaa..",
  "...miij..p..jii....",
  "....ia...p...ia....",
  "....a...hp....i....",
  "........phb........",
  ".......hpb.........",
  "......hpbb.........",
  ".....ggggggggg.....",
  ".....ossssssso.....",
  "......orrrrro......",
  "......osgggso......",
  ".......osrso.......",
  ".......sssss.......",
]);
icon("starlight", [
  "......g......",
  ".....ogo.....",
  "....ooogo....",
  "..ogggggggo..",
  "..sbbbbbbbs..",
  "...opplhpo...",
  "...ohhwhho...",
  "...olwwwlo...",
  "...ohhwhho...",
  "...opplhpo...",
  "..ogggggggo..",
  "...sssssss...",
  ".....ogo.....",
  ".....oro.....",
  ".....oro.....",
  ".....oro.....",
  "....osrso....",
  "...osgggso...",
  "..osssssssso.",
]);
icon("skyshard", [
  ".......w.......",
  "......awa......",
  ".....aiwia.....",
  "....aiiwiia....",
  "...aiiiwiila...",
  "..aiijjailhla..",
  ".aiijjbaalhhla.",
  "aiijjbbaalhhhla",
  ".ijjbbppplhhhl.",
  "..jjbbhpphhhl..",
  "...jbbphhhhl...",
  "....bbplhhl....",
  ".....bplhl.....",
  "......phl......",
  ".......l.......",
]);
icon("warden", [
  "....g.....................g....",
  "...go.......a.....a.......og...",
  "...og..g.....a...a.....g..go...",
  "...so..go....ia.ai....og..os...",
  "..gso..os...ajiaija...so..osg..",
  "..ossogso...ijtgtji...osgosso..",
  "...ossoo...ajtgwgtja...oosso...",
  "....oossog.itggwggti.gossoo....",
  "......soooottjgggjttoooos......",
  ".....a..sottjjtttjjttos..a.....",
  ".....ia..ttjbbnnnbbjtt..ai.....",
  ".....jiattjbndddddnbjttaij.....",
  "......jjttbnnggnggnnbttjj......",
  ".......ttbnngwwnwwgnnbtt.......",
  "......tjjtbnnggnggnnbtjjt......",
  ".....tjmmjtbnnnnnnnbtjmmit.....",
  "....tjmiijjtbnnnnnbtjjiimjt....",
  "...tjmmmjtjtbbbbbbbtjtjmmmjt...",
  "...tjmjjtbtjggogoggjtbtjjmjt...",
  "..tjjjjtbbtjjogwgojjtbbtjjjjt..",
  "..tjjtbbbbtjjjogojjjtbbbbtjjt..",
  ".tttbpbnbbtjjjjgjjjjtbbnbpbttt.",
  ".bpppbnnbtbttjjjjjttbtbnnbpppb.",
  "bbhpbnnntbbtttjjjtttbbtnnnbphbb",
  "bgggbnnbtbbbnntttnnbbbtbnnbgggb",
  "bpppbnntbbhhbbnnnbbhhbbtnnbpppb",
  ".bbbnntbphppbn...nbpphpbtnnbbb.",
  "..nnn.tbppbbn.....nbbppbt.nnn..",
  "......tbbbbbn.....nbbbbbt......",
  ".....nbhhbbbn.....nbbbhhbn.....",
  "....nbbbbbbbn.....nbbbbbbbn....",
  "....nnnnnnnnn.....nnnnnnnnn....",
]);

// Amber heartwood, teal lashings. Each board occupies eight world pixels.
sprite(
  "bridge-beam",
  {},
  `
.kkkkkkkkkkkkkkkkkkkkkkkkk.
koggggoggggjaggggggggogggok
krooooorooojmooorroroogwggk
ksrrrrrrrrrvmrrrrrrrrggoogk
ksrsssrrsssvjssrrsssrogogok
kssssssssssvtssssssssroook.
.kkkkkkkkkkkkkkkkkkkkkkkk..
`
);
sprite(
  "bridge-board",
  {},
  `
gggggggo
oooooork
roorrork
rurssurs
ssssssss
urrrrrru
uussssuu
`
);
sprite(
  "bridge-post",
  {},
  `
...kkk...
..kggok..
.kogggok.
ksssssssk
.kogggok.
.kgwwwgk.
.kogwgok.
ksssssssk
.kkrrskk.
..kosuk..
..krsuk..
..krsuk..
.kmaamjk.
.kjjjjvk.
..kosuk..
..krsuk..
..krsuk..
..krsuk..
..kosuk..
..krsuk..
..krsuk..
.kmaamjk.
.kjjjjvk.
..krruk..
..krsuk..
..kssuk..
..kssuk..
..kssuk..
..kuukk..
..kkkkk..
`
);
sprite(
  "bridge-marker",
  {},
  `
kkkk.....kkkk
kgggkk.kkgggk
.kowwgkgwwok.
..kowwwwwok..
...kogggok...
....koook....
.....krk.....
......k......
`
);

function creekBank(c, side) {
  for (let i = 0; i < 14; i += 1) {
    const size = 4 + Math.floor((i * i) / 5) + ((i * 7 + side * 2) % 6);
    const x = side ? 96 - size : 0;
    const y = i * 5;
    c.rect(x, y, size, 6, "k");
    c.rect(x, y, size, 1, i < 6 ? "t" : "d");
    if (i < 6) {
      c.rect(side ? x : x + size - 2, y, 2, 4, "d");
    }
  }
  for (let i = 0; i < 6; i += 1) {
    const w = 2 + ((i * 3) % 7);
    c.rect(side ? 79 - i * 2 : 10 + i * 2, 31 + i * 2, w, 1, i % 2 ? "m" : "a");
  }
}
// A narrow run of water below the deck, cut into the same dark rock as the path.
sprite("bridge-creek", { w: 96, h: 82 }, (c) => {
  c.rect(0, 0, 96, 82, "k");
  c.rect(0, 30, 96, 29, "d");
  c.rect(0, 30, 96, 18, "t");
  c.rect(0, 30, 96, 9, "v");
  c.rect(0, 30, 96, 1, "m");
  for (let i = 0; i < 60; i += 1) {
    const x = (i * 41) % 88;
    const y = 31 + ((17 * i) % 24);
    c.rect(x, y, 2 + (i % 7), 1, y > 44 ? "d" : "j");
  }
  creekBank(c, 0);
  creekBank(c, 1);
  for (let i = 0; i < 6; i += 1) {
    const x = i * 15 + 4;
    c.rect(x, 54 + ((i * 3) % 8), 11, 6, "k");
  }
});
