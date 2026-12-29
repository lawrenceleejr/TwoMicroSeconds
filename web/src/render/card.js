// What you read in a headset: words on cards, hung in the sky by the degree.
import * as THREE from 'three';
import { DEG } from '../core/math.js';

export const FAR = 10; // how far away the words are, in units
export const CREAM = '#efe7d6', LILAC = '#b3acd9', AMBER = '#ffb03a', YOU = '#ffc06a', TEAL = '#45dcbd', RED = '#ff6a5c', INK = '#171226';
export const SERIF = (px, w = 440) => `italic ${w} ${px}px Fraun, Georgia, serif`, SANS = (px) => `400 ${Math.round(px * 1.16)}px Figtree, sans-serif`;

const PPD = 36; // dots to a degree: what the display can show, and a bit

/** Text on a card, redrawn only when it changes. Sizes are degrees of view. */
export class Card {
  constructor(parent, { w = 512, h = 128, deg = 12, order = 10 } = {}) {
    this.c = document.createElement('canvas'); this.w = w; this.h = h; const k = this.k = Math.max(1, PPD * deg / w); this.c.width = Math.round(w * k); this.c.height = Math.round(h * k); this.x = this.c.getContext('2d'); this.tex = new THREE.CanvasTexture(this.c); this.tex.generateMipmaps = false; this.tex.minFilter = THREE.LinearFilter;
    this.m = new THREE.Mesh(new THREE.PlaneGeometry(1, h / w), new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthTest: false, depthWrite: false, premultipliedAlpha: true, toneMapped: false })); this.m.renderOrder = order; this.m.frustumCulled = false; this.m.visible = false; this.deg = deg; this.key = null; this.o = 0; parent.add(this.m);
  }
  /** Hang it `az` degrees right and `el` up, facing the seat. */
  at(az, el, far = FAR) { const a = az * DEG, e = el * DEG; this.m.position.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)).multiplyScalar(far); this.m.quaternion.setFromEuler(new THREE.Euler(e, -a, 0, 'YXZ')); this.m.scale.setScalar(2 * far * Math.tan(this.deg * DEG / 2)); return this; }
  draw(key, f) { if (this.key === key) return this; this.key = key; const { x, c } = this; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height); x.scale(this.k, this.k); x.textBaseline = 'alphabetic'; x.shadowColor = 'rgba(18,10,34,1)'; x.shadowBlur = 12 * this.k; if (key) f(x, this.w, this.h); this.tex.needsUpdate = true; return this; }
  show(o) { this.o = o; this.m.material.opacity = o; this.m.visible = o > 0.01 && !!this.key; return this; }
  free() { this.m.removeFromParent(); this.m.geometry.dispose(); this.m.material.dispose(); this.tex.dispose(); }
}
export const put = (x, t, px, py, font, color, align = 'left') => { x.font = font; x.fillStyle = color; x.textAlign = align; x.fillText(t, px, py); return x.measureText(t).width; };
/** Break text to fit, and give back the lines. */
export function wrap(measure, t, w) { const out = []; let l = ''; for (const s of t.split(/\s+/).filter(Boolean)) { const n = l ? `${l} ${s}` : s; if (l && measure(n) > w) { out.push(l); l = s; } else l = n; } if (l) out.push(l); return out; }
