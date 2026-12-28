// What persists between lives: papers, origins, and the log of every death.
const KEY = 'two-microseconds-v2';

/** Get measured and somebody publishes. The deeper the instrument, the harder it
 *  was to reach, and the more it gets out of you. */
export const PAPERS = { balloon: 1, hawc: 3, cms: 8, icecube: 20, lz: 60, fusion: 5, multi: 5 };
/** How many different detectors measured you. Every one after the first is worth
 *  a multimessenger bonus. */
export const ways = (tally) => tally.filter((q) => q.k !== 'fusion' && q.k !== 'multi').length;
export const papers = (n) => `${n.toLocaleString('en-US')} paper${n === 1 ? '' : 's'}`;

/** Priced from what a run at the origin before brings in: a bot that plays about
 *  as well as a person averages 17, 30, 57, 55, 80 and 92 papers. So these take
 *  about 7, 12, 12, 18, 19 and 27 falls. */
export const TIERS = [
  { name: 'solar flare', flavor: 'a modest belch from our own sun', energy: '10 GeV', gamma: 0, cost: 0 },
  { name: 'red dwarf superflare', flavor: 'small star, terrible temper', energy: '100 GeV', gamma: 1, cost: 120 },
  { name: 'supernova shock front', flavor: 'surf a dying star’s blast wave, Fermi-style', energy: '10 TeV', gamma: 2.5, cost: 350 },
  { name: 'pulsar wind nebula', flavor: 'spun up by a lighthouse made of star corpse', energy: '1 PeV', gamma: 4, cost: 700 },
  { name: 'magnetar flare', flavor: 'the loudest magnet in the galaxy', energy: '100 PeV', gamma: 6, cost: 1000 },
  { name: 'active galactic nucleus', flavor: 'launched by a feeding supermassive black hole', energy: '10 EeV', gamma: 9, cost: 1500 },
  { name: 'the Oh-My-God particle', flavor: 'Utah, 1991. 3×10²⁰ eV. oh. my. god.', energy: '320 EeV', gamma: 14, cost: 2500 },
];
const blank = () => ({ papers: 0, tier: 0, owned: 0, discovered: false, seenIntro: false, lives: [], labs: [], best: 0, muted: false, calm: false, facts: {}, runs: 0, last: null, met: {}, hits: {}, lesson: 0, music: 0.8, sound: 0.8 });

export class Meta {
  constructor(store) { this.store = store; const was = this.#read(); this.d = { ...blank(), ...was, papers: was.papers }; this.#sanitize(); }
  #read() { try { return JSON.parse(this.store?.getItem(KEY) || '{}') || {}; } catch { return {}; } }
  #sanitize() {
    const d = this.d, top = TIERS.length - 1, n = (v) => (Number.isFinite(+v) ? Math.max(0, Math.floor(+v)) : 0);
    d.papers = n(d.papers ?? d.sparks); delete d.sparks; /* what they used to be called */ d.owned = Math.min(n(d.owned), top); d.tier = Math.min(n(d.tier), d.owned);
    d.lives = Array.isArray(d.lives) ? d.lives.filter(Number.isFinite) : [];
    d.labs = Array.isArray(d.labs) ? d.labs.filter(Number.isFinite) : [];
    d.facts = d.facts && typeof d.facts === 'object' && !Array.isArray(d.facts) ? d.facts : {}; d.runs = n(d.runs); d.lesson = Math.min(n(d.lesson), 5); d.met = d.met && typeof d.met === 'object' && !Array.isArray(d.met) ? d.met : {}; d.hits = d.hits && typeof d.hits === 'object' && !Array.isArray(d.hits) ? d.hits : {};
    const l = d.last, life = (q) => q && Number.isFinite(q.us) && Number.isFinite(q.lab); if (!(l && Array.isArray(l.log) && l.log.length && l.log.every(life) && life(l.trip) && Number.isFinite(l.peak) && Number.isFinite(l.s))) d.last = null; else if (!Array.isArray(l.tally)) l.tally = [];
    for (const k of ['music', 'sound']) d[k] = Number.isFinite(d[k]) ? Math.min(1, Math.max(0, d[k])) : 0.8;
    d.best = Number.isFinite(d.best) ? d.best : 0;
  }
  save() { try { this.store?.setItem(KEY, JSON.stringify(this.d)); } catch { /* private mode: play on */ } }
  view(i) {
    const t = { ...TIERS[i] };
    if (i === TIERS.length - 1 && !this.d.discovered) {
      Object.assign(t, { name: '? ? ?', energy: '??? eV', flavor: 'an energy that shouldn’t exist. take it all the way down' });
    }
    return t;
  }
  /** Origins open once the lessons are over (or if you already have some). */
  get open() { return this.d.lesson >= 4 || this.d.owned > 0; }
  get bonus() { return TIERS[this.d.tier].gamma; }
  get isMax() { return this.d.tier === TIERS.length - 1; }
  earn(n) { this.d.papers += n; this.save(); }
  canBuy(i) { return i === this.d.owned + 1 && i < TIERS.length && this.d.papers >= TIERS[i].cost; }
  /** Equip an owned origin or buy the next one. Returns what happened. */
  choose(i) {
    if (i <= this.d.owned) { this.d.tier = i; this.save(); return 'equip'; }
    if (!this.canBuy(i)) return 'deny';
    this.d.papers -= TIERS[i].cost; this.d.owned = this.d.tier = i; this.save(); return 'buy';
  }
  record(us, lab) {
    this.d.lives.push(+us.toFixed(3)); this.d.labs.push(+lab.toFixed(2));
    if (this.d.lives.length > 2000) { this.d.lives.shift(); this.d.labs.shift(); }
    this.save();
  }
  /** From scratch. How you like it to look and sound is not progress. */
  reset() { const { muted, calm, music, sound } = this.d; this.d = { ...blank(), muted, calm, music, sound }; this.save(); }
}
export const mean = (a) => (a.length ? a.reduce((p, c) => p + c, 0) / a.length : 0);

export const TASKS = [
  { id: 'aurora', layer: 0, text: 'surf an aurora' },
  { id: 'wind', layer: 0, text: 'catch the solar wind' },
  { id: 'overclock', layer: 0, text: 'go faster than you were born' },
  { id: 'radio', layer: 1, text: 'surf a stray radio wave' },
  { id: 'star', layer: 1, text: 'photobomb a shooting star' },
  { id: 'noctilucent', layer: 1, text: 'zap a night-glowing cloud' },
  { id: 'balloon', layer: 2, text: 'get measured by a balloon' },
  { id: 'ozone', layer: 2, text: 'thread a ring of ozone' },
  { id: 'birds', layer: 3, text: 'join a flock of birds' },
  { id: 'airplane', layer: 3, text: 'dodge an airplane' },
  { id: 'rain', layer: 3, text: 'make a cloud rain' },
  { id: 'detected', layer: 4, text: 'get counted by a detector' },
  { id: 'tomb', layer: 5, text: 'disturb an ancient tomb' },
  { id: 'cave', layer: 5, text: 'fall into a crystal cave' },
  { id: 'tunnel', layer: 5, text: 'find a secret tunnel' },
];
export class Tasks {
  constructor(onDone) { this.done = new Set(); this.onDone = onDone; }
  complete(id) { if (this.done.has(id)) return; this.done.add(id); this.onDone?.(TASKS.find((t) => t.id === id)); }
  get count() { return TASKS.filter((t) => t.id !== 'detected' && this.done.has(t.id)).length; }
  get total() { return TASKS.length - 1; }
  get perfect() { return this.count === this.total; }
}
