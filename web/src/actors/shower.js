// How you are born: a proton from space hits a molecule of air, the wreckage
// hits more air, and some of what's left turns into muons. Drawn the way a
// cloud chamber would show it, as tracks that grow and stay.
//
// It is laid out here falling down the page (-y). In the world the group lies
// along the fall (-z), so nothing ever turns: the camera watches from the side,
// where the fall reads as down, and then tilts to look along it.
import * as THREE from 'three';
import { COMMON, U, lin } from '../render/glsl.js';
import { ease, lerp, rng, sat, smooth } from '../core/math.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** Seconds: contact, the first muon, the turn into the chase, and play. */
export const BIRTH = { HIT: 1.95, FIRST: 3.2, EACH: 0.17, TURN: 4.35, END: 6.05, DRIFT: 5 };
const HIT = V(0, 15, 0), FROM = V(-21, 50, 8), R = 3.3, MAX = 420;
const PION = lin('#c3b0ff'), LIGHT = lin('#7f9dff'), GHOST = lin('#8f86b8'), PROTON = lin('#fff0cf'), GOLD = lin('#ffc06a'), KIN = lin('#aaa6d8');
// Where each muon starts: you in the middle, the others in the order of their seats.
const SPOTS = [[0, -10.5], [-4.6, -8], [4.8, -9], [-8.6, -10.5], [8.8, -11.5], [2.6, -5]];

const ball = () => new THREE.ShaderMaterial({ uniforms: U,
  vertexShader: `${COMMON} varying vec3 n,w,c; void main(){ c=instanceColor; n=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal); vec4 W=modelMatrix*instanceMatrix*vec4(position,1.); w=W.xyz; gl_Position=projectionMatrix*viewMatrix*W; }`,
  fragmentShader: `${COMMON} varying vec3 n,w,c; void main(){ vec3 N=normalize(n),v=normalize(cameraPosition-w); float l=dot(N,normalize(uSun+vec3(-.2,.8,.5)))*.5+.5, f=pow(1.-sat(dot(N,v)),2.5); gl_FragColor=vec4(c*mix(.45,1.05,smoothstep(.3,.7,l))+c*f*.7,1.); }` });
const shell = (color) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { ...U, c: { value: lin(color) }, k: { value: 1 } },
  vertexShader: 'varying vec3 n,w; void main(){ n=normalize(mat3(modelMatrix)*normal); vec4 W=modelMatrix*vec4(position,1.); w=W.xyz; gl_Position=projectionMatrix*viewMatrix*W; }',
  fragmentShader: 'uniform vec3 c; uniform float k; varying vec3 n,w; void main(){ float f=1.-abs(dot(normalize(n),normalize(cameraPosition-w))); float a=(.10+.95*pow(f,2.2))*k; gl_FragColor=vec4(c*a,a*.45); }' });

export class Shower {
  constructor() {
    const g = this.group = new THREE.Group(), S = new THREE.SphereGeometry(1, 40, 28); g.visible = false; g.rotation.x = Math.PI / 2; this.z0 = 0;
    this.proton = new THREE.Mesh(S, shell('#ffd98a')); this.atoms = [0, 1].map(() => new THREE.Mesh(S, shell('#9db8ff'))); for (const m of [this.proton, ...this.atoms]) { m.renderOrder = 4; g.add(m); }
    // Three quarks, and two nitrogen nuclei of seven balls each (really fourteen).
    this.balls = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 20, 14), ball(), 17); this.balls.frustumCulled = false; g.add(this.balls);
    for (let i = 0; i < 17; i++) this.balls.setColorAt(i, i < 3 ? lin(['#ffe9bd', '#ffc27a', '#ffd9a0'][i]) : lin(i % 2 ? '#dfe6ff' : '#8fa3e8'));
    const q = new THREE.InstancedBufferGeometry(), p = new THREE.PlaneGeometry(1, 1); q.index = p.index; q.setAttribute('position', p.attributes.position);
    this.at = ['iA', 'iB', 'iC', 'iD'].map((k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); q.setAttribute(k, a); return a; });
    this.u = { ...U, uT: { value: 0 }, uK: { value: 1 } };
    this.lines = new THREE.Mesh(q, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: this.u,
      // A: start, when. B: end, how long. C: colour, half width. D: dashes, how much stays lit.
      vertexShader: `attribute vec4 iA,iB,iC,iD; uniform float uT; varying vec2 v; varying vec3 c; varying float len,k,keep,dash,far;
        void main(){ k=clamp((uT-iA.w)/iB.w,0.,1.); vec4 a=modelViewMatrix*vec4(iA.xyz,1.), b=modelViewMatrix*vec4(mix(iA.xyz,iB.xyz,k),1.); vec2 d=b.xy/-b.z-a.xy/-a.z; d=length(d)>1e-6?normalize(d):vec2(0.,1.);
          float u=position.y+.5; vec4 m=mix(a,b,u); float w=max(iC.w,.0011*-m.z)*step(1e-4,k); m.xy+=vec2(d.y,-d.x)*position.x*2.*w; v=vec2(position.x*2.,u); c=iC.rgb; len=length(b.xyz-a.xyz); float age=max(0.,uT-iA.w-iB.w); keep=mix(iD.y,1.,exp(-age*2.2)); dash=iD.x; far=smoothstep(3.,14.,-m.z); gl_Position=projectionMatrix*m; }`,
      fragmentShader: `uniform float uK; varying vec2 v; varying vec3 c; varying float len,k,keep,dash,far;
        void main(){ float x=(1.-v.y)*len, a=exp(-v.x*v.x*3.2)*(1.-v.x*v.x), tip=k<1.?exp(-x*.9):0.; a*=mix(1.,step(.5,fract(v.y*len*.8)),dash)*uK*far; gl_FragColor=vec4((c*keep*1.15+vec3(1.,.97,.9)*tip*1.6)*a,a*.5*keep); }` }));
    this.lines.frustumCulled = false; this.lines.renderOrder = 3; g.add(this.lines);
    this.m = new THREE.Matrix4(); this.tags = []; this.born = [];
  }

  /** `n` muons, and everything else a seed decides. */
  begin(n, seed) {
    const r = rng(seed ^ 0x71c3a9), seg = []; this.t = 0; this.hit = false; this.n = n; this.group.visible = true; this.u.uK.value = 1;
    const put = (a, b, t, speed, c, w, dash = 0, stay = 0.4) => { const d = a.distanceTo(b) / speed; if (seg.length < MAX) seg.push([a, b, t, d, c, w, dash, stay]); return t + d; };
    const go = (a, th, l) => V(a.x + Math.sin(th) * l, a.y - Math.cos(th) * l, a.z + (r() - 0.5) * l * 0.7);
    put(FROM, HIT, BIRTH.HIT * 0.42, FROM.distanceTo(HIT) / (BIRTH.HIT * 0.58), PROTON, 0.2, 0, 0.5);
    // Light and electrons: each one splits into two, thinner every time.
    const light = (a, th, l, t, k) => { const b = go(a, th, l), e = put(a, b, t, 26, LIGHT, 0.06, 0, 0.3); if (k) { light(b, th - 0.1 - r() * 0.16, l * 0.72, e, k - 1); light(b, th + 0.1 + r() * 0.16, l * 0.72, e, k - 1); } };
    // Hadrons: fly, hit more air, break up into more of the same.
    const hadron = (a, th, l, t, k) => { const b = go(a, th, l), e = put(a, b, t, 23, PION, 0.07 + 0.045 * k, 0, 0.42); if (!k) return; const m = k > 1 ? 3 : 2; for (let i = 0; i < m; i++) hadron(b, th * 0.8 + (i - (m - 1) / 2) * 0.42 + (r() - 0.5) * 0.2, l * (0.55 + r() * 0.3), e, k - 1); if (r() < 0.75) light(b, th * 0.7 + (r() - 0.5) * 0.5, 3 + r() * 1.5, e, 2); };
    for (let i = 0; i < 7; i++) { const f = i / 3 - 1; hadron(HIT, f * 0.92 + (r() - 0.5) * 0.12, 7 + r() * 3.5 - Math.abs(f) * 1.5, BIRTH.HIT, 2); }
    light(HIT, -0.3, 6, BIRTH.HIT, 3); light(HIT, 0.36, 6, BIRTH.HIT, 3);
    // The pions that matter. Each breaks into a muon and a neutrino. You go last.
    this.born = Array.from({ length: n }, (_, i) => {
      const [x, y] = SPOTS[i], p = i ? V(x + (r() - 0.5) * 0.8, y + (r() - 0.5) * 1.6, (r() - 0.5) * 3) : V(x, y, 0), at = BIRTH.FIRST + BIRTH.EACH * (n - 1 - i), dir = p.clone().sub(HIT).normalize();
      put(HIT, p, BIRTH.HIT, HIT.distanceTo(p) / (at - BIRTH.HIT), PION, 0.2, 0, 0.75); const th = Math.atan2(dir.x, -dir.y) + (x < 0 ? -0.55 : 0.55); put(p, go(p, th, 24), at, 30, GHOST, 0.07, 1, 0.8);
      dir.x *= 0.3; dir.z *= 0.3; dir.normalize(); const run = (BIRTH.TURN - at) * BIRTH.DRIFT; put(p, p.clone().addScaledVector(dir, run), at, BIRTH.DRIFT, i ? KIN : GOLD, i ? 0.2 : 0.3, 0, 1);
      return { p, at, dir, out: false, line: seg.length - 1 };
    });
    const [A, B, C, D] = this.at; seg.forEach(([a, b, t, d, c, w, dash, stay], i) => { A.setXYZW(i, a.x, a.y, a.z, t); B.setXYZW(i, b.x, b.y, b.z, d); C.setXYZW(i, c.r, c.g, c.b, w); D.setXYZW(i, dash, stay, 0, 0); }); this.at.forEach((a) => { a.needsUpdate = true; }); this.lines.geometry.instanceCount = seg.length; this.count = seg.length;
    this.fly = Array.from({ length: 17 }, () => { const a = r() * 6.28; return V(Math.cos(a) * (7 + r() * 12), -4 - r() * 18 + (r() < 0.25 ? 26 : 0), (r() - 0.3) * 16); });
    this.tags = [{ text: 'proton', p: V(), on: false }, { text: 'air molecule', p: V(6.6, HIT.y - 0.6, 0), on: false }, { text: 'pions', p: V(9.5, 5.5, 0), on: false }, { text: 'you', cls: 'gold', p: V(), on: false }]; this.z0 = 0; this.group.position.set(0, 0, 0); this.z0 = -this.muon(0, BIRTH.TURN, V()).z; /* you are at the origin when the camera turns */ this.update(0, 0);
  }
  end() { this.group.visible = false; this.tags = []; }
  /** From the page to the world, as it was before anything scrolled. */
  world(v) { return v.set(v.x, -v.z, v.y + this.z0); }
  /** Where a muon is, `t` seconds in, while it drifts. */
  muon(i, t, out) { const b = this.born[i]; return this.world(out.copy(b.p).addScaledVector(b.dir, (t - b.at) * BIRTH.DRIFT)); }

  /** Keep a muon's track joined to it: one line, from the collision to you. */
  follow(i, at) { this.at[1].setXYZ(this.born[i].line, at.x, at.z - this.group.position.z, -at.y); this.at[1].needsUpdate = true; }

  update(t, shift) {
    if (!this.group.visible) return; this.t = t; this.u.uT.value = t; this.group.position.z = this.z0 + shift; this.group.updateMatrixWorld(); this.u.uK.value = 1 - 0.45 * smooth(BIRTH.TURN, BIRTH.TURN + 0.4, t) - 0.55 * smooth(BIRTH.END - 0.45, BIRTH.END, t); /* they stay up through the tilt: they show that you never turned */ this.#pose(t);
    const [p, a, q] = this.tags; p.p.copy(this.proton.position).add(V(4.4, 1.4, 0)); p.on = t > 0.9 && t < BIRTH.HIT - 0.12; a.on = t > 1.05 && t < BIRTH.HIT - 0.02; q.on = t > BIRTH.HIT + 0.45 && t < BIRTH.TURN - 0.25;
  }
  #pose(t) {
    const H = BIRTH.HIT, q = sat((t - H * 0.42) / (H * 0.58)), after = Math.max(0, t - H), P = this.proton, spin = 0.5 + t * 0.35, ax = V(Math.cos(spin) * 0.93, 0.36, Math.sin(spin) * 0.93).normalize(), m = this.m;
    P.position.lerpVectors(FROM, HIT, q); P.scale.setScalar(R * smooth(0, 0.12, q)); P.visible = q > 0 && t < H; this.head = P.position;
    this.atoms.forEach((a, j) => { const s = j ? 1 : -1; a.position.copy(HIT).addScaledVector(ax, s * 2.05); a.scale.setScalar(2.9 * smooth(0.5, 1.1, t) * (1 + ease.outCubic(sat(after / 0.35)) * 1.1)); a.material.uniforms.k.value = 1 - smooth(0, 0.35, after); a.visible = after < 0.35; });
    for (let i = 0; i < 17; i++) {
      let s, x, y, z;
      if (i < 3) { const w = t * 5 + i * 2.094; s = P.visible ? 1.25 * smooth(0, 0.12, q) : 0; x = P.position.x + Math.cos(w) * 1.4; y = P.position.y + Math.sin(w) * 1.4; z = P.position.z + Math.sin(w * 0.7 + i) * 0.7; }
      else { const j = i < 10 ? 0 : 1, k = (i - 3) % 7, w = k * 1.047 + t * 0.8 * (j ? 1 : -1), a = HIT.clone().addScaledVector(ax, (j ? 1 : -1) * 2.05), o = k === 6 ? 0 : 0.98, e = (1 - Math.exp(-after * 1.6)) / 1.6, f = this.fly?.[i]; s = 0.66 * smooth(0.5, 1.1, t) * (1 - smooth(0.5, 1.5, after)); x = a.x + Math.cos(w) * o + (f?.x || 0) * e; y = a.y + Math.sin(w) * o + (f?.y || 0) * e; z = a.z + (k % 2 ? 0.4 : -0.4) * (o ? 1 : 0) + (f?.z || 0) * e; }
      this.balls.setMatrixAt(i, m.makeScale(s, s, s).setPosition(x, y, z));
    }
    this.balls.instanceMatrix.needsUpdate = true;
  }
}
