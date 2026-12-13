// The Hearth collection. Furniture and livestock anchor at the floor line.
pal({
  k: "#18162e",
  d: "#33203b",
  b: "#603044",
  r: "#984d45",
  o: "#d57a4c",
  s: "#f4ad62",
  g: "#ffda79",
  w: "#fff6cf",
  p: "#893859",
  l: "#dd5864",
  a: "#ff9983",
  n: "#26355b",
  j: "#375080",
  h: "#637eba",
  i: "#91dedf",
  u: "#dbf6ed",
  t: "#155061",
  v: "#237375",
  m: "#43ad85",
  e: "#ace481",
  x: "#824150",
  y: "#74384a",
  z: "#562f43",
});
function arch(c, x, y, radius, bottom, color) {
  c.circ(x, y, radius, color);
  c.rect(x - radius, y, 2 * radius + 1, bottom - y, color);
}
function glass(c, x) {
  arch(c, x, 48, 18, 77, "d");
  arch(c, x, 48, 16, 75, "o");
  arch(c, x, 48, 15, 75, "k");
  arch(c, x, 48, 13, 74, "j");
  c.rect(x - 13, 49, 27, 17, "h");
  c.rect(x - 13, 60, 27, 12, "i");
  for (let i = 0; i < 27; i += 1) {
    const high = 5 + Math.round(4 * Math.sin(i / 4));
    c.rect(x - 13 + i, 74 - high, 1, high, "v");
    const near = 3 + Math.round(2 * Math.cos(i / 3));
    c.rect(x - 13 + i, 74 - near, 1, near, "t");
  }
  c.circ(x - 6, 45, 4, "w");
  c.circ(x - 4, 43, 4, "j");
  for (const [a, b] of [
    [6, 42],
    [8, 55],
    [-10, 52],
    [4, 48],
    [-2, 56],
  ]) {
    c.rect(x + a, b, 1, 1, "w");
  }
  c.rect(x - 1, 34, 3, 40, "d");
  c.rect(x - 13, 50, 27, 2, "d");
  c.rect(x - 13, 62, 27, 2, "d");
  c.rect(x - 20, 74, 41, 5, "d");
  c.rect(x - 19, 74, 39, 2, "s");
  for (const dir of [-1, 1]) {
    for (let i = 0; i < 9; i += 1) {
      c.rect(x + (17 - i) * dir, 31, 1, 28 - i * 3, "p");
      c.rect(x + (17 - i) * dir, 31, 1, 22 - i * 2, i % 4 ? "l" : "a");
      c.rect(
        x + (17 - i) * dir,
        74 - (18 - i * 2),
        1,
        18 - i * 2,
        i % 4 ? "p" : "l"
      );
    }
    c.rect(x + dir * 15 - 2, 55, 5, 3, "g");
  }
  c.rect(x - 20, 29, 41, 3, "d");
  c.rect(x - 20, 29, 41, 1, "o");
}
function light(c, x, top) {
  c.rect(x - 1, 12, 2, top - 12, "k");
  c.rect(x - 3, top, 7, 3, "o");
  c.rect(x - 6, top + 2, 13, 3, "k");
  c.rect(x - 5, top + 5, 11, 14, "d");
  c.rect(x - 4, top + 5, 9, 10, "o");
  c.rect(x - 3, top + 6, 7, 8, "g");
  c.rect(x - 1, top + 6, 3, 7, "w");
  c.rect(x - 1, top + 18, 3, 3, "s");
}
function wall(c) {
  c.rect(0, 0, 240, 104, "k");
  c.rect(7, 8, 226, 96, "z");
  for (let y = 14; y < 94; y += 8) {
    c.rect(7, y, 226, 7, "y");
    c.rect(7, y, 226, 1, "x");
    for (let x = 14 + (y % 16) * 3; x < 225; x += 48) {
      c.rect(x, y, 1, 7, "z");
      c.rect(x + 2, y + 2, 1, 1, "z");
    }
  }
  c.rect(6, 84, 228, 20, "d");
  c.rect(6, 84, 228, 1, "o");
  for (let x = 8; x < 232; x += 8) {
    c.rect(x, 86, 7, 15, "b");
    c.rect(x, 86, 1, 12, "r");
  }
  for (const x of [3, 83, 151, 231]) {
    c.rect(x - 1, 6, 9, 98, "k");
    c.rect(x, 6, 6, 98, "b");
    c.rect(x, 6, 2, 98, "r");
    c.rect(x, 22, 6, 2, "o");
    c.rect(x, 92, 6, 2, "o");
  }
  for (const x of [49, 191]) {
    glass(c, x);
  }
  for (const x of [22, 86, 154, 218]) {
    light(c, x, x === 22 || x === 218 ? 43 : 31);
  }
  trim(c);
}
function trim(c) {
  arch(c, 120, 72, 19, 104, "k");
  arch(c, 120, 72, 17, 104, "o");
  arch(c, 120, 72, 15, 104, "d");
  arch(c, 120, 72, 13, 104, "t");
  for (let x = 108; x <= 132; x += 6) {
    c.rect(x, 70, 1, 34, "v");
  }
  c.circ(120, 68, 6, "d");
  c.circ(120, 68, 5, "g");
  c.circ(122, 66, 4, "t");
  c.rect(128, 86, 4, 4, "k");
  c.rect(129, 86, 3, 3, "g");
  for (let i = 0; i < 29; i += 1) {
    for (const dir of [-1, 1]) {
      const x = 120 + dir * i * 4;
      c.rect(x - 2, Math.floor(i / 2), 5, 7, "d");
      c.rect(x - 2, Math.floor(i / 2), 5, 2, "r");
    }
  }
  c.rect(0, 15, 240, 8, "d");
  c.rect(0, 16, 240, 4, "b");
  c.rect(0, 16, 240, 1, "o");
  for (const x of [6, 33, 69, 101, 135, 177, 200, 228]) {
    for (let i = 0; i < 4; i += 1) {
      const offset = x + (i % 2 ? 0 : 4);
      const y = 19 + i * 3;
      c.rect(offset, y, 5, 4, "t");
      c.rect(offset, y, 4, 2, i % 2 ? "m" : "v");
    }
  }
  c.circ(120, 19, 10, "k");
  c.circ(120, 19, 9, "o");
  c.circ(120, 19, 8, "n");
  c.circ(120, 19, 6, "g");
  c.circ(123, 17, 5, "n");
  c.rect(124, 19, 2, 2, "u");
}
sprite("cedar", { w: 240, h: 104 }, wall);
sprite("lagoon", { base: "cedar", swap: { x: "v", y: "t", z: "n" } });
sprite("mulberry", {
  base: "cedar",
  swap: { x: "#865981", y: "#6a446e", z: "#503365" },
});
sprite("planks", { w: 240, h: 23 }, (c) => {
  c.rect(0, 0, 240, 23, "k");
  for (let i = 0; i < 3; i += 1) {
    const y = 6 * i;
    c.rect(0, y, 240, 5, i === 0 ? "o" : "r");
    c.rect(0, y, 240, 1, i === 0 ? "g" : "o");
    for (let x = i % 2 ? 20 : 0; x < 240; x += 40) {
      c.rect(x, y, 1, 5, "b");
      c.rect(x + 3, y + 2, 1, 1, "b");
    }
  }
  c.rect(0, 17, 240, 4, "b");
});
sprite("slate", { base: "planks", swap: { b: "n", r: "j", o: "h", g: "i" } });
sprite("rosewood", {
  base: "planks",
  swap: { b: "d", r: "p", o: "l", g: "a" },
});
function piece(name, rows) {
  sprite(name, { outline: "k" }, rows.join("\n"));
}
piece("sofa", [
  "...aaaaaaaaaaaaaaaaaaaa...",
  "..alllllllllllllllllllla..",
  "..llplllllpllllpllllplll..",
  "..llllllllllllllllllllll..",
  "..lgggggllllllllleeeeeel..",
  "..lgwwwglllllllllemmmvel..",
  "aaaogggollpppppppvvvvvvaaa",
  "lalkkkkkkkkkkkkkkkkkkkklal",
  "lplaaaaaaaaaapaaaaaaaaalpl",
  "lplllllllllllpllllllllllpl",
  "pppppppppppppppppppppppppp",
  ".ooooooooooooooooooooooor.",
  "..rb..................rb..",
]);
sprite("bookcase", { w: 24, h: 30 }, (c) => {
  c.rect(0, 0, 24, 30, "k");
  c.rect(1, 1, 22, 28, "r");
  c.rect(3, 3, 18, 24, "d");
  for (let i = 0; i < 3; i += 1) {
    const y = 10 + i * 8;
    for (let j = 0; j < 6; j += 1) {
      const x = 4 + j * 3;
      const h = 4 + ((j + i) % 3);
      c.rect(x, y - h, 2, h, "ljogvm"[(j + i * 2) % 6]);
      c.rect(x, y - 2, 2, 1, "s");
    }
    c.rect(2, y, 20, 1, "o");
  }
  c.rect(1, 1, 22, 1, "s");
});
piece("bed", [
  "oo.......................oo",
  "or.......................or",
  "or.wwwwww................or",
  "orwuuuuuw.iiiiiiiiiiiiiiiir",
  "oruiiiiiivmmmmmmmmmmmmmmmir",
  "orvvvvvvvtmmvmmmmmvmvmmvmir",
  "orwwwwwwwtvmvmvmvmvmvmvmvir",
  "oruuuuuuutvvvvvvvvvvvvvvvtr",
  "oooooooooooooooooooooooooor",
  "rrrrrrrrrrrrrrrrrrrrrrrrrrb",
  "rb.......................rb",
  "rb.......................rb",
]);
piece("fern", [
  ".......ee......",
  "..mm...emm.....",
  "..emm...mv..ee.",
  "...vm...vv.emm.",
  "....vv..v..mv..",
  ".eeee.v.v.vv...",
  ".vmmmv.vvv.mmmm",
  "...vvv.vv.vvmmv",
  ".mm...vv.vv....",
  "..vmmmvvvv.ee..",
  "...vvv.vvv..mm.",
  "..ggggggggggg..",
  "..orrrrrrrrro..",
  "...sooooooor...",
  "...orrggorro...",
  "...orrggorro...",
  "....orrbrro....",
  "....rrrrrrr....",
]);
piece("tea", [
  "........u...u........",
  ".......u...u.........",
  "........u...u........",
  ".......ggggggg.......",
  "....i.iiiiiiiii.ii...",
  "....iiiiiiiujjji.i...",
  ".ww..iiiiijjjjjii.ww.",
  ".uu....jjjjjjj....uu.",
  "sssssssssssssssssssss",
  "ooooooooooooooooooooo",
  ".rbbbbbbbbbbbbbbbbbr.",
  "..or.............or..",
  "..or.............or..",
  "..or.............or..",
  "..rb.............rb..",
]);
piece("lampstand", [
  "....gg....",
  "...swws...",
  "...gwwg...",
  "..sgwwgs..",
  "..ggwwgg..",
  ".sggwwggs.",
  "gggggggggg",
  "rrrrrrrrrr",
  "....og....",
  "....or....",
  "....or....",
  "....sr....",
  "....or....",
  "....or....",
  "....or....",
  "....or....",
  "....or....",
  "....or....",
  "....or....",
  "...soor...",
  "..ooorrr..",
]);
piece("coffer", [
  "..oooooooooooooo..",
  ".ogsggggggggggsgo.",
  "osborrrrrrrrrrboso",
  "ogbrrooooooorrrbgo",
  "ogbrrrrrrrrrrrrbgo",
  "kkkdddkggggkdddkkk",
  "osbrrrkgwwgkrrrbso",
  "ogbrrrkgkkgkrrrbgo",
  "osbrrrroggorrrrbso",
  "osbbbbbbbbbbbbbbso",
  "orrrrrrrrrrrrrrrro",
]);
piece("hen", [
  ".........ll.l.",
  "........lllll.",
  ".ww.....wwwww.",
  ".uww...wwwwkw.",
  ".iuwwwwwwwwwgg",
  "..uwwwwwwwwll.",
  "...wwuuuuwwl..",
  "...iuwwuuui...",
  "....iiiuui....",
  "......o.o.....",
  ".....gg.gg....",
]);
piece("sheep", [
  "...www..www....www....",
  "..wuwwwwwwww..wwwww...",
  ".wwwwwwwwwwwwwwwwwuu..",
  "wwwwwwwwwwwwwwbrrrbbrr",
  "uwwwwwwwwwuwwbrssrsrb.",
  "iuwwwwwwwwuwwbrkssskb.",
  ".uwwwwwwwwuwwbrrssssr.",
  ".iuuwuwwuuuwu.brrssk..",
  "..iiuuuuuiii...brrb...",
  "...bb....bb...........",
  "...dd....dd...........",
]);
piece("egg", [
  "...ww...",
  "..wwww..",
  ".wwwwuw.",
  ".wwwwuu.",
  "wwwwwuuu",
  "wwwwuuui",
  "uuwuuuui",
  ".iuuuui.",
  "..iiii..",
]);
piece("wool", [
  "..www..ww...",
  ".wwuwwwwww..",
  ".wuwwuwwwuw.",
  "wwwwwwwuwwwu",
  "uwwwuwwwwwui",
  ".uwwwuwwwuu.",
  ".iuuuuuuui..",
  "...iii.ii...",
]);
