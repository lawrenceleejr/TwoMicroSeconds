// How you are born: a proton from space hits a molecule of air, the wreckage
// hits more air, and some of what's left turns into muons. Drawn the way a
// cloud chamber would show it, as tracks that grow and stay.
//
// It is laid out here falling down the page (-y). In the world the group lies
// along the fall (-z), so nothing ever turns: the camera watches from the side,
// where the fall reads as down, and then tilts to look along it. Each muon is on
// one straight line from the collision to its seat beside you, and never slows.
import * as THREE from 'three';
import { COMMON, U, lin } from '../render/glsl.js';
import { ease, lerp, rng, sat, smooth } from '../core/math.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** Seconds: contact, the first muon, the turn into the chase, and play. DRIFT is
 *  how fast everything goes, from the proton to the muons. */
export const BIRTH = { HIT: 1.95, FIRST: 2.9, EACH: 0.09, TURN: 3.9, END: 5.4, DRIFT: 36 };
const HIT = V(0, 15, 0), FROM = V(-21, 50, 8), R = 3.3, MAX = 720;
const PION = lin('#c3b0ff'), LIGHT = lin('#7f9dff'), GHOST = lin('#8f86b8'), PROTON = lin('#fff0cf'), GOLD = lin('#ffc06a'), KIN = lin('#aaa6d8');
// How far behind you each muon starts, in the order of their seats.
const BACK = [0, 6, 10, 15, 3, 18, 12, 8, 21];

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
    this.u = { ...U, uT: { value: 0 }, uK: { value: 1 }, uD: { value: 60 } };
    this.lines = new THREE.Mesh(q, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: this.u,
      // A: start, when. B: end, how long. C: colour, half width. D: dashes, how much stays lit.
      vertexShader: `attribute vec4 iA,iB,iC,iD; uniform float uT,uD; varying vec2 v; varying vec3 c; varying float len,k,keep,dash,far;
        void main(){ k=clamp((uT-iA.w)/iB.w,0.,1.); vec4 a=modelViewMatrix*vec4(iA.xyz,1.), b=modelViewMatrix*vec4(mix(iA.xyz,iB.xyz,k),1.); vec2 d=b.xy/-b.z-a.xy/-a.z; d=length(d)>1e-6?normalize(d):vec2(0.,1.);
          float u=position.y+.5; vec4 m=mix(a,b,u); float w=max(iC.w*mix(2.3,.7,smoothstep(-15.,13.,-m.z-uD)),.0008*-m.z)*step(1e-4,k); m.xy+=vec2(d.y,-d.x)*position.x*2.*w; v=vec2(position.x*2.,u); c=iC.rgb*mix(mix(vec3(1.6,1.45,1.25),vec3(.9),smoothstep(-15.,-1.,-m.z-uD)),vec3(.10,.11,.24),smoothstep(-3.,14.,-m.z-uD)); len=length(b.xyz-a.xyz); float age=max(0.,uT-iA.w-iB.w); keep=mix(iD.y,1.,exp(-age*2.2)); dash=iD.x; far=smoothstep(4.,24.,-m.z); gl_Position=projectionMatrix*m; }`,
      fragmentShader: `uniform float uK; varying vec2 v; varying vec3 c; varying float len,k,keep,dash,far;
        void main(){ float x=(1.-v.y)*len, a=exp(-v.x*v.x*3.2)*(1.-v.x*v.x), tip=k<.999?exp(-x*.9):0.; a*=mix(1.,step(.5,fract(v.y*len*.8)),dash)*uK*far; gl_FragColor=vec4((c*keep*1.15+vec3(1.,.97,.9)*tip*1.6)*a,a*.5*keep); }` }));
    this.lines.frustumCulled = false; this.lines.renderOrder = 3; g.add(this.lines);
    // The particles themselves, on the ends of the tracks they are drawing. Near ones are bigger.
    this.heads = new THREE.Mesh(q, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, premultipliedAlpha: true, uniforms: this.u,
      vertexShader: 'attribute vec4 iA,iB,iC,iD; uniform float uT,uD; varying vec2 v; varying vec3 c; void main(){ float k=clamp((uT-iA.w)/iB.w,0.,1.); vec4 m=modelViewMatrix*vec4(mix(iA.xyz,iB.xyz,k),1.); float on=step(1e-4,k)*(1.-smoothstep(0.,.5,uT-iA.w-iB.w))*(1.-iD.x); v=position.xy*2.; m.xy+=v*on*(.35+iC.w*3.2)*mix(1.9,.6,smoothstep(-15.,14.,-m.z-uD)); c=mix(iC.rgb,vec3(1.,.97,.92),.45)*mix(1.5,.18,smoothstep(-15.,14.,-m.z-uD)); gl_Position=projectionMatrix*m; }',
      fragmentShader: 'uniform float uK; varying vec2 v; varying vec3 c; void main(){ float r=dot(v,v); gl_FragColor=vec4(c*(exp(-r*4.)*.5+exp(-r*22.)*1.6)*uK*step(r,1.),0.); }' })); this.heads.frustumCulled = false; this.heads.renderOrder = 3; g.add(this.heads);
    this.m = new THREE.Matrix4(); this.tags = []; this.born = [];
  }

  /** `n` muons, and everything else a seed decides. */
  begin(n, seed, seats, rate) {
    const r = rng(seed ^ 0x71c3a9), seg = []; this.t = 0; this.hit = false; this.n = n; this.group.visible = true; this.u.uK.value = 1;
    const put = (a, b, t, speed, c, w, dash = 0, stay = 0.4) => { const d = a.distanceTo(b) / speed; if (seg.length < MAX) seg.push([a, b, t, d, c, w, dash, stay]); return t + d; };
    const DOWN = V(0, -1, 0), go = (a, d, l) => a.clone().addScaledVector(d, l), fwd = (d, k) => d.clone().lerp(DOWN, k).normalize();
    // A direction `th` off this one, `az` of the way round it. Everything below is a cone, not a fan.
    const lean = (d, th, az) => { const u = Math.abs(d.x) < 0.8 ? V(1, 0, 0) : V(0, 0, 1), p = u.cross(d).normalize(), q = d.clone().cross(p); return d.clone().multiplyScalar(Math.cos(th)).addScaledVector(p, Math.sin(th) * Math.cos(az)).addScaledVector(q, Math.sin(th) * Math.sin(az)).normalize(); };
    put(FROM, HIT, BIRTH.HIT * 0.42, FROM.distanceTo(HIT) / (BIRTH.HIT * 0.58), PROTON, 0.2, 0, 0.5); const v = BIRTH.DRIFT; this.all = v * (BIRTH.TURN - BIRTH.HIT) + (v + rate) / 2 * (BIRTH.END - BIRTH.TURN);
    // Light and electrons: each one splits into two, thinner every time, and each pair in its own plane.
    const light = (a, d, l, t, k) => { const b = go(a, d, l), e = put(a, b, t, 34, LIGHT, 0.075, 0, 0.3); if (k) { const az = r() * 6.283; light(b, lean(d, 0.12 + r() * 0.16, az), l * 0.72, e, k - 1); light(b, lean(d, 0.12 + r() * 0.16, az + Math.PI), l * 0.72, e, k - 1); } };
    // Hadrons: fly, hit more air, break up into more of the same, all the way round.
    const hadron = (a, d, l, t, k) => { const b = go(a, d, l), e = put(a, b, t, 31, PION, 0.10 + 0.055 * k, 0, 0.42); if (!k) return; const m = k > 1 ? 4 : 2, az = r() * 6.283, on = fwd(d, 0.16); for (let i = 0; i < m; i++) hadron(b, lean(on, 0.30 + r() * 0.2, az + (i / m) * 6.283 + (r() - 0.5) * 0.7), l * (0.55 + r() * 0.3), e, k - 1); if (r() < 0.7) light(b, lean(on, r() * 0.35, r() * 6.283), 3 + r() * 1.5, e, 2); };
    const turn = r() * 6.283; for (let i = 0; i < 11; i++) { const out = i > 3, th = out ? 0.86 + r() * 0.24 : 0.28 + r() * 0.18; hadron(HIT, lean(DOWN, th, turn + (out ? (i - 4) / 7 : i / 4 + 0.1) * 6.283 + (r() - 0.5) * 0.3), (out ? 7 : 10) + r() * 4, BIRTH.HIT, 2); }
    for (let i = 0; i < 3; i++) light(HIT, lean(DOWN, 0.5, turn + 0.5 + i * 2.094), 6, BIRTH.HIT, 3);
    // The pions that matter. Each breaks into a muon and a neutrino. You go last.
    this.born = Array.from({ length: n }, (_, i) => {
      const seat = i ? seats[i - 1] : [0, 0, 0], b = { seat, back: BACK[i] }, at = BIRTH.FIRST + BIRTH.EACH * (n - 1 - i), p = this.#on(b, at, V()), dir = p.clone().sub(HIT).normalize();
      put(HIT, p, at - HIT.distanceTo(p) / v, v, PION, 0.2, 0, 0.75); put(p, go(p, lean(dir, 0.5, r() * 6.283), 26), at, v, GHOST, 0.07, 1, 0.8);
      put(p, go(p, dir, 0.1), at, 1000, i ? KIN : GOLD, i ? 0.2 : 0.3, 0, 1); // follow() keeps the end of this one on the muon
      return Object.assign(b, { p, at, out: false, line: seg.length - 1 });
    });
    const [A, B, C, D] = this.at; seg.forEach(([a, b, t, d, c, w, dash, stay], i) => { A.setXYZW(i, a.x, a.y, a.z, t); B.setXYZW(i, b.x, b.y, b.z, d); C.setXYZW(i, c.r, c.g, c.b, w); D.setXYZW(i, dash, stay, 0, 0); }); this.at.forEach((a) => { a.needsUpdate = true; }); this.lines.geometry.instanceCount = seg.length; this.count = seg.length;
    this.fly = Array.from({ length: 17 }, () => { const a = r() * 6.28; return V(Math.cos(a) * (7 + r() * 12), -4 - r() * 18 + (r() < 0.25 ? 26 : 0), (r() - 0.3) * 16); });
    this.tags = [{ text: 'proton', p: V(), on: false }, { text: 'air molecule', p: V(6.6, HIT.y - 0.6, 0), on: false }, { text: 'pions', p: V(9.5, 5.5, 0), on: false }, { text: 'you', cls: 'gold', p: V(), on: false }]; this.z0 = v * (BIRTH.TURN - BIRTH.HIT) - HIT.y; /* you are at the origin when the camera turns */ this.update(0, 0);
  }
  end() { this.group.visible = false; this.tags = []; }
  /** From the page to the world, as it was before anything scrolled. */
  world(v) { return v.set(v.x, -v.z, v.y + this.z0); }
  /** How far you have come from the collision, and how far along the turn is. */
  #run(t) { const { TURN, END, HIT, DRIFT } = BIRTH, tr = END - TURN, q = sat((t - TURN) / tr), rate = 2 * (this.all - DRIFT * (TURN - HIT)) / tr - DRIFT; return [DRIFT * (Math.min(t, TURN) - HIT) + tr * (DRIFT * q + (rate - DRIFT) * q * q / 2), ease.inOut(q)]; }
  /** On the page: one straight line, whose far end is that muon's seat. */
  #on(b, t, out) { const [run, e] = this.#run(t), [x, y, z] = b.seat, far = run + lerp(-b.back, -z, e), k = far / (this.all - z); return out.set(x * k, HIT.y - far, -y * k); }
  /** Where a muon is `t` seconds in, measured from where you are once you're the origin. */
  muon(i, t, out) { const run = this.#run(t)[0], b = this.born[i]; return this.world(this.#on(b, t, out)).setZ(out.z + Math.max(0, run - BIRTH.DRIFT * (BIRTH.TURN - BIRTH.HIT))); }

  /** Keep a muon's track joined to it: one line, from the collision to you. */
  follow(i, at) { this.at[1].setXYZ(this.born[i].line, at.x, at.z - this.group.position.z, -at.y); this.at[1].needsUpdate = true; }

  update(t, shift) {
    if (!this.group.visible) return; this.t = t; this.u.uT.value = t; this.group.position.z = this.z0 + shift; this.group.updateMatrixWorld(); this.u.uK.value = 1 - 0.45 * smooth(BIRTH.TURN, BIRTH.TURN + 0.4, t) - 0.55 * smooth(BIRTH.TURN + 0.45, BIRTH.TURN + 0.95, t); /* they stay up through the tilt: they show that you never turned */ this.#pose(t);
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
