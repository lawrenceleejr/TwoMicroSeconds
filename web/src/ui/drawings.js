// One line drawing per detector: you in gold, the light you made in blue,
// everything labelled where it is. No frames, no legends.
import { S } from '../core/atmos.js';
import { energyFor, gev } from '../core/physics.js';
const NS = 'http://www.w3.org/2000/svg', f = (v) => v.toFixed(1);
const line = (a, b, c, d, k = '') => `<line class="${k}" x1="${f(a)}" y1="${f(b)}" x2="${f(c)}" y2="${f(d)}"/>`;
const text = (x, y, t, k = '', a = 'start') => `<text class="${k}" x="${f(x)}" y="${f(y)}" text-anchor="${a}">${t}</text>`;
const dot = (x, y, r, k = '') => `<circle class="${k}" cx="${f(x)}" cy="${f(y)}" r="${f(r)}"/>`;
const path = (d, k = '') => `<path class="${k}" d="${d}"/>`;

/** A tank in section. Light leaves the track at 41 degrees in water. */
function hawc() {
  const L = 90, R = 330, T = 78, B = 232, x = (y) => 158 + (y - 20) * 0.2, th = Math.atan(0.2); let h = path(`M${L} ${T - 12}V${B}H${R}V${T - 12}`) + line(L, T, R, T, 'thin');
  for (let i = 0; i < 6; i++) { const y = T + 8 + i * 25, X = x(y); for (const s of [-1, 1]) { const a = th + s * 0.72, t = Math.min((B - 5 - y) / Math.cos(a), Math.sin(a) > 0 ? (R - X) / Math.sin(a) : (L - X) / Math.sin(a)); h += line(X, y, X + Math.sin(a) * t, y + Math.cos(a) * t, 'light'); } }
  for (const X of [125, 190, 230, 295]) h += path(`M${X - 9} ${B}a9 9 0 0 1 18 0`, 'full'); h += line(x(20), 20, x(B + 26), B + 26, 'you') + text(x(20) + 9, 26, 'you', 'gold') + text(R + 10, T + 4, 'water') + text(R + 10, 160, 'blue light', 'blue') + text(R + 10, B - 1, 'sensors');
  return h + line(L, B + 20, R, B + 20, 'thin') + line(L, B + 16, L, B + 24, 'thin') + line(R, B + 16, R, B + 24, 'thin') + text(R + 10, B + 24, '7.3 m', 'dim');
}
/** Strings of sensors. Dot area is light seen, which falls with distance. */
function icecube() {
  let h = ''; const a = [82, 22], b = [318, 262], dx = b[0] - a[0], dy = b[1] - a[1], n = Math.hypot(dx, dy);
  for (let i = 0; i < 9; i++) { const X = 88 + i * 29; h += line(X, 46, X, 240, 'thin'); for (let j = 0; j < 13; j++) { const Y = 60 + j * 15, d = Math.abs(dy * (X - a[0]) - dx * (Y - a[1])) / n; h += dot(X, Y, 1.1 + 5.4 * Math.exp(-d / 20), d < 48 ? 'lit' : 'full'); } }
  return h + line(...a, ...b, 'you') + text(a[0] - 8, a[1] + 4, 'you', 'gold', 'end') + text(334, 64, '1.5 km down', 'dim') + text(334, 244, '2.5 km', 'dim') + text(334, 140, 'bigger dot:') + text(334, 156, 'more light', 'blue');
}
/** End on. Inside the magnet you bend one way; in the steel outside, the other. */
function cms() {
  const X = 200, Y = 142, g = (r, k) => dot(X, Y, r, k); let h = g(30, 'thin') + g(44, 'thin') + g(56, 'mag'); for (const r of [72, 88, 104, 120]) for (let i = 0; i < 12; i++) { const p = ((i + 0.08) / 12) * 6.283, q = ((i + 0.92) / 12) * 6.283; h += path(`M${f(X + Math.cos(p) * r)} ${f(Y + Math.sin(p) * r)}A${r} ${r} 0 0 1 ${f(X + Math.cos(q) * r)} ${f(Y + Math.sin(q) * r)}`); }
  // Walk the track outward from the middle in both directions.
  const pts = []; for (const s of [-1, 1]) { let x = X, y = Y, a = s < 0 ? -1.75 : 1.391, out = []; for (let i = 0; i < 140; i++) { const r = Math.hypot(x - X, y - Y); out.push([x, y]); a += (r < 56 ? 0.0062 : -0.0034) * s; x += Math.cos(a); y += Math.sin(a); } pts.push(out); } const tr = [...pts[0].reverse(), ...pts[1]]; h += path('M' + tr.map((p) => p.map(f).join(' ')).join('L'), 'you');
  for (const r of [72, 88, 104, 120]) for (const o of pts) { const p = o.reduce((m, q) => (Math.abs(Math.hypot(q[0] - X, q[1] - Y) - r) < Math.abs(Math.hypot(m[0] - X, m[1] - Y) - r) ? q : m)); h += dot(...p, 3.4, 'lit'); }
  return h + text(tr[0][0] + 9, tr[0][1] + 6, 'you', 'gold') + line(X + 21, Y - 21, 330, 66, 'lead') + text(335, 70, 'tracker') + line(X + 56, Y, 330, Y, 'lead') + text(335, Y + 4, 'magnet') + line(X + 101, Y + 64, 330, 214, 'lead') + text(335, 218, 'muon layers', 'blue');
}
/** Nested like an onion: scintillator, then the xenon it guards. */
function lz() {
  let h = path('M92 58V240H308V58Z', 'thin') + path('M118 72V226H282V72Z') + path('M156 96V206H244V96Z', 'xe'); for (let i = 0; i < 8; i++) for (const [y, s] of [[90, 0], [212, 1]]) h += path(`M${159 + i * 11} ${y}a4 4 0 0 ${s} 8 0`, 'full');
  h += path('M20 34 L380 34', 'thin'); for (let i = 0; i < 24; i++) h += line(24 + i * 15, 34, 17 + i * 15, 41, 'thin'); for (let i = 0; i < 26; i++) { const t = (i + 0.5) / 26, y = 96 + t * 110, x = 170 + (y - 14) * 0.21; h += dot(x + Math.sin(i * 9.1) * 7, y + Math.cos(i * 5.7) * 4, 1.6, 'lit'); }
  return h + line(170, 14, 170 + 252 * 0.21, 266, 'you') + text(178, 22, 'you', 'gold') + text(388, 38, '1,480 m', 'dim') + text(388, 54, 'of rock', 'dim') + line(275, 84, 318, 84, 'lead') + text(323, 88, 'veto') + line(244, 150, 318, 150, 'lead') + text(323, 154, 'liquid xenon') + line(246, 210, 318, 210, 'lead') + text(323, 214, 'light sensors', 'blue');
}
/** A track, a kink, and what carries on. */
const muon = () => line(120, 18, 205, 128, 'you') + text(106, 34, 'you', 'gold', 'end') + dot(205, 128, 4, 'full') + line(205, 128, 330, 176) + text(338, 181, 'electron') + line(205, 128, 178, 244, 'dash') + line(205, 128, 268, 240, 'dash') + text(223, 262, 'two neutrinos', 'dim', 'middle') + text(218, 122, 'decay', 'dim');
/** One proton in, a shower out. */
function cosmic() {
  let h = line(200, 4, 200, 74) + text(210, 20, 'cosmic ray') + dot(200, 74, 4.5, 'full') + text(212, 72, 'hits the air', 'dim'); const A = [[150, 128, [[112, 236]]], [186, 142, [[168, 236]]], [222, 136, [[236, 236]]], [262, 122, [[306, 236]]]];
  A.forEach(([a, b, m], i) => { h += line(200, 74, a, b, 'dash'); for (const [c, e] of m) h += line(a, b, c, e, i === 2 ? 'you' : 'kin'); }); h += text(272, 118, 'pions', 'dim') + text(300, 186, 'muons') + text(224, 216, 'you', 'gold', 'end');
  return h + line(60, 246, 350, 246, 'thin') + text(358, 250, 'ground', 'dim');
}
/** The same life on two clocks, to one scale. */
function time({ us, lab }) {
  const W = 330, k = W / lab, X = 40; const bar = (y, v, name, c, gold) => text(X, y - 14, name, gold ? 'gold' : '') + line(X, y, X + v * k, y, c) + line(X, y - 6, X, y + 6) + line(X + v * k, y - 6, X + v * k, y + 6) + text(X + v * k + 9, y + 5, `${v.toFixed(2)} µs`);
  return bar(100, us, 'your clock', 'you', 1) + bar(180, lab, 'Earth’s clock', '') + line(X + us * k, 108, X + us * k, 172, 'thin');
}
/** One planet, seen from two places. */
function length({ g }) {
  const r = 78, b = r / g, Y = 150, e = (x, h) => `<ellipse class="thin" cx="${x}" cy="${Y}" rx="${r + 12}" ry="${f(h * 1.154)}"/><ellipse cx="${x}" cy="${Y}" rx="${r}" ry="${f(h)}"/>`;
  return e(105, r) + e(325, b) + text(105, 262, 'to Earth', '', 'middle') + text(325, 262, 'to you', 'gold', 'middle') + line(105, 20, 105, 54, 'you') + line(325, 20, 325, Y - b * 1.154 - 6, 'you') + text(325, Y + b * 1.154 + 22, `${g.toFixed(1)}× thinner`, 'blue', 'middle');
}
/** Rays through a pyramid to a detector, and what it counts along each. */
function tomography() {
  const D = [200, 176], n = 21, V = [232, 104, 27, 9]; let h = path('M58 180H342L200 14Z'), bars = '';
  for (let i = 0; i < n; i++) {
    const a = ((i / (n - 1)) * 2 - 1) * 0.95, sx = Math.sin(a), cy = Math.cos(a), out = 162 / (cy + (166 / 142) * Math.abs(sx)); let gap = 0; for (let s = 0; s < out; s++) if (((D[0] + sx * s - V[0]) / V[2]) ** 2 + ((D[1] - cy * s - V[1]) / V[3]) ** 2 < 1) gap++;
    const N = Math.exp(-(out - gap * 2.4) / 62), X = 90 + i * 11, hot = gap > 4; h += line(D[0] + sx * (out + 24), D[1] - cy * (out + 24), ...D, hot ? 'hot' : 'ray'); bars += `<rect class="${hot ? 'gold' : 'full'}" x="${X - 3.5}" y="${f(258 - N * 150)}" width="7" height="${f(N * 150)}"/>`;
  }
  h += `<ellipse class="void" cx="${V[0]}" cy="${V[1]}" rx="${V[2]}" ry="${V[3]}"/>` + path(`M${D[0] - 9} 180a9 9 0 0 1 18 0`, 'full');
  return h + bars + line(318, 70, 262, 100, 'lead') + text(322, 72, 'hidden space') + text(350, 184, 'detector below', 'dim') + text(322, 240, 'muons counted') + text(322, 256, 'by direction', 'dim');
}
/** A page of memory, and the one bit you went through. */
function satellite() {
  const X = 104, Y = 60, hit = [4, 3]; let h = ''; for (let j = 0; j < 7; j++) for (let i = 0; i < 8; i++) { const on = i === hit[0] && j === hit[1]; h += text(X + i * 26, Y + j * 26, on ? '1' : (i * 7 + j * 13 + i * j) % 3 === 0 ? '1' : '0', on ? 'blue' : 'dim', 'middle'); }
  const x = X + hit[0] * 26, y = Y + hit[1] * 26 - 4; return h + line(x - 66, y - 116, x - 8, y - 14, 'you') + line(x + 8, y + 14, x + 70, y + 123, 'you') + text(x - 74, y - 106, 'you', 'gold', 'end') + line(x + 12, y, 322, y, 'lead') + text(327, y + 4, 'was 0,') + text(327, y + 20, 'now 1', 'blue');
}
/** One electron knocked loose, then two, then four. */
function lightning() {
  let h = path('M96 214C60 214 54 168 92 160C78 112 128 88 156 106C172 58 248 58 262 104C300 88 338 124 318 162C352 172 342 214 308 214Z', 'thin'), at = [[172, 178]]; h += line(120, 14, 240, 262, 'you') + text(112, 26, 'you', 'gold', 'end');
  at = [[199, 178]]; h += dot(199, 178, 3, 'lit'); for (let n = 1; n <= 4; n++) { const next = []; at.forEach(([x, y], i) => { for (const s of [-1, 1]) { const q = [x + s * (26 / n) + 5, 178 - n * 22]; h += line(x, y, ...q, 'light'); h += dot(...q, 2.4, 'lit'); next.push(q); } }); at = next; }
  for (let i = 0; i < 7; i++) h += text(112 + i * 32, 206, '−', 'dim', 'middle'); return h + line(206, 180, 356, 196, 'lead') + text(360, 192, 'electron', 'blue') + text(360, 208, 'knocked loose') + text(360, 92, 'avalanche', 'blue') + line(262, 90, 355, 88, 'lead');
}
/** The same hour in two places. Each dot is the same dose. */
function airplane() {
  let h = ''; for (let j = 0; j < 5; j++) for (let i = 0; i < 20; i++) h += dot(120 + i * 11, 56 + j * 11, 3.2, 'lit'); return h + dot(120, 214, 3.2, 'lit') + text(104, 82, 'in a plane', '', 'end') + text(104, 218, 'on the ground', '', 'end') + line(116, 232, 340, 232, 'thin') + text(120, 254, 'radiation dose in one hour', 'dim');
}
/** The Sun moves through dark matter; Earth's orbit adds to that in June and
 *  takes from it in December. Arrow lengths are the three speeds, to scale. */
function wimp() {
  const X = 178, Y = 132, A = 112, B = 50, k = 0.30, head = (x, y, d, c) => path(`M${f(x - d * 6)} ${f(y - 3.5)}L${f(x)} ${f(y)}L${f(x - d * 6)} ${f(y + 3.5)}`, c); let h = '';
  for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) { const y = 24 + i * 27, x = 382 - j * 132 - ((i * 53) % 90), near = (Y0, a, b) => Math.abs(y - Y0) < 13 && x > a && x - 220 * k < b; if (near(62, 70, 286) || near(202, 58, 298) || near(Y, X - 14, X + 46)) continue; h += line(x, y, x - 220 * k, y, 'light') + head(x - 220 * k, y, -1, 'light'); }
  h += `<ellipse cx="${X}" cy="${Y}" rx="${A}" ry="${B}"/>` + dot(X, Y, 7, 'gold') + text(X + 13, Y + 5, 'Sun') + dot(X, Y + B, 4.5, 'lit') + dot(X, Y - B, 4.5, 'lit');
  h += line(X, Y + B, X + 40, Y + B, 'hot') + head(X + 40, Y + B, 1, 'hot') + line(X, Y - B, X - 40, Y - B, 'hot') + head(X - 40, Y - B, -1, 'hot');
  return h + text(X, Y + B + 24, 'June, into the wind: 235 km/s', '', 'middle') + text(X, Y - B - 15, 'December, with it: 205 km/s', '', 'middle') + text(436, 129, 'dark matter', 'blue', 'end') + text(436, 145, '220 km/s', 'blue', 'end');
}
/** The xenon in section, to scale, and the event where the paper puts it. */
function flash() {
  const k = 1.2, L = 32, W = 145.6 * k, T = 46, B = T + W, X = L + W / 2 + 45.9 * k, Y = B - 26.4 * k, S = B + 16, n = 16; let h = path(`M${L} ${T}V${S}H${f(L + W)}V${T}Z`, 'xe') + line(L, B, L + W, B, 'thin');
  for (let i = 0; i < n; i++) { const x = L + (i + 0.5) * W / n, w = W / n / 2 - 1, d = Math.abs(x - X); h += path(`M${f(x - w)} ${T - 6}a${f(w)} ${f(w)} 0 0 1 ${f(2 * w)} 0`, d < 8 ? 'lit' : 'full') + path(`M${f(x - w)} ${f(S + 5)}a${f(w)} ${f(w)} 0 0 0 ${f(2 * w)} 0`, 'full'); if (d < 22) h += line(X, T + 2, x, T - 5, 'light'); }
  h += line(X, Y - 7, X, T + 5, 'hot') + path(`M${f(X - 4)} ${f((Y + T) / 2 + 6)}L${f(X)} ${f((Y + T) / 2 - 2)}L${f(X + 4)} ${f((Y + T) / 2 + 6)}`, 'hot') + dot(X, Y, 3.4, 'gold') + dot(X, T, 3.2, 'lit');
  const R = L + W + 16; return h + line(X + 8, Y, R - 5, Y, 'lead') + text(R, Y + 4, 'something bumps an atom') + text(R, Y + 26, '?', 'gold') + line(X + 8, (Y + T) / 2, R - 5, (Y + T) / 2, 'lead') + text(R, (Y + T) / 2 + 4, 'electrons drift up') + line(X + 8, T, R - 5, T, 'lead') + text(R, T + 4, 'one little flash', 'blue') + line(L, 252, L + W, 252, 'thin') + line(L, 248, L, 256, 'thin') + line(L + W, 248, L + W, 256, 'thin') + text(R, 256, '1.5 m', 'dim');
}
/** What it takes to get down there, and what you had. Each step right is ten
 *  times the energy. */
function rock({ gev: have = 4, met = {} }) {
  const L = 150, R = 400, x = (e) => L + (Math.log10(Math.max(e, 1)) / 3.6) * (R - L), rows = [[energyFor(S.CMS), '100 m of rock', met.cms && 'CMS'], [energyFor(S.ICECUBE), '1,450 m of ice', met.icecube && 'IceCube'], [energyFor(S.LZ), '1,480 m of rock', met.lz && 'LZ']]; let h = '';
  const row = (y, e, name, sub, k) => { h += text(L - 14, y + 1, name, k ? 'gold' : '', 'end') + (sub ? text(L - 14, y + 17, sub, 'dim', 'end') : '') + line(L, y - 3, x(e), y - 3, k || 'thin') + dot(x(e), y - 3, 4, k ? 'gold' : 'full') + text(x(e) + 10, y + 1, gev(e), k ? 'gold' : ''); };
  row(52, have, 'you', '', 'you'); rows.forEach(([e, d, n], i) => row(104 + i * 46, e, n || '?', d)); h += line(L, 238, R - 9, 238, 'thin'); for (const [e, t] of [[1, '1 GeV'], [10, '10'], [100, '100'], [1000, '1,000']]) h += line(x(e), 238, x(e), 243, 'thin') + text(x(e), 258, t, 'dim', 'middle');
  return h;
}
const ALL = { rock: [rock, 'The energy a muon needs to get as deep as each detector, and the energy you had'], flash: [flash, 'A drum of liquid xenon with light sensors above and below. Something bumps an atom near the bottom, electrons drift straight up, and there is one small flash at the top'], wimp: [wimp, 'Earth goes round the Sun through a steady wind of dark matter. In June it moves into the wind, at 235 km a second; in December with it, at 205'], satellite: [satellite, 'A grid of zeros and ones; the muon’s path crosses one bit, which was 0 and is now 1'], lightning: [lightning, 'A muon crosses a storm cloud and frees an electron, which frees two more, then four, then eight'], airplane: [airplane, 'Radiation dose in an hour: about a hundred dots in a plane, one on the ground'], tomography: [tomography, 'Muons cross a pyramid to a detector beneath it; more arrive along the directions that pass through a hidden space'], muon: [muon, 'A muon’s track ends in a kink where it becomes an electron and two unseen neutrinos'], cosmic: [cosmic, 'A cosmic ray hits the air and makes pions, which become muons that reach the ground'], time: [time, 'One life measured on two clocks: short on yours, longer on Earth’s'], length: [length, 'Earth as a circle seen from Earth, and flattened along your path as seen by you'],  hawc: [hawc, 'A tank of water in cross-section: a muon crosses it and a cone of light reaches four sensors on the floor'], icecube: [icecube, 'Strings of sensors in ice; those near the muon’s path see the most light'], cms: [cms, 'CMS end on: the muon’s path bends one way inside the magnet and the other way outside it'], lz: [lz, 'A tank of liquid xenon between two rows of light sensors, inside a second tank, under rock'] };
export function drawing(kind, life) { const s = document.createElementNS(NS, 'svg'), [f, label] = ALL[kind]; s.setAttribute('viewBox', '0 0 440 272'); s.setAttribute('class', 'draw'); s.setAttribute('role', 'img'); s.setAttribute('aria-label', label); s.innerHTML = f(life); return s; }
