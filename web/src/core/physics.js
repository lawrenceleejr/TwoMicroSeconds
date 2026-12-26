// The rules of the fall, free of any rendering, so they can be tested.
//
// We play in the muon's rest frame. Energy never buys proper time: the clock
// always ticks at one rate and decay is a coin already tossed. What energy does
// is length-contract the sky, so the ground arrives sooner. That is the whole
// progression mechanic, and it is also just special relativity.
import { clamp, rng } from './math.js';

export const TAU_US = 2.2;            // mean proper lifetime
export const SECONDS_PER_US = 12;     // game seconds per proper microsecond
export const SPEED = { BIRTH: 430, TIER: 26, FLOOR: 330, CAP: 1250, REF: 470 };
const BOOST = 0.222;
const GAMMA_K = 2.2, CONTRACT = 0.5, CONTRACT_CAP = 7, UNITS_PER_PX = 0.1;

export const birthSpeed = (tier) => SPEED.BIRTH + SPEED.TIER * tier;
export function gammaOf(speed, bonus) {
  const f = clamp(speed / SPEED.REF, 0, 1.5);
  return 1 + GAMMA_K * f * f + bonus;
}
/** Apparent fall rate, world units per second. */
export const fallRate = (speed, gamma) => speed * Math.min(gamma * CONTRACT, CONTRACT_CAP) * UNITS_PER_PX;
/** γ as the sky actually shows it: the contraction is soft-capped at 14. */
export const shownGamma = (g) => Math.min(g, CONTRACT_CAP / CONTRACT);
export const beta = (g) => Math.sqrt(Math.max(1 - 1 / (g * g), 0));
/** Decimals needed to see a change in β: three nines need more than one. */
export const betaDigits = (g) => Math.ceil(-Math.log10(1 - beta(g))) + 2;
/** v/c as a percentage, rounded down so it never claims to reach light speed. */
export const percent = (b, digits) => (Math.floor(b * 10 ** digits + 1e-9) / 10 ** (digits - 2)).toFixed(digits - 2);
/** One proper lifetime, drawn from Exp(mean 2.2 µs). */
export const drawLifetime = (u) => clamp(-TAU_US * Math.log(1 - u), 0.02, 40);
export const survival = (us) => Math.exp(-us / TAU_US);

export class Fall {
  constructor({ tier = 0, bonus = 0, push = 1, start = 0, u = Math.random(), immortal = false } = {}) {
    this.bonus = bonus; this.push = push;
    this.birth = birthSpeed(tier) + start;
    this.speed = this.birth;
    this.life = drawLifetime(u);
    this.immortal = immortal;
    this.s = 0; this.age = 0; this.lab = 0; this.alive = true;
    this.gamma = gammaOf(this.speed, bonus);
    this.peak = this.gamma;
    this.rate = fallRate(this.speed, this.gamma);
  }
  /** The closer you are to the cap, the less another push is worth. */
  boost(px) { this.speed = Math.min(this.speed + px * BOOST * this.push * (1 - this.speed / SPEED.CAP), SPEED.CAP); }
  /** v/c this instant, without waiting for the next step. */
  get beta() { return beta(gammaOf(this.speed, this.bonus)); }
  slow(px) { this.speed = Math.max(this.speed - px, SPEED.FLOOR); }
  step(dt, burden = 0) {
    if (!this.alive) return;
    if (burden > 0) this.slow((18 + 34 * burden) * dt);
    this.gamma = gammaOf(this.speed, this.bonus);
    this.peak = Math.max(this.peak, this.gamma);
    this.rate = fallRate(this.speed, this.gamma);
    this.s += this.rate * dt;
    this.age += dt / SECONDS_PER_US;
    this.lab += (this.gamma * dt) / SECONDS_PER_US;
    if (!this.immortal && this.age >= this.life) { this.age = this.life; this.alive = false; }
  }
  /** Proper lifetime and the lab lifetime it implies at the average γ lived.
   *  Recorded even when a run ends early, so the logged mean stays unbiased. */
  sample() { return [this.life, this.life * (this.lab / Math.max(this.age, 1e-3))]; }
}

/** A cosmic-ray shower makes many muons, never one. You steer the lead; each
 *  sibling carries its own independently drawn clock. When the lead decays you
 *  are the next one. Nothing about any single lifetime is bent. */
export const SHOWER_MAX = 6;
/** How many come with you: usually three, sometimes two or four. Drawn from the
 *  run's seed, so two phones in a race start with the same company. */
export const siblings = (seed) => { const u = rng(seed ^ 0x2f6e2b1)(); return u < 0.25 ? 2 : u < 0.75 ? 3 : 4; };
/** The first runs each end in a lesson, and should end before the first
 *  detector: fewer companions, no strays, less speed, weaker pushes. Lifetimes are never
 *  touched. After these, the full game. */
export const LEARNING = [0.17, 0.19, 0.21, 0.23].map((push) => ({ shower: 1, push, start: -44 }));

/** Chain: touching the sky again before the window closes. It scales what the
 *  sky gives you, and past PHASE you go straight through debris. */
export class Chain {
  static WINDOW = 2.6; static PHASE = 12;
  constructor() { this.n = 0; this.t = 0; this.best = 0; }
  add(k = 1) { this.n += k; this.t = Chain.WINDOW; this.best = Math.max(this.best, this.n); return this.n; }
  get mult() { return 1 + Math.min(this.n, 24) / 24; }
  get phased() { return this.n >= Chain.PHASE; }
  /** Returns the length of a chain that just ended, else 0. */
  step(dt) {
    if (this.n === 0) return 0;
    this.t -= dt; if (this.t > 0) return 0;
    const n = this.n; this.n = 0; return n;
  }
  break() { const n = this.n; this.n = 0; this.t = 0; return n; }
}
/** Sparks paid out for a finished chain. */
export const chainPay = (n) => (n >= 24 ? 3 : n >= 14 ? 2 : n >= 7 ? 1 : 0);

/** One muon's own clock. Every member of a shower carries one, and they all
 *  tick at once; which stops first is luck. */
export class Clock {
  constructor(u = Math.random()) { this.life = drawLifetime(u); this.age = 0; this.lab = 0; this.alive = true; }
  step(dt, gamma) {
    if (!this.alive) return; this.age += dt / SECONDS_PER_US; this.lab += (gamma * dt) / SECONDS_PER_US;
    if (this.age >= this.life) { this.lab *= this.life / this.age; this.age = this.life; this.alive = false; }
  }
  /** Proper lifetime and the lab lifetime it implies at the average γ lived.
   *  Runs that end early log the full draw, so the mean stays unbiased. */
  sample(gamma = 3) { return [this.life, this.life * (this.age > 1e-3 ? this.lab / this.age : gamma)]; }
}
