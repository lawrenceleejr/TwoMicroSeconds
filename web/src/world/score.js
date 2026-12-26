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
    // Something to go around: it sits in your lane, the ions show the way past.
    zone: (k, len) => { const zx = x, nx = x + (x > 0 ? -10 : 10); lead(nx, 4); s += 8; put(k, s, zx, { len }); put('ions', s, nx, { n: Math.max(4, Math.round(len / (GAP * pace))), dx: 0, gap: GAP * pace }); s += len + 26 * pace; },
    cross: (k) => { const n = 9, side = r.sign(), gap = GAP * pace; put('ions', s, x, { n, dx: 0, gap, curve: 7 * side }); put(k, s + (n * gap) / 2, x, { side: -side }); s += n * gap + 16; },
    // As wide as half the sky. It comes in from the far side of the safe lane.
    wide: (k) => { const zx = x, side = x > 0 ? -1 : 1, nx = x + 12 * side; lead(nx, 5); s += 10; put('ions', s, nx, { n: 5, dx: 0, gap: GAP * pace }); s += 2.5 * GAP * pace; put(k, s, zx, { side }); s += 2.5 * GAP * pace + 34 * pace; },
    gate: (k) => { lead(step(11), 6); s += 16; put(k, s, x); s += 44 * pace; },
    rail: (k, len, o) => { const nx = step(6); lead(nx, 5); s += 14; put(k, s, nx, { len, ...o }); s += len + 22 * pace; },
    fall: (k, n) => { for (let i = 0; i < n; i++) { put(k, s, 0, { aim: i ? r.range(-7, 7) : r.range(-2, 2) }); s += 58 * pace; } s += 60 * pace; },
    star: () => { put('star', s, 0); s += 90 * pace; },
  };
  // Every one or two gifts, something in the way. `bad` is dealt like a deck.
  const layer = (end, must, more, bad) => {
    const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = r.int(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const first = new Set(), key = (p) => p[1] ?? p[0]; let deck = shuffle([...must]), i = 0, owe = 1 + r.int(2), foul = shuffle([...bad]), j = 0; deck = [...deck.filter((p) => !first.has(key(p)) && first.add(key(p))), ...deck.filter((p, q, a) => a.findIndex((o) => key(o) === key(p)) !== q)]; let stray = s >= S.GROUND ? Infinity : s + 900 * pace; // no one waits for you in the rock
    while (s < end) {
      if (s > stray) { put('sibling', s, clamp(x + r.sign() * r.range(5, 8), -14, 14)); s += 30 * pace; stray = s + r.range(1900, 2700) * pace; }
      if (owe-- <= 0 && (i >= deck.length || end - s > (deck.length - i) * 215 * pace)) { owe = 1 + r.int(2); const [fn, ...a] = foul[j++ % foul.length]; phrase[fn](...a); continue; }
      const [fn, ...a] = i < deck.length ? deck[i++] : r.pick(r() < 0.45 ? must.filter((p) => p[0] !== 'wide') : more); phrase[fn](...a);
    }
  };
  // thermosphere
  layer(S.MESO - 150, [['hit', 'satellite'], ['rail', 'aurora', 240], ['hit', 'satellite']], [['hit', 'satellite'], ['rail', 'aurora', 220]], [['dodge', 'junk'], ['cross', 'booster']]);
  s = Math.max(s, S.MESO);
  layer(S.STRATO - 160, [['rail', 'radio', 210], ['star'], ['hit', 'noctilucent', { after: 60 }], ['hit', 'jet']], [['hit', 'jet'], ['hit', 'noctilucent', { after: 60 }], ['star']], [['fall', 'meteor', 3], ['zone', 'dust', 110], ['cross', 'booster']]);
  s = Math.max(s, S.STRATO);
  layer(S.TROPO - 120, [['hit', 'balloon'], ['hit', 'ozone', { after: 44 }], ['hit', 'ozone', { after: 20 }], ['hit', 'balloon']], [['hit', 'balloon'], ['hit', 'ozone', { after: 26 }], ['hit', 'jet'], ['rail', 'aurora', 200]], [['zone', 'ash', 120], ['fall', 'meteor', 2], ['dodge', 'junk']]);
  s = Math.max(s, S.TROPO);
  layer(S.CLOUDS - 70, [['hit', 'birds'], ['hit', 'storm', { after: 50 }]], [['hit', 'birds'], ['hit', 'storm', { after: 50 }]], [['zone', 'hail', 90]]);
  s = S.CLOUDS + 70;
  layer(S.GROUND - 190, [['hit', 'birds'], ['wide', 'airplane'], ['hit', 'storm', { after: 50 }]], [['hit', 'birds'], ['hit', 'storm', { after: 50 }]], [['wide', 'airplane'], ['zone', 'ash', 110], ['zone', 'hail', 90]]);
  // Scenery: clouds you never touch, for parallax.
  for (let c = S.TROPO + 60; c < S.GROUND - 160; c += r.range(26, 62)) { const d = r.sign(), size = r.range(0.9, 2.6); out.push({ k: 'cloud', s: c, x: d * (24 + size * 11 + r() * 60), y: r.range(-22, 8), seed: r(), side: d, size }); }
  // underground
  const clear = (a, b) => (q) => q > a && q < b;
  s = S.GROUND + 55; x *= 0.4; lead(step(5), 5); put('tomb', s + 8, x); s = S.ICE + 40; lead(step(5), 6);
  s = S.ROCK - 60; lead(0, 4); s = S.CMS + 80; lead(step(5), 6);
  s = S.DEEP;
  layer(S.LZ - 330, [['hit', 'oil', { after: 50 }], ['rail', 'tunnel', 200], ['hit', 'tomb', { after: 50 }]], [['hit', 'oil', { after: 50 }], ['hit', 'tomb', { after: 50 }], ['rail', 'tunnel', 200]], [['dodge', 'ore'], ['gate', 'lead']]);
  s = S.LZ - 290; lead(0, 12);
  for (let c = S.ROCK + 330; c < S.LZ - 340; c += r.range(150, 260)) { const d = r.sign(); out.push({ k: 'fossil', s: c, x: d * r.range(15, 21), y: r.range(-3, 5), seed: r(), side: d, kind: r.int(2) }); }
  for (let c = S.GROUND + 26; c < S.LZ - 320; c += r.range(70, 130)) if (!clear(S.CMS - 60, S.CMS + 60)(c)) out.push({ k: 'sheet', s: c, x: 0, seed: r(), side: 1, color: c > S.ICE && c < S.ROCK ? '#6fd6ff' : c < 8600 ? '#ffb27a' : '#8b7dff' });
  return out.filter((e) => e.k === 'cloud' || Math.abs(e.s - S.CMS) > 48).sort((a, b) => a.s - b.s);
}
