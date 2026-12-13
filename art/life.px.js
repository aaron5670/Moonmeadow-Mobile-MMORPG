// 24 × 16, feet anchored to the last row. Fox, resting fox, hare, moth, heart.
pal({
  k: "#201939",
  s: "#56538d",
  v: "#9897e5",
  b: "#bddafa",
  w: "#fff8de",
  m: "#75f1cf",
  t: "#338d95",
  r: "#fd888c",
  a: "#edac81",
  d: "#a56775",
  y: "#ffe38a",
});
const fox = [
  "............kk.....kk...",
  "............kbk...kbk...",
  "............kwbkkkbwk...",
  "..kk........krvbbbrvk...",
  ".kmwk......kbwwwwwwbk...",
  ".kwbvk.....kwwkwwwkwk...",
  "..kwbvk....kbwkwwwkwbk..",
  "..kvvvkkkkkkvbwwkwwbk...",
  "...ksvbbbbbbvvbwwwvk....",
  "....kvbwwwwbbvtmmmk.....",
  ".....kbbbbbbbbwyywk.....",
  ".....kvvbbbbvbwwwk......",
  ".....kvvkkkkkvvbk.......",
  ".....kbk.kvk.kbkk.......",
  ".....kwk.kbk.kwwk.......",
  ".....kkk.kkk.kkkk.......",
];
const rest = [
  "............kk.....kk...",
  "............kbk...kbk...",
  "............kwbkkkbwk...",
  "............krvbbbrvk...",
  "...........kbwwwwwwbk...",
  "...........kwwwwwwwwk...",
  "...........kbkkwwkkwbk..",
  ".......kkkkkvbwwkwwbk...",
  ".....kkbbbbvvvbwwwvk....",
  "...kkvbwwwwbbvtmmmk.....",
  "..kvvvbbbbbbbbwyywk.....",
  "..ksvvvbbbbbbvwwwk......",
  "...ksvvvbbbkkwwbbk......",
  "....kkvvvbbwwmmkwk......",
  ".....kkvvvbbwwkwwk......",
  ".......kkkkkkkkkk.......",
];
const hare = [
  ".....kk..kk...",
  ".....kwkkwk...",
  ".....krkkrk...",
  ".....kakkrk...",
  ".....kbwwwwk..",
  "...kkwwwkwawk.",
  ".kkwbbwwkwwwk.",
  "kwkbwwwbwwrk..",
  "kbkbwwwwbbk...",
  ".kkbbbbbbwk...",
  "..kwwkkwwwk...",
  "..kkkk.kkkk...",
];
const moth = [
  "kkk......kkk",
  "kmwk.kk.kwmk",
  "ktmmkyykmmtk",
  ".ktmkyykmtk.",
  "..kkkyykkk..",
  ".kywkyykwyk.",
  ".kmk.kk.kmk.",
  "..k......k..",
];
const heart = [
  ".kk.kk.",
  "krwkrwk",
  "krrrrrk",
  ".krrrk.",
  "..krk..",
  "...k...",
];
function frame(rows) {
  return Array.from({ length: 16 }, (_, i) => {
    const row = rows[i + rows.length - 16] ?? "";
    return row.padStart(Math.floor((24 + row.length) / 2), ".").padEnd(24, ".");
  });
}
const frames = [fox, rest, hare, moth, heart].map(frame);
sprite(
  "life",
  {},
  Array.from({ length: 16 }, (_, i) =>
    frames.map((rows) => rows[i]).join("")
  ).join("\n")
);
