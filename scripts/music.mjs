import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";

// Original 6/8 scores. Each character spans an eighth, "." holds, "-" rests.
// C and F are sharp. Lowercase plays an octave higher.
// Bass (2), sustained chord (3), harp (3), woodwind (4), celesta (4), drum (2).
const meadow = `
D..... FAd D.Ad.A --FA.E ------ ------
D..... GBd G.dA.B D..CD. ------ ------
B..F.. Adf B.fd.A B...AF ---d.. ------
A..... Gce A.ec.G E...-- -ABc.. ------
G..... Bdf G.Bdfa d..AF. ------ ------
F..A.. Ade A.de.A e.dc.A ------ ------
E..B.. GBd G.Bd.B B.GE.F ---g.. ------
A..... Gce A.ce.- A..--- e.cA.. ------

D..A.. FAd D.Ad.f ------ F.AE.D D--A--
C..... Ace E.AecA ------ C.DE.. D--A--
B..F.. FAd B.df.d --A.B. F...-- D--A--
A..... Gce A.e.ce c...-- ---e.f D-AB--
G..D.. Bdf G.dB.A g.fed. ------ D--A--
F..... Ade F.Ad.A A...-- -dcA.. D--A--
E..B.. GBd E.Bd.G G..BAF ------ D--A--
A..... Ade A.ed.e E...-- ---Acd D-AB--

B..... dfA B.df.a f..ed. ------ D--A--
A..E.. Ace A.ce.a c.A.E. ---e.. D--A--
G..B.. Bdf G.Bd.f D.GB.d ------ D--A--
D..A.. FAd d.Ad.A A...-- --F.A. D-AB--
E..... GBe E.BegB B..ge. ------ D--A--
F..A.. Acf F.ce.A f.ed.c ------ D--A--
G..... Bde G.Bd.e d...B. --g.e. D--A--
A..E.. Gce A.ec.A A..--- --c.d. D-AB--

G..... Bdf G.dA.B --FA.E ------ ------
F..... Ade F.Ad.e D..CD. ------ ------
E..B.. GBd G.Bd.g B...AG ------ ------
A..... Gce A.ce.A E..--- ---A.c ------
D..... FAd D.Ad.f F.A.d. ------ ------
B..... FAd B.fd.A B..AF. ---d.. ------
G..... Ade G.d.A. E.D... --B.A. ------
A..... Ade A.e... ------ c..A.. ------
`;

const hollow = `
B..... FAd B.FB.d ------ F..A.E F--B-F
B..F.. FBe B.e.F. ------ D...-- F-A-B-
G..... Bdf G.dB.f ------ --B..A F--B-F
F..... Acf F.cF.A ------ F...-- F-A-B-
B..B.. FAd B.FB.d D..F.E ------ F--B-F
A..E.. Gce A.eA.c C...-- ---B.A F-A-B-
G..D.. Bde G.Bd.e B.GE.. ------ F--B-F
F..... Acf F.cF.. F...-- --c..A F-A-B-

B..F.B FAd B.df.d ------ --f.d. F--B-F
B..F.B FBe B.eg.e ------ -e..B. F-A-B-
G..D.G Bdf G.df.d ---B.. --g.f. F--B-F
A..E.A Gce A.ec.A ---A.. --e.c. F-A-B-
B..F.B FAd B.dfdB F..A.E ------ F--B-F
D..A.D FAd D.Ad.A D..FA. ------ F-A-B-
E..B.E GBe E.BegB B..GE. ---e.. F--B-F
F..C.F Acf F.cf.A F...-- --c.A. F-A-B-

G..... Bdf G..d.. B...AF ------ ------
A..... Ace A..e.. E...-- ---e.c ------
B..... Adf B..f.. D..A.B ------ ------
F..... Acf F..A.. C...-- ---c.A ------
E..... GBe E.B..e E...GB ------ ------
G..... Bdf G.d..B d..AF. ------ ------
A..... Gce A.e..c E...-- --e.c. ------
F..... Acf F..A.. ------ F..E.C ------

B..F.B FAd B.df.d ------ D..FA. F--B-F
B..F.B FBe B.eg.e ------ B..GE. F-A-B-
G..D.G Bdf G.df.d ------ d..AF. F--B-F
A..E.A Gce A.ec.A ------ E...-- F-A-B-
G..D.. Bde G.Bd.e B..GE. ------ F--B-F
E..... GBd E.B.d. D...-- --B.G. F-A-B-
F..... Ace F.c.e. C...-- --A.E. F--B-F
F..... Acf F..A.. ------ F...-- F-A-B-
`;

const sampleRate = 24_000;
const { exp, sin, PI } = Math;

/** @param {string} letter @param {number} octave */
function pitch(letter, octave) {
  const offset = "-CD-E-FG-A-B".indexOf(letter.toUpperCase());
  if (offset < 0) {
    throw new Error(`Invalid note "${letter}"`);
  }
  const register = octave + Number(letter === letter.toLowerCase());
  return 440 * 2 ** (register - 4 + (offset - 9) / 12);
}

/**
 * @typedef {(angle: number, time: number) => number} Voice
 * @typedef {{voice: Voice, octave: number, attack: number, release: number, gain: number}} Instrument
 */

/** @type {Instrument} */
const bass = {
  octave: 2,
  attack: 0.012,
  release: 0.24,
  gain: 0.69,
  voice: (p, t) =>
    exp(-0.88 * t) *
    (sin(p) + 0.45 * sin(2 * p) + exp(-5 * t) * 0.3 * sin(3 * p)),
};

/** @type {Instrument} */
const strings = {
  octave: 3,
  attack: 0.43,
  release: 0.8,
  gain: 0.2,
  voice: (p, t) =>
    0.53 * sin(p * 0.998) +
    0.46 * sin(p * 1.0021) +
    0.31 * sin(2 * p + 0.44 * sin(9 * t)) +
    0.18 * sin(3.003 * p) +
    0.12 * sin(4.01 * p - 0.35 * sin(11 * t)) +
    0.09 * sin(5.013 * p) +
    0.06 * sin(6.01 * p),
};

/** @type {Instrument} */
const harp = {
  octave: 3,
  attack: 0.002,
  release: 0.76,
  gain: 0.54,
  voice: (p, t) =>
    exp(-2.45 * t) *
    (sin(p) +
      0.53 * sin(2.001 * p) +
      exp(-6 * t) *
        (0.47 * sin(3.003 * p) +
          0.31 * sin(5.01 * p) +
          exp(-29 * t) *
            (0.29 * sin(7.03 * p) +
              0.21 * sin(9.05 * p) +
              0.14 * sin(11.1 * p)))),
};

/** @type {Instrument} */
const flute = {
  octave: 4,
  attack: 0.045,
  release: 0.16,
  gain: 0.48,
  voice: (p, t) => {
    const vibrato = 0.43 * sin(31 * t) * (1 - exp(-4 * t));
    const a = p + vibrato + 2.45 * exp(-29 * t);
    return (
      (0.92 + 0.08 * sin(31 * t)) *
      (sin(a) + 0.18 * sin(2 * a) + 0.15 * sin(3 * a) + 0.07 * sin(5 * a))
    );
  },
};

/** @type {Instrument} */
const celesta = {
  octave: 4,
  attack: 0.004,
  release: 1.45,
  gain: 0.56,
  voice: (p, t) =>
    exp(-1.85 * t) * (sin(p) + 0.26 * sin(2.006 * p)) +
    exp(-5 * t) * (0.21 * sin(3.99 * p) + 0.13 * sin(5.44 * p)),
};

// A damped drumhead with a brushed attack. Seeded grain keeps renders repeatable.
let seed = 113;
/** @type {Instrument} */
const frameDrum = {
  octave: 2,
  attack: 0.002,
  release: 0.03,
  gain: 0.39,
  voice: (p, t) => {
    seed = (seed * 16_807) % 2_147_483_647;
    const brush = seed / 1_073_741_824 - 1;
    return (
      exp(-12 * t) *
        (sin(p - 3.2 * exp(-47 * t)) +
          0.55 * sin(1.59 * p) +
          0.4 * sin(2.14 * p)) +
      0.24 * exp(-24 * t) * brush
    );
  },
};

/**
 * Wrap all notes around the bar line, including their release tails.
 * @param {Float32Array} mix
 * @param {Instrument} instrument
 * @param {string} letter
 * @param {number} start
 * @param {number} duration
 * @param {number} strength
 */
function note(
  mix,
  { voice, octave, attack, release, gain },
  letter,
  start,
  duration,
  strength
) {
  const frequency = pitch(letter, octave);
  const step = 2 * PI * frequency;
  const level = gain * strength * Math.min(1, Math.sqrt(420 / frequency));
  const first = Math.round(start * sampleRate);
  for (let i = 0; i < (duration + release) * sampleRate; i += 1) {
    const t = i / sampleRate;
    const tail = Math.min(1, (duration + release - t) / release);
    const volume = Math.min(1, t / attack) * tail ** 2 * level;
    const index = (first + i) % mix.length;
    mix[index] = (mix[index] ?? 0) + volume * voice(t * step, t);
  }
}

const notes = /[A-Ga-g]\.*/gu;
/**
 * @param {Float32Array} mix
 * @param {Instrument} voice
 * @param {string} part
 * @param {number} bar
 * @param {number} eighth
 */
function playLine(mix, voice, part, bar, eighth) {
  if (part.length !== 6) {
    throw new Error(`Wrong meter in bar ${bar + 1}: ${part}`);
  }
  for (const hit of part.matchAll(notes)) {
    const beat = hit.index;
    const weight = beat % 3 === 0 ? 1 : 0.78;
    const delay = 0.012 * (1 + sin(7 * bar + beat + voice.gain * 29));
    note(
      mix,
      voice,
      hit[0].charAt(0),
      (bar * 6 + beat) * eighth + delay,
      hit[0].length * eighth * 0.92,
      weight + 0.08 * sin(bar * 4 + beat)
    );
  }
}

/**
 * @param {string} score
 * @param {number} eighth
 */
function perform(score, eighth) {
  seed = 113;
  const bars = score.split("\n").filter(Boolean);
  const mix = new Float32Array(
    Math.round(bars.length * 6 * eighth * sampleRate)
  );
  for (const [bar, line] of bars.entries()) {
    const [low, chord, plucks, melody, answer, drums] = line.split(" ");
    if (
      !(low && chord && plucks && melody && answer && drums) ||
      chord.length !== 3
    ) {
      throw new Error(`Incomplete bar: ${line}`);
    }
    const start = 6 * bar * eighth;
    for (const [i, letter] of [...chord].entries()) {
      note(mix, strings, letter, start + i * 0.024, 6 * eighth, 1);
    }
    for (const [voice, part] of /** @type {const} */ ([
      [bass, low],
      [harp, plucks],
      [flute, melody],
      [celesta, answer],
      [frameDrum, drums],
    ])) {
      playLine(mix, voice, part, bar, eighth);
    }
  }
  return mix;
}

/**
 * Warm the delay lines with the final seconds of the score before the first note.
 * @param {Float32Array} dry
 * @param {number} decay
 */
function room(dry, decay) {
  const mix = dry.slice();
  for (const size of [719, 811, 941, 1051, 1151, 1289, 1423, 1637]) {
    const delay = new Float32Array(size);
    let damped = 0;
    for (let i = -sampleRate * 4; i < dry.length; i += 1) {
      const cursor = (i + sampleRate * 4) % size;
      const echo = delay[cursor] ?? 0;
      damped += (echo - damped) * 0.53;
      delay[cursor] = (dry.at(i) ?? 0) + decay * damped;
      if (i >= 0) {
        mix[i] = (mix[i] ?? 0) + echo * 0.087;
      }
    }
  }
  return mix;
}

/** @param {string} name @param {Float32Array} mix */
function save(name, mix) {
  if (mix.length % sampleRate !== 0) {
    throw new Error("The score must loop on a whole second.");
  }
  const rms = Math.sqrt(mix.reduce((sum, x) => sum + x * x, 0) / mix.length);
  const mastered = mix.map((x) => Math.tanh((x * 0.113) / rms));
  // Give the MP3 encoder real music around the seam. Phaser loops the inner
  // whole seconds, so decoder-specific delay and padding stay outside playback.
  const overlap = sampleRate / 8;
  const wrapped = new Float32Array(mastered.length + 2 * overlap);
  wrapped.set(mastered.subarray(-overlap));
  wrapped.set(mastered, overlap);
  wrapped.set(mastered.subarray(0, overlap), mastered.length + overlap);
  execFileSync(
    "ffmpeg",
    [
      "-v",
      "error",
      "-y",
      "-f",
      "f32le",
      "-ar",
      String(sampleRate),
      "-ac",
      "1",
      "-i",
      "pipe:0",
      "-codec:a",
      "libmp3lame",
      "-b:a",
      "64k",
      "-write_xing",
      "1",
      `apps/client/public/audio/music-${name}.mp3`,
    ],
    { input: wrapped }
  );
}

mkdirSync("apps/client/public/audio", { recursive: true });
save("meadow", room(perform(meadow, 0.375), 0.73));
save("hollow", room(perform(hollow, 1 / 3), 0.84));
