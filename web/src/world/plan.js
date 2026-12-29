// When things reach you. The score says where they are; how long that takes is
// up to your speed, so the count is kept here instead: four beats to a bar, big
// hits on the 1, and everything else on a beat of its own. No drawing and no
// clock in here, so whole runs can be tested.
import { STEP } from '../audio/song.js';
import { S } from '../core/atmos.js';
import { clamp } from '../core/math.js';

export const BAR = 16, BEAT = 4; // in sixteenths, like every time in this file
const LOCK = 34, ROOM = 4; // closer than this it stays put; and a beat to breathe after anything
const up = (v, n) => Math.ceil(v / n - 1e-6) * n, near = (v, n) => Math.round(v / n) * n, mod = (v, n) => ((v % n) + n) % n;

/** What can't be moved, and how far ahead of it you are when it counts. */
export const WALLS = [[S.GROUND, 60], [S.CMS, 8], [S.ICECUBE, 7], [S.LZ, 3]];
export const wall = (w) => ({ s: WALLS[w][0] - WALLS[w][1], off: 0, beat: null, k: 'wall', grid: BAR, big: true, a: 0, z: 0, len: 0, fix: true, wall: Infinity });

export class Plan {
  /** `list` is a score; `wanted` says which kinds a task is counting on. */
  constructor(list, wanted = () => false) {
    this.all = [...new Set(list.filter((e) => e.ph).map((e) => e.ph))]; this.wanted = wanted; this.i = 0; this.end = -Infinity; this.dropped = 0;
    WALLS.forEach((_, i) => { const w = wall(i); if (!this.all.some((p) => p.fix && p.s === w.s)) this.all.push(w); }); this.all.sort((a, b) => a.s - b.s);
    this.all.forEach((p) => { p.from = -Infinity; p.off = 0; p.beat = null; });
  }
  /** The count moved under us: anything still ahead has to find its beat again. */
  reset() { for (const p of this.all) if (!p.past && !p.done) p.beat = null; }
  /** Where one thing in the score is right now. */
  at(e) { const p = e.ph; return p ? p.s + p.off + (e.at ? e.at[0] * p.gap : (e.d ?? 0) + (e.b ?? 0) * p.gap) : e.s; }
  /** How hard to lean on the film so that what can't be moved, the ground and
   *  the detectors, is also reached on a 1. */
  flow(g) {
    const q = this.all.find((p) => p.fix && p.s > g.s); if (!q || g.slow || !g.playing) return 1; const v = (g.fall.rate / g.fall.flow) * STEP, n = (q.s - g.s) / v; if (n > 44) return 1; if (n < 1) return g.fall.flow;
    const ok = (b, k = 1.4) => b - g.pulse > 0.5 && n / (b - g.pulse) > 1 / k && n / (b - g.pulse) < k; if (q.beat === null || !ok(q.beat)) { const t = g.pulse + n, one = [near(t, BAR), up(t, BAR), up(t, BAR) - BAR]; q.beat = one.find((b) => ok(b, 1.25)) ?? one.find((b) => ok(b)) ?? [near(t, BEAT), up(t, BEAT)].find((b) => ok(b)) ?? null; } return q.beat === null ? 1 : n / (q.beat - g.pulse);
  }
  update(dt, g) {
    if (g.slow || !g.playing) { for (let i = this.i; i < this.all.length && this.all[i].s < g.s + 1500; i++) { const p = this.all[i]; if (p.past) p.done = true; else if (!p.done) p.beat = null; } return; }
    const v = g.fall.rate * STEP, far = Math.max(40, 1000 / v), A = this.all; while (this.i < A.length && A[this.i].done) this.i++;
    let end = this.end, again = false;
    for (let i = this.i; i < A.length; i++) {
      const p = A[i], next = [1, 2, 3].map((k) => A[i + k]).find((q) => q && !q.done && q.k !== 'sibling'); if (p.done) continue; const n = (p.s - g.s) / v; if (n > far && p.beat === null) break; if (!p.past && n + p.off / v < -1) { p.done = true; continue; } // jumped over
      p.gap = v; const left = p.beat === null ? 0 : p.beat - g.pulse; if (!p.fix && p.beat !== null && !p.past && left > LOCK && Math.abs(n - left) > (p.big || p.grid > BEAT ? 17 : 14)) again = true;
      if (!p.fix && !p.past && p.up && left > 1.5) { const k = (n + p.off / v) / left; if (k < 0.45 || k > (p.mate ? 2.6 : 1.55)) { p.beat = null; p.mate = false; } } // your speed changed so much that it can't make it
      if (!p.fix && !p.past && !p.mate && p.k !== 'sibling' && p.beat !== null && p.beat < end + 2) p.beat = null; // what comes before it has moved
      if (p.big && !p.fix && !p.past && p.beat !== null && left > 5 && mod(p.beat, BAR) && next?.beat !== p.beat + BEAT) p.beat = null; // nothing on the 1 after it any more
      if (!p.fix && !p.past && (p.beat === null || (again && left > LOCK))) this.#place(p, next, n, end, v, g); if (p.done) continue;
      if (p.fix && p.beat === null) end = Math.max(end, near(g.pulse + n, BAR)); else if (p.k !== 'sibling') { p.from = end; end = Math.max(end, p.beat + this.#tail(p, v)); }
      this.#move(p, dt, v, g); if (p.done) this.end = Math.max(this.end, end);
    }
  }
  #tail(p, v) { return Math.max(p.z, p.len / v); }
  /** Find a beat for something: the one it would reach anyway, if that's free. */
  #place(p, q, n, end, v, g) {
    if (p.mate && p.beat !== null && p.beat - end === BEAT) return; p.mate = false; if (p.up) n += p.off / v; // second of a pair: it has its 1
    if (p.k === 'sibling') { p.beat = Math.max(near(g.pulse + n, 2), up(g.pulse + 1, 2)); if (!this.#fits(p, p.beat, v, g)) p.done = p.drop = true; return; } // off to one side, so it's in nobody's way
    const t = g.pulse + n, e = Math.max(end + ROOM, g.pulse + (p.up ? Math.max(n * 0.66, 1) : Math.min(n, 6))), m = q && !q.fix && !q.past ? (q.s - g.s) / v - n : 99; let c;
    if (p.big) {
      c = Math.max(near(t, BAR), up(e, BAR));
      // Two big ones close together: a hit on the 4, straight into the 1.
      if (q?.big && m < 11 && !p.trip) { const one = Math.max(near(t + m / 2 + 2, BAR), up(e + BEAT, BAR)); if (this.#fits(q, one, v, g) && one - t < BAR) { p.beat = one - BEAT; q.beat = one; q.mate = true; return; } }
    } else { c = null; let best = Infinity; for (let b = Math.max(up(e, p.grid), near(t, p.grid) - 2 * p.grid), k = 0; k < 6; k++, b += p.grid) { const on = mod(b, BAR), cost = Math.abs(b - t) + (p.grid === BEAT && !on ? 6 : 0) + (p.z && on === 12 ? 3 : 0); if (cost < best) { best = cost; c = b; } } }
    while (!this.#fits(p, c, v, g) && c - (p.big ? BAR : BEAT) >= e) c -= p.big ? BAR : BEAT;
    if (!p.up && (!this.#fits(p, c, v, g) || (c - t > (p.big || p.grid > BEAT ? 14 : 11) && !this.wanted(p.k)))) { p.done = p.drop = true; this.dropped++; return; } p.beat = c;
  }
  /** Is it still on this side of the next thing that can't be moved? */
  #fits(p, c, v, g) { return g.s + v * (c - g.pulse) + p.len < p.wall; }
  /** Keep it exactly that many beats away, whatever your speed does. */
  #move(p, dt, v, g) {
    if (p.beat === null) return; const left = p.beat - g.pulse; if (!p.past && p.s + p.off <= g.s) p.past = true; if (p.past) { if (left < -Math.max(p.z, 4) - 8) p.done = true; } if (p.fix) return;
    const want = g.s + v * left - p.s; if (!p.up) { p.off = want; return; } const most = g.fall.rate * (p.mate ? 1.7 : 1) * dt; p.off += p.past ? (want - p.off) * (1 - Math.exp(-9 * dt)) : clamp((want - p.off) * Math.min(1, dt / (Math.max(left + Math.max(p.a, p.from - p.beat) - 2, 0.35) * STEP)), -most, most);
  }
}
