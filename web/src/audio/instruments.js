// Instruments, rendered once into buffers. Physical-ish models rather than
// raw oscillators: felt piano, harp, glass, drums, wreckage, and the room.
const SR = 44100, TAU = Math.PI * 2;
export const hz = (m) => 440 * 2 ** ((m - 69) / 12);
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, noise = () => rnd() * 2 - 1;
const blank = (sec, ch = 2) => Array.from({ length: ch }, () => new Float32Array(Math.floor(sec * SR)));
/** One decaying partial, added by recursion: two multiplies a sample. */
function ring(out, f, amp, tau, ph = rnd() * TAU, from = 0) {
  if (f > SR * 0.42) return; const w = (TAU * f) / SR, r = Math.exp(-1 / (tau * SR)), c = 2 * r * Math.cos(w), r2 = r * r; let y1 = amp * Math.sin(ph - w) / r, y2 = amp * Math.sin(ph - 2 * w) / r2;
  for (let i = from; i < out.length; i++) { const y = c * y1 - r2 * y2; out[i] += y; y2 = y1; y1 = y; }
}
const finish = (b, { a = 0.002, r = 0.05, peak = 0.9 } = {}) => {
  let m = 1e-9; for (const d of b) for (let i = 0; i < d.length; i++) m = Math.max(m, Math.abs(d[i])); const g = peak / m, A = a * SR, R = r * SR;
  for (const d of b) for (let i = 0; i < d.length; i++) d[i] *= g * Math.min(1, i / A) * Math.min(1, (d.length - i) / R); return b;
};
/** Felt piano: inharmonic strings in pairs, a soft hammer, wood underneath. */
function piano(m) {
  const f = hz(m), b = blank(4.4), s1 = new Float32Array(b[0].length), s2 = new Float32Array(b[0].length), n = Math.min(15, Math.floor(7500 / f)), B = 0.00032;
  for (let k = 1; k <= n; k++) { const fk = f * k * Math.sqrt(1 + B * k * k), a = k ** -1.15 * Math.exp(-k * (0.13 + f / 3000)) * (0.25 + Math.abs(Math.sin(Math.PI * k * 0.13))), t = (2.5 * (220 / f) ** 0.42) / (1 + 0.24 * k), p = rnd() * TAU; ring(s1, fk * 0.99985, a * 0.7, t * 0.42, p); ring(s1, fk * 1.0001, a * 0.42, t * 1.5, p); ring(s2, fk * 1.00025, a * 0.7, t * 0.45, p + 0.4); ring(s2, fk, a * 0.42, t * 1.5, p + 0.3); }
  let z = 0, z2 = 0; for (let i = 0; i < SR * 0.09; i++) { z += (noise() - z) * 0.05; z2 += (z - z2) * 0.12; const e = Math.exp(-i / (SR * 0.014)); s1[i] += z2 * e * 1.6; s2[i] += z2 * e * 1.3; }
  for (let i = 0; i < s1.length; i++) { b[0][i] = s1[i] + 0.45 * s2[i]; b[1][i] = s2[i] + 0.45 * s1[i]; } return finish(b, { a: 0.004, r: 0.6 });
}
/** Harp: a string plucked near one end, damped by its own averaging. */
function harp(m) {
  const f = hz(m), b = blank(2.4); for (let c = 0; c < 2; c++) { const N = SR / (f * (c ? 1.0006 : 0.9996)), n = Math.floor(N - 0.5), fr = N - 0.5 - n, L = new Float32Array(n + 2), o = b[c]; let z = 0; for (let i = 0; i < n + 1; i++) { z += (noise() - z) * 0.42; L[i] = z; } const pk = Math.floor(n * 0.21); for (let i = n; i >= pk; i--) L[i] -= L[i - pk] * 0.8;
    let p = 0, prev = 0; const g = Math.exp(-1 / (f * 0.85)); for (let i = 0; i < o.length; i++) { const q = (p + 1) % (n + 1), v = L[p] * (1 - fr) + L[q] * fr; o[i] = v; L[p] = g * 0.5 * (v + prev); prev = v; p = q; } }
  for (const o of b) { let d = 0; for (let i = 0; i < o.length; i++) { d += (o[i] - d) * 0.002; o[i] -= d; } } return finish(b, { a: 0.001, r: 0.3 });
}
function glass(m) { const f = hz(m), b = blank(2.6); [[1, 1, 0.75], [2.756, 0.32, 0.34], [5.404, 0.12, 0.15], [8.93, 0.04, 0.06]].forEach(([k, a, t]) => { ring(b[0], f * k * 0.9993, a, t); ring(b[1], f * k * 1.0007, a, t); }); return finish(b, { a: 0.002, r: 0.4 }); }

/** Bowed strings, `n` players a note. One cycle is worked out with nothing above
 *  what a string gives, then read round and round, each player a little off. */
function bowed(m, sec, players, { onset = 0, wide = true } = {}) {
  const f = hz(m), T = 2048, w = new Float32Array(T + 1), top = Math.floor(9000 / f), b = blank(sec, wide ? 2 : 1); for (let k = 1; k <= top; k++) { const a = (k % 2 ? 2 : -2) * (wide ? 0.82 : 0.58) / (Math.PI * k); for (let i = 0; i <= T; i++) w[i] += a * Math.sin((TAU * k * i) / T); }
  for (const [cents, lfo, depth, pan] of players) { let p = rnd() * T, q = rnd() * TAU; const th = (pan + 1) * Math.PI / 4, g = wide ? [Math.cos(th), Math.sin(th)] : [1], st = (f * T) / SR, dq = (TAU * lfo) / SR; let r = 1; for (let i = 0; i < b[0].length; i++) { if (i % 32 === 0) { const t = i / SR; r = st * 2 ** ((cents + depth * (onset ? Math.min(1, t / onset) : 1) * Math.sin(q) - (onset ? 26 * Math.exp(-t / 0.025) : 0)) / 1200); q += dq * 32; } p += r; if (p >= T) p -= T; const j = p | 0, v = w[j] + (w[j + 1] - w[j]) * (p - j); for (let c = 0; c < g.length; c++) b[c][i] += v * g[c]; } }
  return b;
}
const LOOP = 0.25, pad = (m) => bowed(m, 3 + LOOP, [[-7, 4.4, 3.5, -0.75], [0, 5.3, 3.5, 0], [7, 4.9, 3.5, 0.75]]).map((d) => { const x = LOOP * SR, n = d.length - x; for (let i = 0; i < x; i++) d[i] = d[i] * Math.sin((i / x) * Math.PI / 2) + d[n + i] * Math.cos((i / x) * Math.PI / 2); return d.slice(0, n); });
const solo = (m) => bowed(m, 5.2, [[-4, 5.1, 9, 0], [5, 5.1, 9, 0]], { onset: 0.9, wide: false });

const sweep = (o, f0, f1, k, tau, amp = 1) => { let p = 0; for (let i = 0; i < o.length; i++) { const t = i / SR; p += (TAU * (f1 + (f0 - f1) * Math.exp(-t * k))) / SR; o[i] += Math.sin(p) * amp * Math.exp(-t / tau); } };
const hiss = (o, lo, hi, tau, amp, a = 0) => { let l = 0, h = 0; for (let i = 0; i < o.length; i++) { l += (noise() - l) * hi; h += (l - h) * lo; const t = i / SR; o[i] += (l - h) * amp * Math.exp(-t / tau) * (a ? Math.min(1, t / a) : 1); } };
const mono = (sec, f, o) => { const b = blank(sec, 1); f(b[0]); return finish(b, o); };
const wide = (sec, f, o) => { const b = blank(sec); b.forEach((d, c) => f(d, c)); return finish(b, o); };
export const RECIPES = {
  kick: () => mono(0.5, (o) => { sweep(o, 150, 46, 34, 0.13); hiss(o, 0.02, 0.35, 0.004, 0.5); }, { a: 0.0008 }),
  tom: () => mono(0.9, (o) => { sweep(o, 128, 78, 16, 0.22); hiss(o, 0.02, 0.14, 0.03, 0.5); }, { a: 0.001 }),
  shaker: () => wide(0.12, (o) => hiss(o, 0.45, 0.95, 0.022, 1, 0.012)),
  brush: () => wide(0.4, (o) => { hiss(o, 0.12, 0.6, 0.075, 1, 0.006); sweep(o, 210, 180, 20, 0.05, 0.10); }),
  rim: () => mono(0.12, (o) => { ring(o, 1720, 0.6, 0.012); ring(o, 2480, 0.4, 0.008); ring(o, 640, 0.4, 0.016); }, { a: 0.0004 }),
  heart: () => mono(0.5, (o) => { sweep(o, 78, 44, 26, 0.11); }, { a: 0.006 }),
  /** The bottom of every hit. */
  impact: () => wide(2.2, (o) => { sweep(o, 120, 31, 11, 0.42); hiss(o, 0.004, 0.06, 0.16, 2.4); hiss(o, 0.05, 0.5, 0.018, 0.7); }, { a: 0.001, r: 0.4 }),
  /** Bent metal: partials with no common root. */
  metal: () => wide(1.5, (o) => { for (let k = 0; k < 17; k++) ring(o, 210 * 1.29 ** (k * 0.72) * (0.97 + rnd() * 0.06), 0.9 / (1 + k * 0.22), 0.05 + rnd() * 0.20); hiss(o, 0.1, 0.7, 0.03, 0.7); }, { a: 0.0006, r: 0.3 }),
  stone: () => wide(1.1, (o) => { for (let k = 0; k < 26; k++) { const at = Math.floor(rnd() ** 1.8 * SR * 0.55), f = 180 + rnd() * 900, a = (0.3 + rnd()) * Math.exp(-at / (SR * 0.25)), n = Math.floor(SR * 0.06); let l = 0; for (let i = 0; i < n && at + i < o.length; i++) { l += (noise() - l) * 0.3; o[at + i] += (l * 1.4 + Math.sin((TAU * f * i) / SR) * 0.4) * a * Math.exp(-i / (SR * 0.010)); } } }),
  /** Air going past: up for faster, down for slower. */
  rise: () => wide(0.9, (o) => { let l = 0, b = 0; for (let i = 0; i < o.length; i++) { const t = i / o.length, f = 0.03 + 0.32 * t * t; b += f * (noise() - l - 0.55 * b); l += f * b; o[i] = b * Math.sin(Math.PI * Math.min(1, t * 1.02)) ** 1.4 * (0.4 + t); } }),
  fall: () => wide(0.9, (o) => { let l = 0, b = 0; for (let i = 0; i < o.length; i++) { const t = i / o.length, f = 0.24 * (1 - t) ** 2 + 0.012; b += f * (noise() - l - 0.5 * b); l += f * b; o[i] = b * Math.min(1, t * 30) * (1 - t) ** 1.5; } }),
  spark: () => wide(0.5, (o) => { let on = 0; for (let i = 0; i < o.length; i++) { const t = i / SR; if (rnd() < 0.012 * Math.exp(-t * 7)) on = 0.7 + rnd() * 0.5; on *= 0.965; o[i] = noise() * on * Math.exp(-t * 5) + Math.sin(TAU * (900 * Math.exp(-t * 13) + 120) * t) * 0.35 * Math.exp(-t * 14) * Math.sign(Math.sin(TAU * 118 * t)); } }, { a: 0.0005 }),
  thunder: () => wide(3.4, (o) => { hiss(o, 0.05, 0.8, 0.035, 1.6); let l = 0, m = 0, e = 0; for (let i = 0; i < o.length; i++) { if (i % 2600 === 0) e += rnd() * 0.9 * Math.exp(-i / SR / 0.9); e *= 0.99985; l += (noise() - l) * 0.020; m += (l - m) * 0.05; o[i] += m * 22 * e * Math.min(1, i / 1500); } }, { r: 0.8 }),
  wings: () => wide(1.0, (o) => { for (let k = 0; k < 24; k++) { const at = Math.floor((k * 0.034 + rnd() * 0.02) * SR), a = Math.exp(-k * 0.09) * (0.5 + rnd() * 0.5), n = SR * 0.035; let l = 0, h = 0; for (let i = 0; i < n && at + i < o.length; i++) { l += (noise() - l) * 0.25; h += (l - h) * 0.05; o[at + i] += (l - h) * a * Math.sin((Math.PI * i) / n) ** 2; } } }),
  shutter: () => mono(0.22, (o) => { for (const [at, a] of [[0, 1], [0.075, 0.7]]) { const s = Math.floor(at * SR); for (let i = 0; i < SR * 0.03; i++) o[s + i] += noise() * a * Math.exp(-i / (SR * 0.004)); ring(o, 2100, a * 0.3, 0.006, 0, s); } }, { a: 0.0003 }),
};
export const KEYS = { piano: [piano, [36, 42, 48, 54, 60, 66, 72, 78, 84, 90]], harp: [harp, [50, 56, 62, 68, 74, 80, 86]], glass: [glass, [72, 84, 96]], pad: [pad, [45, 51, 57, 63, 69, 75, 81]], solo: [solo, [44, 50, 56, 62, 68, 74, 80, 86]] };

/** One channel instead of two, about as loud: half the work to play. */
export const single = (b) => { if (b.numberOfChannels < 2) return b; const a = new AudioBuffer({ length: b.length, numberOfChannels: 1, sampleRate: b.sampleRate }), o = a.getChannelData(0), l = b.getChannelData(0), r = b.getChannelData(1); for (let i = 0; i < o.length; i++) o[i] = (l[i] + r[i]) * 0.58; return a; };
const toBuffer = (b) => { const a = new AudioBuffer({ length: b[0].length, numberOfChannels: b.length, sampleRate: SR }); b.forEach((d, i) => a.copyToChannel(d, i)); return a; };
/** Convolvers insist on the context's own rate; everything else converts. */
export function toRate(b, sr) { const k = SR / sr, n = Math.floor(b[0].length / k), a = new AudioBuffer({ length: n, numberOfChannels: b.length, sampleRate: sr }); b.forEach((d, c) => { const o = a.getChannelData(c), g = Math.sqrt(k); for (let i = 0; i < n; i++) { const p = i * k, j = Math.floor(p), q = p - j; o[i] = g * (d[j] * (1 - q) + (d[j + 1] ?? 0) * q); } }); return a; }
/** Everything there is to render, one job at a time, so loading never stalls. */
export function* render(bank) {
  for (const [k, [f, ms]] of Object.entries(KEYS)) { bank[k] = []; for (const m of ms) { bank[k].push([m, toBuffer(f(m))]); yield; } }
  for (const [k, f] of Object.entries(RECIPES)) { bank[k] = toBuffer(f()); yield; }
  const n = blank(3, 2); n.forEach((d) => { let p = 0; for (let i = 0; i < d.length; i++) { p = p * 0.93 + noise() * 0.26; d[i] = p; } const x = 4000; for (let i = 0; i < x; i++) d[i] = d[i] * (i / x) + d[d.length - x + i] * (1 - i / x); }); bank.air = toBuffer(n.map((d) => d.slice(0, d.length - 4000))); yield;
  bank.room = room(); bank.done = true;
}
/** A large, dark, slightly uneven space. Highs die first, as they do in air. */
function room() {
  const b = blank(2.9), pre = Math.floor(0.019 * SR); b.forEach((o, c) => { let l = 0; for (let i = pre; i < o.length; i++) { const t = (i - pre) / SR; l += (noise() - l) * (0.06 + 0.62 * Math.exp(-t * 1.5)); o[i] = l * Math.exp(-t * 2.05) * Math.min(1, t * 34) * (1 + 0.25 * Math.exp(-t)); } for (let k = 0; k < 9; k++) { const at = Math.floor((0.009 + rnd() * 0.062) * SR); o[at] += (c ? 1 : -1) ** k * 0.5 * Math.exp(-k * 0.16); } });
  let e = 0; for (const o of b) for (const v of o) e += v * v; const g = 1 / Math.sqrt(e / 2); b.forEach((o) => { for (let i = 0; i < o.length; i++) o[i] *= g; }); return b;
}
