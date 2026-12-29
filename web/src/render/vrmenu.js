// The menu in a headset: point at a line and pull the trigger, or walk down it
// with a thumbstick. It lists what can be done from here and nothing else.
import * as THREE from 'three';
import { AMBER, CREAM, LILAC, SANS, SERIF, YOU, put, wrap } from './card.js';
import { clamp } from '../core/math.js';

const W = 1024, H = 768, L = 172, R = 852, SL = 400, SR = 730; // the card, the column, and where sliders run
export class Menu {
  constructor(list, tick) { this.list = list; this.tick = tick; this.page = null; this.i = 0; }
  open(page = 'main') { this.page = page; this.get(); this.i = Math.max(0, page === 'read' ? 0 : page === 'main' ? 0 : this.now.rows.findIndex((r) => r.lit)); }
  close() { this.page = null; }
  get() { this.now = this.list(this.page); const n = this.now.rows.length, top = this.now.text ? 610 : this.now.sub ? 200 : 170; this.top = top; this.h = Math.min(74, (H - 86 - top) / n); this.i = clamp(this.i, 0, n - 1); return this.now; }
  /** Pointing at (x, y) on the card. */
  at(x, y) { const i = Math.floor((y - this.top) / this.h); if (x < L - 60 || x > R + 60 || i < 0 || i >= this.now.rows.length) return; this.#to(i); }
  step(d) { const n = this.now.rows.length; let i = this.i; do i = (i + d + n) % n; while (this.now.rows[i].off && i !== this.i); this.#to(i); }
  #to(i) { if (i === this.i || this.now.rows[i].off) return; this.i = i; this.tick(); }
  drag(x) { const r = this.now.rows[this.i]; if (r.slide !== undefined && x > SL - 40) r.set(Math.round(clamp((x - SL) / (SR - SL), 0, 1) * 20) / 20); }
  nudge(d) { const r = this.now.rows[this.i]; if (r.slide === undefined) return false; r.set(Math.round(clamp(r.slide + d, 0, 1) * 20) / 20); return true; }
  press() { const r = this.now.rows[this.i]; if (!r || r.off) return; if (r.slide !== undefined) r.set(r.slide > 0.95 ? 0 : Math.min(1, r.slide + 0.2)); else r.go(); }
  draw(card) {
    const { title, sub, text, rows, foot } = this.get();
    card.draw(`m${this.page}${this.i}${title}${sub}${foot}${rows.map((r) => [r.t, r.v, r.slide, r.off, r.lit])}`, (x) => {
      put(x, title, L, 118, SERIF(92, 380), CREAM); if (sub) put(x, sub, L, 166, SANS(26), LILAC);
      foot?.forEach((t, k) => put(x, t, L, H - 42 + k * 30, SANS(21), LILAC)); // for telling us what's wrong with the sound
      if (text) { let y = 190; x.font = SANS(31); for (const t of text) { for (const l of wrap((q) => x.measureText(q).width, t, R - L + 40)) { if (y < this.top - 20) put(x, l, L, y, SANS(31), CREAM); y += 44; } y += 18; } }
      rows.forEach((r, i) => {
        const y = this.top + (i + 0.5) * this.h + 11, on = i === this.i, c = on ? AMBER : r.off ? 'rgba(179,172,217,.55)' : r.lit ? YOU : CREAM; if (on) { x.beginPath(); x.arc(L - 34, y - 11, 7, 0, 7); x.fillStyle = AMBER; x.fill(); }
        put(x, r.t, L, y, SANS(34), c); if (r.v) put(x, r.v, R, y, SANS(26), on ? AMBER : LILAC, 'right');
        if (r.slide !== undefined) { const at = SL + r.slide * (SR - SL), line = (a, b, s, w) => { x.beginPath(); x.moveTo(a, y - 11); x.lineTo(b, y - 11); x.strokeStyle = s; x.lineWidth = w; x.stroke(); }; line(SL, SR, 'rgba(179,172,217,.5)', 2); line(SL, at, c, 4); x.beginPath(); x.arc(at, y - 11, 10, 0, 7); x.fillStyle = c; x.fill(); put(x, `${Math.round(r.slide * 100)}%`, R, y, SANS(26), on ? AMBER : LILAC, 'right'); }
      });
    });
  }
}

/** A thin line from your hand to what it's pointing at. */
export class Pointer {
  constructor(parent) {
    const mat = (o) => new THREE.MeshBasicMaterial({ color: new THREE.Color().setStyle(AMBER, THREE.LinearSRGBColorSpace), transparent: true, opacity: o, depthTest: false, depthWrite: false, toneMapped: false }); this.src = null; this.ray = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 1, 6, 1, true).translate(0, 0.5, 0).rotateX(-Math.PI / 2), mat(0.5)); this.dot = new THREE.Mesh(new THREE.CircleGeometry(0.06, 24), mat(1));
    for (const m of [this.ray, this.dot]) { m.renderOrder = 20; m.frustumCulled = false; m.visible = false; parent.add(m); } this.p = new THREE.Vector3(); this.d = new THREE.Vector3(); this.q = new THREE.Quaternion(); this.a = new THREE.Vector3(); this.b = new THREE.Vector3(); this.inv = new THREE.Matrix4();
  }
  use(src) { this.src = src; }
  hide() { this.ray.visible = this.dot.visible = false; return null; }
  /** Where on the card it lands, in the card's own pixels, or null. */
  aim(s, frame, ref, zero, scale, card) {
    const list = [...s.inputSources].filter((i) => i.targetRaySpace && i.targetRayMode !== 'gaze'), src = list.includes(this.src) ? this.src : list.find((i) => i.handedness === 'right') ?? list[0]; this.src = src ?? null; const pose = src && zero && frame.getPose(src.targetRaySpace, ref); if (!pose) return this.hide();
    const { position: o, orientation: r } = pose.transform, up = this.a.set(0, 1, 0); this.p.set(o.x, o.y, o.z).sub(zero.p).applyAxisAngle(up, -zero.yaw).multiplyScalar(scale); this.d.set(0, 0, -1).applyQuaternion(this.q.set(r.x, r.y, r.z, r.w)).applyAxisAngle(up, -zero.yaw);
    const m = card.m; m.updateMatrix(); this.inv.copy(m.matrix).invert(); const a = this.a.copy(this.p).applyMatrix4(this.inv), b = this.b.copy(this.p).add(this.d).applyMatrix4(this.inv).sub(a), k = -a.z / b.z, x = (a.x + b.x * k + 0.5) * W, y = (0.5 - (a.y + b.y * k) * W / H) * H, on = k > 0 && x > 0 && x < W && y > 0 && y < H, far = on ? k : 6;
    this.ray.visible = true; this.ray.position.copy(this.p); this.ray.quaternion.setFromUnitVectors(this.b.set(0, 0, -1), this.d); this.ray.scale.set(1, 1, far); this.dot.visible = on; if (on) { this.dot.position.copy(this.p).addScaledVector(this.d, k); this.dot.quaternion.copy(m.quaternion); } return on ? { x, y } : null;
  }
}
