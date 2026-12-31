import { caps } from '../src/core/case.js';
import { lean, wrap } from '../src/render/vr.js';
import * as SEEN from '../src/world/lz230616.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { Spring, damp, rng } from '../src/core/math.js';
import { Chain, Clock, Fall, MUON_GEV, TAU_US, beta, betaDigits, drawLifetime, energyFor, energyLeft, ends, gammaOf, percent, reach, siblings, SHOWER_MAX, survival, KM_PER_US, LEARNING } from '../src/core/physics.js';
import { compose } from '../src/world/score.js';
import { Plan, WALLS } from '../src/world/plan.js';
import { SONG, STEP, degree } from '../src/audio/song.js';
import { ABOUT, CORE, FACTS, Lessons, tell } from '../src/core/facts.js';
import { Meta, TIERS, Tasks, TASKS, ways, wishes } from '../src/core/meta.js';
import { packet, unpack } from '../src/net.js';
import { Pace } from '../src/core/pace.js';
import { LETTERS, cleanCode, newCode, readState, skyprint, verdict } from '../src/core/duel.js';
import { COURSE, ENCOUNTERS, EXPERIMENTS, LESSONS } from '../src/core/experiments.js';
import { DETECTORS, S, altitudeKm, depthM, pathKm, layerAt, railFrac } from '../src/core/atmos.js';

test('springs settle, and one huge step lands where many small ones do', () => {
  for (const z of [0.3, 0.7, 1]) {
    const a = new Spring(0, 2, z), b = new Spring(0, 2, z);
    a.kick(4); b.kick(4);
    a.step(0.4, 1); for (let i = 0; i < 400; i++) b.step(0.001, 1);
    assert.ok(Math.abs(a.x - b.x) < 1e-6 && Math.abs(a.v - b.v) < 1e-5, `zeta ${z}`);
    for (let i = 0; i < 600; i++) a.step(1 / 60, 1);
    assert.ok(Math.abs(a.x - 1) < 1e-3);
  }
  assert.ok(Math.abs(damp(0, 1, 5, 0.2) - (1 - Math.exp(-1))) < 1e-12);
});

test('lifetimes are exponential with a mean of 2.2 µs', () => {
  const r = rng(3); let sum = 0, past = 0; const n = 200000;
  for (let i = 0; i < n; i++) { const t = drawLifetime(r()); sum += t; if (t > TAU_US) past++; }
  assert.ok(Math.abs(sum / n - 2.2) < 0.03);
  assert.ok(Math.abs(past / n - Math.exp(-1)) < 0.005);
});

const mk = (tier, o = {}) => new Fall({ tier, bonus: TIERS[tier].gamma, energy: TIERS[tier].muon, immortal: true, ...o });
test('nobody outruns light, and every number on show agrees with the others', () => {
  for (const tier of TIERS.keys()) {
    const f = mk(tier); let ok = true; while (f.s < S.GROUND) { f.step(1 / 60); if (f.lab < pathKm(f.s) / KM_PER_US * 0.999) ok = false; }
    assert.ok(ok, `tier ${tier} beat light`); assert.ok(f.lab > 333 && f.lab < 336, `${f.lab} µs for 100 km`);
    assert.ok(Math.abs(f.lab / f.age / f.gamma - 1) < 0.02, 'Earth’s clock over yours is gamma'); assert.ok(Math.abs(f.gamma - 1 - f.energy / MUON_GEV) < 1e-9);
  }
  // the textbook number: at 99.998% the sky is exactly one light-lifetime deep
  assert.ok(Math.abs(100 / (1 / Math.sqrt(1 - 0.99998 ** 2)) - 0.632) < 0.01);
});

test('energy decides depth: each origin opens the next detector', () => {
  // How much a good run multiplies your energy by: the best tenth of simulated runs, per origin.
  const WELL = [4.9, 4.4, 3.3, 2.9, 2.5, 2.2, 2];
  const far = (tier, k) => DETECTORS.filter((d) => reach(TIERS[tier].muon * k) >= d.s && d.s > S.GROUND).map((d) => d.kind), n = (tier, k) => far(tier, k).length;
  assert.deepEqual(TIERS.map((_, i) => n(i, 1)), [0, 0, 0, 1, 1, 2, 2], 'as it comes'); assert.deepEqual(TIERS.map((_, i) => n(i, WELL[i])), [0, 1, 1, 2, 2, 3, 3], 'played well');
  for (const [k, lo, hi] of [['cms', 50, 75], ['icecube', 330, 450], ['lz', 2200, 2700]]) { const e = energyFor(DETECTORS.find((d) => d.kind === k).s); assert.ok(e > lo && e < hi, `${k} ${e}`); }
  for (const e of [3, 40, 500, 5000]) { assert.ok(energyLeft(e, reach(e) - 1) > 0 && energyLeft(e, reach(e) + 1) === 0); }
});

test('in the sky you race your clock, and later on you hardly notice it', () => {
  const us = TIERS.map((_, i) => { const f = mk(i); while (f.s < S.GROUND) f.step(1 / 60); return f.age; });
  assert.ok(survival(us[0]) < 0.05, 'the first origin is out of its depth'); assert.ok(us[1] > 1 && us[1] < 2.2); assert.ok(us[6] < 0.05); us.forEach((u, i) => assert.ok(!i || u < us[i - 1]));
  const f = mk(3); while (f.s < S.GROUND) f.step(1 / 60); const a = f.age; while (f.energy > 0 && f.time < 400) f.step(1 / 60); assert.ok(f.energy === 0 && f.age - a < 0.2, 'rock takes energy, not time');
});

test('the recorded lifetime is the drawn one, however the run ended', () => {
  const f = new Fall({ u: 0.5 }); f.step(1);
  assert.equal(f.sample()[0], f.life);
  for (let i = 0; i < 1e5 && f.alive; i++) f.step(1 / 30);
  assert.equal(f.age, f.life);
});

test('world layout is monotonic and continuous', () => {
  let a = Infinity, r = -1;
  for (let s = 0; s <= S.LZ; s += 5) {
    assert.ok(altitudeKm(s) <= a && railFrac(s) >= r); a = altitudeKm(s); r = railFrac(s);
  }
  assert.equal(altitudeKm(0), 100); assert.equal(altitudeKm(S.GROUND), 0);
  assert.equal(layerAt(0), 0); assert.equal(layerAt(S.LZ), 5);
});

test('the shop, the mystery, and a corrupt save', () => {
  const mem = {}; const store = { getItem: (k) => mem[k], setItem: (k, v) => { mem[k] = v; } };
  const m = new Meta(store);
  assert.equal(m.choose(1), 'deny'); m.earn(TIERS[1].at);
  assert.equal(m.choose(2), 'deny'); assert.equal(m.fresh, 1); assert.equal(m.choose(1), 'new'); assert.equal(m.d.papers, 60); assert.equal(m.fresh, 0); // opened, not paid for
  assert.equal(m.choose(0), 'equip'); assert.equal(new Meta(store).d.owned, 1);
  assert.equal(m.view(6).name, '? ? ?'); m.d.discovered = true; assert.match(m.view(6).name, /Oh-My-God/);
  mem['two-microseconds-v2'] = '{"sparks":"x","tier":99,"owned":2,"lives":[1,null,"a"]}';
  const bad = new Meta(store); assert.equal(bad.d.papers, TIERS[2].at); // what was spent comes back
  assert.equal(bad.d.tier, 2); assert.deepEqual(bad.d.lives, [1]);
  mem['two-microseconds-v2'] = '{"sparks":90,"owned":1}'; const old = new Meta(store); assert.deepEqual([old.d.papers, old.d.owned, 'sparks' in old.d], [150, 1, false]); old.save(); assert.equal(new Meta(store).d.papers, 150); // the old money, once
  mem['two-microseconds-v2'] = '{nope'; assert.equal(new Meta(store).d.tier, 0);
  assert.equal(new Meta(null).d.tier, 0);
  const n = new Meta(null); n.earn(600); assert.deepEqual([n.fresh, n.choose(3), n.d.papers, n.choose(4)], [3, 'new', 600, 'deny']); assert.ok(TIERS.every((t, i) => !i || t.at > TIERS[i - 1].at));
});

test('the list is three things that are really there, and all of it can be done', () => {
  const ids = new Set(); for (let seed = 1; seed < 120; seed++) for (const tier of TIERS.keys()) {
    const sky = compose(seed, 1.3), L = wishes(seed, tier, sky); assert.equal(L.length, 3, `seed ${seed} tier ${tier}`); assert.equal(new Set(L.map((q) => q.layer)).size, 3); assert.deepEqual(L, wishes(seed, tier, sky));
    for (const q of L) { ids.add(q.id); assert.ok(q.n >= 1 && q.pays > 0 && q.text.length > 8 && !/#|undefined/.test(q.text), JSON.stringify(q)); const k = { rain: 'storm' }[q.id] ?? q.id, there = sky.filter((e) => e.k === k).length; if (there) assert.ok(there >= q.n, `${q.text}: only ${there}`); if (q.id === 'string') assert.ok(sky.filter((e) => e.k === 'ions').length > q.n * 2); if (q.layer === 5) assert.ok(tier > 0); }
  } assert.equal(ids.size, TASKS.length, `never asked: ${TASKS.filter((q) => !ids.has(q.id)).map((q) => q.id)}`);
  let n = 0; const t = new Tasks([{ id: 'elve', n: 2 }, { id: 'jet', n: 1 }], () => n++); t.complete('elve'); t.complete('cave'); assert.equal(n, 0); t.complete('elve'); t.complete('elve'); t.complete('jet'); assert.equal(n, 2); assert.ok(t.perfect); assert.ok(!new Tasks([]).perfect);
});
test('papers are not mentioned until something has measured you', () => {
  const m = new Meta(null); assert.ok(!m.known); m.earn(1); assert.ok(m.known); const q = new Meta(null); q.d.met.hawc = 1; assert.ok(q.known);
});
test('the first four skies are about different things, and nothing in them measures you', () => {
  const kinds = LEARNING.map((e) => new Set(compose(5, 1, e.scene).filter((q) => q.s < S.STRATO - 200 && q.k !== 'ions').map((q) => q.k))); assert.equal(new Set(kinds.map((k) => [...k].sort().join())).size, 4);
  assert.ok(kinds[1].has('aurora') && kinds[2].has('meteor') && !kinds[2].has('satellite') && LEARNING[3].shower > 2);
});
test('every page has a drawing’s worth of words and no more, and never a string of clipped sentences', () => {
  const life = { us: 2.31, lab: 81, g: 35, stop: 7000 }, say = (t) => (typeof t === 'function' ? t(life) : t);
  for (const [k, x] of Object.entries({ ...LESSONS, ...ENCOUNTERS, ...EXPERIMENTS })) { const all = x.text.map(say).join(' '), s = all.split(/[.?!] /), w = all.split(' ').length; assert.ok(w <= 62, `${k}: ${w} words`); assert.ok(w / s.length >= 11, `${k}: ${(w / s.length).toFixed(1)} words a sentence`); assert.ok(!/undefined|NaN/.test(all)); assert.ok(!x.ask, 'nobody is quizzed on what they have not been taught'); }
  assert.equal(COURSE.length, 5);
});

test('where muons end up adds to all of them, and more energy never means less far', () => {
  let was = 0; for (const e of [1, 4, 20, 160, 700, 1800, 5000]) { const p = ends(e, 120), sum = p.reduce((a, b) => a + b, 0), mid = p.reduce((a, b, i) => a + b * i, 0); assert.ok(Math.abs(sum - 1) < 1e-9 && p.every((q) => q >= 0), `${e}: ${sum}`); assert.ok(mid >= was, `${e} GeV`); was = mid; }
  const p = ends(160, 240), at = p.indexOf(Math.max(...p)); assert.ok(Math.abs(at - railFrac(reach(160)) * 240) < 2, 'the ridge is the stopping point');
});
test('the flash is LZ’s own: every sensor, about as much light as they counted, where the paper puts it', () => {
  const T = [], B = []; for (const [a, o] of [[SEEN.TOP, T], [SEEN.BOTTOM, B]]) for (let i = 0; i < a.length; i += 4) o.push(a.slice(i, i + 4));
  assert.deepEqual([T.length, B.length], [253, 241]); assert.deepEqual([T, B].map((o) => o.filter((q) => q[2] < 0).length), [12, 7]);
  const s1 = [...T, ...B].reduce((n, q) => n + Math.max(0, q[2] - 0.5), 0), s2 = [...T, ...B].reduce((n, q) => n + q[3], 0); assert.ok(Math.abs(s1 / 540 - 1) < 0.15 && Math.abs(s2 / 9268 - 1) < 0.15, `${s1} ${s2}`);
  assert.ok(Math.abs(Math.hypot(...SEEN.AT) - 63) < 2); const hot = T.reduce((a, b) => (b[3] > a[3] ? b : a)); assert.ok(Math.hypot(hot[0] - SEEN.AT[0], hot[1] - SEEN.AT[1]) < 8);
});
test('starting from scratch erases progress and keeps preferences', () => {
  const box = {}, store = { getItem: (k) => box[k] ?? null, setItem: (k, v) => { box[k] = v; } }, m = new Meta(store); Object.assign(m.d, { papers: 9, owned: 3, met: { hawc: 1 }, facts: { born: 1 }, lives: [1], muted: true, music: 0.3 }); m.reset();
  const d = new Meta(store).d; assert.deepEqual([d.papers, d.owned, d.met, d.facts, d.lives, d.muted, d.music], [0, 0, {}, {}, [], true, 0.3]);
});
test('it starts quietly, and leaves a volume you chose alone', () => {
  const vol = (was) => { const { d } = new Meta({ getItem: () => was && JSON.stringify(was), setItem() {} }); return [d.music, d.sound]; };
  assert.deepEqual([vol(null), vol({ music: 0.8, sound: 0.8 }), vol({ music: 0.3, sound: 0.8 }), vol({ music: 0.8, sound: 0.8, soft: 1 })], [[0.4, 0.4], [0.4, 0.4], [0.3, 0.8], [0.8, 0.8]]);
});
test('short things are in title case, and units and names keep their own', () => {
  for (const [a, b] of [['ride an aurora from end to end', 'Ride an Aurora From End to End'], ['the Oh-My-God particle', 'The Oh-My-God Particle'], ['1.5 to 2.5 km down', '1.5 to 2.5 km Down'], ['you lived 2.1 µs', 'You Lived 2.1 µs'], ['Earth’s clock', 'Earth’s Clock'], ['<b class="on it">all of it</b>', '<b class="on it">All of It</b>'], ['to-do', 'To-Do'], ['carry on', 'Carry On'], ['', '']]) assert.equal(caps(a), b);
});
test('speed is a percentage of light speed and never rounds up to it', () => {
  assert.equal(percent(0.936, 4), '93.60'); assert.equal(percent(0.99999, 4), '99.99'); assert.equal(percent(beta(2), 4), '86.60');
});
test('a second kind of detector is multimessenger, more balloons are not', () => {
  assert.equal(ways([{ k: 'balloon', of: 3 }, { k: 'fusion' }]), 1); assert.equal(ways([{ k: 'balloon' }, { k: 'hawc' }, { k: 'multi' }]), 2);
});
test('chains grow, expire, pay out, and cap', () => {
  const c = new Chain();
  for (let i = 0; i < 30; i++) c.add();
  assert.equal(c.mult, 2); assert.ok(c.phased); assert.equal(c.step(1), 0);
  assert.equal(c.step(Chain.WINDOW), 30); assert.equal(c.n, 0); assert.equal(c.best, 30);
});

test('the experiments are far apart, in the right order, at their true depths', () => {
  assert.deepEqual(DETECTORS.map((d) => [d.kind, Math.round(depthM(d.s))]), [['hawc', 0], ['cms', 100], ['icecube', 1450], ['lz', 1480]]);
  DETECTORS.forEach((d, i) => { if (i) assert.ok(d.s - DETECTORS[i - 1].s > 1000, d.kind); }); for (let s = S.GROUND, d = -1; s <= S.LZ; s += 5) { assert.ok(depthM(s) > d); d = depthM(s); }
  for (let seed = 1; seed < 40; seed++) { const a = compose(seed); for (const [p, q] of [[S.GROUND, S.CMS], [S.CMS, S.ICECUBE], [S.ICECUBE, S.LZ]]) { const n = a.filter((e) => e.s > p && e.s < q && !['ions', 'sheet', 'fossil', 'cloud'].includes(e.k)); assert.ok(n.length >= 3, `seed ${seed}: only ${n.map((e) => e.k)} after ${p}`); } }
});

test('a score is reproducible, ordered, reachable, and holds everything the list asks for', () => {
  for (let seed = 1; seed < 60; seed++) {
    const pace = 1 + (seed % 10) / 11, a = compose(seed, pace); assert.deepEqual(a, compose(seed, pace));
    const has = new Set(a.map((e) => e.k)), late = new Set(a.filter((e) => e.s > S.GROUND).map((e) => e.k));
    for (const k of ['aurora', 'elve', 'radio', 'star', 'noctilucent', 'balloon', 'ozone', 'sprite', 'jet', 'field', 'birds', 'airplane', 'storm', 'tomb', 'cave', 'tunnel']) assert.ok(has.has(k), `seed ${seed} has no ${k}`);
    assert.ok(!late.has('sibling'), 'no strays in the rock');
    a.forEach((e, i) => { assert.ok(i === 0 || e.s >= a[i - 1].s); assert.ok(Number.isFinite(e.x) && e.s < S.LZ); if (!['cloud', 'fossil', 'ozone'].includes(e.k)) assert.ok(Math.abs(e.x) <= 15); else assert.ok(e.k === 'fossil' || Math.abs(e.x) > 24, 'scenery keeps out of the way'); });
  }
});

/** On a sixteenth, or part of a whole triplet that lands on a beat. */
const inTime = (at, seed) => { for (let i = 0; i < at.length; i++) { if (i) assert.ok(at[i] > at[i - 1], `seed ${seed}: ${at}`); if (Number.isInteger(at[i])) { const third = (at[i + 1] - at[i]) % 1 ? at[i + 1] - at[i] : 0; if (third) { assert.ok(Math.abs(at[i] % 4) === 0 && Math.abs(at[i + 2] - at[i] - 2 * third) < 1e-9, `seed ${seed}: half a triplet in ${at}`); const end = at[i] + 3 * third; assert.ok(Math.abs(end) < 1e-9, `seed ${seed}: ${at} doesn't end on the downbeat`); i += 2; } } else assert.fail(`seed ${seed}: ${at[i]} is on no beat`); } };

test('every thud has a tune in dots leading up to it, in quarters, eighths, sixteenths and whole triplets', () => {
  let trip = 0, quick = 0, all = 0; for (let seed = 1; seed < 40; seed++) {
    const a = compose(seed), cues = a.filter((e) => e.cue); assert.ok(cues.length > 14, `seed ${seed}: ${cues.length}`); for (const e of a) if (e.k === 'ions') inTime(e.at, seed);
    for (const c of cues) { const d = a.find((e) => e.k === 'ions' && e.ph === c.ph); assert.ok(d?.tune, c.k); assert.equal(d.tune.length, d.n); assert.ok(d.at.every((k) => k < 0)); assert.ok(Math.abs(d.x + d.dx - c.x) < 0.01, 'the dots lead to it'); all++; if (d.at.some((k) => k % 1)) trip++; if (d.at.some((k) => Math.abs(k % 2) === 1)) quick++; }
  }
  assert.ok(trip / all > 0.1 && trip / all < 0.5, `${trip} of ${all} have a triplet`); assert.ok(quick / all > 0.2 && quick / all < 0.6, `${quick} of ${all} have sixteenths`);
});

test('whatever your speed, everything arrives on its beat and the big hits on the 1', () => {
  let pairs = 0, big = 0, fell = 0, all = 0; const walls = [], late = [], thuds = [], other = [];
  for (const tier of [0, 3, 6]) for (let seed = 1; seed < 13; seed++) {
    const f = mk(tier), g = { fall: f, s: 0, pulse: 0.3, playing: true, slow: null }, list = compose(seed, Math.min(Math.max(Math.sqrt(f.rate / 61), 1), 1.9)), plan = new Plan(list), runs = list.filter((e) => e.k === 'ions'), seen = new Set(), hits = [], r = rng(seed), dt = 1 / 60; let stop = 0; f.immortal = true; f.energy0 = 1e5;
    while (f.s < S.LZ) {
      const d = (stop -= dt) > 0 ? dt * 0.05 : dt, was = f.s; f.flow += (plan.flow(g) - f.flow) * (1 - Math.exp(-6 * d)); f.step(d); g.s = f.s; g.pulse += dt / STEP; plan.update(d, g);
      assert.ok(plan.all.every((p) => Number.isFinite(p.off) && (p.beat === null || Number.isFinite(p.beat))));
      for (const [w, by] of WALLS) if (was < w - by && f.s >= w - by) walls.push(Math.abs(((g.pulse + 8) % 16) - 8));
      for (const e of list) if (e.ph && e.ph.beat !== null && plan.at(e) - 700 < g.s) e.ph.up = true;
      for (const e of runs) if (e.ph.beat !== null && !e.ph.done) { e.next ??= 0; while (e.next < e.n) { const k = e.at[e.next], z = e.ph.s + e.ph.off + k * e.ph.gap - f.s; if (z > 0) break; if (e.ph.beat + k > e.ph.from + 1.9) late.push(Math.abs(g.pulse - e.ph.beat - k)); e.next++; } }
      for (const p of plan.all) if (p.past && !p.fix && !seen.has(p)) { seen.add(p); (p.big ? thuds : other).push(Math.abs(g.pulse - p.beat)); assert.equal(p.beat % (p.k === 'sibling' ? 2 : 4), 0); if (p.big) { hits.push(p.beat); if (r() < 0.8) { f.boost(75); stop = 0.05; } else f.slow(50); } }
    }
    hits.forEach((b, i) => { big++; if (b % 16) { assert.equal(b % 16, 12); assert.equal(hits[i + 1], b + 4, 'a hit on the 4 goes straight into the 1'); pairs++; } }); all += plan.all.length; fell += plan.dropped;
  }
  for (const [n, a] of [['thuds', thuds], ['the rest', other]]) { a.sort((p, q) => p - q); assert.ok(a[Math.floor(a.length * 0.99)] < 0.2 && a.at(-1) < 0.8, `${n}: 99% within ${a[Math.floor(a.length * 0.99)].toFixed(2)} sixteenths, worst ${a.slice(-3).map((v) => v.toFixed(2))}`); }
  late.sort((a, b) => a - b); const most = late[Math.floor(late.length * 0.97)]; assert.ok(late.length > 2000 && most < 0.4, `dots: 97% within ${most.toFixed(2)} sixteenths, worst ${late.at(-1).toFixed(2)}`);
  assert.ok(pairs > 5 && pairs < big / 3, `${pairs} pairs in ${big}`); assert.ok(fell / all < 0.25, `${fell} of ${all} left out`); assert.ok(walls.filter((w) => w < 0.6).length / walls.length > 0.9, `the ground and the detectors: ${walls.map((w) => w.toFixed(1))}`);
});

test('the piece hangs together: chords, scales and tunes agree', () => {
  assert.ok(SONG.length >= 12); const pc = (m) => m % 12;
  SONG.forEach(([scale, chords, tune], n) => {
    assert.equal(new Set(scale).size, 5); assert.equal(chords.length, 4); assert.equal(tune.length, 4);
    // five notes, no semitones between them: nothing the dots play can grate
    const s = [...scale].sort((a, b) => a - b); s.forEach((p, i) => assert.ok((i < 4 ? s[i + 1] : s[0] + 12) - p >= 2, `section ${n}`));
    chords.forEach((ch, bar) => { assert.equal(ch.length, 5); assert.ok(ch[0] >= 29 && ch[0] <= 41 && ch.slice(1).every((m, i, a) => m >= 55 && m <= 74 && (!i || m > a[i - 1])), `section ${n} bar ${bar}`); const on = tune[bar].find(([b]) => b === 0); assert.ok(ch.some((m) => pc(m) === pc(on[1])) || scale.includes(pc(on[1])), `section ${n} bar ${bar}: the tune leans on a wrong note`); tune[bar].forEach(([b, m, l]) => assert.ok(b + l <= 4 && m >= 60 && m <= 88)); });
  });
  for (let i = 0; i < 11; i++) SONG.forEach(([scale]) => assert.ok(degree(i + 1, 62, scale) > degree(i, 62, scale) && degree(i, 62, scale) >= 62)); assert.equal(degree(5, 62), 74);
});

test('the dots play a different tune every time, over two octaves', () => {
  for (let seed = 1; seed < 40; seed++) {
    const runs = compose(seed).filter((e) => e.k === 'ions'), cues = runs.filter((e) => e.pick), shape = (e) => e.at.join() + '|' + e.tune.map((v) => v - e.tune[0]).join();
    for (const e of runs) assert.ok(e.tune.length === e.n && e.tune.every((v) => Number.isInteger(v) && v >= 0 && v <= 10), `seed ${seed}: ${e.tune}`);
    cues.forEach((e, i) => assert.ok(!cues.slice(Math.max(0, i - 4), i).some((q) => shape(q) === shape(e)), `seed ${seed}: a run-up came straight back`));
    assert.ok(new Set(cues.map(shape)).size >= 18, 'too few tunes'); assert.ok(new Set(cues.flatMap((e) => e.tune)).size >= 9, 'too narrow');
    const up = cues.filter((e) => e.tune.at(-1) > e.tune[0]).length / cues.length; assert.ok(up > 0.2 && up < 0.85, `seed ${seed}: ${up} of them climb`);
  }
});

test('hazards come in every layer, and the ions always show a safe way past', () => {
  const bad = { satellite: 3.4, oil: 3.6, junk: 1.9, ore: 2.2, booster: 3.2, dust: 5.4, ash: 5.4, hail: 5.4, airplane: 8.2 };
  for (let seed = 1; seed < 80; seed++) {
    const a = compose(seed, 1 + (seed % 10) / 11), haz = a.filter((e) => bad[e.k] || e.k === 'meteor' || e.k === 'lead');
    for (const [lo, hi] of [[0, S.MESO], [S.MESO, S.STRATO], [S.STRATO, S.TROPO], [S.TROPO, S.GROUND], [S.DEEP, S.LZ]]) assert.ok(haz.some((e) => e.s >= lo && e.s < hi), `seed ${seed}: nothing in the way at ${lo}`);
    for (const e of a.filter((q) => q.k === 'ions')) for (let i = 0; i < e.n; i++) { const t = (e.at[i] - e.at[0]) / Math.max(1, e.at.at(-1) - e.at[0]), s = e.s + (e.at[i] - e.at[0]) * e.gap, x = e.x + e.dx * t + Math.sin(t * Math.PI) * (e.curve || 0); for (const h of haz) if (bad[h.k] && s > h.s - 1 && s < h.s + (h.len || 1)) assert.ok(Math.abs(x - h.x) > bad[h.k] + 0.55, `seed ${seed}: ions lead into ${h.k}`); }
  }
});

test('speed never reaches it, and shows every hit', () => {
  for (const tier of TIERS.keys()) {
    const f = mk(tier), d = betaDigits(f.gamma), b0 = f.beta, e0 = f.energy;
    f.slow(70); const b1 = f.beta; assert.ok((b0 - b1) * 10 ** d >= 0.9, `tier ${tier}: a hit must move the last digit`); assert.ok(f.energy < e0); f.boost(90); assert.ok(f.beta > b1);
    f.speed = 1250; assert.ok(f.beta < 1 && +(Math.floor(f.beta * 10 ** d) / 10 ** d).toFixed(d) < 1);
  }
});

test('every muon in a shower keeps its own clock, and logging them is unbiased', () => {
  let sum = 0; const n = 20000; for (let i = 0; i < n; i++) sum += new Clock((i + 0.5) / n).life; assert.ok(Math.abs(sum / n - TAU_US) < 0.02);
  const c = new Clock(0.5); for (let i = 0; i < 60 * 60; i++) c.step(0.01, 3); assert.equal(c.alive, false); assert.equal(c.age, c.life); assert.ok(Math.abs(c.lab / c.life - 3) < 0.05);
});

test('the physics is short, quotes true numbers, and is told one thing at a time', () => {
  const f = new Fall({}), ctx = { beta: f.beta, gamma: f.gamma };
  for (const id of Object.keys(FACTS)) { const t = tell(id, ctx); assert.ok(t.length <= 112 && /[.]$/.test(t), `${id}: ${t.length}`); }
  for (const id of [...CORE, ...Object.values(ABOUT)]) assert.ok(FACTS[id], id);
  const [, b, g] = tell('short', ctx).match(/At ([\d.]+)% of light speed, the sky is ([\d.]+)×/); assert.ok(Math.abs(1 / Math.sqrt(1 - (b / 100) ** 2) - g) < 0.6, 'β and γ must agree');
  assert.ok(Math.abs(299792458 * TAU_US * 1e-6 - 660) < 1);
  const L = new Lessons({}, 1, 2), said = []; let busy = 0; L.cue('nonsense'); assert.equal(L.q, null);
  for (let t = 0; t < 90; t += 1 / 60) { if (Math.abs(t - 20) < 0.01) L.cue('aurora'); busy -= 1 / 60; const s = L.step(1 / 60, ctx); if (s) { assert.ok(busy <= 0, 'two at once'); busy = s.sec; said.push(s.id); } }
  assert.equal(new Set(said).size, said.length); assert.ok(said.length >= CORE.length); assert.deepEqual(said.filter((k) => CORE.includes(k)), CORE);
  assert.equal(new Lessons(L.seen, 2, 0).step(9, ctx), null); assert.ok(new Lessons(L.seen, 9, 0).step(9, ctx));
});

test('a race has one winner, and both phones name the same one', () => {
  const q = (s, t, lz = false) => ({ s, t, lz }), cases = [[q(900, 5), q(800, 9), 1], [q(S.LZ, 40, true), q(S.LZ - 1, 10), 1], [q(S.LZ, 40, true), q(S.LZ, 39, true), -1], [q(500, 1), q(500.2, 2), 0]];
  for (const [a, b, w] of cases) { assert.equal(verdict(a, b), w); assert.equal(verdict(b, a), w ? -w : 0); }
});

test('codes survive being typed by a person, and nonsense from the wire is harmless', () => {
  for (let i = 0; i < 50; i++) { const c = newCode(); assert.equal(c.length, 4); assert.equal(cleanCode(` ${c.toLowerCase().split('').join(' ')}!`), c); }
  assert.ok(!/[AEIOU01]/.test(LETTERS)); assert.equal(cleanCode(null), '');
  const r = readState({ s: NaN, x: '<b>', r: Infinity, t: -5, e: 'x' }); assert.deepEqual(r, { s: 0, x: -30, r: 0, t: 0, e: 0 }); assert.equal(readState({ s: 1e9 }).s, S.LZ + 20);
  assert.equal(skyprint(), skyprint());
});

test('quality survives a hitch, comes back, and is not spent on a frame cap', () => {
  const feed = (p, ms, n) => { for (let i = 0; i < n; i++) p.step(typeof ms === 'function' ? ms(p.quality) : ms); return p.quality; };
  const a = new Pace(); feed(a, 16.7, 30); feed(a, 80, 6); assert.equal(feed(a, 16.7, 200), 1, 'a hitch cost resolution');
  const b = new Pace(); assert.ok(feed(b, (q) => (q > 0.7 ? 33.3 : 16.7), 400) < 0.7); assert.equal(feed(b, 16.7, 60 * 90), 1, 'it never came back');
  const c = new Pace(); feed(c, 33.3, 400); assert.equal(c.quality, 1, 'cut pixels for a 30 fps cap'); let low = 0; for (let i = 0; i < 9000; i++) { c.step(33.3); low += c.quality < 1; } assert.ok(low / 9000 < 0.15);
  const d = new Pace(); let n = 0; for (let i = 0; i < 60 * 300; i++) n += d.step(d.quality > 0.9 ? 25 : 16.7); assert.ok(n < 14, `kept flapping: ${n}`);
});

test('you start with two to four siblings, three on average and more from a better origin, the same for a given seed', () => {
  for (let t = 0; t < TIERS.length; t++) { let sum = 0, max = 0; const n = 20000; for (let i = 0; i < n; i++) { const k = siblings((i * 49999) | 0, t); sum += k; max = Math.max(max, k); assert.equal(k, siblings((i * 49999) | 0, t)); } assert.ok(Math.abs(sum / n - 3 - t / 2) < 0.03, `${t}: ${sum / n}`); assert.ok(max + 1 < SHOWER_MAX, 'room for a stray'); }
  const n = 20000, c = {}; let sum = 0; for (let i = 0; i < n; i++) { const k = siblings((i * 49999) | 0); c[k] = (c[k] || 0) + 1; sum += k; assert.equal(k, siblings((i * 49999) | 0)); }
  assert.deepEqual(Object.keys(c), ['2', '3', '4']); assert.ok(Math.abs(sum / n - 3) < 0.03); assert.ok(c[3] > c[2] && c[3] > c[4]);
});

test('packets survive being cut up and glued together', () => {
  const a = packet(0x30, new Array(300).fill(7)), b = packet(0xd0, []), all = new Uint8Array([...a, ...b, ...a]); let rest = new Uint8Array(0), out = [];
  for (let i = 0; i < all.length; i += 37) { const [p, r] = unpack(new Uint8Array([...rest, ...all.slice(i, i + 37)])); out.push(...p); rest = r; }
  assert.deepEqual(out.map(([h, p]) => [h, p.length]), [[0x30, 300], [0xd0, 0], [0x30, 300]]); assert.equal(rest.length, 0);
});

test('in a headset, holding still is holding straight, and a thumbstick beats a lean', () => {
  assert.equal(lean(0.01, 0), 0); assert.ok(lean(0.1, 0) > 0.4 && lean(-0.1, 0) < -0.4 && lean(0, 0.3) > 0.4); assert.equal(lean(1, 1), 1);
  assert.equal(lean(-1, 0, 1), 1); assert.ok(lean(0, 0, 0.1) === 0);
  assert.deepEqual(wrap((t) => t.length, 'one two three four', 9), ['one two', 'three', 'four']);
});
