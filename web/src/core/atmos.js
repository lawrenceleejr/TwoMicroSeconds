// World layout. The muon falls along a one-dimensional track, s, measured in
// world units from its birth; ten of the original game's pixels are one unit,
// so every depth and time below is the tuning the 2D version shipped with.
import { clamp, inv, lerp, smooth, DEG } from './math.js';

export const S = {
  MESO: 1200, STRATO: 2850, TROPO: 4800, CLOUDS: 5480, GROUND: 6900,
  // Below ground the track is stretched, so each experiment gets its own act.
  // `depthM` keeps the numbers honest.
  ROCK: 7120, CMS: 8050, ICE: 8480, ICECUBE: 9420, DEEP: 9620, LZ: 11200, END: 11305,
};
export const X_LIMIT = 19;

export const DETECTORS = [
  { kind: 'hawc', s: S.GROUND, label: 'HAWC', sub: 'surface array' },
  { kind: 'cms', s: S.CMS, label: 'CMS', sub: 'LHC Point 5' },
  { kind: 'icecube', s: S.ICECUBE, label: 'IceCube', sub: 'in the glacial ice' },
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
/** Metres underground: true at every experiment, stretched in between. */
const DEPTHS = [[S.GROUND, 0], [S.ROCK, 25], [S.CMS, 100], [S.ICE, 400], [S.ICECUBE, 1450], [S.LZ, 1480]];
export function depthM(s) {
  if (s <= S.GROUND) return 0;
  for (let i = 0; i < DEPTHS.length - 1; i++) { const [s0, d0] = DEPTHS[i], [s1, d1] = DEPTHS[i + 1]; if (s <= s1) return lerp(d0, d1, (s - s0) / (s1 - s0)); }
  return 1480;
}
/** How far you have come, in km. Every clock is worked out from this. */
export const pathKm = (s) => 100 - altitudeKm(s) + depthM(s) / 1000;
/** What is on top of you, as metres of water: true at every experiment. Four
 *  real places are strung on one line here, so it climbs steeply after the ice. */
const LOAD = [[S.GROUND, 0], [S.ROCK, 66], [S.CMS, 265], [S.ICE, 530], [S.ICECUBE, 1330], [S.DEEP, 1360], [S.LZ, 4300]];
const along = (T, v, a, b) => { for (let i = 0; i < T.length - 1; i++) if (v <= T[i + 1][a] || i === T.length - 2) return lerp(T[i][b], T[i + 1][b], (v - T[i][a]) / (T[i + 1][a] - T[i][a])); };
export const load = (s) => (s <= S.GROUND ? 0 : along(LOAD, s, 0, 1));
export const under = (mwe) => (mwe <= 0 ? S.GROUND : along(LOAD, mwe, 1, 0));
/** The marks on every depth scale. */
export const MARKS = [[0, '100 km'], [S.MESO, '85'], [S.STRATO, '50'], [S.TROPO, '12'], [S.GROUND, 'Ground'], [S.CMS, '−100 m'], [S.ICECUBE, '−1,450'], [S.LZ, '−1,480']];
export function layerAt(s) {
  let i = 0;
  while (i < LAYERS.length - 1 && s >= LAYERS[i + 1].s) i++;
  return i;
}
export function strataAt(s) {
  return s < S.ROCK ? 'soil' : s > S.ICE && s < S.DEEP ? 'ice' : 'rock';
}

/** How steeply the track dives below the local horizontal. Steep in space,
 *  where the planet's limb falls away; shallower near the ground, so the
 *  horizon never leaves the top of the frame. */
export function diveAngle(s) {
  return lerp(41, 21, smooth(600, 6400, s)) * DEG;
}
export const underground = (s) => inv(S.GROUND - 1, S.GROUND + 14, s);

/** Fraction along the whole trip, for the depth rule. */
export function railFrac(s) {
  return clamp(s / S.LZ, 0, 1);
}

// Riso night: a handful of print inks on warm paper.
// Two of them are a promise: teal always speeds you up, red always slows you
// down. Nothing that helps is ever red.
export const INK = '#171226', PAPER = '#e9e1cf', CREAM = '#efe7d6', CORAL = '#ff5c4d', TEAL = '#3ecfb2',
  AMBER = '#ffb03a', VIOLET = '#6a5cff', LILAC = '#9b93c9', RAIN = '#6f8fc9';
