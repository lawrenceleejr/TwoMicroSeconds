// The end of the game: from the edge of the air out to the whole galaxy, in one
// move, with the dark matter wind blowing through all of it; on until the galaxy
// is a point of light; and then back in the dark, in LZ, on 16 June 2023.
//
// It hangs in front of the camera, so it is laid out in camera space with
// everything about 100 units away. Sizes are true at every moment: one number,
// the log of how many km a unit is, takes you from 10^2 to 10^16.
import * as THREE from 'three';
import { COMMON, U, lin } from '../render/glsl.js';
import { ease, lerp, rng, sat, smooth, TAU } from '../core/math.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), D = 100;
const EARTH = 6371, AU = 1.496e8, LY = 9.461e12, DISC = 52000 * LY, HOME = 26000 * LY, R0 = D * 1200 / 1305; // the sky's own planet, seen from the end of the rise
const KEYS = [Math.log(EARTH / R0), Math.log(EARTH / 17), Math.log(AU / 30), Math.log(DISC / 36)];
/** Seconds after it starts: Earth, the Sun, the galaxy, each a move and a rest. */
export const COSMOS = { FROM: 11.4, EARTH: [0.4, 4.2], SUN: [8.2, 11.2], GALAXY: [14.6, 17.8], OUT: [21.4, 24.8], DARK: 25.3, S1: 30.4, S2: 31.3, END: 39 };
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
    this.eye = this.#eye(); this.blip = disc('float a=exp(-r*r*7.)*.35+exp(-r*r*60.)*1.6; gl_FragColor=vec4(vec3(.52,.72,1.)*a*k*step(r,1.),0.);');
    this.wind = this.#wind(r); [this.back, this.stars, this.halo, this.disc, this.core, this.orbits, this.sun, this.glow, this.earth, this.dot, this.wind, this.eye, this.blip].forEach((m, i) => { m.renderOrder = 60 + i; m.traverse((o) => { o.renderOrder = 60 + i; o.frustumCulled = false; }); g.add(m); });
  }

  /** The light sensors over the xenon, looking down. Each one is a ring that
   *  fills with the light it gets. The place of the flash is the paper's: about
   *  46 cm out from the middle. */
  #eye() {
    const L = []; for (let i = -12; i <= 12; i++) for (let j = -12; j <= 12; j++) L.push([i + j / 2, j * 0.866]); L.sort((a, b) => Math.hypot(...a) - Math.hypot(...b)); L.length = 253; const R = Math.hypot(...L[252]) + 0.5, p = new Float32Array(253 * 3); L.forEach(([x, z], i) => p.set([x / R, 0, z / R], i * 3));
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); const m = new THREE.Points(g, new THREE.ShaderMaterial({ ...add, uniforms: { k: { value: 0 }, px: { value: 700 }, unit: { value: 1 }, s1: { value: 0 }, s2: { value: 0 }, at: { value: V(0.52, 0, 0.36) } },
      vertexShader: 'uniform float px,unit,s1,s2; uniform vec3 at; varying float l; void main(){ vec4 q=modelViewMatrix*vec4(position,1.); float d=distance(position,at), h=fract(sin(dot(position.xz,vec2(91.7,37.3)))*4375.5); l=s1*(.10+.5*step(.62,h)*h)+s2*(1.5*exp(-d*d*46.)+.30*exp(-d*d*7.)*(.6+.8*h)); gl_PointSize=.094*unit*px/max(-q.z,1.); gl_Position=projectionMatrix*q; }',
      fragmentShader: 'uniform float k; varying float l; void main(){ float r=length(gl_PointCoord*2.-1.), e=smoothstep(.62,.76,r)*smoothstep(.96,.84,r), f=smoothstep(.80,.55,r); gl_FragColor=vec4((vec3(.40,.38,.72)*e*.30+vec3(.50,.70,1.)*l*(f*1.3+e))*k,0.); }' })); m.quaternion.setFromEuler(new THREE.Euler(0.98, 0, -0.10)); return m;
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

  begin(at = 0) { this.on = this.group.visible = true; this.t = at; this.k = 0; this.tags = ['Earth', 'the Sun', 'the Milky Way', 'dark matter', 'you?', 'LZ'].map((text, i) => ({ text, w: 1, cls: i === 4 ? 'gold' : '', p: V(), on: false })); }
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
    for (const m of [this.stars, this.disc, this.halo, this.eye]) u(m, 'px').value = U.uH.value * 0.5 / Math.tan(cam.fov * Math.PI / 360) * (m === this.stars ? 1 : 1);
    const blow = smooth(2.4, 5.4, t) * (1 - smooth(15, 16.8, t)), wu = this.wind.material.uniforms, at = ((t - 3.6) * 0.15 % 1 + 1) % 1, s = 62 * q; if (show(this.wind, blow > 0)) { wu.C.value.copy(F); wu.k.value = blow; wu.you.value = smooth(3.4, 4, t) * (1 - smooth(14.4, 15.4, t)); wu.T.value = t; wu.Z.value = ln * 0.16; wu.at.value = at; wu.s1.value = q; }
    // The flash, slowed down: a glimmer everywhere, then a glow where it was.
    const er = (wide ? 30 : 34) * q, C = V(wide ? hw * 0.44 : 0, wide ? half * 0.10 : half * 0.24, -D), seen = smooth(K.DARK + 0.6, K.DARK + 2.4, t) * (1 - smooth(K.END - 1.3, K.END - 0.1, t)); if (show(this.eye, seen > 0)) {
      const E = this.eye.material.uniforms, w = t - K.S2, s2 = w < 0 ? 0 : smooth(0, 0.12, w) * Math.exp(-Math.max(0, w - 0.12) * 1.5); this.eye.position.copy(C); this.eye.scale.setScalar(er); E.unit.value = er; E.k.value = seen; E.s1.value = t < K.S1 ? 0 : Math.exp(-(t - K.S1) * 7); E.s2.value = s2;
      this.blip.position.copy(E.at.value).multiplyScalar(er).applyQuaternion(this.eye.quaternion).add(C); this.blip.scale.setScalar(er * 0.5); u(this.blip).value = s2 * 1.1; this.blip.visible = s2 > 0.004;
    } else this.blip.visible = false;
    // What to call things, where they are.
    const put = (i, p, dx, dy, on) => { const T = this.tags[i]; T.on = labels && on; T.p.copy(p).add(V(dx * q, dy * q, 0)).applyMatrix4(g.matrixWorld); }; g.updateMatrixWorld();
    put(0, earth, re > 1 ? re * 0.78 + 2 : -4, re > 1 ? re * 0.78 + 2 : -7, (a > 0.9 && b < 0.12) || (b > 0.96 && c < 0.05)); put(1, sun, c > 0.5 ? 1.6 : 5, c > 0.5 ? -3.4 : 6, (b > 0.96 && c < 0.05) || c > 0.97 && d < 0.01); put(2, mid, d > 0.5 ? 3 : wide ? 14 : 4, d > 0.5 ? 3 : wide ? -21 : -27, (c > 0.97 && d < 0.02) || (d > 0.95 && t < K.DARK - 0.3)); put(3, mid, wide ? -30 : -22, 34, c > 0.99 && t > 18.6 && d < 0.02); put(5, C, -31, 21, seen > 0.8);
    put(4, F.clone().addScaledVector(WIND, s * (at * 2 - 1) * 2.2 / 1), 1.5, 4, blow > 0.5 && ((at > 0.2 && at < 0.4) || (at > 0.56 && at < 0.68)) && b < 0.05);
    this.bar = labels && this.k >= 1 && a > 0.6 && (lit > 0.5 || seen > 0.8) ? { km: lit > 0.5 ? km : 0.00073 / er, px: 1 / (2 * half) } : null; // for the ruler: km in a unit, and the share of the screen's height a unit takes
  }
}

/** A round number that fits: what to write on the ruler, and how long it is. */
export function ruler(km, most) {
  const nice = (x) => { const p = 10 ** Math.floor(Math.log10(x)), m = x / p; return p * (m >= 5 ? 5 : m >= 2 ? 2 : 1); }, max = km * most;
  if (max >= LY) { const v = nice(max / LY); return [v >= 1e6 ? `${v / 1e6} million light years` : `${Math.round(v).toLocaleString('en-US')} light year${v > 1 ? 's' : ''}`, v * LY / km]; }
  if (max < 1) { const v = nice(max * 1e5); return [v >= 100 ? `${v / 100} m` : `${v} cm`, v / 1e5 / km]; }
  const v = nice(max); return [v >= 1e12 ? `${v / 1e12} trillion km` : v >= 1e9 ? `${v / 1e9} billion km` : v >= 1e6 ? `${v / 1e6} million km` : `${v.toLocaleString('en-US')} km`, v / km];
}
