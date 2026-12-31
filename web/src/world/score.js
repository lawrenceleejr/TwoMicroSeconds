// The score of a run: where everything in the sky is, written before you fall
// through it. Phrases, not dice: a string of ions leads your hand from one
// event to the next, bends around the thing that would hurt, and lands on
// something worth hitting. Pure data, so the shape of a run can be tested.
import { clamp, rng } from '../core/math.js';
import { S } from '../core/atmos.js';
import { AFTER, CELLS, LEADS, PICKUPS } from '../audio/song.js';
import { WALLS, wall } from './plan.js';

const GAP = 11; // a little under a sixteenth note at the speed you are born with
/** What the first runs are about: one thing each, and nothing that gets measured. */
const SCENES = {
  calm: [[['hit', 'elve']], []],
  ride: [[['rail', 'aurora', 240], ['rail', 'radio', 210], ['hit', 'elve']], []],
  dodge: [[['hit', 'elve'], ['hit', 'sprite']], [['fall', 'meteor', 3], ['dodge', 'junk'], ['cross', 'booster']]],
  crowd: [[['hit', 'sprite'], ['hit', 'noctilucent', { after: 44 }], ['rail', 'aurora', 220]], [['dodge', 'junk']]],
};
export function compose(seed, pace = 1, scene) {
  const r = rng(seed), out = [], G = GAP * pace; let s = 170, x = 0;
  const put = (k, at, px, o = {}) => out.push({ k, s: at, x: clamp(px, -15, 15), seed: r(), side: r.sign(), ...o });
  const step = (max = 8) => clamp(x + r.range(-max, max) - x * 0.25, -13, 13);
  // One line of melody runs through the whole fall: every run starts close to
  // where the last one stopped, inside two octaves of the scale.
  let mel = 2, met = 0; const books = [[], [], []], heard = [];
  const place = (shape) => { const lo = Math.min(...shape), hi = Math.max(...shape), at = clamp(mel + r.pick([-1, 1, 1, 2]) - shape[0], -lo, 10 - hi), out = shape.map((q) => q + at); mel = out.at(-1); return out; };
  const figure = (n) => { const [cell, by] = r.pick(CELLS), up = mel < 3 ? 1 : mel > 7 ? -1 : r.sign(), q = Array.from({ length: n }, (_, i) => up * (cell[i % cell.length] + by * Math.floor(i / cell.length))), lo = Math.min(...q), hi = Math.max(...q); return place(hi - lo > 10 ? q.map((v) => Math.round((v * 10) / (hi - lo))) : q); };
  /** The next run-up, dealt from the book for this far down; none comes round
   *  again until its book is used up. Some come upside down. */
  const pickup = () => { const k = met < 3 ? 0 : met < 9 ? 1 : r() < 0.7 ? 2 : 1; met++; if (books[k].length < 5) { const b = PICKUPS[k].flatMap(([at, q]) => [{ at, q }, { at, q: q.map((v) => -v) }]); while (b.length) books[k].unshift(b.splice(r.int(b.length), 1)[0]); } const id = (u) => u.at + '|' + u.q; let j = books[k].length - 1; while (j > 0 && heard.includes(id(books[k][j]))) j--; const [{ at, q }] = books[k].splice(j, 1); heard.push(id({ at, q })); if (heard.length > 6) heard.shift(); return { at, tune: place(q) }; };
  /** Something that has to happen on a beat, `before` sixteenths from here. All
   *  that belongs to it carries `ph`, and `plan.js` decides which beat. `grid`
   *  is where it may land: on any beat, on the 1 or the 3, or only on the 1. */
  const beat = (k, before, grid = 4) => { s += before * G; return { s, off: 0, beat: null, k, grid, big: grid === 16, a: 0, z: 0, len: 0, wall: (WALLS.find(([w]) => w > s) ?? [S.END, 0])[0] - 45 }; };
  /** Dots at the given sixteenths around it. */
  const dots = (ph, at, px, o = {}) => { ph.a = Math.min(ph.a, at[0]); ph.z = Math.max(ph.z, at.at(-1)); if (at[0] < 0 && at.some((q) => q % 2)) ph.trip = at.includes(-16 / 3); put('ions', ph.s + at[0] * G, px, { n: at.length, dx: 0, gap: G, at, ph, tune: o.tune ?? figure(at.length), ...o }); };
  const lead = (k, nx, grid) => { const at = r.pick(LEADS), ph = beat(k, -at[0], grid); dots(ph, at, x, { dx: nx - x }); x = nx; return ph; };
  /** Into a detector, or the ground: those stay where they are. */
  const into = (w, at) => { const [q, by] = WALLS[w]; at = at.filter((b) => q - by + b * G > s); if (!at.length) return; const ph = wall(w); dots(ph, at, x, { dx: -x }); x = 0; };
  const thud = (k, nx, o, after) => { const u = pickup(), ph = beat(k, -u.at[0], 16); dots(ph, u.at, x, { dx: nx - x, tune: u.tune, pick: true }); x = nx; put(k, s, x, { ...o, ph, cue: true }); s += after * pace; };
  const phrase = {
    /** The one that matters: a tune in dots, and a thud on the 1. */
    hit: (k, o) => thud(k, step(), o, o?.after ?? 34),
    gate: (k) => thud(k, step(11), {}, 44),
    dodge: (k) => { const side = r.sign(), ph = beat(k, 4); dots(ph, [-4, -2, 0, 2, 4], x, { curve: 6.4 * side }); put(k, s, x, { ph }); const x2 = x - side * r.range(5, 9); if (r() < 0.5 && Math.abs(x2) < 15) put(k, s + 4 * G, x2, { ph, b: 4 }); s += 6 * G; },
    // Something to go around: it sits in your lane, the dots show the way past.
    zone: (k, len) => { const zx = x, nx = x + (x > 0 ? -10 : 10), ph = lead(k, nx); ph.len = len; put(k, s, zx, { len, ph }); dots(ph, r.pick(AFTER), nx); s += Math.max(len, 8 * G) + 26 * pace; },
    cross: (k) => { const side = r.sign(), ph = beat(k, 4); dots(ph, [-4, -2, 0, 2, 4], x, { curve: 7 * side }); put(k, s, x, { side: -side, ph }); s += 6 * G; },
    // As wide as half the sky. It comes in from the far side of the safe lane.
    wide: (k) => { const zx = x, side = x > 0 ? -1 : 1, nx = x + 12 * side, ph = beat(k, 8); dots(ph, [-8, -6, -4], x, { dx: nx - x }); dots(ph, [-2, 0, 2], nx); put(k, s, zx, { side, ph }); x = nx; s += 2.5 * G + 34 * pace; },
    rail: (k, len, o) => { const ph = lead(k, step(6), 8); ph.len = len; put(k, s, x, { len, ph, ...o }); s += len + 26 * pace; },
    fall: (k, n) => { for (let i = 0; i < n; i++) { const ph = beat(k, 5); put(k, s, 0, { aim: i ? r.range(-7, 7) : r.range(-2, 2), ph }); } s += 60 * pace; },
  };
  // Every one or two gifts, something in the way. `bad` is dealt like a deck.
  const layer = (end, must, more, bad) => {
    const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = r.int(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const first = new Set(), key = (p) => p[1] ?? p[0]; let deck = shuffle([...must]), i = 0, owe = 1, foul = shuffle([...bad]), j = 0; deck = [...deck.filter((p) => !first.has(key(p)) && first.add(key(p))), ...deck.filter((p, q, a) => a.findIndex((o) => key(o) === key(p)) !== q)]; let stray = s >= S.GROUND ? Infinity : s + 900 * pace; // no one waits for you in the rock
    const room = (p) => (p[0] === 'rail' ? p[2] + 130 * pace : 215 * pace); // about what each will take
    const bare = () => !j && end - s < 520 * pace; // never a layer with nothing in the way
    while (s < end || i < first.size && s < end + 150) { // everything that must be here gets its turn
      if (s > S.CLOUDS - 110 && s < S.CLOUDS + 10) s = S.CLOUDS + 10; // all white for a moment: nothing to hit in there
      if (s > stray) { const ph = beat('sibling', 2); put('sibling', s, clamp(x + r.sign() * r.range(5, 8), -14, 14), { ph }); s += 30 * pace; stray = s + r.range(1900, 2700) * pace; }
      if (bare() || owe-- <= 0 && (i >= deck.length || end - s > deck.slice(i).reduce((n, p) => n + room(p), 0))) { owe = 1 + r.int(2); const [fn, ...a] = foul[j++ % foul.length]; phrase[fn](...a); continue; }
      const [fn, ...a] = i < deck.length ? deck[i++] : r.pick(r() < 0.45 ? must.filter((p) => p[0] !== 'wide') : more); phrase[fn](...a);
    }
  };
  // The rule: electricity, light and empty space push you; matter costs you.
  // Balloons and birds are the exceptions, for company.
  if (SCENES[scene]) { const [good, bad] = SCENES[scene], end = S.STRATO - 160, big = [...good]; let i = 0; while (s < end) { const [fn, ...a] = bad.length && i % 3 === 2 ? bad[(i / 3 | 0) % bad.length] : big[(i - (bad.length ? i / 3 | 0 : 0)) % big.length]; phrase[fn](...a); i++; } }
  // thermosphere
  else {
  layer(S.MESO - 150, [['hit', 'elve'], ['rail', 'aurora', 240], ['hit', 'elve']], [['hit', 'elve'], ['rail', 'aurora', 220]], [['dodge', 'satellite'], ['dodge', 'junk'], ['cross', 'booster']]);
  s = Math.max(s, S.MESO);
  layer(S.STRATO - 160, [['rail', 'radio', 210], ['hit', 'sprite'], ['hit', 'noctilucent', { after: 44 }], ['hit', 'sprite']], [['hit', 'sprite'], ['hit', 'sprite'], ['rail', 'radio', 210], ['hit', 'noctilucent', { after: 44 }]], [['fall', 'meteor', 2], ['zone', 'dust', 110], ['cross', 'booster'], ['dodge', 'satellite']]);
  }
  s = Math.max(s, S.STRATO);
  layer(S.TROPO - 120, [['hit', 'balloon'], ['hit', 'jet', { after: 44 }], ['hit', 'jet'], ['hit', 'jet', { after: 20 }]], [['hit', 'jet'], ['hit', 'jet', { after: 26 }], ['rail', 'radio', 210]], [['zone', 'ash', 120], ['fall', 'meteor', 2], ['dodge', 'junk']]);
  s = Math.max(s, S.TROPO);
  // All the weather is one layer: at the fastest there's only just room for one of each.
  const storm = ['hit', 'storm', { after: 50 }];
  layer(S.GROUND - 190, [storm, ['hit', 'birds'], ['wide', 'airplane'], ['rail', 'field', 220], ['hit', 'birds'], storm], [storm, storm, ['hit', 'birds']], [['zone', 'hail', 90], ['wide', 'airplane'], ['zone', 'ash', 110], ['zone', 'hail', 90]]);
  into(0, [-12, -8, -4]);
  // Scenery: things you never touch, for parallax and for company.
  for (let c = S.MESO + r.range(120, 420); c < S.STRATO - 260; c += r.range(520, 900)) out.push({ k: 'star', s: c, x: 0, seed: r(), side: r.sign() });
  for (let c = S.STRATO + 80; c < S.TROPO - 60; c += r.range(90, 190)) { const d = r.sign(); out.push({ k: 'ozone', s: c, x: d * r.range(27, 46), y: r.range(-12, 9), seed: r(), side: d }); }
  for (let c = S.TROPO + 60; c < S.GROUND - 160; c += r.range(26, 62)) { const d = r.sign(), size = r.range(0.9, 2.6); out.push({ k: 'cloud', s: c, x: d * (24 + size * 11 + r() * 60), y: r.range(-22, 8), seed: r(), side: d, size }); }
  // underground
  const clear = (a, b) => (q) => q > a && q < b, CAVE = ['hit', 'cave', { after: 50 }], TUNNEL = ['rail', 'tunnel', 200];
  s = S.GROUND + 55; phrase.hit('tomb'); s = Math.max(s, S.ROCK + 20);
  layer(S.CMS - 340, [CAVE, TUNNEL], [CAVE, CAVE], [['dodge', 'ore'], ['dodge', 'oil']]); into(1, [-12, -8, -6, -4]);
  s = S.CMS + 80; layer(S.ICE - 200, [CAVE], [CAVE], [['gate', 'lead'], ['dodge', 'ore']]); s = Math.max(s, S.ICE + 40);
  layer(S.ICECUBE - 340, [['rail', 'radio', 210], CAVE], [CAVE, ['rail', 'radio', 210]], [['zone', 'dust', 110]]); into(2, [-12, -10, -8, -4]);
  s = S.ICECUBE + 80; lead('ions', step(5)); s = Math.max(s, S.DEEP + 20);
  layer(S.LZ - 330, [CAVE, TUNNEL, CAVE], [CAVE, CAVE, TUNNEL], [['dodge', 'ore'], ['gate', 'lead'], ['dodge', 'oil']]);
  into(3, [-16, -12, -8, -6, -4]);
  for (let c = S.ROCK + 100; c < S.LZ - 340; c += r.range(150, 260)) { const d = r.sign(); if (!clear(S.ICE - 40, S.DEEP + 40)(c) && !clear(S.CMS - 120, S.CMS + 120)(c)) out.push({ k: 'fossil', s: c, x: d * r.range(15, 21), y: r.range(-3, 5), seed: r(), side: d, kind: r.int(2) }); }
  for (let c = S.GROUND + 26; c < S.LZ - 320; c += r.range(70, 130)) if (!clear(S.CMS - 60, S.CMS + 60)(c)) out.push({ k: 'sheet', s: c, x: 0, seed: r(), side: 1, color: c > S.ICE && c < S.DEEP ? '#6fd6ff' : c < S.ICE ? '#ffb27a' : '#8b7dff' });
  return out.filter((e) => e.k === 'cloud' || Math.abs(e.s - S.CMS) > 48 && Math.abs(e.s - S.ICECUBE) > 30).sort((a, b) => a.s - b.s);
}
