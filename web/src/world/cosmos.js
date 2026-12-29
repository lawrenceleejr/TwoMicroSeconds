// The end of the game: from the edge of the air out to the whole galaxy, in one
// move, with the dark matter wind blowing through all of it; on until the galaxy
// is a point of light; and then back in the dark, in LZ, on 16 June 2023: a
// glimmer near the bottom, electrons drifting up, and a flash at the top.
//
// It hangs in front of the camera, so it is laid out in camera space with
// everything about 100 units away. Sizes are true at every moment: one number,
// the log of how many km a unit is, takes you from 10^2 to 10^16.
import * as SEEN from './lz230616.js';
import * as THREE from 'three';
import { COMMON, U, lin } from '../render/glsl.js';
import { ease, lerp, rng, sat, smooth, TAU } from '../core/math.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), D = 100;
const EARTH = 6371, AU = 1.496e8, LY = 9.461e12, DISC = 52000 * LY, HOME = 26000 * LY, R0 = D * 1200 / 1305; // the sky's own planet, seen from the end of the rise
const KEYS = [Math.log(EARTH / R0), Math.log(EARTH / 17), Math.log(AU / 30), Math.log(DISC / 36)];
/** Seconds after it starts: Earth, the Sun, the galaxy, each a move and a rest. */
export const COSMOS = { FROM: 11.4, EARTH: [0.4, 4.2], SUN: [8.2, 11.2], GALAXY: [14.6, 17.8], OUT: [21.4, 24.8], DARK: 25.3, S1: 30.4, S2: 35.4, END: 43.4 };
const HIT = V(0.52, -0.637, 0.36), TOP = V(0.52, 1.06, 0.36);
const WIND = V(0.84, -0.24, 0.48).normalize(), ORBIT = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.42, 0, -0.16)), DISK = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.72, 0.2, -0.34));
const ON = 2.2, SUN_AT = V(-Math.cos(ON), 0, -Math.sin(ON)).applyQuaternion(ORBIT), CORE_AT = V(-0.62, 0, -0.78).applyQuaternion(DISK);
const over = { transparent: true, depthTest: false, depthWrite: false }, add = { ...over, blending: THREE.AdditiveBlending, premultipliedAlpha: true };
const NOISE = `float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
  float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 e=vec2(0.,1.);return mix(mix(mix(h31(i),h31(i+e.yxx),f.x),mix(h31(i+e.xyx),h31(i+e.yyx),f.x),f.y),mix(mix(h31(i+e.xxy),h31(i+e.yxy),f.x),mix(h31(i+e.xyy),h31(i+e.yyy),f.x),f.y),f.z);}
  float f3(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n3(p);p=p*2.03+7.7;a*=.5;}return s;}`;

/** Points with their own colour and size, in world units, never under a pixel. */
function dust(n, fn, soft = 7) {
  const p = new Float32Array(n * 3), c = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const [at, col, size] = fn(i); p.set(at, i * 3); c.set([...col, size], i * 4); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('c', new THREE.BufferAttribute(c, 4));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ ...add, uniforms: { k: { value: 1 }, px: { value: 700 }, unit: { value: 1 } },
    vertexShader: 'attribute vec4 c; uniform float k,px,unit; varying vec3 v; void main(){ vec4 q=modelViewMatrix*vec4(position,1.); float s=c.w*unit*px/max(-q.z,1.), w=max(s,1.6); v=c.rgb*k*min(1.,s*s/(w*w)+.12)*smoothstep(2.,14.,-q.z); gl_PointSize=min(w,90.); gl_Position=projectionMatrix*q; }',
    fragmentShader: `varying vec3 v; void main(){ float r=length(gl_PointCoord*2.-1.); gl_FragColor=vec4(v*exp(-r*r*${soft.toFixed(1)})*step(r,1.),0.); }` })); m.frustumCulled = false; return m;
}
const disc = (frag, extra = {}) => new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ ...add, uniforms: { ...U, k: { value: 1 }, ...extra }, vertexShader: 'varying vec2 p; void main(){ p=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec2 p; uniform float k; ${Object.keys(extra).map((e) => `uniform vec3 ${e};`).join('')} void main(){ float r=length(p); ${frag} }` }));

export class Cosmos {
  constructor() {
    const g = this.group = new THREE.Group(), r = rng(77), G = () => (r() + r() + r() - 1.5) / 1.5; g.visible = false; this.on = false; this.t = 0; this.k = 0; this.tags = [];
    this.back = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)), new THREE.ShaderMaterial({ ...over, uniforms: { k: { value: 0 }, dim: { value: 1 } }, vertexShader: 'varying vec2 p; void main(){ p=position.xy; gl_Position=vec4(p,0.,1.); }', fragmentShader: `${COMMON} varying vec2 p; uniform float k,dim; void main(){ float b=p.y*.8-p.x*.5; vec3 c=vec3(.0055,.0035,.016)+vec3(.022,.010,.050)*exp(-b*b*3.)*(.5+fbm(p*2.6)); gl_FragColor=vec4(c*dim,k); }` }));
    this.stars = dust(1300, () => { const z = r() * 2 - 1, a = r() * TAU, q = Math.sqrt(1 - z * z), b = 0.25 + r() ** 5 * 2.6; return [[q * Math.cos(a) * 700, q * Math.sin(a) * 700, z * 700], (r() < 0.3 ? [0.65, 0.75, 1] : [1, 0.9, 0.78]).map((x) => x * b), 2.2 + r() ** 6 * 6]; });
    // The dark matter: nothing but a cloud, thicker towards the middle, much bigger than the stars in it.
    this.halo = dust(2600, () => { const z = r() * 2 - 1, a = r() * TAU, q = Math.sqrt(1 - z * z), R = 3.1 * r() ** 0.75, c = r() < 0.5 ? [0.40, 0.30, 1] : [0.25, 0.5, 1], b = 0.034 + 0.02 / (0.6 + R); return [[q * Math.cos(a) * R, q * Math.sin(a) * R, z * R], c.map((x) => x * b), 0.10 + r() * 0.16]; }, 3.5);
    this.disc = dust(9000, (i) => {
      if (i < 1500) { const s = 0.17; return [[G() * s * 1.6, G() * s * 0.8, G() * s], [1, 0.72, 0.42].map((x) => x * 0.34), 0.022 + r() * 0.02]; }
      const R = 0.13 + 0.9 * r() ** 0.8, arm = Math.floor(r() * 4) * TAU / 4, on = r() < 0.72, a = on ? arm - Math.log(R / 0.13) * 2.3 + G() * 0.24 : r() * TAU, young = on && r() < 0.35, c = young ? [0.62, 0.72, 1] : r() < 0.09 ? [1, 0.35, 0.5] : [1, 0.80, 0.62], b = (young ? 1.5 : 0.62) * (1.15 - R * 0.5);
      return [[Math.cos(a) * R, G() * 0.022, Math.sin(a) * R], c.map((x) => x * b), 0.017 + r() ** 4 * 0.034];
    }); this.disc.quaternion.copy(DISK);
    this.core = disc('float a=exp(-r*r*12.)*.34+exp(-r*r*90.)*.7; gl_FragColor=vec4(vec3(1.,.66,.36)*a*k*step(r,1.),0.);');
    this.orbits = new THREE.Group(); this.orbits.quaternion.copy(ORBIT); const loop = new THREE.BufferGeometry().setFromPoints(Array.from({ length: 256 }, (_, i) => V(Math.cos((i / 256) * TAU), 0, Math.sin((i / 256) * TAU))));
    for (const [a, c, o] of [[0.387, '#8f86b8', 0.35], [0.723, '#8f86b8', 0.35], [1, '#a9d8ff', 0.95], [1.524, '#8f86b8', 0.35], [5.2, '#8f86b8', 0.35]]) { const l = new THREE.LineLoop(loop, new THREE.LineBasicMaterial({ ...over, blending: THREE.AdditiveBlending, color: c, opacity: o })); l.scale.setScalar(a); l.userData.o = o; l.frustumCulled = false; this.orbits.add(l); }
    this.sun = disc('float a=exp(-r*r*7.)*.45+exp(-r*r*120.)*3.; gl_FragColor=vec4(mix(vec3(1.,.55,.25),vec3(1.,.92,.75),exp(-r*r*60.))*a*k*step(r,1.),0.);');
    this.glow = disc('float x=(r-RIM)/RIM, l=dot(normalize(p+1e-4),normalize(L.xy))*.5+.5; float a=smoothstep(-.02,.0,x)*exp(-max(x,0.)*13.)*(.12+.9*l*l); gl_FragColor=vec4(mix(vec3(.30,.35,1.),vec3(1.,.55,.40),l*l*.55)*a*k*.8*smoothstep(1.,.8,r),0.);'.replaceAll('RIM', '.6667'), { L: { value: V(-0.5, 0.5, 0.6) } });
    this.earth = new THREE.Mesh(new THREE.SphereGeometry(1, 144, 96), new THREE.ShaderMaterial({ ...over, uniforms: { ...U, k: { value: 0 }, L: this.glow.material.uniforms.L, turn: { value: 0 } }, vertexShader: 'varying vec3 o,n,q; void main(){ o=position; n=normalize(normalMatrix*position); vec4 m=modelViewMatrix*vec4(position,1.); q=m.xyz; gl_Position=projectionMatrix*m; }',
      fragmentShader: `${COMMON}${NOISE} varying vec3 o,n,q; uniform vec3 L; uniform float k,turn; void main(){ vec3 N=normalize(n), v=normalize(-q), s=o; float c=cos(turn),d=sin(turn); s.xz=mat2(c,-d,d,c)*s.xz;
        float l=dot(N,normalize(L)), day=smoothstep(-.12,.55,l), h=f3(s*2.1+3.), land=smoothstep(.50,.53,h), w=f3(s*3.1+vec3(9.,1.,4.)), cl=smoothstep(.50,.72,f3(s*vec3(3.4,5.2,3.4)+w*1.7+uTime*.004));
        vec3 g=mix(vec3(.030,.040,.20),mix(vec3(.26,.12,.20),vec3(.40,.24,.22),smoothstep(.53,.66,h)),land); g+=vec3(.9,.45,.3)*.10*exp(-abs(h-.515)*110.);
        g=mix(g,mix(vec3(.55,.42,.66),vec3(1.,.80,.72),smoothstep(.2,.9,l)),cl*.85); vec3 x=g*(day*1.15+.018);
        x+=vec3(1.,.42,.22)*exp(-pow((l-.05)/.13,2.))*.10*(1.-land*.4);
        float f=pow(1.-sat(dot(N,v)),3.2); x+=mix(vec3(.30,.38,1.),vec3(1.,.62,.5),day*.5)*f*(.10+.85*day); gl_FragColor=vec4(x,k); }` }));
    this.dot = disc('gl_FragColor=vec4(vec3(.55,.78,1.)*(exp(-r*r*8.)*.5+exp(-r*r*90.)*2.)*k*step(r,1.),0.);');
    this.tpc = this.#tpc(); this.hold = new THREE.Group(); this.hold.add(this.tpc); [this.spark, this.blip] = [0, 1].map(() => disc('float a=exp(-r*r*7.)*.35+exp(-r*r*60.)*1.6; gl_FragColor=vec4(vec3(.52,.72,1.)*a*k*step(r,1.),0.);'));
    this.wind = this.#wind(r); [this.back, this.stars, this.halo, this.disc, this.core, this.orbits, this.sun, this.glow, this.earth, this.dot, this.wind, this.hold, this.spark, this.blip].forEach((m, i) => { m.renderOrder = 60 + i; m.traverse((o) => { o.renderOrder = 60 + i; o.frustumCulled = false; }); g.add(m); });
  }

  /** LZ itself, to scale, where 1 is the radius of the xenon: 73 cm. A drum of
   *  liquid xenon as tall as it is wide, light sensors above and below it, and
   *  the tank of water it stands in, 7.6 m across and 6.1 m tall (the cryostat and
   *  scintillator in between are left out). The event is where the paper puts it, 26 cm
   *  over the bottom grid and 46 cm out from the middle, and the sensors light up
   *  as they did that day. */
  #tpc() {
    const T = new THREE.Group(), L = [], loop = new THREE.BufferGeometry().setFromPoints(Array.from({ length: 128 }, (_, i) => V(Math.cos((i / 128) * TAU), 0, Math.sin((i / 128) * TAU))));
    T.rings = []; const ring = (r, y, o, water) => { const l = new THREE.LineLoop(loop, new THREE.LineBasicMaterial({ ...over, blending: THREE.AdditiveBlending, color: water ? '#6f8fd8' : '#9a94d8' })); l.scale.set(r, 1, r); l.position.y = y; T.rings.push([l, o, water]); T.add(l); };
    for (let i = 1; i < 12; i++) ring(1, -1 + i / 6, 0.13); ring(1, -1, 0.6); ring(1, 1, 0.6); ring(1, 1.1, 0.35); ring(1, -1.19, 0.35); for (const y of [-4.19, 4.19]) ring(5.2, y, 0.55, 1);
    const wall = (r, h, y) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 96, 1, true), new THREE.ShaderMaterial({ ...add, side: THREE.DoubleSide, uniforms: { k: { value: 0 }, s1: { value: 0 }, s2: { value: 0 } }, vertexShader: 'varying vec3 n,o; void main(){ o=position; n=normalMatrix*normal; n.z*=.3; vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; }',
      fragmentShader: 'varying vec3 n,o; uniform float k,s1,s2; void main(){ float f=pow(1.-abs(normalize(n).z),3.); vec3 a=o-vec3(.52,1.,.36), b=o-vec3(.52,-.637,.36); gl_FragColor=vec4((vec3(.24,.34,.95)*(f*.16+.012)+vec3(.45,.66,1.)*(s2*(.34*exp(-dot(a,a)*2.6)+.03)+s1*(.16*exp(-dot(b,b)*3.)+.02)))*k,0.); }' })); m.position.y = y; T.add(m); return m; };
    T.xe = wall(1, 2, 0); T.water = wall(5.2, 8.38, 0);
    const q = new THREE.InstancedBufferGeometry(), P = new THREE.PlaneGeometry(1, 1), N = (SEEN.TOP.length + SEEN.BOTTOM.length) / 4, c = new Float32Array(N * 3), lit = new Float32Array(N * 3); q.index = P.index; q.setAttribute('position', P.attributes.position);
    // Every sensor where it is, as bright as it was. Turned about the drum's axis so that the event is where we want it.
    const turn = Math.atan2(HIT.z, HIT.x) - Math.atan2(-SEEN.AT[1], SEEN.AT[0]), cos = Math.cos(turn), sin = Math.sin(turn); let n = 0; for (const [A, y] of [[SEEN.TOP, 1.1], [SEEN.BOTTOM, -1.19]]) for (let i = 0; i < A.length; i += 4) { const x = A[i] / 100, z = -A[i + 1] / 100; c.set([x * cos - z * sin, y, x * sin + z * cos], n * 3); lit.set([Math.max(0, A[i + 2]) / 8, (A[i + 3] / 960) ** 0.62, A[i + 2] < 0 ? 0 : 1], n++ * 3); }
    q.setAttribute('c', new THREE.InstancedBufferAttribute(c, 3)); q.setAttribute('lit', new THREE.InstancedBufferAttribute(lit, 3)); q.instanceCount = N;
    T.eyes = new THREE.Mesh(q, new THREE.ShaderMaterial({ ...add, side: THREE.DoubleSide, uniforms: { k: { value: 0 }, s1: { value: 0 }, s2: { value: 0 } },
      vertexShader: 'attribute vec3 c,lit; uniform float s1,s2; varying float l,on; varying vec2 v; void main(){ v=position.xy*2.; on=lit.z; l=s1*1.1*lit.x+s2*2.6*lit.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(c+vec3(position.x,0.,position.y)*.094,1.); }',
      fragmentShader: 'uniform float k; varying float l,on; varying vec2 v; void main(){ float r=length(v), e=smoothstep(.60,.76,r)*smoothstep(.98,.84,r)*mix(.3,1.,on), f=smoothstep(.82,.55,r); gl_FragColor=vec4((vec3(.40,.38,.72)*e*.26+vec3(.50,.70,1.)*l*(f*1.3+e))*k,0.); }' })); T.add(T.eyes);
    const r = rng(16), G = () => (r() + r() + r() + r() - 2) * 1.2; T.cloud = dust(170, () => [[G(), G() * 0.7, G()], [1, 0.70, 0.30].map((x) => x * (0.08 + r() * 0.14)), 0.032 + r() * 0.036], 3); T.add(T.cloud);
    T.trail = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V(), V(0, 1, 0)]), new THREE.LineBasicMaterial({ ...over, blending: THREE.AdditiveBlending, color: '#ffb861' })); T.trail.position.copy(HIT); T.add(T.trail); return T;
  }

  /** Every streak goes the same way and turns for nothing. They keep a size
   *  relative to the view, so the wind is there at whatever scale you look. */
  #wind(r) {
    const n = 1000, q = new THREE.InstancedBufferGeometry(), p = new THREE.PlaneGeometry(1, 1), a = new Float32Array(n * 4), b = new Float32Array(n * 4); q.index = p.index; q.setAttribute('position', p.attributes.position);
    for (let i = 0; i < n; i++) { a.set([r(), (r() * 2 - 1) * 1.7, (r() * 2 - 1) * 1.7, r()], i * 4); b.set([0.7 + r() * 0.6, (r() - 0.5) * 0.16, (r() - 0.5) * 0.16, r()], i * 4); } a.set([0, 0, 0, 0], 0); b.set([1, 0, 0, 2], 0); // the first one is you
    q.setAttribute('a', new THREE.InstancedBufferAttribute(a, 4)); q.setAttribute('b', new THREE.InstancedBufferAttribute(b, 4)); q.instanceCount = n; const P = V(0, 1, 0).cross(WIND).normalize(), Q = WIND.clone().cross(P);
    return new THREE.Mesh(q, new THREE.ShaderMaterial({ ...add, side: THREE.DoubleSide, uniforms: { C: { value: V() }, W: { value: WIND }, P: { value: P }, Q: { value: Q }, k: { value: 0 }, you: { value: 0 }, T: { value: 0 }, Z: { value: 0 }, at: { value: 0 }, s1: { value: 1 } },
      vertexShader: `attribute vec4 a,b; uniform vec3 C,W,P,Q; uniform float k,you,T,Z,at,s1; varying vec2 v; varying vec3 c;
        void main(){ float me=step(1.5,b.w), f=fract(a.w-Z), s=mix(14.*exp(f*3.1),62.,me)*s1, u=mix(fract(a.x+T*.085*b.x),at,me); vec3 d=normalize(W+P*b.y+Q*b.z), h=C+s*(d*(u*2.-1.)*2.2+P*a.y+Q*a.z), t=h-d*s*mix(.34,.75,me)*b.x;
          vec4 A=viewMatrix*modelMatrix*vec4(t,1.), B=viewMatrix*modelMatrix*vec4(h,1.); float y=position.y+.5, near=smoothstep(4.,30.,min(-A.z,-B.z)); vec2 e=B.xy/min(B.z,-1.)-A.xy/min(A.z,-1.); e=length(e)>1e-6?normalize(e):vec2(0.,1.);
          vec4 m=mix(A,B,y); float w=max(s*mix(.0026,.010,me),.00095*-m.z)*step(.001,near); m.xy+=vec2(e.y,-e.x)*position.x*2.*w; v=vec2(position.x*2.,y); float ends=smoothstep(0.,.16,u)*smoothstep(1.,.84,u);
          c=mix(mix(vec3(.50,.40,1.),vec3(.42,.72,1.),b.w)*.8*k*sin(3.1416*f),vec3(1.,.58,.18)*2.6*you,me)*ends*near; gl_Position=projectionMatrix*m; }`,
      fragmentShader: 'varying vec2 v; varying vec3 c; void main(){ float x=1.-v.y, a=exp(-v.x*v.x*3.)*(1.-v.x*v.x)*(v.y*v.y*.75+exp(-x*26.)*1.1); gl_FragColor=vec4(c*a,0.); }' }));
  }

  begin(at = 0) { this.on = this.group.visible = true; this.t = at; this.k = 0; this.tags = ['Earth', 'the Sun', 'the Milky Way', 'dark matter', 'you?', 'LZ', 'light sensors', 'liquid xenon', 'electrons', 'water'].map((text, i) => ({ text, w: 1, cls: i === 4 ? 'gold' : '', p: V(), on: false })); }
  end() { this.on = this.group.visible = false; this.tags = []; this.k = 0; this.bar = null; }
  /** Jump to the last picture. */
  finish() { if (!this.on) this.begin(COSMOS.END); this.t = Math.max(this.t, COSMOS.END); this.e0 = null; }
  get full() { return this.on && this.k >= 1; }
  get dark() { return this.on && this.t > COSMOS.DARK; }

  update(dt, cam, labels) {
    if (!this.on) return; const t = (this.t += dt), g = this.group, K = COSMOS, u = (m, k = 'k') => m.material.uniforms[k]; this.k = Math.min(1, this.k + dt / 1.1); g.position.copy(cam.position); g.quaternion.copy(cam.quaternion);
    const seg = (p) => ease.inOut(sat((t - p[0]) / (p[1] - p[0]))), a = seg(K.EARTH), b = seg(K.SUN), c = seg(K.GALAXY), d = seg(K.OUT), lit = 1 - smooth(K.DARK - 0.25, K.DARK, t), half = Math.tan(cam.fov * Math.PI / 360) * D, hw = half * cam.aspect, wide = cam.aspect > 1, q = lerp(1, Math.min(half, hw * 1.3) / 57, a);
    const ln = this.ln = KEYS[0] + (KEYS[1] - KEYS[0]) * a + (KEYS[2] - KEYS[1]) * b + (KEYS[3] - KEYS[2]) * c + 5.4 * d + 0.022 * Math.max(0, t - 1), km = Math.exp(ln) / q, unit = (x) => x / km;
    // Start with Earth exactly where the sky had it: straight down.
    const inv = cam.quaternion.clone().invert(), down = U.uUp.value.clone().negate().applyQuaternion(inv), focus = V(wide ? hw * 0.24 : 0, wide ? half * 0.10 : half * 0.24, -D), dir = down.lerp(focus.clone().normalize(), smooth(0, 1, a)).normalize(), F = dir.multiplyScalar(lerp(D, focus.length(), a)), pull = (x) => 1 / (1 + (x / 58) ** 2);
    const au = unit(AU), gal = unit(HOME), earth = F.clone().addScaledVector(SUN_AT, -Math.min(au, 1e6) * pull(au)), sun = earth.clone().addScaledVector(SUN_AT, Math.min(au, 1e6)); if (au < 1) sun.copy(F).addScaledVector(CORE_AT, -Math.min(gal, 1e6) * pull(gal));
    const mid = sun.clone().addScaledVector(CORE_AT, Math.min(gal, 1e6)), L = u(this.glow, 'L').value; L.copy(U.uSun.value).applyQuaternion(inv).lerp(V(-0.62, 0.42, 0.62), lerp(0.45, 1, smooth(0, 0.7, a))).normalize();
    const re = unit(EARTH), show = (m, on) => { m.visible = on; return on; };
    u(this.back).value = this.k; this.back.material.uniforms.dim.value = 1 - 0.86 * smooth(K.OUT[1] - 1, K.DARK + 0.8, t); u(this.stars).value = this.k * lerp(1, 0.22, c) * (1 - smooth(K.OUT[1] - 0.6, K.DARK, t)); this.stars.rotation.set(t * 0.004, t * 0.006, 0);
    if (show(this.earth, re > 0.05)) { this.earth.position.copy(earth); this.earth.scale.setScalar(re); u(this.earth).value = this.k; u(this.earth, 'turn').value = t * 0.02; }
    if (show(this.glow, re > 0.05)) { const far = earth.length(), rim = re / Math.sqrt(Math.max(0.02, 1 - (re / far) ** 2)); this.glow.position.copy(earth); this.glow.lookAt(cam.position); this.glow.scale.setScalar(rim * 1.5); u(this.glow).value = this.k * smooth(0, 0.12, a); }
    if (show(this.dot, b > 0.2 && au > 1.5)) { this.dot.position.copy(earth); this.dot.scale.setScalar(3.4 * q); u(this.dot).value = smooth(2.5, 0.4, re) * smooth(1.5, 9, au); }
    if (show(this.orbits, au < 900 && au > 0.3)) { this.orbits.position.copy(sun); this.orbits.scale.setScalar(au); this.orbits.children.forEach((l) => { l.material.opacity = l.userData.o * smooth(900, 160, au) * smooth(0.3, 9, au); }); }
    if (show(this.sun, b > 0 && d < 0.5 && sun.length() < 1500)) { this.sun.position.copy(sun); this.sun.scale.setScalar(lerp(15, 1.9, smooth(9, 0.5, au)) * q); u(this.sun).value = 1 - smooth(0.05, 0.3, d); }
    const R = unit(DISC), near = smooth(1200, 90, R) * lit; if (show(this.disc, near > 0)) for (const m of [this.disc, this.halo]) { m.position.copy(mid); m.scale.setScalar(R); u(m).value = near; u(m, 'unit').value = R; } this.halo.visible = near > 0; if (near) { u(this.halo).value = near * smooth(16.4, 19.2, t) * (1 - smooth(0.1, 0.7, d)); this.halo.rotation.set(0.3, t * 0.01, 0); }
    if (show(this.core, near > 0)) { this.core.position.copy(mid); this.core.scale.setScalar(Math.max(R * 0.62, 2.6 * q)); u(this.core).value = near * (1 + 1.3 * smooth(0.8, 1, d)); }
    for (const m of [this.stars, this.disc, this.halo, this.tpc.cloud]) u(m, 'px').value = U.uH.value * 0.5 / Math.tan(cam.fov * Math.PI / 360) * (m === this.stars ? 1 : 1);
    const blow = smooth(2.4, 5.4, t) * (1 - smooth(15, 16.8, t)), wu = this.wind.material.uniforms, at = ((t - 3.6) * 0.15 % 1 + 1) % 1, s = 62 * q; if (show(this.wind, blow > 0)) { wu.C.value.copy(F); wu.k.value = blow; wu.you.value = smooth(3.4, 4, t) * (1 - smooth(14.4, 15.4, t)); wu.T.value = t; wu.Z.value = ln * 0.16; wu.at.value = at; wu.s1.value = q; }
    // The whole tank, then in to the xenon. The event is slowed down: a glimmer
    // where it was hit, the electrons it freed going straight up, and a flash
    // where they come out at the top. Squashed front to back, so that the lens
    // doesn't make the tank lean.
    const T = this.tpc, seen = smooth(K.DARK + 0.5, K.DARK + 1.7, t) * (1 - smooth(K.END - 1.3, K.END - 0.1, t)), into = ease.inOut(sat((t - K.DARK - 1.6) / 2.6)), er = (wide ? 29 : 31) * q * Math.exp(-1.62 * (1 - into)), C = V(wide ? hw * 0.36 : 0, wide ? half * 0.05 : half * 0.32, -D), up = sat((t - K.S1 - 0.7) / (K.S2 - K.S1 - 0.7)), loc = (p) => p.clone().applyQuaternion(T.quaternion).multiply(this.hold.scale).add(C), E = V(HIT.x, lerp(HIT.y, TOP.y, up), HIT.z);
    this.hold.position.copy(C); this.hold.scale.set(er, er, er * 0.3); if (show(this.hold, seen > 0)) {
      const w = t - K.S2, s2 = w < 0 ? 0 : smooth(0, 0.12, w) * Math.exp(-Math.max(0, w - 0.12) * 1.3), hold = w < 0 ? 0 : smooth(0, 0.12, w) * Math.exp(-Math.max(0, w - 1.6) * 0.5), s1 = t < K.S1 ? 0 : Math.exp(-(t - K.S1) * 3.2), near = smooth(0.35, 0.9, into), out = smooth(0.75, 0.2, into); T.quaternion.setFromEuler(new THREE.Euler(-0.30, -0.5 + 0.05 * (t < K.S1 - 1.5 ? t : K.S1 - 1.5 + 0.75 * (1 - (1 - sat((t - K.S1 + 1.5) / 1.5)) ** 2)) - 0.05 * K.DARK, 0));
      for (const m of [T.xe, T.eyes]) { u(m).value = seen * (m === T.eyes ? 0.35 + 0.65 * near : 1 + 1.6 * out); u(m, 's1').value = s1; u(m, 's2').value = m === T.eyes ? hold : s2; } u(T.water).value = seen * out * 1.5; T.water.visible = out > 0; for (const [l, o, water] of T.rings) { l.material.opacity = seen * o * (water ? out : o < 0.2 ? near : 1); l.visible = l.material.opacity > 0.004; }
      const e = smooth(K.S1 + 0.1, K.S1 + 0.8, t) * (1 - smooth(0, 0.35, w)); T.cloud.visible = e > 0; T.cloud.position.copy(E); T.cloud.scale.setScalar(0.03 + 0.045 * Math.sqrt(up)); u(T.cloud).value = seen * e * 1.5; u(T.cloud, 'unit').value = er;
      T.trail.visible = t > K.S1; T.trail.scale.y = Math.max(1e-3, E.y - HIT.y); T.trail.material.opacity = 0.42 * seen * (1 - smooth(0.4, 3, w));
      for (const [m, p, v, s] of [[this.spark, HIT, s1 * 0.8, 0.34], [this.blip, TOP, s2 * 0.8, 0.3]]) { m.position.copy(loc(p)); m.scale.setScalar(er * s); u(m).value = v * seen; m.visible = v > 0.004; }
    } else this.blip.visible = this.spark.visible = false;
    // What to call things, where they are.
    const put = (i, p, dx, dy, on) => { const T = this.tags[i]; T.on = labels && on; T.p.copy(p).add(V(dx * q, dy * q, 0)).applyMatrix4(g.matrixWorld); }; g.updateMatrixWorld();
    put(0, earth, re > 1 ? re * 0.78 + 2 : -4, re > 1 ? re * 0.78 + 2 : -7, (a > 0.9 && b < 0.12) || (b > 0.96 && c < 0.05)); put(1, sun, c > 0.5 ? 1.6 : 5, c > 0.5 ? -3.4 : 6, (b > 0.96 && c < 0.05) || c > 0.97 && d < 0.01); put(2, mid, d > 0.5 ? 3 : wide ? 14 : 4, d > 0.5 ? 3 : wide ? -21 : -27, (c > 0.97 && d < 0.02) || (d > 0.95 && t < K.DARK - 0.3)); put(3, mid, wide ? -30 : -22, 34, c > 0.99 && t > 18.6 && d < 0.02); const flat = (x, y) => C.clone().add(V(x * er, y * er, 0)); put(5, flat(1.45, 0), 0, 0, seen > 0.6 && into < 0.1); put(9, flat(-4.7, -2.6), 0, 0, seen > 0.6 && into < 0.1);
    put(6, flat(-1, 1.42), 0, 3, seen > 0.8 && into > 0.95); put(7, flat(-0.9, 0.1), 0, 0, seen > 0.8 && into > 0.95 && t < K.S1 + 0.3); put(8, loc(E), -27, 1, up > 0.12 && up < 0.7);
    put(4, F.clone().addScaledVector(WIND, s * (at * 2 - 1) * 2.2 / 1), 1.5, 4, blow > 0.5 && ((at > 0.2 && at < 0.4) || (at > 0.56 && at < 0.68)) && b < 0.05);
    this.bar = labels && this.k >= 1 && a > 0.6 && (lit > 0.5 || seen > 0.8) ? { km: lit > 0.5 ? km : 0.000728 / er, px: 1 / (2 * half) } : null; // for the ruler: km in a unit, and the share of the screen's height a unit takes
  }
}

/** A round number that fits: what to write on the ruler, and how long it is. */
export function ruler(km, most) {
  const nice = (x) => { const p = 10 ** Math.floor(Math.log10(x)), m = x / p; return p * (m >= 5 ? 5 : m >= 2 ? 2 : 1); }, max = km * most;
  if (max >= LY) { const v = nice(max / LY); return [v >= 1e6 ? `${v / 1e6} million light years` : `${Math.round(v).toLocaleString('en-US')} light year${v > 1 ? 's' : ''}`, v * LY / km]; }
  if (max < 1) { const v = nice(max * 1e5); return [v >= 100 ? `${v / 100} m` : `${v} cm`, v / 1e5 / km]; }
  const v = nice(max); return [v >= 1e12 ? `${v / 1e12} trillion km` : v >= 1e9 ? `${v / 1e9} billion km` : v >= 1e6 ? `${v / 1e6} million km` : `${v.toLocaleString('en-US')} km`, v / km];
}
