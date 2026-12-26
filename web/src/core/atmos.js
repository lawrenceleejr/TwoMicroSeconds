// World layout. The muon falls along a one-dimensional track, s, measured in
// world units from its birth; ten of the original game's pixels are one unit,
// so every depth and time below is the tuning the 2D version shipped with.
import { clamp, inv, lerp, smooth, DEG } from './math.js';

export const S = {
  MESO: 1200, STRATO: 2850, TROPO: 4800, CLOUDS: 5480, GROUND: 6900,
  ICE: 7060, ICECUBE: 7210, ROCK: 7360, CMS: 7465, DEEP: 7650, LZ: 10855, END: 10960,
};
export const X_LIMIT = 19;

export const DETECTORS = [
  { kind: 'hawc', s: S.GROUND, label: 'HAWC', sub: 'surface array' },
  { kind: 'icecube', s: S.ICECUBE, label: 'IceCube', sub: 'in the glacial ice' },
  { kind: 'cms', s: S.CMS, label: 'CMS', sub: 'LHC Point 5' },
  { kind: 'lz', s: S.LZ, label: 'LZ', sub: 'dark matter, deep underground' },
];

export const LAYERS = [
  { name: 'thermosphere', s: 0, line: 'born of a cosmic ray' },
  { name: 'mesosphere', s: S.MESO, line: 'where stars come to fall' },
  { name: 'stratosphere', s: S.STRATO, line: 'shh, the ozone is sleeping' },
  { name: 'troposphere', s: S.TROPO, line: 'weather happens here' },
  { name: 'the ground', s: S.GROUND - 120, line: 'not the finish line' },
  { name: 'underground', s: S.GROUND + 12, line: 'rock means nothing to you' },
];

const BANDS = [[0, 100], [1200, 85], [2850, 50], [4800, 12], [6900, 0]];

export function altitudeKm(s) {
  if (s <= 0) return 100 - s * 0.05;
  for (let i = 0; i < BANDS.length - 1; i++) {
    const [s0, a0] = BANDS[i], [s1, a1] = BANDS[i + 1];
    if (s <= s1) return lerp(a0, a1, (s - s0) / (s1 - s0));
  }
  return 0;
}
export const depthM = (s) => (s <= S.GROUND ? 0 : (s - S.GROUND) / 5.65);
export function layerAt(s) {
  let i = 0;
  while (i < LAYERS.length - 1 && s >= LAYERS[i + 1].s) i++;
  return i;
}
export function strataAt(s) {
  const d = depthM(s);
  return d < 28 ? 'topsoil' : d < 81 ? 'glacial ice' : d < 133 ? 'bedrock' : d < 640 ? 'deep rock' : 'the deep cavern';
}

/** How steeply the track dives below the local horizontal. Steep in space,
 *  where the planet's limb falls away; shallower near the ground, so the
 *  horizon never leaves the top of the frame. */
export function diveAngle(s) {
  return lerp(41, 21, smooth(600, 6400, s)) * DEG;
}
export const underground = (s) => inv(S.GROUND - 1, S.GROUND + 14, s);

/** Fraction along the whole trip, compressed underground, for the depth rule. */
export function railFrac(s) {
  return s < S.GROUND ? (s / S.GROUND) * 0.66 : 0.66 + clamp((s - S.GROUND) / (S.LZ - S.GROUND), 0, 1) ** 0.62 * 0.34;
}

// Riso night: a handful of print inks on warm paper.
// Two of them are a promise: teal always speeds you up, red always slows you
// down. Nothing that helps is ever red.
export const INK = '#171226', PAPER = '#e9e1cf', CREAM = '#efe7d6', CORAL = '#ff5c4d', TEAL = '#3ecfb2',
  AMBER = '#ffb03a', VIOLET = '#6a5cff', LILAC = '#9b93c9', RAIN = '#6f8fc9';
