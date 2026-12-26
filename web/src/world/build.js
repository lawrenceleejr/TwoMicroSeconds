// Tiny model kit: assemble primitives into one vertex-coloured geometry so
// every prop is a single draw call.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { ink, lin } from '../render/glsl.js';

const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
export class Kit {
  constructor() { this.P = []; this.N = []; this.C = []; this.U = []; }
  add(geo, color, { p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1], m = null } = {}) {
    const g = (geo.index ? geo.toNonIndexed() : geo.clone());
    m4.compose(new THREE.Vector3(...p), q.setFromEuler(e.set(...r)), Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s));
    if (m) m4.premultiply(m); g.applyMatrix4(m4);
    const c = lin(color), n = g.attributes.position.count;
    this.P.push(g.attributes.position.array); this.N.push(g.attributes.normal.array); this.U.push(g.attributes.uv ? g.attributes.uv.array : new Float32Array(n * 2));
    const a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); this.C.push(a); return this;
  }
  done() {
    const cat = (l) => { const n = l.reduce((x, a) => x + a.length, 0), o = new Float32Array(n); let i = 0; for (const a of l) { o.set(a, i); i += a.length; } return o; };
    const g = new THREE.BufferGeometry(), at = (a, k) => new THREE.BufferAttribute(cat(a), k);
    g.setAttribute('position', at(this.P, 3)); g.setAttribute('normal', at(this.N, 3)); g.setAttribute('color', at(this.C, 3)); g.setAttribute('uv', at(this.U, 2)); return g;
  }
}
export const box = (x = 1, y = 1, z = 1) => new THREE.BoxGeometry(x, y, z);
export const cyl = (a, b, h, n = 20, open = false) => new THREE.CylinderGeometry(a, b, h, n, 1, open);
export const ball = (r = 1, d = 3) => new THREE.IcosahedronGeometry(r, d);
export const torus = (R, r, a = 8, b = 40, arc = Math.PI * 2) => new THREE.TorusGeometry(R, r, a, b, arc);
/** Lumpy sphere: clouds, rocks. */
export function lump(r, d, amt, seed = 1, sharp = false) {
  let g = new THREE.IcosahedronGeometry(1, d); if (!sharp) { g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g); }
  const p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    const n = Math.sin(v.x * 3.1 + seed) * Math.sin(v.y * 3.7 + seed * 2.1) * Math.sin(v.z * 3.3 + seed * 0.7) + 0.5 * Math.sin(v.x * 7.3 + seed * 3) * Math.sin(v.y * 6.1 - seed) * Math.sin(v.z * 6.9 + seed);
    v.multiplyScalar(r * (1 + amt * n)); if (sharp) v.multiplyScalar(1 + amt * 0.5 * Math.round(2 * Math.sin(v.x * 9 + v.y * 5)));
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals(); if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(p.count * 2), 2)); return g;
}
const cache = new Map();
/** Build-once store for geometries and shared materials. */
export const once = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
export const painted = (o = {}) => ink({ vcolor: true, ...o });

/** Instanced mesh from a list of {p,r,s,c}. */
export function many(geo, mat, list) {
  const im = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D(), c = new THREE.Color();
  list.forEach((l, i) => {
    o.position.set(...l.p); o.rotation.set(...(l.r || [0, 0, 0])); Array.isArray(l.s) ? o.scale.set(...l.s) : o.scale.setScalar(l.s ?? 1);
    o.updateMatrix(); im.setMatrixAt(i, o.matrix); if (l.c) im.setColorAt(i, c.set(l.c));
  });
  im.frustumCulled = false; return im;
}
