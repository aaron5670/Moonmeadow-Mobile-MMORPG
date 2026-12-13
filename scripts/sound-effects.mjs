// Run from the repository root with node scripts/sound-effects.mjs.
import { mkdirSync, writeFileSync } from "node:fs";

const output = "apps/client/public/audio";
mkdirSync(output, { recursive: true });
const rate = 24_000;
const framesPerMs = rate / 1000;
const radians = (2 * Math.PI) / rate;

/**
 * Each layer is a pitch glide in Hz with timings in ms. A nonzero bandwidth
 * replaces the pure tone with noise resonating around the same pitch.
 * @typedef {[start: number, length: number, gain: number, hz: number, endHz?: number, attack?: number, bandwidth?: number]} Layer
 */

/**
 * @param {Float64Array} mix
 * @param {Layer} layer
 */
function overlay(
  mix,
  [start, length, gain, hz, endHz = hz, attack = 2, bandwidth = 0]
) {
  const offset = start * framesPerMs;
  const count = length * framesPerMs;
  if (offset + count > mix.length) {
    throw new Error("Layer exceeds effect length");
  }
  // Rotate a damped oscillator. Excite it with repeatable impulses for
  // breath, cloth and foliage, or let it ring undamped for tonal layers.
  let seed = 41 + offset + count;
  const decay = Math.exp((-Math.PI * bandwidth) / rate);
  const energy = Math.sqrt(3 * (1 - decay * decay));
  let x = bandwidth ? 0 : 1;
  let y = 0;
  for (let i = 0; i < count; i += 1) {
    const t = i / framesPerMs;
    const frequency = endHz + (hz - endHz) * (1 - t / length) ** 3;
    const cosine = Math.cos(frequency * radians) * decay;
    const sine = Math.sin(frequency * radians) * decay;
    seed = (seed * 48_271) % 2_147_483_647;
    const drive = energy * (seed / 2 ** 30 - 1);
    const next = x * cosine - y * sine + drive;
    y = y * cosine + x * sine;
    x = next;
    const envelope =
      Math.min(t / attack, 1, (count - 1 - i) / (8 * framesPerMs)) *
      Math.exp((-4.5 * Math.max(0, t - attack)) / (length - attack));
    mix[offset + i] = (mix[offset + i] ?? 0) + gain * y * envelope;
  }
}

/**
 * @param {string} name
 * @param {number} ms
 * @param {number} peak
 * @param {Layer[]} layers
 */
function effect(name, ms, peak, layers) {
  const mix = new Float64Array(ms * framesPerMs);
  for (const layer of layers) {
    overlay(mix, layer);
  }
  // Roll off rumble from the noise layers and taper the filtered tail.
  const pole = Math.exp(-50 * radians);
  let low = 0;
  for (const [i, sample] of mix.entries()) {
    low += (1 - pole) * (sample - low);
    mix[i] =
      (sample - low) * Math.min(1, (mix.length - i - 1) / (8 * framesPerMs));
  }
  // RIFF/WAVE PCM, one channel, 16 bits per sample.
  const bytes = 2 * mix.length;
  const wav = Buffer.alloc(44 + bytes);
  wav.write("RIFF", 0);
  wav.writeUInt32LE(36 + bytes, 4);
  wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(rate, 24);
  wav.writeUInt32LE(rate * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write("data", 36);
  wav.writeUInt32LE(bytes, 40);
  const max = mix.reduce(
    (loudest, value) => Math.max(loudest, Math.abs(value)),
    0
  );
  if (!(max > 0 && peak > 0 && peak <= 0.68)) {
    throw new Error(`Invalid signal or peak for ${name}`);
  }
  const scale = (32_767 * peak) / max;
  for (const [i, sample] of mix.entries()) {
    wav.writeInt16LE(Math.round(scale * sample), 44 + i * 2);
  }
  writeFileSync(`${output}/${name}.wav`, wav);
}

// Tiny glass mallet. Its higher modes die away before the fundamental.
/**
 * @param {number} at
 * @param {number} hz
 * @param {number} ms
 * @param {number} gain
 * @returns {Layer[]}
 */
function glass(at, hz, ms, gain) {
  return [
    [at, ms, gain, hz, hz, 6],
    [at, Math.round(ms * 0.58), gain * 0.24, hz * 2.01],
    [at, Math.round(ms * 0.23), gain * 0.15, hz * 4.12],
  ];
}

// Footfalls have a dull heel strike followed by lighter scuffs of grass.
effect("step", 120, 0.17, [
  [0, 83, 0.7, 238, 96, 4, 91],
  [5, 58, 0.4, 1060, 540, 3, 780],
  [24, 96, 0.21, 1840, 2460, 13, 1440],
]);
effect("jump", 250, 0.36, [
  [0, 60, 0.59, 173, 105, 4, 60],
  [1, 249, 0.34, 385, 1570, 32, 621],
  [10, 201, 0.39, 197, 490, 16],
  [18, 188, 0.12, 432, 982, 32],
]);
effect("land", 170, 0.38, [
  [0, 153, 0.76, 182, 75, 4],
  [0, 91, 0.57, 310, 113, 3, 218],
  [3, 155, 0.29, 1710, 460, 7, 1220],
  [40, 130, 0.12, 2500, 1950, 12, 1354],
]);

// Swing crests at the avatar's release. Impact is a separate server event.
effect("swing", 240, 0.52, [
  [0, 240, 0.78, 920, 180, 83, 288],
  [11, 196, 0.44, 3520, 628, 77, 945],
  [20, 198, 0.18, 726, 197, 67],
]);
effect("hit", 190, 0.67, [
  [0, 77, 0.45, 2960, 630, 1, 980],
  [0, 156, 0.89, 362, 96],
  [9, 181, 0.5, 564, 167, 3, 388],
  [34, 98, 0.28, 790, 211],
]);
effect("hurt", 300, 0.68, [
  [0, 162, 0.49, 840, 246, 5, 683],
  [0, 300, 0.75, 226, 68, 6],
  [8, 285, 0.53, 441, 129, 8],
  [74, 213, 0.48, 274, 84, 3, 115],
]);
effect("warn", 420, 0.43, [
  [0, 142, 1, 288, 293, 7],
  [0, 140, 0.48, 590, 586, 6],
  [0, 96, 0.36, 1853, 1742, 4, 115],
  [115, 305, 0.93, 451, 440, 7],
  [115, 246, 0.53, 879, 888, 9],
  [115, 168, 0.42, 2127, 1952, 5, 147],
  [127, 252, 0.43, 216, 217, 14],
]);

// A two-part Moonfox chirrup with a breathy leading edge.
effect("pet", 450, 0.32, [
  [0, 186, 0.24, 615, 1360, 22, 380],
  [4, 175, 0.64, 374, 743, 31],
  [5, 136, 0.31, 748, 1486, 32],
  [119, 331, 1, 896, 508, 22],
  [119, 242, 0.36, 1792, 1016, 24],
  [116, 281, 0.18, 1662, 995, 24, 235],
]);
effect("gather", 240, 0.44, [
  [0, 173, 0.42, 1714, 2504, 38, 970],
  [30, 210, 0.38, 952, 418, 62, 462],
  [89, 116, 0.81, 387, 143],
  [95, 55, 0.64, 2450, 981, 1, 1480],
  [129, 101, 0.26, 1765, 910, 11, 1374],
]);
effect("water", 500, 0.39, [
  [0, 496, 0.34, 1900, 974, 106, 1547],
  [11, 97, 0.81, 473, 1050],
  [63, 135, 0.7, 322, 673],
  [96, 77, 0.55, 1084, 2153],
  [139, 120, 0.78, 379, 914],
  [187, 94, 0.6, 681, 1290],
  [233, 137, 0.72, 254, 597],
  [354, 146, 0.49, 586, 1143],
]);
effect("craft", 480, 0.51, [
  [0, 130, 0.83, 327, 191],
  [0, 86, 0.54, 1140, 513, 2, 680],
  [125, 196, 1, 403, 267],
  [125, 72, 0.51, 1422, 528, 2, 915],
  ...glass(132, 880, 348, 0.4),
]);
effect("coin", 390, 0.35, [
  [0, 52, 0.43, 2789, 1743, 1, 1670],
  ...glass(0, 1319, 214, 0.68),
  ...glass(71, 1760, 319, 0.78),
  [71, 168, 0.34, 2488],
]);
effect("tap", 100, 0.19, [
  [0, 100, 0.83, 814, 681],
  [0, 54, 0.42, 1241, 1128],
  [0, 42, 0.5, 2320, 1104, 1, 972],
]);
effect("chime", 420, 0.29, [
  [0, 68, 0.46, 401, 234, 2, 160],
  ...glass(7, 1175, 413, 0.8),
  ...glass(35, 1760, 324, 0.35),
]);

// Keep melodic cues in the meadow and Hollow score's shared D / B minor palette.
effect("pickup", 350, 0.34, [
  ...glass(0, 587, 228, 0.76),
  ...glass(63, 880, 287, 0.94),
]);
effect("heal", 680, 0.37, [
  [0, 670, 0.42, 293, 882, 145, 140],
  ...glass(0, 494, 423, 0.75),
  ...glass(82, 587, 465, 0.89),
  ...glass(171, 740, 509, 0.82),
  ...glass(308, 1480, 372, 0.25),
]);
effect("travel", 780, 0.39, [
  [0, 780, 0.68, 1481, 145, 179, 167],
  [57, 691, 0.43, 292, 591, 232, 38],
  ...glass(76, 880, 541, 0.5),
  ...glass(187, 587, 593, 0.8),
  ...glass(301, 1175, 455, 0.28),
]);
effect("reward", 1100, 0.49, [
  ...glass(0, 370, 387, 0.8),
  ...glass(92, 440, 436, 0.83),
  ...glass(176, 659, 454, 0.72),
  ...glass(328, 294, 772, 0.86),
  ...glass(339, 587, 740, 1),
  ...glass(361, 880, 656, 0.59),
  ...glass(456, 1175, 620, 0.45),
]);
