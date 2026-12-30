// The camera department. Shots are small functions that say where a camera
// would like to be; the director owns the only real camera, blends between
// live shots on authored curves, and layers operator motion on top.
import * as THREE from 'three';
import { BIRTH } from '../actors/shower.js';
import { Spring, clamp, damp, ease, lerp, noise1, sat, smooth, DEG, TAU } from '../core/math.js';

const pose = () => ({ p: new THREE.Vector3(), t: new THREE.Vector3(), fov: 50, roll: 0, dof: 0, focus: 10, up: new THREE.Vector3(0, 1, 0) });
const mix = (o, a, b, k) => {
  o.p.lerpVectors(a.p, b.p, k); o.t.lerpVectors(a.t, b.t, k); o.up.lerpVectors(a.up, b.up, k).normalize();
  for (const f of ['fov', 'roll', 'dof', 'focus']) o[f] = lerp(a[f], b[f], k); return o;
};
const copy = (o, a) => mix(o, a, a, 0);

export class Director {
  constructor(cam) {
    this.cam = cam; this.shots = {}; this.now = null; this.from = pose(); this.cur = pose(); this.out = pose();
    this.k = 1; this.dur = 1; this.curve = ease.inOut; this.trauma = 0; this.calm = false; this.t = 0; this.arc = 0;
    this.kickFov = new Spring(0, 1.7, 0.55); this.kickZ = new Spring(0, 2.2, 0.5); this.kickRoll = new Spring(0, 1.8, 0.42);
  }
  add(name, fn) { this.shots[name] = { fn, pose: pose(), t: 0 }; return this; }
  /** Cut (dur 0) or move to a shot. `arc` lifts the path off the straight line. */
  to(name, dur = 0, curve = ease.inOut, arc = 0) {
    if (this.now === this.shots[name]) return;
    copy(this.from, this.out); this.now = this.shots[name]; this.now.t = 0; this.name = name;
    this.dur = dur; this.k = dur > 0 ? 0 : 1; this.curve = curve; this.arc = arc;
  }
  shake(a) { this.trauma = Math.min(1, this.trauma + a * (this.calm ? 0.25 : 1)); }
  punch(fov = 0, z = 0, roll = 0) { const c = this.calm ? 0.35 : 1; this.kickFov.kick(fov * c); this.kickZ.kick(z * c); this.kickRoll.kick(roll * c); }
  /** Speeding up: the same, at half strength. What slows you should hit harder. (Shake shows as its square.) */
  lift(fov = 0, z = 0, roll = 0, shake = 0) { this.punch(fov / 2, z / 2, roll / 2); if (shake) this.shake(shake * Math.SQRT1_2); }

  update(dt, ctx, aspect) {
    this.t += dt; const S = this.now; S.t += dt; S.fn(S.pose, ctx, S.t, dt);
    if (this.k < 1) this.k = Math.min(1, this.k + dt / this.dur);
    const e = this.curve(this.k), o = mix(this.out, this.from, S.pose, e);
    if (this.arc && this.k < 1) o.p.y += Math.sin(Math.PI * e) * this.arc;
    this.trauma = Math.max(0, this.trauma - dt * 1.5);
    this.kickFov.step(dt, 0); this.kickZ.step(dt, 0); this.kickRoll.step(dt, 0);
    const c = this.cam, t = this.t, sh = this.trauma ** 2, hand = this.calm ? 0.25 : 1;
    c.position.copy(o.p); c.position.z += this.kickZ.x;
    c.position.x += noise1(t * 0.42, 1) * 0.10 * hand; c.position.y += noise1(t * 0.35, 2) * 0.09 * hand;
    c.up.copy(o.up); c.lookAt(o.t);
    c.rotateX((noise1(t * 0.5, 3) * 0.0045 * hand) + noise1(t * 21, 4) * 0.032 * sh);
    c.rotateY((noise1(t * 0.46, 5) * 0.0045 * hand) + noise1(t * 23, 6) * 0.032 * sh);
    c.rotateZ(o.roll + this.kickRoll.x + noise1(t * 0.3, 7) * 0.006 * hand + noise1(t * 19, 8) * 0.05 * sh);
    // fov is authored for 16:9; on a phone hold the width instead of the height.
    let f = clamp(o.fov + this.kickFov.x, 12, 108);
    if (aspect < 1.25) f = clamp(2 * Math.atan(Math.tan(f * 0.5 * DEG) * lerp(1.42, 1, sat((aspect - 0.45) / 0.8))) / DEG, 12, 104);
    if (Math.abs(c.fov - f) > 0.001 || c.aspect !== aspect) { c.fov = f; c.aspect = aspect; c.updateProjectionMatrix(); }
    c.updateMatrixWorld(); return o;
  }
}

/** The shot list. `g` is the game: muon position m, steer, speed fraction. */
export function shotList(d) {
  const foll = { x: 0, bank: 0, lead: 0, h: 0, surf: 0 };
  d.reset = () => Object.assign(foll, { x: 0, bank: 0, lead: 0, h: 0, surf: 0 });

  d.add('title', (o, g, t) => {
    const a = 0.34 + Math.sin(t * 0.11) * 0.16, r = 5.1 + Math.sin(t * 0.17) * 0.3, tall = g.aspect < 1;
    o.p.set(Math.sin(a) * r, 0.35 + Math.sin(t * 0.13) * 0.25, Math.cos(a) * r);
    o.t.set(tall ? -0.25 : -2.15, tall ? -1.95 : 0.5, -1.2); o.fov = 42; o.roll = -0.055 + Math.sin(t * 0.09) * 0.02; o.dof = 0.45; o.focus = r;
  });
  // One long tilt. Pull back and look level, so the fall runs down the picture;
  // follow it down; then keep tilting until you are looking along it, from
  // behind. phi is the angle above the fall: a quarter turn is side-on.
  d.add('birth', (o, g) => {
    const t = g.t, far = lerp(74, 45, smooth(0, BIRTH.FIRST + 0.3, t)) * lerp(1, 0.84, sat(g.aspect - 0.5)), a = smooth(0, 1.9, t), b = smooth(BIRTH.HIT, BIRTH.FIRST + 0.3, t), k = sat((t - BIRTH.HIT - 0.1) / 1), c = smooth(BIRTH.TURN, BIRTH.END, t), END = -0.0765;
    const phi = lerp(a * (Math.PI / 2 - 0.70 * smooth(0.9, BIRTH.FIRST - 0.3, t)), END, c), dist = lerp(lerp(6, far, a), 9.4, c), y = lerp(lerp(0.5, 0, a), 2.28, c), 
      // Let them run on ahead for a moment, then go with them at their speed.
      go = BIRTH.DRIFT * (k ** 3 - k ** 4 / 2 + Math.max(0, Math.min(t, BIRTH.TURN) - BIRTH.HIT - 1.1)), z = lerp(lerp(-1, g.shape.z0 + 8 - go, a), 0, c), sin = Math.sin(phi), cos = Math.cos(phi);
    // It goes round the shower while it grows, so you see all sides of it, then comes in behind you.
    const w = lerp(0.75, -0.75, smooth(0.5, BIRTH.TURN + 0.5, t)) * a * (1 - c), sw = Math.sin(w), cw = Math.cos(w), at = (r, h) => [r * sw, y - r * cw, z + h];
    o.p.set(...at(sin * dist, cos * dist)); o.t.set(...at(-sin * 18, -cos * 18)); o.up.set(-cos * sw, cos * cw, sin); g.shape.u.uD.value = dist; g.side = z + 45 * (1 - c); g.along = k * (1 - c); o.fov = lerp(lerp(50, 58, b), 55, c); o.roll = lerp(-0.05, 0.03, smooth(0, BIRTH.TURN, t)) * a * (1 - c); o.focus = 70; o.dof = 0;
  });
  d.add('chase', (o, g, t, dt) => {
    const m = g.lead.pos, sp = g.speedF, un = g.under;
    foll.x = damp(foll.x, m.x * 0.90, 5.5, dt); foll.bank = damp(foll.bank, -g.vx * 0.0058, 4.2, dt); foll.lead = damp(foll.lead, g.vx * 0.10, 2.6, dt);
    foll.surf = damp(foll.surf, g.surfing ? 1 : 0, 3, dt);
    const back = lerp(9.4, 11.6, sp) - foll.surf * 2.2 - un * 0.8, up = lerp(3.0, 2.5, sp) - foll.surf * 1.0 - un * 0.3;
    o.p.set(foll.x, m.y * 0.6 + up, back); o.t.set(foll.x * 0.86 + m.x * 0.10 + foll.lead, m.y * 0.4 + lerp(0.9, 0.75, sp) + foll.surf * 0.4 - un * 0.3, -18);
    o.fov = lerp(55, 68, sp ** 1.3); o.roll = foll.bank * (1 + foll.surf * 0.6); o.dof = 0; o.focus = back;
  });
  // The detector shot: time stops, the camera doesn't. It swings round to the
  // face, hangs there, then completes the circle as the world lets go, so it
  // arrives back in the chase already moving.
  const ch = pose();
  d.add('orbit', (o, g, t, dt) => {
    d.shots.chase.fn(ch, g, t, dt);
    const m = g.lead.pos, k = ease.sine(sat(t / g.orbitT)), b = ease.sine(sat((t - g.orbitT) / g.orbitBack)), lift = Math.sin(k * Math.PI * 0.9);
    const a = g.orbitDir * lerp(lerp(0.02, Math.PI * 0.86, k), TAU, b), far = Math.hypot(ch.p.x - m.x, ch.p.z - m.z), r = lerp(lerp(8.4, 5.4, Math.sin(k * Math.PI)), far, b);
    o.p.set(m.x + Math.sin(a) * r, lerp(m.y + lerp(2.6, -0.5, lift) + 0.5, ch.p.y, b), m.z + Math.cos(a) * r); o.t.set(m.x, m.y + 0.35, m.z + lerp(-3, 0, sat(k * 3))).lerp(ch.t, smooth(0.62, 1, b));
    o.fov = lerp(lerp(62, 50, k), ch.fov, b); o.roll = g.orbitDir * (-0.16 * Math.sin(k * Math.PI) * (1 - b) + 0.16 * Math.sin(b * Math.PI)); o.dof = 0.14 * (1 - b); o.focus = r;
  });
  // Stopped in the rock: come round to its face and wait with it.
  d.add('rest', (o, g, t) => {
    const m = g.graveX, k = ease.outCubic(sat(t / 2.6)); o.p.set(m.x + lerp(0.6, 1.2, k), m.y + lerp(2.2, 1.6, k), lerp(8.6, 5.6, k)); o.t.set(m.x, m.y + 0.2, lerp(-4, 0, k)); o.fov = lerp(56, 44, k); o.roll = 0; o.dof = 0.3 * k; o.focus = lerp(8.8, 5.8, k);
  });
  // Decay: hold where it happened. Drift, don't cut.
  d.add('decay', (o, g, t) => {
    const m = g.graveX, k = ease.outCubic(sat(t / 3.4));
    o.p.set(m.x + lerp(1.2, 4.2, k), m.y + lerp(1.6, 2.6, k), lerp(5.6, 10.5, k)); o.t.set(m.x, m.y + 0.2, lerp(0, -4, k)); o.fov = lerp(44, 50, k); o.roll = 0.05 * k; o.dof = 0.35; o.focus = lerp(5.8, 11, k);
  });
  // The finale: leave the muon in the xenon and rise.
  d.add('rise', (o, g, t) => {
    const k = ease.inOut(sat(t / 7)), s = g.rise;
    o.p.set(Math.sin(t * 0.12) * 1.4 * k, lerp(1.4, 3, k), lerp(8, 13, k)); o.t.set(0, lerp(0, 9.5, s), -18); o.fov = lerp(52, 62, k); o.roll = Math.sin(t * 0.1) * 0.03; o.dof = 0.08; o.focus = 14;
  });
  return d;
}
