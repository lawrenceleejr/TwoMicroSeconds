// Streams the score in ahead of you and strikes it behind you.
import * as THREE from 'three';
import * as P from './props.js';
import { CMS, IceCube, LZ, Land, Rocks } from './detectors.js';
import { compose } from './score.js';
import { S } from '../core/atmos.js';
import { rng } from '../core/math.js';
import { STEP } from '../audio/song.js';
import { BAR, Plan } from './plan.js';

const CAST = { ions: P.Ions, sibling: P.Sibling, satellite: P.Satellite, elve: P.Elve, cave: P.Cave, aurora: P.Aurora, junk: P.Junk, radio: P.Radio, star: P.ShootingStar, noctilucent: P.Noctilucent, sprite: P.Sprite, jet: P.Jet, field: P.Field, booster: P.Booster, dust: P.Dust, ash: P.Ash, hail: P.Hail, lead: P.Lead, meteor: P.Meteor, balloon: P.Balloon, ozone: P.Ozone, cloud: P.Cloud, storm: P.Storm, birds: P.Birds, airplane: P.Airplane, tomb: P.Tomb, oil: P.Oil, tunnel: P.Tunnel, ore: P.Ore, fossil: P.Fossil, sheet: P.Sheet };
const SOON = { meteor: 8.4 }; // these come to you, this many sixteenths before they count
const AHEAD = { sheet: 230, fossil: 260, ore: 300, lead: 300, tomb: 300, oil: 300, cave: 300, tunnel: 260, cloud: 900, star: 160, ozone: 420 };

export class World {
  constructor() {
    this.root = new THREE.Group(); this.live = []; this.list = []; this.i = 0; this.r = rng(1);
    this.land = new Land(); this.rocks = new Rocks(); this.dets = [new IceCube(S.ICECUBE), new CMS(S.CMS), new LZ(S.LZ)];
    this.root.add(this.land.root, this.rocks.mesh, ...this.dets.map((d) => d.root));
  }
  load(seed, pace, g, scene) { this.clear(g); this.list = compose(seed, pace, scene); this.plan = new Plan(this.list, (k) => !g.duel && !!g.tasks?.list.some((t) => (t.id === 'rain' ? 'storm' : t.id) === k)); this.r = rng(seed + 1); this.i = 0; }
  clear(g) { this.live.forEach((t) => this.#drop(t, g)); this.live = []; this.list = []; this.plan = null; this.i = 0; this.land.hit.value = -1; this.dets.forEach((d) => { d.on = -1; }); }
  #drop(t, g) { t.root.removeFromParent(); t.root.traverse((o) => o.isInstancedMesh && o.dispose()); t.free(g); }
  spawn(spec, g) { const t = new CAST[spec.k](spec, g); t.kind = spec.k; this.live.push(t); this.root.add(t.root); return t; }
  warm(g, draw) {
    const seen = new Set(), all = []; for (const e of compose(3)) { if (seen.has(e.k)) continue; seen.add(e.k); const t = new CAST[e.k]({ ...e, x: 0, aim: 0 }, g); t.root.position.set(0, 0, -70); this.root.add(t.root); all.push(t); }
    const hid = [this.land.root, this.rocks.mesh, ...this.dets.map((d) => d.root)]; hid.forEach((o) => { o.visible = true; o.position.z = -120; }); draw(); hid.forEach((o) => { o.visible = false; o.position.z = 0; });
    all.forEach((t) => { t.root.removeFromParent(); t.mark?.removeFromParent(); t.tags.forEach((q) => q.m.removeFromParent()); }); this.kept = all; // held on purpose: keeps their programs alive
  }
  /** Seconds until the next thud on a 1, if you hit it. The music waits on it. */
  cue(g) { let best = null; for (const t of this.live) { const b = t.spec.cue && !t.used ? t.spec.ph?.beat : null; if (b == null || b % BAR) continue; const q = (b - g.pulse) * STEP; if (q > -0.035 && (best === null || q < best)) best = q; } return best; }
  /** Are you about to hit something big, this very moment? */
  due(g) { return this.live.some((t) => t.spec.cue && !t.used && t.spec.ph?.beat != null && Math.abs(t.spec.ph.beat - g.pulse) < 1.5 && Math.abs(t.x - g.lead.pos.x) < t.r + 0.55); }
  update(dt, g) {
    this.plan?.update(dt, g); const at = (q) => (this.plan ? this.plan.at(q) : q.s), near = (q) => { const p = q.ph; if (p?.done && !p.past) q.up = true; if (q.up || p && p.beat === null) return false; return SOON[q.k] ? p.beat - g.pulse < SOON[q.k] : at(q) - (AHEAD[q.k] ?? 700 * (1.5 - 0.5 * g.thin.rest)) < g.s; };
    // At most a couple a frame, so nothing arrives with a hitch.
    for (let n = 0; n < 3 && this.i < this.list.length; ) {
      // The list is sorted by position but each kind has its own lead time.
      const e = this.list.find((q, j) => j >= this.i && near(q)); if (!e) break; e.up = true; n++;
      while (this.i < this.list.length && this.list[this.i].up) this.i++;
      if (at(e) < g.s - 5 && !SOON[e.k]) continue; if (e.ph) e.ph.up = true;
      if (e.k === 'meteor') e.x = g.lead.pos.x + g.vx * 0.5 + e.aim;
      this.spawn(e, g);
    }
    for (const t of this.live) { const { ph, d = 0, b = 0, cue } = t.spec; if (ph && ph.beat !== null && !t.knock && !t.used) t.follow(ph, d + b * ph.gap + (cue ? t.r * 0.8 : 0)); t.update(dt, g); }
    this.live = this.live.filter((t) => { const gone = t.end || t.s + t.len < g.s - 45 || t.s > g.s + 1500; if (gone) this.#drop(t, g); return !gone; });
    this.land.update(dt, g); this.rocks.update(g.s); this.dets.forEach((d) => d.update(dt, g));
  }
  meet(s, g) { if (s === S.GROUND) { this.land.hit.value = 0; this.land.hx.value = g.lead.pos.x; } else this.dets.find((d) => d.s === s)?.fire(g); }
}
