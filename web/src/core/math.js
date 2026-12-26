// Motion primitives. Everything that moves in this game moves through one of
// these: critically-damped followers for cameras, under-damped springs for
// characters, authored eases for cuts. Nothing lerps by a raw constant.

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const sat = (v) => clamp(v, 0, 1);
export const lerp = (a, b, t) => a + (b - a) * t;
export const inv = (a, b, v) => sat((v - a) / (b - a));
export const smooth = (a, b, v) => { const t = inv(a, b, v); return t * t * (3 - 2 * t); };
export const TAU = Math.PI * 2;
export const DEG = Math.PI / 180;

/** Frame-rate independent approach. `rate` is 1/seconds. */
export const damp = (a, b, rate, dt) => lerp(b, a, Math.exp(-rate * dt));

export const ease = {
  linear: (t) => t,
  inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  outExpo: (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t)),
  outCubic: (t) => 1 - Math.pow(1 - t, 3),
  inCubic: (t) => t * t * t,
  outBack: (t) => 1 + 2.70158 * Math.pow(t - 1, 3) + 1.70158 * Math.pow(t - 1, 2),
  sine: (t) => 0.5 - 0.5 * Math.cos(Math.PI * t),
};

/** Damped harmonic oscillator, solved analytically so a dropped frame can
 *  never make it explode. freq in Hz, zeta 1 = critical, <1 = bouncy. */
export class Spring {
  constructor(value = 0, freq = 3, zeta = 1) {
    this.x = value; this.v = 0; this.target = value; this.freq = freq; this.zeta = zeta;
  }
  kick(v) { this.v += v; return this; }
  snap(x) { this.x = this.target = x; this.v = 0; return this; }
  step(dt, target = this.target) {
    this.target = target;
    const w = TAU * this.freq, z = this.zeta, x0 = this.x - target, v0 = this.v;
    if (z >= 0.9999) {
      const e = Math.exp(-w * dt), c = v0 + w * x0;
      this.x = target + (x0 + c * dt) * e;
      this.v = (v0 - w * c * dt) * e;
    } else {
      const wd = w * Math.sqrt(1 - z * z), e = Math.exp(-z * w * dt);
      const cs = Math.cos(wd * dt), sn = Math.sin(wd * dt), b = (v0 + z * w * x0) / wd;
      this.x = target + e * (x0 * cs + b * sn);
      this.v = e * (v0 * cs - (z * w * b + wd * x0) * sn);
    }
    return this.x;
  }
}

/** Small seeded PRNG (mulberry32): the world of a run is reproducible. */
export function rng(seed) {
  let a = seed >>> 0;
  const f = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.range = (lo, hi) => lo + f() * (hi - lo);
  f.int = (n) => Math.floor(f() * n);
  f.pick = (arr) => arr[Math.floor(f() * arr.length)];
  f.sign = () => (f() < 0.5 ? -1 : 1);
  return f;
}

/** Smooth 1-D value noise in [-1, 1]; drives handheld sway and shake. */
export function noise1(t, seed = 0) {
  const i = Math.floor(t), f = t - i, u = f * f * f * (f * (f * 6 - 15) + 10);
  const h = (n) => { const s = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453; return (s - Math.floor(s)) * 2 - 1; };
  return lerp(h(i), h(i + 1), u);
}
