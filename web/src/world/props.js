// The cast. Each Thing lives at a depth `s` and lane `x` on the track, knows
// how it idles, how it reacts, and what it gives you.
import * as THREE from 'three';
import { arrows, badge } from './signs.js';
import { Kit, ball, box, cyl, lump, many, once, painted, torus } from './build.js';
import { U, ink, light, lin } from '../render/glsl.js';
import { SHAPE } from '../actors/particles.js';
import { Muon } from '../actors/muon.js';
import { Spring, TAU, clamp, damp, lerp, sat, smooth } from '../core/math.js';
import { STEP } from '../audio/song.js';
import { AMBER, CORAL, CREAM, INK, LILAC, PAPER, RAIN, S, TEAL, VIOLET } from '../core/atmos.js';

const CONFETTI = [CREAM, TEAL, AMBER, VIOLET, CREAM];

const at = new THREE.Vector3();
export class Thing {
  /** +1 speeds you up, -1 slows you down. Anything non-zero wears the badge. */
  static push = 0; static tagY = 3.4;
  constructor(spec, g) {
    this.s = spec.s; this.x = spec.x ?? 0; this.y = spec.y ?? 0; this.spec = spec; this.r = 2; this.len = 0;
    this.root = new THREE.Group(); this.t = spec.seed ? spec.seed * 20 : Math.random() * 20; this.own = []; this.used = false;
    this.knock = null; this.spin = new THREE.Vector3(); this.pop = new Spring(0, 2.2, 0.42).kick(0); this.flat = true;
    this.make(g); this.pop.x = 0.0; this.pop.target = 1;
    // Things in the sky arrive with a bounce. What is set in the ground was always
    // there: it keeps its size and fades in.
    if ((this.buried = this.s > S.GROUND && spec.k !== 'sibling')) { this.pop.snap(1); this.veil = 0; this.seen = 0; this.root.traverse((o) => { const m = o.material; if (m?.uniforms?.uVeil) o.onBeforeRender = () => { m.uniforms.uVeil.value = this.veil; m.uniformsNeedUpdate = true; }; }); }
    const { push, tagY } = this.constructor; this.tags = (this.signs ?? (push ? [{ x: 0, y: tagY, push }] : [])).map((q) => ({ ...q, m: badge(q.push) })); this.tags.forEach((q) => { q.m.visible = !g.playing; g.world.root.add(q.m); });
  }
  /** Go where the beat says. */
  follow(ph, d) { if (!ph.past) this.s = ph.s + ph.off + d; }
  make() {} idle() {} touch() {}
  mat(m) { this.own.push(m); return m; }
  z(g) { return g.s - this.s; }
  /** Thrown ahead of you, tumbling, so a hit is something you get to watch. */
  punt(g, power = 1) {
    const side = Math.sign(this.x - g.lead.pos.x || 1);
    this.knock = { vs: g.fall.rate * 1.02 + 34 * power, vx: side * (5 + 9 * power), vy: 7 * power, drag: 0.9 }; this.spin.set(3 + Math.random() * 4, 5 * side, 4 * side);
  }
  /** The badge belongs to the thing, not the display. It turns up when the
   *  thing is on screen and big enough to make out, sits on it, grows with it,
   *  and is hidden by whatever hides it. */
  sign(g, x = this.x, y = this.y, z = this.z(g)) {
    const R = Math.max(this.r, this.w ?? 0, 2), far = clamp(50 + 40 * R, 120, 300) * (1 + 0.4 * g.speedF), d = Math.hypot(z - 9, 5), k = Math.min(0.9 + 0.13 * R, 1.8) * clamp(d / 60, 0.5, 1.8) * sat((far - d) / (far * 0.12)), on = !this.used && z < -1 && k > 0 && g.playing && g.dir.name === 'chase' && this.root.visible;
    if (on) at.set(x, y, z * U.uSquash.value).project(g.cam); const seen = on && Math.abs(at.x) < 1 && Math.abs(at.y) < 1;
    for (const q of this.tags) { q.m.visible = seen; if (!seen) continue; q.m.position.set(x + q.x, y + q.y + q.push * 0.28 * Math.sin(this.t * 6), z + 0.5); q.m.quaternion.copy(g.cam.quaternion); q.m.scale.setScalar(k); }
  }
  update(dt, g) {
    this.t += dt; this.pop.step(dt, 1); if (this.buried) { this.seen += dt; this.veil = Math.max(this.veil, smooth(0, 1.1, this.seen), smooth(-170, -80, this.z(g))); }
    if (this.knock) { const k = this.knock, e = Math.exp(-k.drag * dt); this.s += k.vs * dt; this.x += k.vx * dt; this.y += k.vy * dt; k.vs *= e; k.vx *= e; k.vy = k.vy * e - 5 * dt; this.root.rotation.x += this.spin.x * dt; this.root.rotation.y += this.spin.y * dt; this.root.rotation.z += this.spin.z * dt; }
    this.idle(dt, g);
    this.root.position.set(this.x, this.y, this.z(g));
    const p = Math.max(this.pop.x, 0.001); this.root.scale.set(p, p, p);
    this.sign(g);
    if (!this.used && g.playing) {
      const z = this.z(g), reach = Math.max(this.r * 0.8, g.fall.rate * dt * 0.75);
      if (Math.abs(z) < reach && Math.abs(this.x - g.lead.pos.x) < this.r + 0.55) this.touch(g);
    }
  }
  free() { this.own.forEach((m) => m.dispose()); this.tags.forEach((q) => q.m.removeFromParent()); }
}

/** Anything with a switchboard. It carries lamps that blink like they should
 *  until you go through it; a muon is exactly the kind of thing that flips
 *  bits, so then they don't, and neither does the picture. */
class Machine extends Thing {
  static push = -1;
  lamps(on, list) {
    const n = list.length, q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(list.flatMap((l) => l.slice(0, 3)), 3)); q.setAttribute('c', new THREE.Float32BufferAttribute(list.flatMap((l) => lin(l[3]).toArray()), 3)); q.setAttribute('ph', new THREE.Float32BufferAttribute(list.map((l, i) => i / n + (l[4] || 0)), 1)); this.own.push(q);
    this.lit = this.mat(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...U, hurt: { value: 0 }, t0: { value: this.t } },
      vertexShader: 'attribute vec3 c; attribute float ph; uniform float uTime,uH,hurt,t0; varying vec3 vC; float r(float n){return fract(sin(n*91.7+ph*37.)*43758.5);} void main(){ float calm=pow(max(0.,sin((uTime*.55+ph+t0)*6.283)),14.)*.9+.16; float mad=step(.42,r(floor(uTime*17.)))*(1.4+1.6*r(floor(uTime*17.)+9.)); float k=mix(calm,mad,step(.02,hurt)); vC=c*k; vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_Position.z-=.0006*gl_Position.w; gl_PointSize=clamp((1.5+.5*k)*(1.+hurt*.9)*uH*.5*projectionMatrix[1][1]/max(gl_Position.w,.1),2.,uH*.35); }',
      fragmentShader: 'varying vec3 vC; void main(){ vec2 p=gl_PointCoord*2.-1.; float r=length(p); float a=exp(-r*r*26.)*2.6+exp(-r*r*5.)*.42+exp(-abs(p.y)*30.)*exp(-p.x*p.x*6.)*.5; gl_FragColor=vec4(vC*a*smoothstep(1.,.7,r),1.); }' }));
    this.pts = new THREE.Points(q, this.lit); this.pts.renderOrder = 5; on.add(this.pts); this.hurt = 0;
  }
  short(g) { this.hurt = 1; g.scramble(); }
  update(dt, g) { if (this.hurt > 0) this.hurt = Math.max(0.03, this.hurt - dt * 0.35); this.lit.uniforms.hurt.value = this.hurt; super.update(dt, g); }
}

// ------------------------------------------------------------- pickups ----
export class Ions extends Thing {
  make() {
    const { n = 8, dx = 0, gap = 13, curve = 0 } = this.spec; this.n = n; const at = (this.at = this.spec.at ?? Array.from({ length: n }, (_, i) => i)); this.len = (at[n - 1] - at[0]) * gap; this.live = n; this.pts = []; this.next = 0;
    for (let i = 0; i < n; i++) { const t = (at[i] - at[0]) / Math.max(1, at[n - 1] - at[0]); this.pts.push({ s: (at[i] - at[0]) * gap, x: dx * t + Math.sin(t * Math.PI) * curve, got: 0 }); }
    this.m = once('ionM', () => light({ uniforms: { c: { value: lin(TEAL) } }, fdecl: 'uniform vec3 c;', fragment: 'float r=length(vUv-.5)*2.; float q=exp(-r*r*16.); a=q*2.2+pow(max(0.,1.-r),3.)*.9+smoothstep(.07,.0,abs(r-.52))*.5; col=mix(c,vec3(1.,.98,.9),q);' }));
    this.im = many(once('ionG', () => new THREE.PlaneGeometry(2.1, 2.1)), this.m, this.pts.map((p) => ({ p: [p.x, 0, -p.s] }))); this.root.add(this.im); this.o = new THREE.Object3D();
  }
  follow(ph) {
    if (ph.done) return; const o = this.at[0], g = ph.gap; this.s = ph.s + ph.off + o * g; this.live = this.n; let on = false; // the run-up starts clear of whatever came before, and never halfway through a triplet
    this.pts.forEach((p, i) => { const a = this.at[i]; on ||= ph.beat + a > ph.from + 1.9 && a % 2 === 0; p.s = (a - o) * g; if (i >= this.next) p.cut = !on; if (p.cut) this.live--; }); this.len = this.pts[this.n - 1].s;
  }
  idle(dt, g) {
    for (let i = this.next; i < this.n; i++) {
      const p = this.pts[i], z = this.z(g) - p.s; if (z < -g.fall.rate * dt - 1.5) break;
      this.next = i + 1; const hit = !p.cut && g.playing && Math.abs(this.x + p.x - g.lead.pos.x) < 2.3;
      if (hit) { p.got = 1; this.hits = (this.hits || 0) + 1; g.collectIon(this.x + p.x, this.s + p.s, i, this.spec); if (this.hits === this.live && i === this.n - 1) g.threaded(this.x + p.x, this.s + p.s, this.spec); }
      else p.got = 2;
    }
    for (let i = 0; i < this.n; i++) { const p = this.pts[i]; this.o.position.set(p.x, Math.sin(this.t * 2.4 + i * 0.7) * 0.22, -p.s); this.o.scale.setScalar(p.got === 1 || p.cut ? 0.0001 : 0.92 + 0.14 * Math.sin(this.t * 5 + i)); this.o.updateMatrix(); this.im.setMatrixAt(i, this.o.matrix); }
    this.im.instanceMatrix.needsUpdate = true;
  }
}

export class Sibling extends Thing {
  make() {
    this.r = 3.1; this.m = new Muon({ radius: 0.5, color: '#ffe9c6', rim: '#3ecfb2', seed: 3 }); this.m.mood = 'sleep'; this.root.add(this.m.group);
    this.ring = new THREE.Mesh(once('sibR', () => torus(1.7, 0.045, 6, 48)), this.mat(light({ fragment: 'col=vec3(1.,.86,.62); a=.9;' }))); this.root.add(this.ring); this.own.push(this.m.mesh.material, this.m.halo.material);
  }
  idle(dt, g) { if (!this.used) this.m.pos.set(0, Math.sin(this.t * 1.7) * 0.2, 0); this.m.update(dt, g.cam.position, { idle: true }); this.ring.scale.setScalar(1 + 0.12 * Math.sin(this.t * 3)); this.ring.rotation.y = this.t; }
  touch(g) { this.used = true; if (g.adopt(this.x, this.y)) this.root.visible = false; }
}

// -------------------------------------------------------- thermosphere ----
const satGeo = () => {
  const k = new Kit(); k.add(box(1.7, 1.5, 1.7), '#e7a94a').add(box(1.5, 0.14, 1.5), '#fff0d0', { p: [0, 0.82, 0] }).add(box(1.76, 0.1, 1.76), '#a8642e', { p: [0, 0.3, 0] }).add(box(1.76, 0.1, 1.76), '#a8642e', { p: [0, -0.4, 0] });
  for (const d of [-1, 1]) {
    k.add(cyl(0.07, 0.07, 1, 8), PAPER, { p: [d * 1.3, 0, 0], r: [0, 0, Math.PI / 2] });
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) k.add(box(0.86, 0.72, 0.07), (i + j) % 2 ? '#3b36a8' : '#4b45c4', { p: [d * (2.25 + i * 0.95), (j - 0.5) * 0.8, 0] });
    k.add(box(2.98, 0.06, 0.11), PAPER, { p: [d * 3.2, 0, 0] }); k.add(box(0.05, 1.66, 0.11), PAPER, { p: [d * 1.76, 0, 0] });
  }
  k.add(new THREE.SphereGeometry(0.75, 20, 8, 0, TAU, 0, 1.1), CREAM, { p: [0, -0.75, 0.3], r: [Math.PI, 0, 0] }).add(cyl(0.03, 0.03, 1.1, 6), PAPER, { p: [0.5, 1.35, 0] }); return k.done();
};
const satMat = () => painted({ gloss: 0.8, side: THREE.DoubleSide });
export class Satellite extends Machine {
  make() {
    this.r = 3.4; this.body = new THREE.Mesh(once('satG', satGeo), once('satM', satMat)); this.root.add(this.body);
    // A sleepy status display. It wakes up when you bother it.
    this.face = new THREE.Mesh(once('satF', () => new THREE.PlaneGeometry(1.25, 0.86)), this.mat(new THREE.ShaderMaterial({
      uniforms: { ...U, wake: { value: 0 } }, vertexShader: 'varying vec2 v; void main(){ v=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 v; uniform float wake,uTime; void main(){ vec3 c=vec3(.012,.03,.04); vec2 p=vec2(abs(v.x)-.42,v.y-.08); float o=mix(.09,.42,wake); float e=step(max(abs(p.x)-.15,abs(p.y)-o),0.);
        float z=step(wake,.5)*step(abs(v.y+.55),.05)*step(abs(v.x),.12+.1*sin(uTime*2.)); vec3 g=mix(vec3(.10,.75,.55),vec3(1.3,.85,.35),wake); c+=g*(e+z)*(1.3+wake*2.); c*=.8+.2*sin(v.y*40.); gl_FragColor=vec4(c,1.); }` })));
    this.face.position.z = 0.87; this.root.add(this.face); this.root.rotation.set((Math.random() - 0.5) * 0.7, (Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 1.2); this.w = (Math.random() - 0.5) * 0.3;
    this.led = new THREE.Mesh(once('led', () => ball(0.12, 1)), this.mat(ink({ color: '#021', emissive: TEAL }))); this.led.position.set(0.5, 1.95, 0); this.root.add(this.led);
    this.lamps(this.root, [[4.7, 0, 0.1, '#ff3b30'], [-4.7, 0, 0.1, '#46ff9a'], [0.5, 2.0, 0.1, '#ffffff'], [-0.8, -0.7, 1, '#ffb03a'], [0.8, 0.7, 1, '#7fb8ff']]);
  }
  idle(dt) { if (!this.knock) { this.root.rotation.z += this.w * dt; this.root.rotation.y += this.w * 0.6 * dt; } this.led.material.uniforms.uGlow.value = Math.sin(this.t * (this.used ? 30 : 3)) > 0.6 ? 9 : 0.4; }
  touch(g) {
    this.used = true; this.face.material.uniforms.wake.value = 1; this.punt(g, 1); this.pop.kick(-6);
    g.hazard(70, 'satellite', this, ['#e7a94a', '#4b45c4', CORAL]); this.short(g);
    g.fx.burst(26, this.x, this.y, this.s, { speed: 26, colors: [AMBER, CREAM, CORAL], shape: SHAPE.STREAK, size: 0.16, life: 0.7, fwd: g.fall.rate });
    g.fx.burst(9, this.x, this.y, this.s, { speed: 12, colors: ['#4b45c4', PAPER, '#e7a94a'], shape: SHAPE.CHIP, size: 0.35, life: 1.4, fwd: g.fall.rate * 1.05, drag: 0.7, glow: 0.7 });
  }
}

/** An elve: lightning goes off far below, its electric pulse hits the bottom of
 *  the ionosphere, and a ring of light races outward up here at 90 km. You see
 *  the stroke first, straight down through the middle, and then the ring. */
export class Elve extends Thing {
  static push = 1; static tagY = 5;
  make() {
    this.r = 3.6; this.flat = false; this.hit = -1; this.m = this.mat(light({ uniforms: { hit: { value: -1 }, sd: { value: this.spec.seed } }, fdecl: 'uniform float hit,sd;', fragment: `vec2 p=vUv*2.-1.; float r=length(p), t=atan(p.y,p.x), q=fract(uTime*.8+sd), w=1.-(1.-q)*(1.-q); r*=1.+.035*sin(t*3.+sd*9.)+.02*(vn(p*4.+sd*7.)-.5);
      float R=.12+w*.74, d=r-R, ring=exp(-pow(d/(d>0.?.022:.05+.05*w),2.)), wake=(d<0.?exp(d*5.5):0.)*smoothstep(0.,.35,r)*.26, on=smoothstep(0.,.05,q)*pow(1.-q,.6);
      float stroke=exp(-r*r*(26.+20.*vn(vec2(uTime*30.,sd))))*exp(-q*7.);
      a=(ring*1.35+wake)*on+stroke*1.4+exp(-pow((r-.88)*26.,2.))*.13; a*=smoothstep(1.,.93,length(p)); col=mix(mix(vec3(1.,.26,.50),vec3(1.,.66,.74),clamp(ring*.9,0.,1.)),vec3(.80,.92,1.),clamp(stroke*2.,0.,1.));
      if(hit>=0.) a=a*exp(-hit*4.)+exp(-pow((r-hit*2.2)*5.,2.))*1.7*exp(-hit*3.);` }));
    this.im = many(once('elveG', () => new THREE.PlaneGeometry(13, 13)), this.m, [{ p: [0, 0, 0] }]); this.root.add(this.im);
  }
  idle(dt) { const h = this.m.uniforms.hit; if (h.value >= 0) h.value += dt; }
  touch(g) { this.used = true; this.m.uniforms.hit.value = 0; g.tasks.complete('elve'); g.reward(85, 'elve', this, { hit: 0.8 }); g.fx.burst(34, g.lead.pos.x, 0, this.s, { speed: 24, colors: ['#ff8fb4', CREAM, '#ffd3dc'], shape: SHAPE.STREAK, size: 0.16, life: 0.8, fwd: g.fall.rate * 1.05, glow: 2.2 }); }
}

/** Shared by auroras and tunnels: something you ride rather than hit. */
class Rail extends Thing {
  static push = 1;
  px() { return 0; }
  make() { this.flat = false; this.on = false; this.rode = 0; this.note = 0; this.w = 3.2; }
  idle(dt, g) {
    const u = g.s - this.s; if (!g.playing || u < 0 || u > this.len) { if (this.on) this.off(g); return; }
    const c = this.x + this.px(u), d = Math.abs(g.lead.pos.x - c), on = d < this.w * (this.on ? 1.35 : 1);
    if (on) {
      if (!this.on) { this.on = true; g.surfing++; this.enter(g); }
      this.rode += dt; this.far = (this.far || 0) + g.fall.rate * dt; if (!this.whole && this.far > this.len * 0.86) { this.whole = true; g.tasks.complete(this.kind); } g.magnet(c, this.pull ?? 3.2); g.ride(dt, this.gain ?? 62, this.name, this.volts ? this.volts * g.fall.rate * dt / this.len : 0);
      const n = Math.floor(g.pulse); if (n !== this.note) { this.note = n; g.arp(this.kind, n); } // a note every sixteenth, on the grid
      this.spray(g, dt);
    } else if (this.on) this.off(g);
  }
  off(g) { this.on = false; g.surfing = Math.max(0, g.surfing - 1); if (this.rode > 0.8) g.launch(this.name); }
  enter() {} spray() {}
  /** Arrows down the middle of the ride. Call once px() is ready. */
  lane(y) { this.root.add(arrows(this.len, 1, (u) => this.px(u), y)); }
  free(g) { if (this.on) { this.on = false; if (g) g.surfing = Math.max(0, g.surfing - 1); } super.free(); }
}

const curtain = (o) => light({
  uniforms: { hot: { value: 0 }, seed: { value: o.seed }, A: { value: lin(o.a) }, B: { value: lin(o.b) }, C: { value: lin(o.c) }, up: { value: o.up ? 1 : 0 } }, far: o.far || 1000,
  vdecl: 'uniform float seed;', vertex: 'float dn=uv.y; p.x+=(sin(p.z*.06+uTime*1.1+seed)*1.6+sin(p.z*.17-uTime*1.9)*.6)*dn*dn*' + (o.sway || 1).toFixed(1) + ';',
  fdecl: 'uniform float hot,seed,up; uniform vec3 A,B,C;',
  fragment: `float y=vUv.y, L=vL.z*${(o.freq || 1).toFixed(2)}; float ray=vn(vec2(L*.55+seed*9.,uTime*.5))*.6+vn(vec2(L*1.9-uTime*.6,seed))*.4; ray=pow(ray,1.7)*2.1;
    float body=pow(1.-y,1.6)*(.30+ray); float crest=exp(-y*26.)*(1.4+hot*2.6); col=mix(mix(A,B,smoothstep(.05,.45,y)),C,smoothstep(.4,1.,y)); a=(body*.62+crest)*smoothstep(0.,.06,vUv.x)*smoothstep(1.,.94,vUv.x); col=mix(col,vec3(.9,1.,.92),exp(-y*40.)*.7);`,
});
function strip(len, n, m, f) {
  const P = [], T = [], I = [];
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const u = i / n, v = j / m; P.push(...f(u * len, v)); T.push(u, v); if (i < n && j < m) { const a = i * (m + 1) + j, b = a + m + 1; I.push(a, b, a + 1, b, b + 1, a + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(P.length), 3)); g.setIndex(I); return g;
}
export class Aurora extends Rail {
  make() {
    super.make(); this.name = 'aurora'; this.kind = 'aurora'; this.len = this.spec.len || 260; this.amp = this.spec.amp || 7; this.ph = this.spec.seed * 6; this.k = 0.021 + this.spec.seed * 0.006; this.gain = 60;
    const f = (u, v) => [this.px(u), -1.0 - v * 11, -u]; this.root.frustumCulled = false;
    this.c = new THREE.Mesh(strip(this.len, 150, 7, f), this.mat(curtain({ seed: this.spec.seed, a: TEAL, b: '#2fb7c9', c: VIOLET }))); this.c.frustumCulled = false; this.root.add(this.c);
    this.haze = new THREE.Mesh(strip(this.len, 90, 5, (u, v) => [this.px(u) * 0.8 + this.spec.side * (15 + v * 10), -7 + v * 44, -u]), this.mat(curtain({ seed: this.spec.seed + 2, a: '#1f8f86', b: '#4a45c8', c: '#8a2f77', sway: 3, freq: 0.6 }))); this.haze.frustumCulled = false; this.root.add(this.haze); this.haze.material.uniforms.uA.value = 0.42; this.lane(-0.7);
    this.r = 0;
  }
  px(u) { return Math.sin(u * this.k + this.ph) * this.amp * smooth(0, 60, u) + Math.sin(u * this.k * 2.3 + 1) * 1.6; }
  idle(dt, g) { super.idle(dt, g); const h = this.c.material.uniforms.hot; h.value = damp(h.value, this.on ? 1 : 0, 6, dt); }
  enter(g) { g.surfStart('aurora'); }
  spray(g) { if (Math.random() < 0.8) g.fx.emit({ x: g.lead.pos.x + (Math.random() - 0.5), y: -0.7, s: g.s, vx: (Math.random() - 0.5) * 13, vy: 3 + Math.random() * 6, vs: g.fall.rate * (0.55 + Math.random() * 0.4), color: Math.random() < 0.6 ? TEAL : '#b9ffe9', shape: SHAPE.STREAK, size: 0.13, life: 0.6, g: 10 }); }
  free(g) { this.c.geometry.dispose(); this.haze.geometry.dispose(); super.free(g); }
}

export class Junk extends Machine {
  make() {
    this.r = 1.9; const k = once('junkG', () => { const k = new Kit(); k.add(box(2.2, 1.4, 0.12), '#5a4fb0', { r: [0.3, 0.2, 0.5] }).add(box(1.5, 0.12, 1.1), '#c9bfae', { p: [0.9, -0.7, 0.3], r: [0.8, 0, 0.3] }).add(cyl(0.45, 0.45, 1.8, 10), '#b9563f', { p: [-0.9, 0.5, 0], r: [0.4, 0, 1.1] }).add(box(0.1, 2.4, 0.1), PAPER, { p: [0.2, 0.4, -0.4], r: [0, 0, 0.8] }).add(ball(0.35, 1), '#8d8496', { p: [1.3, 0.9, 0] }); return k.done(); });
    this.b = new THREE.Mesh(k, once('junkM', () => painted({ side: THREE.DoubleSide, gloss: 0.4, emissive: '#ff5c4d', glow: 0.0, fragment: 'emit=vec3(1.,.12,.06)*pow(1.-sat(dot(n,v)),3.)*1.2;' }))); this.root.add(this.b);
    this.lamps(this.b, [[1.0, 0.65, 0.1, '#ff3b30'], [-1.3, 1.1, 0.4, '#ffb03a'], [1.4, -0.7, 0.6, '#7fb8ff']]);
  }
  idle(dt) { this.b.rotation.x += dt * 0.7; this.b.rotation.y += dt * 0.5; }
  touch(g) { this.used = true; this.punt(g, 0.7); g.hazard(70, 'junk', this, ['#c9bfae', '#5a4fb0', CORAL]); this.short(g); }
}

// ---------------------------------------------------------- mesosphere ----
export class Radio extends Rail {
  make() {
    super.make(); this.name = 'radio wave'; this.kind = 'radio'; this.len = 210; this.w = 2.9; this.gain = 44; this.pull = 2.2; this.n = 22; this.ph = this.spec.seed * TAU; this.r = 0; this.k = -1;
    const L = []; for (let i = 0; i < this.n; i++) { const u = (i / (this.n - 1)) * this.len; L.push({ p: [this.px(u), 0, -u] }); }
    this.m = this.mat(light({ uniforms: { at: { value: -99 }, c: { value: lin('#b3a8ff') }, h: { value: lin(TEAL) }, got: { value: this.got = new Float32Array(this.n) } }, vdecl: `uniform float got[${this.n}]; varying float vI,vG;`, vertex: `vI=0.;vG=0.;\n#ifdef USE_INSTANCING\nvI=-instanceMatrix[3].z; vG=got[int(vI/${(this.len / (this.n - 1)).toFixed(3)}+.5)];\n#endif\n p*=1.+.10*vG; p*=1.+.12*sin(uTime*6.-vI*.08);`, fdecl: 'varying float vI,vG; uniform float at; uniform vec3 c,h;', fragment: 'float q=max(vG,.3*exp(-pow((at-vI)/14.,2.))); col=mix(c*(1.+q),h*2.2,vG); a=.30+.45*pow(.5+.5*sin(uTime*7.-vI*.09),4.)+q*1.6; a*=.35+.65*pow(1.-abs(dot(normalize(vN),v)),1.);' }));
    this.im = many(once('radG', () => torus(2.7, 0.10, 6, 44)), this.m, L); this.root.add(this.im); this.lane(-1.6);
  }
  px(u) { return Math.sin((u / 105) * TAU + this.ph) * 6.6 * smooth(0, 30, u); }
  idle(dt, g) {
    super.idle(dt, g); const u = g.s - this.s, step = this.len / (this.n - 1); if (this.on) this.m.uniforms.at.value = u;
    // Each ring you go through turns green and stays green. The ones you miss don't.
    for (const to = Math.min(Math.floor(u / step), this.n - 1); this.k < to;) { const i = ++this.k; if (!this.on) continue; this.got[i] = 1; g.fx.emit({ x: this.x + this.px(i * step), y: 0, s: this.s + i * step, vs: g.fall.rate * 0.8, color: TEAL, shape: SHAPE.RING, size: 5.4, grow: 9, life: 0.45, glow: 1.5 }); }
  }
  enter(g) { g.surfStart('radio'); }
}

export class Noctilucent extends Thing {
  static push = 1; static tagY = 1.4;
  make() {
    this.r = 7; this.lit = -1; this.flat = false;
    this.m = this.mat(light({ uniforms: { hit: { value: -1 }, sd: { value: this.spec.seed * 10 } }, fdecl: 'uniform float hit,sd;', vertex: 'p.y+=sin(p.x*.16+uTime*.8)*1.1+sin(p.z*.13-uTime*.6)*.9;', fragment: `vec2 q=vL.xz*.085+sd; float w=fbm(q+vec2(0.,uTime*.05)); float rip=sin((vL.x*.55+vL.z*.9)*.8+w*9.+uTime*.7)*.5+.5; float r=length(vL.xz/vec2(27.,20.)); a=pow(rip,2.2)*smoothstep(.36,.74,w)*smoothstep(1.,.35,r)*.95; col=mix(vec3(.16,.55,.95),vec3(.55,.95,1.),rip);
      if(hit>=0.){ float k=length(vL.xz)-hit*46.; float f=exp(-k*k*.035)*exp(-hit*1.1); a+=f*smoothstep(1.2,.3,r)*2.2; col=mix(col,vec3(.75,1.,.95),sat(f*2.)); a*=1.+exp(-hit*1.6)*1.6; }` }));
    const p = new THREE.PlaneGeometry(54, 40, 40, 28); p.rotateX(-Math.PI / 2); this.g0 = p; this.p = new THREE.Mesh(p, this.m); this.p.position.y = -5.5; this.p.rotation.set(0.30, 0, this.spec.side * 0.14); this.root.add(this.p);
  }
  idle(dt) { if (this.lit >= 0) { this.lit += dt; this.m.uniforms.hit.value = this.lit; } }
  touch(g) { if (this.lit >= 0) return; this.used = true; this.lit = 0; g.tasks.complete('noctilucent'); g.reward(48, 'noctilucent', this, { hit: 0.3 }); g.fx.burst(30, this.x, -2, this.s, { speed: 22, colors: ['#8fe6ff', '#d8fbff'], size: 0.3, life: 1.2, fwd: g.fall.rate * 0.9, spread: 1.3 }); }
  free() { this.g0.dispose(); super.free(); }
}

/** Lightning that goes up: a picture that always faces you, dim until it fires. */
class Flash extends Thing {
  static push = 1; static tagY = 0;
  shape(frag, w, h, y) {
    this.r = 5; this.lit = 0; this.flat = false; this.cd = 0.3 + Math.random() * 0.7;
    this.m = this.mat(light({ uniforms: { k: { value: 0 }, sd: { value: this.spec.seed * 30 } }, fdecl: 'uniform float k,sd;', fragment: `vec2 p=vUv*2.-1.; float x=p.x, y=p.y; ${frag} a*=k;` }));
    this.q = new THREE.Mesh(once(`flashG${w}`, () => new THREE.PlaneGeometry(w, h)), this.m); this.q.position.y = y; this.root.add(this.q);
  }
  idle(dt, g) { this.cd -= dt; if (this.cd < 0) { this.cd = 0.9 + Math.random() * 1.6; this.lit = Math.max(this.lit, 0.8); } this.lit = damp(this.lit, 0.26, this.used ? 1.3 : 3.6, dt); this.m.uniforms.k.value = this.lit * (0.85 + 0.15 * Math.sin(this.t * 60)); this.q.quaternion.copy(g.cam.quaternion); }
}
/** A red sprite: the field a big bolt leaves behind tears the thin air up here
 *  into columns, red and wide at the top, trailing off blue underneath. */
export class Sprite extends Flash {
  make() {
    this.shape(`a=0.; float hot=0.; for(int i=0;i<5;i++){ float f=float(i)-2., h=1.-.17*abs(f)-.10*fract(sd+f*.37), cx=f*.30+.05*sin(sd+f*3.), d=x-cx, t=(y+.95)/(1.55*h);
        float head=exp(-pow(d/.13,2.)-pow((t-1.)/.16,2.)); float trunk=exp(-pow(d/(.018+.05*smoothstep(.35,1.,t)),2.))*smoothstep(1.12,.95,t)*smoothstep(.25,.7,t); float legs=0.; for(int j=0;j<3;j++){ float q=float(j)-1.; legs+=exp(-pow((d-q*.075*(1.-t)-.02*sin(t*17.+q*2.+sd+f))/.011,2.)); } legs*=smoothstep(-.02,.3,t)*smoothstep(.85,.55,t);
        float crown=0.; for(int j=0;j<4;j++){ float q=float(j)-1.5; crown+=exp(-pow((d-q*.11*(t-.95)*3.)/.013,2.)); } crown*=smoothstep(.97,1.05,t)*smoothstep(1.28,1.08,t); a+=head*.55+trunk*1.1+legs*.45+crown*.30; hot+=head*.5+trunk*.6; }
      a+=exp(-dot(vec2(x*1.1,(y-.42)*2.1),vec2(x*1.1,(y-.42)*2.1))*2.6)*.20; a*=smoothstep(1.,.75,abs(x))*smoothstep(1.,.8,abs(y)); col=mix(vec3(.42,.30,1.),vec3(1.,.13,.36),smoothstep(-.55,.25,y)); col=mix(col,vec3(1.,.62,.66),clamp(hot*.55,0.,.8));`, 30, 30, 4);
  }
  touch(g) { if (this.used) return; this.used = true; this.lit = 2.6; g.tasks.complete('sprite'); g.reward(80, 'red sprite', this, { hit: 0.5 }); g.sky.flash = 0.4; g.fx.burst(24, g.lead.pos.x, 0, this.s, { speed: 20, colors: ['#ff4f86', '#ff9db5', '#8a6bff'], shape: SHAPE.STREAK, size: 0.15, life: 0.8, fwd: g.fall.rate * 1.05, glow: 2 }); }
}
/** A blue jet: a cone of blue that bursts from the top of a storm. */
export class Jet extends Flash {
  make() {
    this.shape(`float t=(y+1.)*.5, w=.05+.62*pow(t,1.35), u=x/w; float rise=vn(vec2(u*5.+sd,t*4.-uTime*5.)), fil=pow(vn(vec2(u*9.+sd*2.,t*1.6-uTime*2.4)),2.5)*2.6; float body=exp(-u*u*1.8)*smoothstep(1.,.45,t)*(.40+.45*rise+fil*.55); float core=exp(-pow(x/(.030+.05*t),2.))*smoothstep(.75,.0,t)*1.3; float edge=exp(-pow((abs(u)-1.)*4.,2.))*smoothstep(.95,.3,t)*.28;
      a=body+core+edge; a*=smoothstep(0.,.05,t)*smoothstep(1.,.85,abs(x)); col=mix(vec3(.10,.30,1.),vec3(.35,.70,1.),clamp(rise*.7+fil*.3,0.,1.)); col=mix(col,vec3(.86,.95,1.),clamp(core,0.,.9));`, 24, 34, 5);
  }
  touch(g) { if (this.used) return; this.used = true; this.lit = 2.6; g.tasks.complete('jet'); g.reward(66, 'blue jet', this, { hit: 0.5 }); g.sky.flash = 0.4; g.fx.burst(24, g.lead.pos.x, 0, this.s, { speed: 18, colors: ['#4f8dff', '#bfe0ff'], shape: SHAPE.STREAK, size: 0.15, life: 0.8, fwd: g.fall.rate * 1.05, glow: 2 }); }
}

/** Scenery. It crosses the sky ahead of you and is nobody's business. */
export class ShootingStar extends Thing {
  make(g) { this.r = 0; this.dir = this.spec.side; this.tx = g.lead.pos.x; this.u = 0; this.flat = false; g.sfx('star'); }
  update(dt, g) {
    this.t += dt; this.u += dt / 1.7; const k = this.u, px = this.x, py = this.y; this.x = this.tx + this.dir * lerp(-95, 80, k); this.y = lerp(58, 12, k); this.s = g.s + lerp(190, 120, k); this.end = k > 1.1; if (k > 0.3) g.lessons.cue('star');
    for (let i = 0; i < 5; i++) { const f = Math.random() * dt; g.fx.emit({ x: this.x - ((this.x - px) / dt) * f, y: this.y - ((this.y - py) / dt) * f, s: this.s, vx: (this.x - px) / dt * 0.12, vy: (this.y - py) / dt * 0.12, vs: g.fall.rate * 0.97, color: i % 2 ? '#fff4d6' : '#9fe8ff', size: i ? 0.7 : 2.2, life: i ? 0.6 : 0.08, glow: i ? 1.4 : 5, drag: 1.2 }); }
  }
}

export class Meteor extends Thing {
  static push = -1;
  follow() {}
  make(g) {
    this.r = 1.7; this.u = 0; this.flat = false; this.tx = this.spec.x; this.side = this.spec.side; this.dur = 1.75; this.beat = this.spec.ph?.beat ?? null;
    this.b = new THREE.Mesh(once('metG', () => lump(1.35, 2, 0.35, 4, true)), once('metM', () => ink({ color: '#4a3040', flat: true, fragment: 'emit=mix(vec3(1.6,.32,.08),vec3(2.4,1.2,.4),sat(dot(n,normalize(vec3(.2,-.6,.7)))))*(.25+pow(1.-sat(dot(n,v)),2.));' }))); this.root.add(this.b);
    this.mark = new THREE.Mesh(once('markG', () => new THREE.PlaneGeometry(1, 1)), this.mat(light({ uniforms: { k: { value: 0 } }, fdecl: 'uniform float k;', fragment: 'float r=length(vUv-.5)*2.; col=vec3(1.,.22,.12); a=(smoothstep(.06,.0,abs(r-.9))+smoothstep(.05,.0,abs(r-(1.-k)*.9))*.8)*smoothstep(0.,.2,k)*1.3;' }))); this.mark.scale.setScalar(4.4); g.world.root.add(this.mark); this.graze = false;
  }
  update(dt, g) {
    this.t += dt; const p = this.u, left = this.beat === null ? 0 : (this.beat - g.pulse) * STEP; this.u += left > 0.03 && !g.slow ? (dt * (1 - p)) / left : dt / this.dur; if (p < 1 && left > dt) this.u = Math.min(this.u, 0.999); const k = this.u, z = lerp(-210, 0, k);
    this.x = this.tx + this.side * (1 - k) * 46; this.y = (1 - k) * 40; this.s = g.s - z; this.root.position.set(this.x, this.y, z); this.b.rotation.x += dt * 5; this.b.rotation.y += dt * 3;
    this.mark.position.set(this.tx, 0, -1.5); this.mark.material.uniforms.k.value = sat(k); this.mark.visible = k < 1; this.sign(g, this.x, this.y, z);
    g.fx.emit({ x: this.x + (Math.random() - 0.5), y: this.y + (Math.random() - 0.5), s: this.s, vs: g.fall.rate * 0.92 - 20, vy: 5, vx: this.side * 6, color: Math.random() < 0.5 ? CORAL : AMBER, size: 1.3, grow: -1.6, life: 0.6, glow: 1.6 });
    if (!this.used && g.playing && p < 1 && k >= 1) {
      this.used = true; const d = Math.abs(this.x - g.lead.pos.x);
      if (d < this.r + 0.5) g.hazard(95, 'meteor', this, ['#4a3040', CORAL, AMBER]);
      else if (d < this.r + 3) g.graze(this);
    }
    this.end = k > 1.3;
  }
  free(g) { this.mark.removeFromParent(); super.free(); }
}

// -------------------------------------------------------- stratosphere ----
export class Balloon extends Thing {
  static push = 1; static tagY = 4.2;
  make() {
    this.r = 3; this.fly = null; const c = this.spec.seed < 0.6 ? TEAL : AMBER;
    this.b = new THREE.Mesh(once('balG', () => { const g = new THREE.SphereGeometry(2.1, 28, 20), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y < 0) { const k = 1 - 0.30 * (y / -2.1) ** 2; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); p.setY(i, y * 1.22); } } g.computeVertexNormals(); return g; }), this.mat(ink({ color: c, gloss: 0.7, fragment: 'emit=uColor*(.10+.30*pow(1.-sat(dot(n,v)),2.)); base*=1.-.12*step(.92,fract(atan(vL.x,vL.z)*1.2732));' }))); this.root.add(this.b);
    const pk = once('payG', () => new Kit().add(box(1, 0.8, 0.8), PAPER).add(box(1.04, 0.18, 0.84), TEAL, { p: [0, 0.1, 0] }).add(cyl(0.02, 0.02, 3, 5), CREAM, { p: [0, 1.9, 0] }).add(cyl(0.03, 0.03, 0.9, 5), INK, { p: [0.3, -0.8, 0] }).done());
    this.pay = new THREE.Group(); this.pay.position.y = -2.6; const pm = new THREE.Mesh(pk, once('payM', () => painted({}))); pm.position.y = -3.3; this.pay.add(pm); this.root.add(this.pay); this.sw = new Spring(0, 0.8, 0.12); this.sq = new Spring(1, 2.4, 0.3); this.y = 1.2; this.y0 = this.y;
  }
  idle(dt, g) {
    this.sw.step(dt, Math.sin(this.t * 0.9) * 0.14); this.pay.rotation.z = this.sw.x; this.sq.step(dt, 1); const q = clamp(this.sq.x, 0.4, 1.7);
    if (this.fly) { // it leaves the way balloons leave
      const f = this.fly; f.t += dt; const w = f.t * 13; this.s += (g.fall.rate + 26) * dt * Math.exp(-f.t * 0.5); this.x += Math.cos(w) * 30 * dt; this.y += (Math.sin(w * 1.3) * 26 + 6) * dt; const k = Math.max(0.12, 1 - f.t * 0.6); this.b.scale.set(k, k * 1.25, k); this.b.rotation.z = -w; this.pay.visible = f.t < 0.05;
      g.fx.emit({ x: this.x, y: this.y, s: this.s, vs: g.fall.rate, color: CREAM, size: 0.5, life: 0.4, glow: 0.7 }); this.end = f.t > 1.7;
    } else { this.y = this.y0 + Math.sin(this.t * 0.8) * 0.5; this.b.scale.set(1 / Math.sqrt(q), q, 1 / Math.sqrt(q)); }
  }
  touch(g) { if (this.used) return; this.used = true; this.fly = { t: 0 }; g.tasks.complete('balloon'); g.sfx('squeal'); g.reward(55, 'balloon', this, { hit: 0.4 }); if (g.publish('balloon')) { g.ui.word('+1 paper', this.x, this.y + 4.2, this.s, 'gold'); g.lessons.cue('paper'); } g.fx.burst(14, this.x, this.y, this.s, { speed: 14, colors: CONFETTI, shape: SHAPE.CHIP, size: 0.3, life: 1.2, fwd: g.fall.rate, glow: 0.9 }); }
}

/** Scenery: a few molecules of it, tumbling past off to one side. */
export class Ozone extends Thing {
  make() {
    this.r = 0; this.flat = false; const k = once('o3', () => { const k = new Kit(); k.add(ball(0.5, 3), '#5fb8ff').add(ball(0.42, 3), '#e9f7ff', { p: [0.62, -0.36, 0] }).add(ball(0.42, 3), '#e9f7ff', { p: [-0.62, -0.36, 0] }); return k.done(); });
    this.L = Array.from({ length: 5 }, (_, i) => { const q = (n) => ((this.spec.seed * 97 + i * 13.7) * n) % 1; return { p: [(q(3.1) - 0.5) * 11, (q(5.3) - 0.5) * 9, (q(7.7) - 0.5) * 16], r: [q(2.3) * 6, q(4.1) * 6, q(6.7) * 6], s: 0.9 + q(1.9) * 0.9 }; });
    this.im = many(k, once('o3M', () => painted({ gloss: 0.9, fragment: 'emit=base*.18;' })), this.L); this.im.frustumCulled = false; this.root.add(this.im); this.o = new THREE.Object3D();
  }
  idle(dt, g) { if (this.z(g) > -110) g.lessons.cue('ozone'); this.L.forEach((l, i) => { this.o.position.set(...l.p); this.o.position.y += Math.sin(this.t * 0.7 + i * 2) * 0.6; this.o.rotation.set(l.r[0] + this.t * 0.5, l.r[1] + this.t * 0.35, l.r[2]); this.o.scale.setScalar(l.s); this.o.updateMatrix(); this.im.setMatrixAt(i, this.o.matrix); }); this.im.instanceMatrix.needsUpdate = true; }
}

// --------------------------------------------------------- troposphere ----
// Three levels of detail: a puff a few pixels wide doesn't need 4,500 triangles.
const puffGeo = (d = 4) => once('puffG' + d, () => lump(1, d, 0.10, 2));
const detail = (im, z, size = 1) => { const q = Math.abs(z) / size, d = q < 34 ? 14 : q < 110 ? 7 : 4; if (im.lod !== d) { im.lod = d; im.geometry = puffGeo(d); } };
export const puffMat = () => once('puffM', () => ink({ color: '#f1dcd2', near: 13, far: 950, uniforms: { uBolt: { value: 0 } }, vertex: 'float dd=vn(position.xy*2.3+position.z*3.)*.20+vn(position.yz*5.+position.x*4.+7.)*.09; p+=n*dd; n=normalize(n+.35*(vec3(vn(position.yz*4.+1.),vn(position.zx*4.+2.),vn(position.xy*4.+3.))-.5));', fragment: 'if(sat(dot(n,v))*2.1<ign(gl_FragCoord.xy+3.)*.9) discard; float bl=smoothstep(.45,-.7,dot(n,uUp)); base=mix(base,base*vec3(.36,.27,.55),bl*.9); emit=uKey*pow(sat(dot(-v,uSun)),5.)*pow(1.-sat(dot(n,v)),2.)*.55;' }));
export function puffs(r, n, w, h, d, flatBase = true) {
  const L = []; for (let i = 0; i < n; i++) { const a = r() * TAU, q = Math.sqrt(r()), x = Math.cos(a) * q * w, z = Math.sin(a) * q * d, k = 1 - q * 0.62; L.push({ p: [x, r.range(0, h) * k + (flatBase ? 0 : r.range(-h, 0) * 0.4 * k), z], r: [r() * 6, r() * 6, r() * 6], s: [r.range(3.4, 5.4) * (0.45 + k * 0.7), r.range(2.8, 4.4) * (0.45 + k * 0.7), r.range(3.4, 5.4) * (0.45 + k * 0.7)] }); } return L.concat(L.map((l, i) => ({ p: [l.p[0] * 1.12 + Math.sin(i * 5) * 2.4, l.p[1] * 1.25 + 1.2 + Math.cos(i * 3), l.p[2] + Math.sin(i * 7) * 2], r: l.r, s: l.s.map((q) => q * 0.55) })));
}
export class Cloud extends Thing { // decorative cumulus, kept clear of the lane
  make(g) { this.r = 0; this.flat = false; const q = this.spec.size || 1; this.im = many(puffGeo(), puffMat(), puffs(g.world.r, 13, 9.5, 6, 6)); this.im.scale.setScalar(q); this.root.add(this.im); this.len = 20 * q; }
  idle(dt, g) { this.root.quaternion.setFromUnitVectors(Y, U.uUp.value); detail(this.im, this.z(g), this.spec.size); }
}
const Y = new THREE.Vector3(0, 1, 0);
const anvil = () => ink({ color: '#8b7f9f', near: 9, uniforms: { bolt: { value: 0 } }, fdecl: 'uniform float bolt;', vertex: 'float dd=vn(position.xy*2.3+position.z*3.)*.22+vn(position.yz*5.+position.x*4.+7.)*.10; p+=n*dd; n=normalize(n+.35*(vec3(vn(position.yz*4.+1.),vn(position.zx*4.+2.),vn(position.xy*4.+3.))-.5));', fragment: 'if(sat(dot(n,v))*2.1<ign(gl_FragCoord.xy+3.)*.9) discard; float bl=smoothstep(.3,-.7,dot(n,uUp)); base=mix(base,vec3(.06,.04,.12),bl*.8); emit=vec3(.75,.65,1.3)*bolt*(.25+bl)*(.4+vn(vW.xy*.6+uTime*9.)); ' });
export class Storm extends Thing {
  static push = 1; static tagY = 8;
  make(g) {
    this.r = 7.5; this.flat = false; this.flick = 0; this.y = 1;
    this.m = this.mat(anvil());
    this.im = many(puffGeo(), this.m, puffs(g.world.r, 14, 9, 6, 6)); this.root.add(this.im); this.rain = 0;
  }
  idle(dt, g) {
    detail(this.im, this.z(g)); this.root.quaternion.setFromUnitVectors(Y, U.uUp.value); if (Math.random() < dt * 1.4) this.flick = 0.6; this.flick = damp(this.flick, 0, 7, dt); this.m.uniforms.bolt.value = this.flick * (0.6 + 0.4 * Math.random());
    if (this.rain > 0) { this.rain -= dt; for (let i = 0; i < 4; i++) g.fx.emit({ x: this.x + (Math.random() - 0.5) * 18, y: this.y - 2, s: this.s + (Math.random() - 0.5) * 10, vy: -34, vs: g.fall.rate * 0.4, color: '#a9c4ff', shape: SHAPE.STREAK, size: 0.12, life: 0.8, drag: 0.1, glow: 0.9 }); }
  }
  touch(g) { if (this.rain > 0 || this.done) return; this.done = this.used = true; this.rain = 3; this.flick = 4; g.tasks.complete('rain'); g.sky.flash = 0.8; g.bolt(this.x, this.y - 1, this.s, 3); g.sfx('thunder'); g.reward(95, 'lightning', this, { hit: 0.7 }); }
}

/** The field inside a thundercloud: plus at the top, minus at the bottom, and a
 *  billion volts between them. This is the one push that muons really get, and
 *  the one that has been measured with them. */
export class Field extends Rail {
  make(g) {
    super.make(); this.name = 'thundercloud'; this.kind = 'field'; this.len = this.spec.len || 220; this.w = 4.6; this.pull = 1.6; this.r = 0; this.ph = this.spec.seed * TAU; this.flick = 0; this.volts = g.fall.storm;
    const n = 26, tube = (R) => (u, v) => { const a = v * TAU; return [this.px(u) + Math.cos(a) * R, Math.sin(a) * R, -u]; };
    this.m = this.mat(light({ uniforms: { hot: { value: 0 } }, fdecl: 'uniform float hot;', fragment: `float c=vUv.y*${n}., id=floor(c), rn=hash(vec2(id,3.)), d=abs(fract(c)-.5); float line=exp(-d*d*90.), run=fract(vUv.x*5.-uTime*(.9+rn*.5)+rn); a=line*(.13+(1.+hot)*.75*smoothstep(.45,1.,run)*smoothstep(1.,.97,run)); a*=smoothstep(0.,.04,vUv.x)*smoothstep(1.,.96,vUv.x); col=mix(vec3(1.,.66,.28),vec3(.42,.50,1.),smoothstep(.1,.9,vUv.x)); col=mix(col,vec3(1.),.35*smoothstep(.8,1.,run));` }));
    this.tube = new THREE.Mesh(strip(this.len, 60, n * 2, tube(6.2)), this.m); this.tube.frustumCulled = false; this.root.add(this.tube);
    const bar = (w, h) => box(w, h, 0.3), sign = (key, plus, color) => { const L = []; for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + 0.26, u = (plus ? 5 : this.len - 5) + (i % 3) * 3; L.push({ p: [this.px(u) + Math.cos(a) * 7.2, Math.sin(a) * 7.2, -u], s: 1 }); } const im = many(once(key, () => { const k = new Kit(); k.add(bar(1.7, 0.42), color); if (plus) k.add(bar(0.42, 1.7), color); return k.done(); }), once(key + 'M', () => painted({ fragment: 'emit=base*1.1;' })), L); im.frustumCulled = false; this.root.add(im); };
    sign('plusG', true, '#ffb347'); sign('minusG', false, '#7f8cff');
    const r = g.world.r, L = []; for (let i = 0; i < 30; i++) { const u = (i / 29) * this.len, side = i % 2 ? 1 : -1, y = r.range(-9, 7), k = r.range(4.2, 7.2); L.push({ p: [this.px(u) + side * r.range(13, 19), y, -u], r: [r() * 6, r() * 6, r() * 6], s: [k, k * 0.85, k] }); }
    this.c = this.mat(anvil()); this.im = many(puffGeo(7), this.c, L); this.im.frustumCulled = false; this.root.add(this.im); this.lane(-1.8);
  }
  px(u) { return Math.sin((u / 150) * TAU + this.ph) * 3.4 * smooth(0, 50, u); }
  idle(dt, g) { super.idle(dt, g); const h = this.m.uniforms.hot; h.value = damp(h.value, this.on ? 1 : 0, 6, dt); if (Math.random() < dt * (this.on ? 3 : 1.2)) this.flick = this.on ? 1 : 0.6; this.flick = damp(this.flick, 0, 7, dt); this.c.uniforms.bolt.value = this.flick * (0.6 + 0.4 * Math.random()); }
  enter(g) { g.surfStart('field'); g.sfx('thunder'); }
  spray(g) { if (Math.random() < 0.7) g.fx.emit({ x: g.lead.pos.x + (Math.random() - 0.5) * 5, y: (Math.random() - 0.5) * 5, s: g.s + 6, vs: g.fall.rate * 0.4, color: Math.random() < 0.5 ? '#ffc98a' : '#a9b4ff', shape: SHAPE.STREAK, size: 0.12, life: 0.5, glow: 1.6 }); }
  free(g) { this.tube.geometry.dispose(); super.free(g); }
}

export class Birds extends Thing {
  static push = 1;
  make() {
    this.r = 6; this.sc = 0; const g = once('birdG', () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.55, 0, 0, 0.5, 1.25, 0, 0.12, 0, 0, -0.55, -1.25, 0, 0.12, 0, 0, 0.5, 0, 0, 0.3, 0.2, 0, 0.8, -0.2, 0, 0.8], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(18), 2)); g.computeVertexNormals(); return g; });
    this.m = this.mat(ink({ color: '#2a1f3a', side: THREE.DoubleSide, uniforms: { sc: { value: 0 } }, vdecl: 'uniform float sc;', vertex: `float id=0.;\n#ifdef USE_INSTANCING\n id=instanceMatrix[3].x*1.7+instanceMatrix[3].z;\n#endif\n float fl=sin(uTime*(9.+sc*16.)+id*2.); p.y+=abs(p.x)*fl*.75; p.x*=1.-.12*abs(fl);`, fragment: 'emit=uKey*pow(1.-abs(dot(n,v)),2.)*.25;' }));
    this.L = []; for (let i = 0; i < 27; i++) { const k = Math.ceil(i / 2), d = i % 2 ? 1 : -1; this.L.push({ p: [d * k * 0.95 + Math.sin(i * 7) * 0.4, Math.sin(i * 3) * 0.5, k * 1.0 + Math.cos(i * 5) * 0.4], v: [d * (6 + (i * 37 % 13)) + Math.sin(i * 9) * 5, 5 + (i * 53 % 15), -(i * 29 % 22)] }); }
    this.im = many(g, this.m, this.L); this.root.add(this.im); this.o = new THREE.Object3D(); this.y = 0.6; this.flat = false;
  }
  idle(dt, g) {
    this.x += this.sc ? 0 : Math.sin(this.t * 0.5) * dt * 1.5; if (!this.sc) return; this.sc += dt; this.m.uniforms.sc.value = Math.exp(-this.sc * 0.6); this.s += g.fall.rate * 0.93 * dt * Math.exp(-this.sc * 0.8);
    this.L.forEach((l, i) => { const e = 1 - Math.exp(-this.sc * 1.6); this.o.position.set(l.p[0] + l.v[0] * e, l.p[1] + l.v[1] * e, l.p[2] + l.v[2] * e); this.o.rotation.set(0, -l.v[0] * 0.09, -l.v[0] * 0.03); this.o.updateMatrix(); this.im.setMatrixAt(i, this.o.matrix); }); this.im.instanceMatrix.needsUpdate = true;
  }
  touch(g) { if (this.used) return; this.used = true; this.sc = 0.001; g.tasks.complete('birds'); g.sfx('birds'); g.reward(42, 'birds', this, { chain: 2, hit: 0.2 }); g.fx.burst(18, this.x, this.y, this.s, { speed: 12, colors: [CREAM, '#cbb9c9'], shape: SHAPE.CHIP, size: 0.22, life: 1.5, fwd: g.fall.rate * 0.97, drag: 1.2, glow: 0.8 }); }
}

const planeGeo = () => {
  const k = new Kit(), W = '#f2e7d8'; k.add(cyl(1.75, 1.75, 17, 24), W, { r: [0, 0, Math.PI / 2] }).add(new THREE.SphereGeometry(1.75, 24, 14), W, { p: [8.5, 0, 0], s: [1.5, 1, 1] }).add(cyl(1.75, 0.5, 6, 24), W, { p: [-11.4, 0.35, 0], r: [0, 0, -Math.PI / 2 - 0.09] });
  k.add(cyl(1.78, 1.78, 17, 24), '#f0402f', { p: [0, -0.02, 0], r: [0, 0, Math.PI / 2], s: [0.22, 1, 1.004] });
  for (const d of [-1, 1]) { k.add(box(4.2, 0.22, 11), W, { p: [-1.6, -0.7, d * 6.2], r: [0, d * -0.38, 0] }).add(box(1.4, 0.7, 0.16), '#f0402f', { p: [-4.2, -0.3, d * 11.6] }).add(cyl(0.68, 0.6, 2.4, 16), LILAC, { p: [0.4, -1.4, d * 4.9], r: [0, 0, Math.PI / 2] }).add(box(1.8, 0.16, 4), W, { p: [-12.6, 0.8, d * 2.3], r: [0, d * -0.4, 0] });
    for (let i = 0; i < 12; i++) k.add(box(0.42, 0.52, 0.08), AMBER, { p: [-6.6 + i * 1.18, 0.55, d * 1.70] }); k.add(box(0.9, 0.5, 0.1), '#2b2350', { p: [9.7, 0.65, d * 1.12], r: [0, d * -0.5, 0] }); }
  k.add(box(2.6, 4.2, 0.2), '#f0402f', { p: [-12.8, 2.6, 0], r: [0, 0, 0.35] }); return k.done();
};
/** An airliner crossing your lane. It holds its side, so there is always room
 *  in front of the nose, but not much. */
export class Airplane extends Machine {
  static tagY = 5.6;
  make() { this.r = 8.2; this.flat = false; this.dir = this.spec.side; this.at = this.x; this.m = this.mat(painted({ gloss: 0.6, uniforms: { fl: { value: 1 } }, fdecl: 'uniform float fl;', fragment: 'emit=vec3(1.,.62,.22)*step(.75,base.r)*step(.3,base.g)*step(base.b,.12)*fl;' + RIM })); this.b = new THREE.Mesh(once('planeG', planeGeo), this.m); this.b.scale.setScalar(0.72); this.b.rotation.y = this.dir > 0 ? 0 : Math.PI; this.root.add(this.b); this.y = 0.3; this.roll = new Spring(0, 0.8, 0.25);
    this.lamps(this.b, [[-4.2, -0.2, 11.9, '#ff3b30'], [-4.2, -0.2, -11.9, '#46ff9a'], [-13.6, 4.6, 0, '#ffffff'], [0, 1.95, 0, '#ff3b30'], [10.2, -0.5, 0, '#ffffff', 0.5], [0, -1.95, 0, '#ff3b30']]); }
  idle(dt, g) {
    if (!this.used) { this.x = this.at - this.dir * clamp((this.s - g.s) * 0.05, -20, 26); if (g.playing && this.z(g) > 3) { this.used = true; g.tasks.complete('airplane'); } }
    this.roll.step(dt, 0); this.b.rotation.x = this.roll.x + Math.sin(this.t * 0.6) * 0.03; this.m.uniforms.fl.value = this.hurt > 0.05 ? (Math.sin(this.t * 61) + Math.sin(this.t * 37) > 0.1 ? 3.4 : 0) : 1.1;
  }
  touch(g) { this.used = true; this.roll.kick(this.dir * 2.2); g.hazard(80, 'airplane', { x: g.lead.pos.x, y: 0, s: this.s }, ['#f2e7d8', '#f0402f', AMBER]); this.short(g); this.s += 26; }
}

// --------------------------------------------------------- underground ----
export class Tomb extends Thing {
  static push = 1; static tagY = 4;
  make() {
    this.r = 3.2; this.lift = new Spring(0, 1.4, 0.5); this.m = this.mat(painted({ uniforms: { k: { value: 0.3 } }, fdecl: 'uniform float k;', fragment: 'vec2 q=vL.xy*vec2(2.2,2.6); float gl=step(.72,h21(floor(q*1.6)))*step(.2,fract(q.x*1.6))*step(.25,fract(q.y*1.6))*step(.9,abs(n.z)); emit=vec3(1.,.62,.18)*gl*k;' }));
    this.b = new THREE.Mesh(once('tombG', () => { const k = new Kit(); k.add(box(4.2, 2.1, 2), '#b79a68').add(box(4.5, 0.3, 2.3), '#d3b880', { p: [0, -1.15, 0] }).add(box(0.4, 2.2, 2.1), '#8f7448', { p: [-1.6, 0, 0] }).add(box(0.4, 2.2, 2.1), '#8f7448', { p: [1.6, 0, 0] }); return k.done(); }), this.m);
    this.lid = new THREE.Mesh(once('lidG', () => { const k = new Kit(); k.add(box(4.6, 0.42, 2.3), '#dcc48f', { p: [0, 0, 0] }).add(ball(0.62, 3), '#e7b24c', { p: [-1.4, 0.32, 0], s: [1, 0.6, 0.9] }).add(box(2.3, 0.3, 1.2), '#e7b24c', { p: [0.4, 0.3, 0] }).add(box(0.24, 0.34, 1.24), '#3f7f9a', { p: [0, 0.31, 0] }).add(box(0.24, 0.34, 1.24), '#3f7f9a', { p: [0.8, 0.31, 0] }); return k.done(); }), this.m); this.root.add(this.b, this.lid); this.root.rotation.set(0.35, this.spec.side * 0.4, this.spec.side * 0.2); this.y = -0.4;
  }
  idle(dt) { this.lift.step(dt, this.used ? 2.4 : 0); this.lid.position.set(this.lift.x * 0.5, 1.3 + this.lift.x, 0); this.lid.rotation.z = this.lift.x * 0.35; this.m.uniforms.k.value = (this.used ? 5 : 0.8) + Math.sin(this.t * 3) * 0.3; }
  touch(g) { if (this.used) return; this.used = true; this.knock = { vs: g.fall.rate * 1.0 + 16, vx: 0, vy: 0, drag: 1.3 }; g.tasks.complete('tomb'); g.dig('tomb', this); g.fx.burst(30, this.x, this.y + 1, this.s, { speed: 11, colors: [AMBER, '#ffe9a8'], size: 0.3, life: 1.6, up: 5, fwd: g.fall.rate }); }
}
/** A hollow in the rock, lined with crystals. Nothing in it: that's the point. */
export class Cave extends Thing {
  static push = 1; static tagY = 5.6;
  make(g) {
    this.r = 3.7; this.flat = false; this.y = 0; const r = g.world.r, L = [], n = 34; for (let i = 0; i < n; i++) { const a = (i / n) * TAU + r.range(-0.07, 0.07), q = r.range(4.7, 5.0), z = r.range(-1.2, 0.7), l = r.range(0.5, 1.15); L.push({ p: [Math.cos(a) * q, Math.sin(a) * q, z], r: [0, 0, a + Math.PI / 2 + r.range(-0.35, 0.35)], s: [r.range(0.5, 0.85), l, 0.7] }); }
    this.m = this.mat(ink({ color: '#1f7f78', gloss: 1.6, flat: true, uniforms: { k: { value: 0 } }, fdecl: 'uniform float k;', fragment: 'emit=mix(vec3(.03,.42,.34),vec3(.5,1.3,1.05),pow(1.-sat(dot(n,v)),1.6))*(.55+.25*sin(uTime*2.+vL.y*3.)+k);' }));
    this.im = many(once('crysG', () => { const q = new THREE.ConeGeometry(0.5, 1.8, 6, 1); return q; }), this.m, L); this.root.add(this.im);
    this.hole = new THREE.Mesh(once('caveG', () => new THREE.CircleGeometry(4.9, 40)), once('caveM', () => light({ blending: THREE.NormalBlending, fragment: 'float r=length(vUv-.5)*2.; col=mix(vec3(.004,.012,.016),vec3(.02,.20,.17),pow(r,5.)); a=.92*smoothstep(1.,.96,r);' }))); this.hole.position.z = -1.8; this.hole.renderOrder = 6; this.root.add(this.hole);
    this.root.add(new THREE.Mesh(once('rimG', () => { const q = new THREE.TorusGeometry(5.7, 1.05, 7, 26), p = q.attributes.position, h = (i) => Math.sin(i * 12.9898) * 43758.5453 % 1; for (let i = 0; i < p.count; i++) { const k = 1 + 0.07 * h(Math.round(p.getX(i) * 9) + Math.round(p.getY(i) * 7) * 31 + Math.round(p.getZ(i) * 5) * 57); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } return q; }), once('rimM', () => ink({ color: '#5d3a44', flat: true, gloss: 0.3, fragment: 'emit=vec3(.02,.30,.24)*smoothstep(5.5,4.7,length(vL.xy));' }))));
  }
  idle(dt) { const k = this.m.uniforms.k; k.value = damp(k.value, 0, 2.2, dt); }
  touch(g) { this.used = true; this.hole.visible = false; this.m.uniforms.k.value = 2.4; g.tasks.complete('cave'); g.dig('cave', this); g.fx.burst(30, g.lead.pos.x, 0, this.s, { speed: 15, colors: [TEAL, '#c8fff2', CREAM], shape: SHAPE.CHIP, size: 0.26, life: 1.2, fwd: g.fall.rate, glow: 1.8 }); }
}
export class Oil extends Thing {
  static push = -1; static tagY = 4;
  make() {
    this.r = 3.6; this.wob = new Spring(0, 2.4, 0.13); this.m = this.mat(ink({ color: '#0b0812', gloss: 2.5, uniforms: { w: { value: 0 } }, vdecl: 'uniform float w;', vertex: 'p*=1.+.07*sin(p.x*2.+uTime*1.6)+.05*sin(p.y*3.-uTime*2.)+w*sin(p.y*3.4+uTime*12.)*.3;', fragment: 'float f=1.-sat(dot(n,v)); emit=(.5+.5*cos(6.283*(f*1.5+vec3(0.,.33,.67)+vn(vL.xy*.8+uTime*.2))))*pow(f,1.5)*.65;' }));
    this.b = new THREE.Mesh(once('oilG', () => ball(2.5, 16)), this.m); this.root.add(this.b); this.y = -0.2;
  }
  idle(dt) { this.wob.step(dt, 0); this.m.uniforms.w.value = this.wob.x; if (this.used) this.b.scale.multiplyScalar(Math.exp(-dt * 1.8)); }
  touch(g) { if (this.used) return; this.used = true; this.wob.kick(6); this.knock = { vs: g.fall.rate + 12, vx: 0, vy: 0, drag: 1.4 }; g.hazard(70, 'oil', this, ['#20123a', '#3b1f55', CORAL]); g.fx.burst(34, this.x, this.y, this.s, { speed: 17, colors: ['#20123a', '#3b1f55', '#ffb03a'], shape: SHAPE.CHIP, size: 0.42, life: 1.4, up: 9, fwd: g.fall.rate * 1.02, g: 14, glow: 0.8, drag: 0.8 }); }
}
export class Tunnel extends Rail {
  make() {
    super.make(); this.name = 'tunnel'; this.kind = 'tunnel'; this.len = 200; this.w = 3.6; this.gain = 70; this.pull = 4; this.r = 0;
    const arch = once('archG', () => { const k = new Kit(); for (const d of [-1, 1]) k.add(box(0.6, 7, 0.7), '#8a5a3c', { p: [d * 4.3, 0, 0] }); k.add(box(9.8, 0.7, 0.8), '#a06a44', { p: [0, 3.7, 0] }).add(box(9, 0.25, 0.8), '#5b3a2c', { p: [0, -3.3, 0] }).add(box(0.5, 1.8, 0.5), '#8a5a3c', { p: [-3.6, 2.9, 0], r: [0, 0, 0.8] }).add(box(0.5, 1.8, 0.5), '#8a5a3c', { p: [3.6, 2.9, 0], r: [0, 0, -0.8] }); return k.done(); });
    const L = [], G = [], n = 15; for (let i = 0; i < n; i++) { const u = (i / (n - 1)) * this.len, x = this.px(u); L.push({ p: [x, 0, -u] }); G.push({ p: [x + (i % 2 ? 2.6 : -2.6), 2.5, -u + 0.6], s: 0.34 }); }
    this.root.add(many(arch, once('archM', () => painted({})), L), many(once('lampG', () => ball(1, 2)), once('lampM', () => ink({ color: '#331', emissive: '#ffb45a', glow: 5 })), G));
    const rails = strip(this.len, 60, 1, (u, v) => [this.px(u) + (v - 0.5) * 2.6, -3.1, -u]); this.g0 = rails; const m = new THREE.Mesh(rails, this.mat(light({ fragment: 'float q=abs(abs(vUv.y-.5)-.42); col=vec3(1.,.6,.3); a=smoothstep(.06,.02,q)*.8+step(.86,fract(vUv.x*70.))*.16;' }))); m.frustumCulled = false; this.root.add(m); this.lane(-2.6);
  }
  px(u) { return Math.sin(u * 0.022 + this.spec.seed * 6) * 5 * smooth(0, 50, u); }
  enter(g) { g.surfStart('tunnel'); g.dig('tunnel', this, true); }
  free(g) { this.g0.dispose(); super.free(g); }
}
export class Ore extends Thing {
  static push = -1; static tagY = 3.8;
  make() { this.r = 2.2; this.b = new THREE.Mesh(once('oreG', () => lump(2.1, 3, 0.35, 7, true)), once('oreM', () => ink({ color: '#3a2b3c', flat: true, gloss: 0.6, fragment: 'float ve=smoothstep(.035,.0,abs(vn(vL.xy*1.5+vL.z)-.5)); emit=vec3(1.5,.25,.10)*ve*(1.1+.5*sin(uTime*4.))+vec3(1.,.16,.08)*pow(1.-sat(dot(n,v)),3.);' }))); this.root.add(this.b); this.root.rotation.set(this.t, this.t * 2, 0); }
  touch(g) { this.used = true; g.hazard(75, 'ore', this, ['#3a2b3c', CORAL]); if (g.chain.phased) this.root.visible = false; }
}
export class Fossil extends Thing { // scenery: what else is down here
  make() {
    this.r = 0; const kind = this.spec.kind;
    const g = once('fos' + kind, () => { const k = new Kit(), c = '#d8c7a4'; if (kind === 0) for (let i = 0; i < 64; i++) { const a = i * 0.27, r = 0.35 * Math.exp(a * 0.155), q = r * 0.34; k.add(ball(1, 2), i % 2 ? c : '#b39b78', { p: [Math.cos(a) * r, Math.sin(a) * r, 0], s: [q, q, q * 0.8] }); }
      else { for (let i = 0; i < 26; i++) { const u = i / 25, x = (u - 0.5) * 24, y = Math.sin(u * 5) * 1.4; k.add(ball(1, 1), c, { p: [x, y, 0], s: 0.5 - 0.3 * Math.abs(u - 0.4) }); if (i > 6 && i < 18) for (const d of [-1, 1]) k.add(torus(2.3 - Math.abs(i - 12) * 0.13, 0.11, 5, 14, 2.5), '#c9b48e', { p: [x, y - 1.9, d * 0.1], r: [0, Math.PI / 2 + d * 0.12, 0], s: [d, 1, 1] }); } k.add(lump(1.5, 3, 0.15, 3), c, { p: [13.2, 1, 0], s: [1.7, 0.9, 0.9] }).add(box(2.6, 0.3, 0.9), c, { p: [13.8, -0.6, 0], r: [0, 0, -0.25] }).add(ball(0.32, 2), '#181018', { p: [13, 1.4, 1.0] }); } return k.done(); });
    const m = new THREE.Mesh(g, once('fosM', () => painted({ side: THREE.DoubleSide }))); m.scale.setScalar(kind ? 1.1 : 0.95); this.root.add(m); this.root.rotation.set(0.1, this.x > 0 ? -0.45 : 0.45, kind ? 0.2 : this.t);
  }
}
/** A bedding plane: a contour map you punch through. */
export class Sheet extends Thing {
  make() {
    this.r = 0; this.flat = false; this.hit = -1; this.m = this.mat(light({ uniforms: { hit: { value: -1 }, hx: { value: 0 }, c: { value: lin(this.spec.color || CORAL) }, sd: { value: this.spec.seed * 40 } }, fdecl: 'uniform float hit,hx,sd; uniform vec3 c;', fragment: 'vec2 q=vL.xy; float r=length(q); float f=vn(q*.030+sd)*8.+vn(q*.09+sd)*2.; float w=fwidth(f)*1.1; float ln=smoothstep(w*1.6,w*.3,abs(fract(f)-.5)); col=c; a=ln*.40*smoothstep(130.,30.,r)*smoothstep(1.5,.2,w); if(hit>=0.){ float k=length(q-vec2(hx,0.))-hit*95.; a+=exp(-k*k*.02)*exp(-hit*2.6)*(.05+ln*2.2); }' }));
    const p = new THREE.Mesh(once('sheetG', () => new THREE.PlaneGeometry(260, 260)), this.m); p.rotation.x = -Math.PI / 2; this.root.add(p);
  }
  idle(dt, g) { this.root.quaternion.setFromUnitVectors(Y, U.uUp.value); const h = this.m.uniforms.hit; if (h.value < 0 && this.z(g) > -3) { h.value = 0; this.m.uniforms.hx.value = g.lead.pos.x; g.sfx('strata'); } else if (h.value >= 0) h.value += dt; }
}

// ------------------------------------------------- things in your way ----
const RIM = 'emit+=vec3(1.,.12,.06)*pow(1.-sat(dot(n,v)),2.5)*1.3;';

/** A spent rocket stage, tumbling across your lane. It is where you are when
 *  you get there, so the trick is to be somewhere else. */
export class Booster extends Machine {
  static tagY = 5;
  make() {
    this.r = 3.2; this.flat = false; this.at = this.x; this.from = this.spec.side;
    const k = once('boostG', () => { const k = new Kit(), z = [0, 0, Math.PI / 2]; k.add(cyl(1.25, 1.25, 6.4, 20), '#d9cfbd', { r: z }).add(cyl(1.28, 1.28, 0.5, 20), '#7a3230', { p: [1.9, 0, 0], r: z }).add(cyl(1.28, 1.28, 0.24, 20), '#4a4256', { p: [-1.4, 0, 0], r: z }).add(cyl(0.45, 1.05, 1.6, 18, true), '#5b5266', { p: [-4, 0, 0], r: [0, 0, -Math.PI / 2] }).add(cyl(0.7, 1.25, 0.9, 18), '#b8ad9c', { p: [3.6, 0, 0], r: [0, 0, -Math.PI / 2] }); for (let i = 0; i < 4; i++) k.add(box(1.3, 0.1, 1), '#7a3230', { p: [-2.6, Math.cos(i * 1.571) * 1.6, Math.sin(i * 1.571) * 1.6], r: [i * 1.571 + 1.571, 0, 0] }); return k.done(); });
    this.b = new THREE.Mesh(k, once('boostM', () => painted({ side: THREE.DoubleSide, gloss: 0.5, fragment: RIM }))); this.root.add(this.b);
    this.lamps(this.b, [[4.2, 0, 0, '#ffffff'], [1.9, 1.35, 0, '#ff3b30'], [1.9, -1.35, 0, '#ff3b30'], [-1.4, 0, 1.35, '#ffb03a'], [-1.4, 0, -1.35, '#ffb03a']]);
  }
  idle(dt, g) { this.b.rotation.z += dt * 0.9 * this.from; this.b.rotation.y += dt * 0.5; if (!this.used) this.x = this.at + this.from * clamp((this.s - g.s) * 0.07, 0, 34); }
  touch(g) { this.used = true; this.punt(g, 0.8); g.hazard(85, 'rocket', this, ['#d9cfbd', '#7a3230', CORAL]); this.short(g); }
}

/** A stretch of stuff. Crossing all of it costs `cost`, whatever your speed, so
 *  getting out early always pays. Red hatching, red arrows pointing back. */
class Drag extends Thing {
  static push = -1;
  make(g) {
    this.r = 0; this.flat = false; this.len = this.spec.len || 110; this.w = 5.4; this.cost = 70; this.in = false; this.lost = 0; const c = this.constructor; this.signs = [{ x: 0, y: this.w * 0.62 + 2.6, push: -1 }];
    this.shell = new THREE.Mesh(once('dragG', () => cyl(1, 1, 1, 48, true).rotateX(Math.PI / 2)), this.mat(light({ blending: THREE.NormalBlending, uniforms: { L: { value: this.len }, hot: { value: 0 } }, fdecl: 'uniform float L,hot;', fragment: 'float e=min(vUv.y,1.-vUv.y)*L; float q=fract(vUv.x*14.+(vUv.y*L)*.085+uTime*.35); float h=smoothstep(.0,.06,q)*smoothstep(.40,.34,q); float hoop=smoothstep(1.1,.5,e); col=vec3(1.,.13,.07)*(1.2+hot); a=(h*(.24+.10*hot)*smoothstep(4.,46.,dist)+hoop*.8*smoothstep(3.,16.,dist));' })));
    this.shell.scale.set(this.w, this.w * 0.62, this.len); this.shell.position.z = -this.len / 2; this.root.add(this.shell, arrows(this.len, -1, () => 0, -1.5)); this.fill(g, c);
  }
  spots(g, n, s) { const r = g.world.r, L = []; for (let i = 0; i < n; i++) { const a = r() * TAU, q = Math.sqrt(r()) * 0.92; L.push({ p: [Math.cos(a) * q * this.w, Math.sin(a) * q * this.w * 0.6, -r() * this.len], r: [r() * 6, r() * 6, r() * 6], s: typeof s === 'number' ? s : r.range(...s) }); } return L; }
  idle(dt, g) {
    const u = g.s - this.s, on = g.playing && !this.used && u > 0 && u < this.len && Math.abs(g.lead.pos.x - this.x) < this.w; this.shell.material.uniforms.hot.value = damp(this.shell.material.uniforms.hot.value, on ? 1 : 0, 9, dt);
    if (on) { this.lost += g.drag((this.cost * g.fall.rate * dt) / this.len, this, dt); this.in = true; } else if (this.in) { this.in = false; if (this.lost < 0) g.dragged(this); this.lost = 0; }
  }
}
export class Ash extends Drag {
  name = 'ash';
  fill(g) { const m = once('ashM', () => ink({ color: '#33222c', near: 13, vertex: 'float dd=vn(position.xy*2.3+position.z*3.)*.22+vn(position.yz*5.+position.x*4.+7.)*.10; p+=n*dd;', fragment: 'if(sat(dot(n,v))*2.1<ign(gl_FragCoord.xy+3.)*.9) discard; float em=smoothstep(.80,.92,vn(vL.xy*9.+vL.z*8.+uTime*.25)); emit=vec3(1.5,.16,.05)*em+vec3(.9,.09,.05)*pow(1.-sat(dot(n,v)),2.)*.5;' })); const im = many(puffGeo(), m, puffs(g.world.r, 17, this.w * 0.72, 2.2, this.len * 0.44).map((l) => ({ ...l, p: [l.p[0], l.p[1] - 0.8, l.p[2] - this.len / 2], s: l.s.map((q) => q * 0.36) }))); this.root.add(im); }
}
export class Dust extends Drag {
  name = 'dust';
  fill(g) { this.root.add(many(once('dustG', () => lump(1, 1, 0.35, 2, true)), once('dustM', () => ink({ color: '#8a5a55', flat: true, fragment: RIM })), this.spots(g, 90, [0.10, 0.42]))); }
}
export class Hail extends Drag {
  name = 'hail';
  fill(g) { this.root.add(many(once('hailG', () => ball(1, 1)), once('hailM', () => ink({ color: '#dfeaf5', gloss: 1, flat: true, vertex: 'float id=0.;\n#ifdef USE_INSTANCING\n id=instanceMatrix[3].x*3.1+instanceMatrix[3].z*.37;\n#endif\n p.y-=(fract(uTime*1.3+id)-.5)*26.;', fragment: 'emit=vec3(1.,.16,.10)*pow(1.-sat(dot(n,v)),2.)*.7;' })), this.spots(g, 110, 0.27).map((l) => ({ ...l, r: [0, 0, 0] })))); }
}

/** Shielding: what physicists stack up when they want you to stop. Someone
 *  left a gap. `x` is the middle of it. */
export class Lead extends Thing {
  static push = -1;
  make(g) {
    this.r = 60; this.flat = false; this.gap = 4.4; const L = [], r = g.world.r, W = 3.5, H = 1.55; this.y = 0;
    for (let j = 0; j < 5; j++) for (let i = -8; i <= 8; i++) { const wx = i * W + (j % 2 ? W / 2 : 0), x = wx - this.x; if (Math.abs(x) < this.gap + W / 2 || Math.abs(wx) > 25) continue; L.push({ p: [x, (j - 2) * H, r.range(-0.12, 0.12)], r: [0, r.range(-0.03, 0.03), 0] }); }
    this.L = L; this.im = many(once('leadG', () => box(3.4, 1.45, 1.8)), once('leadM', () => ink({ color: '#5a5a72', gloss: 0.7, fragment: 'vec3 q=abs(vL)/vec3(1.7,.725,.9); float ed=max(min(q.x,q.y),max(min(q.y,q.z),min(q.x,q.z))); emit=vec3(1.5,.16,.07)*smoothstep(.86,.98,ed)*(.75+.35*sin(uTime*4.));' })), L); this.root.add(this.im);
    const jamb = once('jambG', () => { const k = new Kit(); for (const d of [-1, 1]) k.add(box(0.22, 8.2, 2), '#ffffff', { p: [d * 4.5, 0, 0] }); return k.done(); }); this.root.add(new THREE.Mesh(jamb, once('jambM', () => ink({ color: '#0b2a26', emissive: TEAL, glow: 2.2 }))));
    this.signs = [{ x: 0, y: 1.2, push: 1 }, ...[-1, 1].filter((d) => Math.abs(this.x + d * 11) < 19).map((d) => ({ x: d * 11, y: 5.6, push: -1 }))];
  }
  touch(g) {
    this.used = true; const dx = g.lead.pos.x - this.x; if (Math.abs(dx) < this.gap - 0.1) return g.reward(34, 'gap', { x: this.x, y: 0, s: this.s }, { hit: 0.2 });
    const o = new THREE.Object3D(); o.scale.setScalar(0.0001); o.updateMatrix(); this.L.forEach((l, i) => { if (Math.abs(l.p[0] - dx) < 3.6) this.im.setMatrixAt(i, o.matrix); }); this.im.instanceMatrix.needsUpdate = true;
    g.hazard(95, 'lead', { x: g.lead.pos.x, y: 0, s: this.s + 1 }, ['#5a5a72', '#8a8aa6', CORAL]);
  }
}
