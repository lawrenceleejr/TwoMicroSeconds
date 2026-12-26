// One line drawing per detector: you in gold, the light you made in blue,
// everything labelled where it is. No frames, no legends.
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
const ALL = { hawc: [hawc, 'A tank of water in cross-section: a muon crosses it and a cone of light reaches four sensors on the floor'], icecube: [icecube, 'Strings of sensors in ice; those near the muon’s path see the most light'], cms: [cms, 'CMS end on: the muon’s path bends one way inside the magnet and the other way outside it'], lz: [lz, 'A tank of liquid xenon between two rows of light sensors, inside a second tank, under rock'] };
export function drawing(kind) { const s = document.createElementNS(NS, 'svg'), [f, label] = ALL[kind]; s.setAttribute('viewBox', '0 0 440 272'); s.setAttribute('class', 'draw'); s.setAttribute('role', 'img'); s.setAttribute('aria-label', label); s.innerHTML = f(); return s; }
