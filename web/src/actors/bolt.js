// Lightning you hold in your hand: a jagged ribbon that re-strikes a few times
// between two moving points, then lets go.
import * as THREE from 'three';
import { light, lin } from '../render/glsl.js';

export class Bolts {
  constructor(n = 5) {
    this.group = new THREE.Group(); this.b = []; this.i = 0;
    for (let i = 0; i < n; i++) {
      const g = new THREE.BufferGeometry(), N = 22, ix = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 6), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N * 6), 3));
      const uv = []; for (let k = 0; k < N; k++) { uv.push(k / (N - 1), 0, k / (N - 1), 1); if (k < N - 1) ix.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2); } g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
      const m = new THREE.Mesh(g, light({ uniforms: { c: { value: lin('#b9a8ff') } }, fdecl: 'uniform vec3 c;', fragment: 'float y=abs(vUv.y*2.-1.); a=exp(-y*y*50.)*3.4+exp(-y*y*7.)*.7; col=mix(c,vec3(1.),exp(-y*y*50.));' })); m.frustumCulled = false; m.visible = false; m.renderOrder = 6; this.group.add(m); this.b.push({ m, t: 0, N });
    }
  }
  /** a and b are functions returning Vector3, so the ends stay attached. */
  strike(a, b, { life = 0.2, width = 0.5, jag = 1, color = '#b9a8ff' } = {}) { const o = this.b[this.i = (this.i + 1) % this.b.length]; Object.assign(o, { a, b, t: life, max: life, width, jag, re: 0 }); o.m.material.uniforms.c.value.set(color); }
  update(dt, cam) {
    const v = new THREE.Vector3(), d = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Vector3();
    for (const o of this.b) {
      o.t -= dt; o.m.visible = o.t > 0; if (o.t <= 0) continue; o.re -= dt; if (o.re <= 0) { o.re = 0.035; o.j = Array.from({ length: o.N }, () => [Math.random() - 0.5, Math.random() - 0.5]); }
      const A = o.a(), B = o.b(), L = d.subVectors(B, A).length(), p = o.m.geometry.attributes.position; s.crossVectors(d, c.subVectors(cam.position, A)).normalize();
      for (let k = 0; k < o.N; k++) { const t = k / (o.N - 1), q = Math.sin(t * Math.PI) ** 0.6 * Math.min(4, 0.6 + L * 0.06) * o.jag; v.lerpVectors(A, B, t); v.x += o.j[k][0] * q; v.y += o.j[k][1] * q; const w = o.width * (1 - 0.5 * t); p.setXYZ(k * 2, v.x + s.x * w, v.y + s.y * w, v.z + s.z * w); p.setXYZ(k * 2 + 1, v.x - s.x * w, v.y - s.y * w, v.z - s.z * w); }
      p.needsUpdate = true; o.m.material.uniforms.uA.value = (o.t / o.max) ** 0.7;
    }
  }
}
