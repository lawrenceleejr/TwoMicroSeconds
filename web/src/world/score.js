// The score of a run: where everything in the sky is, written before you fall
// through it. Phrases, not dice: a string of ions leads your hand from one
// event to the next, bends around the thing that would hurt, and lands on
// something worth hitting. Pure data, so the shape of a run can be tested.
import { clamp, rng } from '../core/math.js';
import { S } from '../core/atmos.js';

const GAP = 13;
export function compose(seed, pace = 1) {
  const r = rng(seed), out = []; let s = 170, x = 0;
  const put = (k, at, px, o = {}) => out.push({ k, s: at, x: clamp(px, -15, 15), seed: r(), side: r.sign(), ...o });
  const step = (max = 8) => clamp(x + r.range(-max, max) - x * 0.25, -13, 13);
  /** Ions from here to a new lane, ending just short of what comes next. */
  const lead = (nx, n = 5 + r.int(4)) => { put('ions', s, x, { n, dx: nx - x, gap: GAP * pace }); s += n * GAP * pace; x = nx; };
  const phrase = {
    hit: (k, o) => { if (r() < 0.7) lead(step()); else { s += 62 * pace; x = step(); } s += 10; put(k, s, x, o); s += (o?.after ?? 34) * pace; },
    dodge: (k) => { const n = 9, side = r.sign(), gap = GAP * pace; put('ions', s, x, { n, dx: 0, gap, curve: 6.4 * side }); put(k, s + (n * gap) / 2, x); if (r() < 0.45) put(k, s + (n * gap) / 2 + 6, x - side * r.range(5, 9)); s += n * gap + 16; },
    rail: (k, len, o) => { const nx = step(6); lead(nx, 5); s += 14; put(k, s, nx, { len, ...o }); s += len + 22 * pace; },
    fall: (k, n) => { for (let i = 0; i < n; i++) { put(k, s, 0, { aim: i ? r.range(-7, 7) : r.range(-2, 2) }); s += 58 * pace; } s += 60 * pace; },
    star: () => { put('star', s, 0); s += 90 * pace; },
  };
  const layer = (end, must, more) => {
    const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = r.int(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    let deck = shuffle([...must]), i = 0, stray = s >= S.GROUND ? Infinity : s + 900 * pace; // no one waits for you in the rock
    while (s < end) {
      if (s > stray) { put('sibling', s, clamp(x + r.sign() * r.range(5, 8), -14, 14)); s += 30 * pace; stray = s + r.range(1900, 2700) * pace; }
      const [fn, ...a] = i < deck.length ? deck[i++] : (r() < 0.45 ? r.pick(must) : r.pick(more)); phrase[fn](...a);
    }
  };
  // thermosphere
  layer(S.MESO - 150, [['hit', 'satellite'], ['rail', 'aurora', 260], ['hit', 'satellite'], ['dodge', 'junk']], [['hit', 'satellite'], ['dodge', 'junk'], ['rail', 'aurora', 220]]);
  s = Math.max(s, S.MESO);
  layer(S.STRATO - 160, [['rail', 'radio', 210], ['star'], ['hit', 'noctilucent', { after: 60 }], ['fall', 'meteor', 3], ['hit', 'sprite']], [['hit', 'sprite'], ['fall', 'meteor', 3], ['hit', 'noctilucent', { after: 60 }], ['star'], ['dodge', 'junk']]);
  s = Math.max(s, S.STRATO);
  layer(S.TROPO - 120, [['hit', 'balloon'], ['hit', 'ozone', { after: 44 }], ['hit', 'ozone', { after: 20 }], ['dodge', 'junk'], ['hit', 'balloon']], [['hit', 'balloon'], ['hit', 'ozone', { after: 26 }], ['fall', 'meteor', 2], ['hit', 'sprite'], ['rail', 'aurora', 200]]);
  s = Math.max(s, S.TROPO);
  layer(S.CLOUDS - 70, [['hit', 'birds'], ['hit', 'storm', { after: 50 }]], [['hit', 'birds'], ['hit', 'storm', { after: 50 }]]);
  s = S.CLOUDS + 70;
  layer(S.GROUND - 190, [['hit', 'airplane', { after: 60 }], ['hit', 'birds'], ['hit', 'storm', { after: 50 }]], [['hit', 'birds'], ['hit', 'airplane', { after: 60 }], ['hit', 'storm', { after: 50 }], ['dodge', 'junk']]);
  // Scenery: clouds you never touch, for parallax.
  for (let c = S.TROPO + 60; c < S.GROUND - 160; c += r.range(26, 62)) { const d = r.sign(), size = r.range(0.9, 2.6); out.push({ k: 'cloud', s: c, x: d * (24 + size * 11 + r() * 60), y: r.range(-22, 8), seed: r(), side: d, size }); }
  // underground
  const clear = (a, b) => (q) => q > a && q < b;
  s = S.GROUND + 55; x *= 0.4; lead(step(5), 5); put('tomb', s + 8, x); s = S.ICE + 40; lead(step(5), 6);
  s = S.ROCK - 60; lead(0, 4); s = S.CMS + 80; lead(step(5), 6);
  s = S.DEEP;
  layer(S.LZ - 330, [['hit', 'oil', { after: 50 }], ['rail', 'tunnel', 200], ['dodge', 'ore'], ['hit', 'tomb', { after: 50 }]], [['dodge', 'ore'], ['dodge', 'ore'], ['hit', 'oil', { after: 50 }], ['hit', 'tomb', { after: 50 }], ['rail', 'tunnel', 200]]);
  s = S.LZ - 290; lead(0, 12);
  for (let c = S.ROCK + 330; c < S.LZ - 340; c += r.range(150, 260)) { const d = r.sign(); out.push({ k: 'fossil', s: c, x: d * r.range(15, 21), y: r.range(-3, 5), seed: r(), side: d, kind: r.int(2) }); }
  for (let c = S.GROUND + 26; c < S.LZ - 320; c += r.range(70, 130)) if (!clear(S.CMS - 60, S.CMS + 60)(c)) out.push({ k: 'sheet', s: c, x: 0, seed: r(), side: 1, color: c > S.ICE && c < S.ROCK ? '#6fd6ff' : c < 8600 ? '#ff7a55' : '#8b7dff' });
  return out.filter((e) => e.k === 'cloud' || Math.abs(e.s - S.CMS) > 48).sort((a, b) => a.s - b.s);
}
