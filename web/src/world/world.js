// Streams the score in ahead of you and strikes it behind you.
import * as THREE from 'three';
import * as P from './props.js';
import { CMS, IceCube, LZ, Land, Rocks } from './detectors.js';
import { compose } from './score.js';
import { S } from '../core/atmos.js';
import { clamp, damp, rng } from '../core/math.js';
import { STEP } from '../audio/song.js';

const CAST = { ions: P.Ions, sibling: P.Sibling, satellite: P.Satellite, wind: P.Gust, cave: P.Cave, aurora: P.Aurora, junk: P.Junk, radio: P.Radio, star: P.ShootingStar, noctilucent: P.Noctilucent, jet: P.Jet, booster: P.Booster, dust: P.Dust, ash: P.Ash, hail: P.Hail, lead: P.Lead, meteor: P.Meteor, balloon: P.Balloon, ozone: P.Ozone, cloud: P.Cloud, storm: P.Storm, birds: P.Birds, airplane: P.Airplane, tomb: P.Tomb, oil: P.Oil, tunnel: P.Tunnel, ore: P.Ore, fossil: P.Fossil, sheet: P.Sheet };
const AHEAD = { star: 0, meteor: 0, sheet: 230, fossil: 260, ore: 300, lead: 300, tomb: 300, oil: 300, cave: 300, tunnel: 260, cloud: 900 };

export class World {
  constructor() {
    this.root = new THREE.Group(); this.live = []; this.list = []; this.i = 0; this.r = rng(1);
    this.land = new Land(); this.rocks = new Rocks(); this.dets = [new IceCube(S.ICECUBE), new CMS(S.CMS), new LZ(S.LZ)];
    this.root.add(this.land.root, this.rocks.mesh, ...this.dets.map((d) => d.root));
  }
  load(seed, pace, g, scene) { this.clear(g); this.list = compose(seed, pace, scene); this.r = rng(seed + 1); this.i = 0; }
  clear(g) { this.live.forEach((t) => this.#drop(t, g)); this.live = []; this.list = []; this.i = 0; this.land.hit.value = -1; this.dets.forEach((d) => { d.on = -1; }); }
  #drop(t, g) { t.root.removeFromParent(); t.root.traverse((o) => o.isInstancedMesh && o.dispose()); t.free(g); }
  spawn(spec, g) { const t = new CAST[spec.k](spec, g); t.kind = spec.k; this.live.push(t); this.root.add(t.root); return t; }
  warm(g, draw) {
    const seen = new Set(), all = []; for (const e of compose(3)) { if (seen.has(e.k)) continue; seen.add(e.k); const t = new CAST[e.k]({ ...e, x: 0, aim: 0 }, g); t.root.position.set(0, 0, -70); this.root.add(t.root); all.push(t); }
    const hid = [this.land.root, this.rocks.mesh, ...this.dets.map((d) => d.root)]; hid.forEach((o) => { o.visible = true; o.position.z = -120; }); draw(); hid.forEach((o) => { o.visible = false; o.position.z = 0; });
    all.forEach((t) => { t.root.removeFromParent(); t.mark?.removeFromParent(); t.tags.forEach((q) => q.m.removeFromParent()); }); this.kept = all; // held on purpose: keeps their programs alive
  }
  /** Hold a phrase to the beat: pick the beat nearest to where it was written,
   *  then keep it exactly that many seconds away whatever your speed does. */
  #hold(ph, dt, g) {
    if (ph.done || ph.now === g.time) return; ph.now = g.time; const v = g.fall.rate * STEP, far = (ph.s - g.s) / v; ph.gap = damp(ph.gap ?? v, v, 5, dt);
    if (g.slow || !g.playing) { ph.done = ph.past; ph.beat = null; return; } if (!ph.past && ph.s + ph.off <= g.s) ph.past = true;
    if (ph.past) { if (ph.beat == null || g.pulse > ph.beat + 24) { ph.done = true; return; } ph.off = damp(ph.off, g.s + v * (ph.beat - g.pulse) - ph.s, 9, dt); return; } if (far > 22) return;
    if (ph.beat == null || Math.abs(g.pulse + far - ph.beat) > 3.2) ph.beat = Math.round((g.pulse + far) / 4) * 4; if (ph.beat < g.pulse + 0.2 && ph.off === 0) ph.beat += 4;
    const want = g.s + v * (ph.beat - g.pulse) - ph.s, most = g.fall.rate * 0.4 * dt; ph.off += clamp((want - ph.off) * (1 - Math.exp(-9 * dt)), -most, most);
  }
  /** Seconds until the next thud, if you hit it. The music waits on it. */
  cue(g) { let best = null; for (const t of this.live) { const ph = t.spec.ph; if (!t.spec.cue || t.used || ph?.beat == null) continue; const q = (ph.beat - g.pulse) * STEP; if (q > -0.035 && (best === null || q < best)) best = q; } return best; }
  update(dt, g) {
    // At most a couple a frame, so nothing arrives with a hitch.
    for (let n = 0; n < 3 && this.i < this.list.length; ) {
      // The list is sorted by position but each kind has its own lead time.
      const e = this.list.find((q, j) => j >= this.i && !q.up && q.s - (AHEAD[q.k] ?? 700 * (1.5 - 0.5 * g.thin.rest)) < g.s); if (!e) break; e.up = true; n++;
      while (this.i < this.list.length && this.list[this.i].up) this.i++;
      if (e.s < g.s - 5 && AHEAD[e.k] !== 0) continue;
      if (e.k === 'meteor') e.x = g.lead.pos.x + g.vx * 0.5 + e.aim; if (e.k === 'star') e.x = g.lead.pos.x;
      this.spawn(e, g);
    }
    for (const t of this.live) { const { ph, d = 0, cue } = t.spec; if (ph) { this.#hold(ph, dt, g); if (!t.knock && !t.used) t.follow(ph, d + (cue ? t.r * 0.8 : 0)); } t.update(dt, g); }
    this.live = this.live.filter((t) => { const gone = t.end || t.s + t.len < g.s - 45 || t.s > g.s + 1500; if (gone) this.#drop(t, g); return !gone; });
    this.land.update(dt, g); this.rocks.update(g.s); this.dets.forEach((d) => d.update(dt, g));
  }
  /** What the lasso would catch right now. */
  target(g) {
    let best = null, bd = 1e9; const reach = 24 + g.fall.rate * 0.95;
    for (const t of this.live) {
      if (!t.constructor.zappable || t.used) continue; const z = t.s - g.s, dx = Math.abs(t.x - g.lead.pos.x);
      if (z < -2 || z > reach || dx > 15) continue; const d = z + dx * 3; if (d < bd) { bd = d; best = t; }
    } return best;
  }
  meet(s, g) { if (s === S.GROUND) { this.land.hit.value = 0; this.land.hx.value = g.lead.pos.x; } else this.dets.find((d) => d.s === s)?.fire(g); }
}
