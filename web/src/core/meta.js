// What persists between lives: papers, origins, and the log of every death.
import { S } from './atmos.js';
import { reach } from './physics.js';
import { rng } from './math.js';
const KEY = 'two-microseconds-v2'; // the game's first name: changing it would lose everyone's papers

/** Get measured and somebody publishes. The deeper the instrument, the harder it
 *  was to reach, and the more it gets out of you. */
export const PAPERS = { balloon: 1, hawc: 3, cms: 8, icecube: 20, lz: 60, fusion: 5, multi: 5 };
/** How many different detectors measured you. Every one after the first is worth
 *  a multimessenger bonus. */
export const ways = (tally) => tally.filter((q) => !['fusion', 'multi', 'todo'].includes(q.k)).length;
export const papers = (n) => `${n.toLocaleString('en-US')} paper${n === 1 ? '' : 's'}`;

/** `energy` is the cosmic ray's. `muon` is what you get of it, in GeV, and that
 *  decides how deep you can go. Each origin puts the next detector within reach
 *  of someone who plays well, and the one after makes it routine. It opens once
 *  this many papers have been written about you, ever. Nothing is spent. */
export const TIERS = [
  { name: 'solar flare', energy: '10 GeV', muon: 3.7, gamma: 0, at: 0 },
  { name: 'red dwarf superflare', energy: '100 GeV', muon: 17, gamma: 1, at: 60 },
  { name: 'supernova shock front', energy: '10 TeV', muon: 60, gamma: 2.5, at: 240 },
  { name: 'pulsar wind nebula', energy: '1 PeV', muon: 160, gamma: 4, at: 510 },
  { name: 'magnetar flare', energy: '100 PeV', muon: 360, gamma: 6, at: 940 },
  { name: 'active galactic nucleus', energy: '10 EeV', muon: 1250, gamma: 9, at: 1500 },
  { name: 'the Oh-My-God particle', energy: '320 EeV', muon: 1800, gamma: 14, at: 2250 },
];
export const VOLUME = 0.4;
const blank = () => ({ papers: 0, ever: 1, tier: 0, owned: 0, discovered: false, seenIntro: false, lives: [], labs: [], best: 0, muted: false, calm: false, room: true, facts: {}, runs: 0, last: null, met: {}, hits: {}, lesson: 0, music: VOLUME, sound: VOLUME, soft: 1 });

export class Meta {
  constructor(store) { this.store = store; const was = this.#read(); this.d = { ...blank(), ...was, papers: was.papers, ever: was.ever, soft: was.soft }; this.#sanitize(); }
  #read() { try { return JSON.parse(this.store?.getItem(KEY) || '{}') || {}; } catch { return {}; } }
  #sanitize() {
    const d = this.d, top = TIERS.length - 1, n = (v) => (Number.isFinite(+v) ? Math.max(0, Math.floor(+v)) : 0);
    d.papers = n(d.papers ?? d.sparks); delete d.sparks; /* what they used to be called */ d.owned = Math.min(n(d.owned), top); d.tier = Math.min(n(d.tier), d.owned);
    if (!d.ever) { d.papers += TIERS[d.owned].at; d.ever = 1; } // origins used to be paid for: give it all back
    d.lives = Array.isArray(d.lives) ? d.lives.filter(Number.isFinite) : [];
    d.labs = Array.isArray(d.labs) ? d.labs.filter(Number.isFinite) : [];
    d.facts = d.facts && typeof d.facts === 'object' && !Array.isArray(d.facts) ? d.facts : {}; d.runs = n(d.runs); d.lesson = Math.min(n(d.lesson), 5); d.met = d.met && typeof d.met === 'object' && !Array.isArray(d.met) ? d.met : {}; d.hits = d.hits && typeof d.hits === 'object' && !Array.isArray(d.hits) ? d.hits : {};
    const l = d.last, life = (q) => q && Number.isFinite(q.us) && Number.isFinite(q.lab); if (!(l && Array.isArray(l.log) && l.log.length && l.log.every(life) && life(l.trip) && Number.isFinite(l.peak) && Number.isFinite(l.s))) d.last = null; else if (!Array.isArray(l.tally)) l.tally = [];
    for (const k of ['music', 'sound']) d[k] = Number.isFinite(d[k]) ? Math.min(1, Math.max(0, d[k])) : VOLUME;
    if (!d.soft) { if (d.music === 0.8 && d.sound === 0.8) d.music = d.sound = VOLUME; d.soft = 1; } // it used to start twice as loud: turn it down for anyone who never chose
    d.best = Number.isFinite(d.best) ? d.best : 0;
  }
  save() { try { this.store?.setItem(KEY, JSON.stringify(this.d)); } catch { /* private mode: play on */ } }
  view(i) {
    const t = { ...TIERS[i] };
    if (i === TIERS.length - 1 && !this.d.discovered) {
      Object.assign(t, { name: '? ? ?', energy: '??? eV' });
    }
    return t;
  }
  /** Origins open once the lessons are over (or if you already have some). */
  get open() { return this.d.lesson >= 4 || this.d.owned > 0; }
  /** Papers mean nothing until something has measured you, so nobody mentions
   *  them before that. */
  get known() { return this.d.papers > 0 || this.d.owned > 0 || Object.keys(this.d.met).length > 0; }
  get bonus() { return TIERS[this.d.tier].gamma; }
  get isMax() { return this.d.tier === TIERS.length - 1; }
  earn(n) { this.d.papers += n; this.save(); }
  has(i) { return i <= this.d.owned || this.d.papers >= TIERS[i]?.at; }
  /** The best origin that has opened and that you haven't tried, if any. */
  get fresh() { let i = TIERS.length - 1; while (i > this.d.owned && !this.has(i)) i--; return i > this.d.owned ? i : 0; }
  /** Start from an origin that's open. Returns what happened. */
  choose(i) {
    if (i <= this.d.owned) { this.d.tier = i; this.save(); return 'equip'; }
    if (!this.has(i)) return 'deny';
    this.d.owned = this.d.tier = i; this.save(); return 'new';
  }
  record(us, lab) {
    this.d.lives.push(+us.toFixed(3)); this.d.labs.push(+lab.toFixed(2));
    if (this.d.lives.length > 2000) { this.d.lives.shift(); this.d.labs.shift(); }
    this.save();
  }
  /** From scratch. How you like it to look and sound is not progress. */
  reset() { const { muted, calm, room, music, sound } = this.d; this.d = { ...blank(), muted, calm, room, music, sound }; this.save(); }
}
export const mean = (a) => (a.length ? a.reduce((p, c) => p + c, 0) / a.length : 0);

/** Things somebody would like to know about, and will write up if you do them.
 *  `need` is read off the sky you are about to fall through: every one of them
 *  is there, and usually all of them have to be done. */
const all = (k, least = 1) => (sky) => { const n = sky.filter((e) => e.k === k).length; return n >= least ? n : 0; };
const most = (k, least, f) => (sky) => { const n = all(k, least)(sky); return n && Math.ceil(n * f); };
const rail = (k) => (sky) => (sky.some((e) => e.k === k) ? 1 : 0);
const many = (n, one, more) => (n === 1 ? one : more.replace('#', n));
export const TASKS = [
  { id: 'aurora', layer: 0, pays: 2, need: rail('aurora'), text: () => 'ride an aurora from end to end' },
  { id: 'elve', layer: 0, pays: 2, need: all('elve', 2), text: (n) => many(n, '', 'go through all # elves') },
  { id: 'radio', layer: 1, pays: 2, need: rail('radio'), text: () => 'ride a radio wave from end to end' },
  { id: 'sprite', layer: 1, pays: 3, need: most('sprite', 3, 0.7), text: (n) => many(n, '', 'hit # red sprites') },
  { id: 'noctilucent', layer: 1, pays: 2, need: all('noctilucent'), text: (n) => many(n, 'go through the night-glowing cloud', 'go through all # night-glowing clouds') },
  { id: 'jet', layer: 2, pays: 3, need: most('jet', 3, 0.7), text: (n) => many(n, '', 'hit # blue jets') },
  { id: 'balloon', layer: 2, pays: 2, need: all('balloon'), text: (n) => many(n, 'get measured by the balloon', 'get measured by all # balloons') },
  { id: 'string', layer: 2, pays: 3, need: () => 12, text: (n) => many(n, '', 'catch # whole strings of ions') },
  { id: 'fast', layer: 2, pays: 3, need: () => 1, text: () => 'double the energy you were born with' },
  { id: 'birds', layer: 3, pays: 3, need: all('birds', 2), text: (n) => many(n, '', 'join all # flocks of birds') },
  { id: 'airplane', layer: 3, pays: 2, need: all('airplane'), text: (n) => many(n, 'get past the plane without touching it', 'get past all # planes without touching one') },
  { id: 'field', layer: 3, pays: 3, need: rail('field'), text: () => 'cross the thundercloud from top to bottom' },
  { id: 'rain', layer: 3, pays: 3, need: most('storm', 2, 0.75), text: (n) => many(n, '', 'make # clouds rain') },
  { id: 'clean', layer: 4, pays: 5, need: () => 1, text: () => 'reach the ground without hitting anything' },
  { id: 'together', layer: 4, pays: 4, tiers: [0, 1], need: () => 1, text: () => 'reach the ground with three of you left' },
  { id: 'tomb', layer: 5, pays: 2, at: S.GROUND + 160, need: rail('tomb'), text: () => 'disturb an ancient tomb' },
  { id: 'cave', layer: 5, pays: 4, at: S.CMS, need: () => 3, text: (n) => many(n, '', 'fall into # crystal caves') },
  { id: 'tunnel', layer: 5, pays: 4, at: S.CMS, need: rail('tunnel'), text: () => 'ride a secret tunnel from end to end' },
];
/** Three for this fall: one of them in the rock, if you could get that far. */
export function wishes(seed, tier, sky, n = 3) {
  const r = rng(seed ^ 0x3c6ef372), far = reach(TIERS[tier].muon * 1.3), out = [];
  const pool = TASKS.filter((t) => (!t.at || t.at < far) && (!t.tiers || t.tiers.includes(tier))).map((t) => ({ ...t, n: t.need(sky) })).filter((t) => t.n);
  const deal = (ok) => { const q = pool.filter((t) => ok(t) && !out.some((o) => o.layer === t.layer)); if (q.length) out.push(q[r.int(q.length)]); };
  deal((t) => t.layer === 5); while (out.length < n && pool.some((t) => !out.some((o) => o.layer === t.layer))) deal((t) => t.layer < 5);
  return out.map((t) => ({ id: t.id, layer: t.layer, pays: t.pays, n: t.n, text: t.text(t.n) })).sort((a, b) => a.layer - b.layer);
}
export class Tasks {
  constructor(list, onDone) { this.list = list; this.done = new Set(); this.got = {}; this.onDone = onDone; }
  /** One more of whatever this is. */
  complete(id) { const t = this.list.find((q) => q.id === id); if (!t || this.done.has(id)) return; this.got[id] = (this.got[id] || 0) + 1; if (this.got[id] < t.n) return; this.done.add(id); this.onDone?.(t); }
  get count() { return this.done.size; }
  get total() { return this.list.length; }
  get perfect() { return this.total > 0 && this.count === this.total; }
}
