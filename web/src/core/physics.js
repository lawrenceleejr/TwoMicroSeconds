// The rules of the fall, free of any rendering, so they can be tested.
//
// Everything on show agrees with everything else. Earth's clock is the distance
// you have come divided by your speed. Yours is that divided by gamma, and gamma
// is your energy over your mass. So in the sky you race your clock, and energy
// wins that race by shrinking the sky. In rock your clock hardly moves, because
// the rock is thin, and what runs out is the energy.
import { clamp, lerp, rng, sat } from './math.js';
import { S, load, pathKm, railFrac, under } from './atmos.js';

export const TAU_US = 2.2;            // mean proper lifetime
export const MUON_GEV = 0.10566, KM_PER_US = 0.299792458;
export const SPEED = { BIRTH: 430, TIER: 26, FLOOR: 330, CAP: 1250, REF: 470 };
const BOOST = 0.222;
const PULL_K = 2.2, CONTRACT = 0.5, CONTRACT_CAP = 7, UNITS_PER_PX = 0.1;

export const birthSpeed = (tier) => SPEED.BIRTH + SPEED.TIER * tier;
/** How fast the film runs, world units per second. This is only pacing: energy
 *  follows it exactly, so twice the rate means twice the energy. */
export function fallRate(speed, bonus) {
  const f = clamp(speed / SPEED.REF, 0, 1.5);
  return speed * Math.min((1 + PULL_K * f * f + bonus) * CONTRACT, CONTRACT_CAP) * UNITS_PER_PX;
}
export const gammaOf = (gev) => 1 + Math.max(gev, 0) / MUON_GEV;
export const beta = (g) => Math.sqrt(Math.max(1 - 1 / (g * g), 0));
/** Rock takes a fixed toll per metre, plus a share of what you have. The two
 *  are equal at 600 GeV. Rounded from the standard range tables. */
const EVEN = 600, SHARE = 3.8e-4; // GeV, per metre of water
export const energyLeft = (gev, s) => Math.max((gev + EVEN) * Math.exp(-SHARE * load(s)) - EVEN, 0);
export const energyFor = (s) => EVEN * (Math.exp(SHARE * load(s)) - 1);
/** Where a muon with this much energy at the ground comes to rest. */
export const reach = (gev) => under(Math.log(1 + Math.max(gev, 0) / EVEN) / SHARE);
/** Where muons that start with this much end up: the share of them in each of
 *  `n` equal steps of a scale, by default the one in play. The last step also
 *  holds whoever got to LZ. */
export function ends(gev, n, scale = railFrac, m = 2400) {
  const out = Array(n).fill(0); let left = 1;
  for (let i = 0; i < m && left > 0; i++) {
    const a = (i / m) * S.LZ, b = ((i + 1) / m) * S.LZ, g = gammaOf(energyLeft(gev, (a + b) / 2)), j = Math.min(n - 1, Math.floor(scale((a + b) / 2) * n)); if (energyLeft(gev, b) <= 0) { out[j] += left; left = 0; break; }
    const gone = left * (1 - Math.exp(-(pathKm(b) - pathKm(a)) / (KM_PER_US * TAU_US * Math.sqrt(g * g - 1)))); out[j] += gone; left -= gone;
  } out[n - 1] += left; return out;
}
/** Decimals needed to see a change in β: three nines need more than one. */
export const betaDigits = (g) => { const n = Math.ceil(Math.log10(g * g * (1 + beta(g)))); return n + (n > 5 ? 1 : 2); };
/** v/c as a percentage, rounded down so it never claims to reach light speed. */
export const percent = (b, digits) => (Math.floor(b * 10 ** digits + 1e-9) / 10 ** (digits - 2)).toFixed(digits - 2);
/** Energy the way people say it. */
export const gev = (e) => { const a = Math.abs(e); return a >= 1000 ? `${(a / 1000).toFixed(1)} TeV` : `${a < 1 ? a.toFixed(2) : a < 10 ? a.toFixed(1) : Math.round(a)} GeV`; };
export const times = (g) => `${g < 9.95 ? g.toFixed(1) : Math.round(g).toLocaleString('en-US')}×`;
export const micro = (us) => (us < 0.1 ? us.toFixed(3) : us < 10 ? us.toFixed(2) : Math.round(us).toString());
/** One proper lifetime, drawn from Exp(mean 2.2 µs). */
export const drawLifetime = (u) => clamp(-TAU_US * Math.log(1 - u), 0.02, 40);
/** Gone in under half the average time. */
export const unlucky = (us) => us < TAU_US / 2;
export const survival = (us) => Math.exp(-us / TAU_US);

export class Fall {
  constructor({ tier = 0, bonus = 0, energy = 4, push = 1, start = 0, u = Math.random(), immortal = false } = {}) {
    this.bonus = bonus; this.push = push; this.flow = 1; // how the film is nudged to stay with the music. Energy never sees it
     this.energy0 = energy; this.share = 1;
    this.base = fallRate(birthSpeed(tier), bonus);
    this.speed = this.birth = birthSpeed(tier) + start;
    this.life = drawLifetime(u);
    this.immortal = immortal;
    this.s = 0; this.age = 0; this.lab = 0; this.time = 0; this.alive = true;
    this.peak = this.gamma; this.rate = fallRate(this.speed, bonus);
  }
  /** Your energy if there were no rock in the way. Pushes and hits change this. */
  get pot() { return this.share * this.energy0 * fallRate(this.speed, this.bonus) / this.base; }
  /** What is left of it here. A companion's differs only by its share. */
  energyOf(share = this.share) { return energyLeft(this.pot * share / this.share, this.s); }
  get energy() { return this.energyOf(); }
  get gamma() { return gammaOf(this.energy); }
  get beta() { return beta(this.gamma); }
  get reach() { return reach(this.pot); }
  /** The closer you are to the cap, the less another push is worth. */
  boost(px) { this.speed = Math.min(this.speed + px * BOOST * this.push * (1 - this.speed / SPEED.CAP), SPEED.CAP); }
  /** Real energy, in GeV, rather than a push. */
  charge(gev) { const v = this.speed, a = this.pot; this.speed = v + 1; const k = this.pot - a; this.speed = Math.min(v + (gev * this.push) / k, SPEED.CAP); }
  /** What a thundercloud gives you: 1.3 GeV, as measured, unless you were born
   *  so fast that you wouldn't notice. */
  get storm() { return Math.max(1.3, 0.2 * this.energy0 * this.share); }
  slow(px) { this.speed = Math.max(this.speed - px, SPEED.FLOOR); }
  /** Moves you, and returns how much time that took on Earth, in µs. */
  step(dt) {
    if (!this.alive) return 0;
    const r = fallRate(this.speed, this.bonus), deep = this.s > S.GROUND, was = pathKm(this.s), g = this.gamma;
    this.rate = lerp(r, Math.min(r, 130 + 0.3 * r), sat((this.s - S.GROUND) / 400)) * (deep ? clamp((this.reach - this.s) / 60, 0.16, 1) : 1) * this.flow;
    this.s += this.rate * dt; this.time += dt; this.peak = Math.max(this.peak, g);
    const lab = (pathKm(this.s) - was) / KM_PER_US / Math.max(beta(g), 0.3);
    this.lab += lab; this.age += lab / g;
    if (!this.immortal && this.age >= this.life) { this.age = this.life; this.alive = false; }
    return lab;
  }
  /** Proper lifetime and the lab lifetime it implies at the average γ lived.
   *  Recorded even when a run ends early, so the logged mean stays unbiased. */
  sample() { return [this.life, this.life * (this.lab / Math.max(this.age, 1e-3))]; }
}

/** A cosmic-ray shower makes many muons, never one. You steer the lead; each
 *  sibling carries its own independently drawn clock. When the lead decays you
 *  are the next one. Nothing about any single lifetime is bent. */
export const SHOWER_MAX = 9;
/** How many come with you: usually three, sometimes two or four, and half of one
 *  more on average for every better origin, because a harder hit makes a bigger
 *  shower. Drawn from the run's seed, so two phones in a race start level. */
export const siblings = (seed, tier = 0) => { const r = rng(seed ^ 0x2f6e2b1), u = r(); return (u < 0.25 ? 2 : u < 0.75 ? 3 : 4) + Math.floor(tier / 2 + r()); };
/** Muons from one shower don't all get the same energy. Yours is 1. */
export const shareOf = (r) => 0.55 + 0.9 * r();
/** The first runs each end in a lesson, and should end before the first
 *  detector: less speed and weaker pushes, though lifetimes are never touched.
 *  Each has one thing in its sky to learn, and the last is about being many. */
export const LEARNING = [['calm', 1, 0.17], ['ride', 1, 0.19], ['dodge', 1, 0.21], ['crowd', 4, 0.12]].map(([scene, shower, push]) => ({ scene, shower, push, start: -44 }));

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

/** One muon's own clock. Every member of a shower carries one, and which stops
 *  first is luck. It is handed the time that passed on Earth, and slows it. */
export class Clock {
  constructor(u = Math.random()) { this.life = drawLifetime(u); this.age = 0; this.lab = 0; this.alive = true; }
  step(lab, gamma) {
    if (!this.alive) return; this.age += lab / gamma; this.lab += lab;
    if (this.age >= this.life) { this.lab *= this.life / this.age; this.age = this.life; this.alive = false; }
  }
  /** Proper lifetime and the lab lifetime it implies at the average γ lived.
   *  Runs that end early log the full draw, so the mean stays unbiased. */
  sample(gamma = 35) { return [this.life, this.life * (this.age > 1e-4 ? this.lab / this.age : gamma)]; }
}
