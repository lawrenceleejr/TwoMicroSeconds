import test from 'node:test';
import assert from 'node:assert/strict';
import { Spring, damp, rng } from '../src/core/math.js';
import { Chain, Clock, Fall, SECONDS_PER_US, TAU_US, beta, chainPay, drawLifetime, fallRate, gammaOf, shownGamma, survival } from '../src/core/physics.js';
import { compose } from '../src/world/score.js';
import { Meta, TIERS, Tasks, TASKS } from '../src/core/meta.js';
import { S, altitudeKm, depthM, layerAt, railFrac } from '../src/core/atmos.js';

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

test('energy never slows your clock; it only shrinks the sky', () => {
  const slow = new Fall({ tier: 0, bonus: 0, u: 0.9 }), fast = new Fall({ tier: 6, bonus: 14, u: 0.9 });
  for (let i = 0; i < 600; i++) { slow.step(1 / 60); fast.step(1 / 60); }
  assert.equal(slow.age, fast.age);
  assert.ok(Math.abs(slow.age - 10 / SECONDS_PER_US) < 1e-9);
  assert.ok(fast.s > slow.s * 5 && fast.lab > slow.lab * 5);
});

test('a fresh muon is out of its depth, the last origin is not', () => {
  const timeTo = (tier, s) => {
    const f = new Fall({ tier, bonus: TIERS[tier].gamma, immortal: true }); let t = 0;
    while (f.s < s && t < 600) { f.step(1 / 60, depthM(f.s)); t += 1 / 60; } return t;
  };
  const p = (t) => Math.exp(-t / (TAU_US * SECONDS_PER_US));
  assert.ok(p(timeTo(0, S.GROUND)) < 0.05);
  assert.ok(p(timeTo(5, S.GROUND)) > 0.3);
  assert.ok(p(timeTo(6, S.LZ)) > 0.2);
});

test('the recorded lifetime is the drawn one, however the run ended', () => {
  const f = new Fall({ u: 0.5 }); f.step(1);
  assert.equal(f.sample()[0], f.life);
  while (f.alive) f.step(1 / 30);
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
  assert.equal(m.choose(1), 'deny'); m.earn(2);
  assert.equal(m.choose(2), 'deny'); assert.equal(m.choose(1), 'buy'); assert.equal(m.d.sparks, 0);
  assert.equal(m.choose(0), 'equip'); assert.equal(new Meta(store).d.owned, 1);
  assert.equal(m.view(6).name, '? ? ?'); m.d.discovered = true; assert.match(m.view(6).name, /Oh-My-God/);
  mem['two-microseconds-v2'] = '{"sparks":"x","tier":99,"owned":2,"lives":[1,null,"a"]}';
  const bad = new Meta(store); assert.equal(bad.d.sparks, 0); assert.equal(bad.d.tier, 2); assert.deepEqual(bad.d.lives, [1]);
  mem['two-microseconds-v2'] = '{nope'; assert.equal(new Meta(store).d.tier, 0);
  assert.equal(new Meta(null).d.tier, 0);
});

test('a perfect sheet is reachable', () => {
  let n = 0; const t = new Tasks(() => n++);
  for (const d of TASKS) { t.complete(d.id); t.complete(d.id); }
  assert.equal(n, TASKS.length); assert.ok(t.perfect);
});

test('chains grow, expire, pay out, and cap', () => {
  const c = new Chain();
  for (let i = 0; i < 30; i++) c.add();
  assert.equal(c.mult, 2); assert.ok(c.phased); assert.equal(c.step(1), 0);
  assert.equal(c.step(Chain.WINDOW), 30); assert.equal(c.n, 0); assert.equal(c.best, 30);
  assert.deepEqual([3, 7, 14, 24].map(chainPay), [0, 1, 2, 3]);
});

test('a score is reproducible, ordered, reachable, and holds everything the list asks for', () => {
  for (let seed = 1; seed < 60; seed++) {
    const pace = 1 + (seed % 10) / 11, a = compose(seed, pace); assert.deepEqual(a, compose(seed, pace));
    const has = new Set(a.map((e) => e.k)), late = new Set(a.filter((e) => e.s > S.GROUND).map((e) => e.k));
    for (const k of ['aurora', 'satellite', 'radio', 'star', 'noctilucent', 'balloon', 'ozone', 'birds', 'airplane', 'storm', 'tomb', 'oil', 'tunnel']) assert.ok(has.has(k), `seed ${seed} has no ${k}`);
    assert.ok(!late.has('sibling'), 'no strays in the rock');
    a.forEach((e, i) => { assert.ok(i === 0 || e.s >= a[i - 1].s); assert.ok(Number.isFinite(e.x) && e.s < S.LZ); if (!['cloud', 'fossil'].includes(e.k)) assert.ok(Math.abs(e.x) <= 15); });
  }
});

test('every muon in a shower keeps its own clock, and logging them is unbiased', () => {
  let sum = 0; const n = 20000; for (let i = 0; i < n; i++) sum += new Clock((i + 0.5) / n).life; assert.ok(Math.abs(sum / n - TAU_US) < 0.02);
  const c = new Clock(0.5); for (let i = 0; i < 60 * 60; i++) c.step(1 / 60, 3); assert.equal(c.alive, false); assert.equal(c.age, c.life); assert.ok(Math.abs(c.lab / c.life - 3) < 0.05);
});
