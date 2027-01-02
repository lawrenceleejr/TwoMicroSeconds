// A badge, struck in metal. The same drawing as the flat one becomes the
// relief: cream lines are raised wire, gold is you, blue is light, and what is
// left is violet enamel over engraved rays. It spins up when you earn it, turns
// to face you, then flies to its place on the page and keeps turning there.
import * as THREE from 'three';
import { strike } from './badges.js';
import { clamp, ease, lerp, sat } from '../core/math.js';

const N = 512, FACE = 0.85, ROOM = 1.35, FOV = 28, TAU = Math.PI * 2;
const IN = 1.25, HOLD = 2.7, NEXT = 2.1, FLIP = 0.28, FLY = 0.95;

const LIGHT = /* glsl */`
  float box(vec3 d,vec3 l,float a,float b){ return smoothstep(a,b,dot(d,normalize(l))); }
  // Dusk to look at yourself in: a coral horizon, a big soft window, one cold strip.
  vec3 env(vec3 d){ vec3 c=mix(vec3(.05,.025,.10),vec3(.62,.24,.30),smoothstep(-.75,.02,d.y)); c=mix(c,vec3(.24,.19,.46),smoothstep(.0,.55,d.y));
    c+=vec3(3.1,2.75,2.3)*box(d,vec3(-.55,.72,.62),.80,.95); c+=vec3(.75,1.25,1.9)*smoothstep(.17,.05,abs(d.x-.78))*smoothstep(.8,.3,abs(d.y-.05));
    return c+vec3(1.5,.62,.34)*box(d,vec3(.25,-.8,.5),.88,.98); }
  vec3 metal(vec3 f,vec3 v,vec3 n){ float k=pow(1.-sat1(dot(-v,n)),4.); return mix(f,vec3(1.),k*.7)*(env(reflect(v,n))+.16); }
  vec3 paint(vec3 c){ c=1.-exp(-c*1.15); return pow(c,vec3(1./2.2)); }`;
const VARY = 'varying vec3 vP,vN,vX,vY,vO; float sat1(float x){return clamp(x,0.,1.);}';

/** The masks and the height, from one drawing. */
function relief(draw) {
  const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', { willReadFrequently: true }); draw(g, N);
  const px = g.getImageData(0, 0, N, N).data, n = N * N, a = new Float32Array(n), t = new Float32Array(n), soft = (src, r) => {
    let s = src.slice(); for (let pass = 0; pass < 4; pass++) { const dx = pass & 1 ? N : 1, dy = pass & 1 ? 1 : N; for (let j = 0; j < N; j++) { let sum = 0; const at = (i) => s[j * dy + clamp(i, 0, N - 1) * dx]; for (let i = -r; i <= r; i++) sum += at(i); for (let i = 0; i < N; i++) { t[j * dy + i * dx] = sum / (2 * r + 1); sum += at(i + r + 1) - at(i - r); } } s = t.slice(); } return s; };
  for (let i = 0; i < n; i++) a[i] = px[i * 4 + 3] / 255; const near = soft(a, 2), wide = soft(a, 9), out = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) { const o = ((N - 1 - ((i / N) | 0)) * N + (i % N)) * 4, q = i * 4; out[o] = px[q] * a[i]; out[o + 1] = px[q + 1] * a[i]; out[o + 2] = px[q + 2] * a[i]; out[o + 3] = 255 * near[i] * (0.62 + 0.38 * wide[i]); }
  const tex = new THREE.DataTexture(out, N, N); tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.anisotropy = 4; tex.needsUpdate = true; return tex;
}
/** The back is the same on all of them. */
function reverse(g) {
  g.translate(N / 2, N / 2); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#f00'; g.font = 'italic 480 250px Fraun,Georgia,serif'; g.fillText('µ', 0, -14);
  g.fillStyle = '#00f'; g.font = '600 33px Figtree,sans-serif'; const s = [...'Two Microseconds · Two Microseconds · '], w = s.map((c) => g.measureText(c).width + 4), all = w.reduce((a, b) => a + b, 0); let at = 0; s.forEach((c, i) => { g.save(); g.rotate(((at + w[i] / 2) / all) * TAU); at += w[i]; g.fillText(c, 0, -N * 0.425); g.restore(); });
}

export class Medal {
  constructor() { this.on = null; this.kinds = new Map(); this.time = 0; }
  /** Its own small canvas, so it sits in the page and scrolls with it. */
  warm() {
    if (this.r !== undefined) return !!this.r; this.r = null; let r; const cv = document.createElement('canvas'); cv.setAttribute('aria-hidden', 'true');
    try { r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, depth: true, stencil: false }); } catch { return false; } // the flat one will do
    r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping; r.setPixelRatio(1); r.setClearColor(0, 0); cv.addEventListener('webglcontextlost', () => { this.r = null; this.done?.(); });
    const mat = (fragmentShader, uniforms = {}, vertexShader = 'void main(){ vO=position; vN=normalize(normalMatrix*normal); vec4 q=modelViewMatrix*vec4(position,1.); vP=q.xyz; gl_Position=projectionMatrix*q; }') => new THREE.ShaderMaterial({ uniforms, vertexShader: VARY + vertexShader, fragmentShader: VARY + LIGHT + fragmentShader });
    // The rim: a rounded bead each side, and a milled edge between them.
    const pts = [], bead = (z, a, b) => { for (let i = 0; i <= 12; i++) { const u = lerp(a, b, i / 12); pts.push(new THREE.Vector2(0.925 - 0.078 * Math.cos(u), z * (0.055 + 0.055 * Math.sin(u)))); } }; bead(-1, 0, Math.PI); bead(1, Math.PI, 0);
    const rim = new THREE.Mesh(new THREE.LatheGeometry(pts, 160).rotateX(Math.PI / 2), mat('void main(){ vec3 n=normalize(vN); float e=smoothstep(.052,.03,abs(vO.z))*step(.95,length(vO.xy)); n=normalize(n+cross(n,vec3(0.,1.,0.))*e*.55*sin(atan(vO.y,vO.x)*140.)); gl_FragColor=vec4(paint(metal(vec3(.98,.76,.50),normalize(vP),n)),1.); }')); rim.material.side = THREE.DoubleSide;
    const disc = new THREE.RingGeometry(0.001, FACE, 144, 80), face = () => new THREE.Mesh(disc, mat(/* glsl */`uniform sampler2D t; uniform float glint;
      void main(){ vec2 p=vO.xy/${FACE.toFixed(2)}, uv=p*.5+.5; vec4 m=texture2D(t,uv); float e=1.5/${N}.; vec3 X=normalize(vX),Y=normalize(vY),Z=normalize(vN),v=normalize(vP);
        vec2 g=vec2(texture2D(t,uv+vec2(e,0)).a-texture2D(t,uv-vec2(e,0)).a,texture2D(t,uv+vec2(0,e)).a-texture2D(t,uv-vec2(0,e)).a);
        vec3 n=normalize(Z-(X*g.x+Y*g.y)*2.6), q=normalize(Z-(X*p.x+Y*p.y)*.10); float r=length(p), a=atan(p.y,p.x);
        // enamel: rays cut in foil, seen through violet glass
        vec3 cut=normalize(q+(X*-sin(a)+Y*cos(a))*.42*sin(a*60.)*smoothstep(.05,.3,r)); vec3 c=env(reflect(v,cut))*vec3(.15,.075,.34)+vec3(.030,.014,.075);
        c*=1.-.5*smoothstep(.0,.35,texture2D(t,uv,4.).a)*(1.-m.a); float gl=.045+.75*pow(1.-sat1(dot(-v,q)),5.);
        vec3 gold=metal(vec3(1.,.60,.20),v,n)*1.05+vec3(.30,.135,.02), wire=metal(vec3(.95,.86,.72),v,n)+.05, blue=vec3(.17,.50,.86)*(.55+.6*sat1(dot(n,normalize(vec3(-.4,.7,.6)))))+env(reflect(v,n))*.13;
        c=mix(c,(gold*m.r+blue*m.g+wire*m.b)/max(m.r+m.g+m.b,.001),sat1((m.r+m.g+m.b)*1.25)); c+=env(reflect(v,q))*gl*(1.-m.r)*(1.-m.b);
        float s=(p.x*.8+p.y*.6-glint)*6.; c+=vec3(1.5,1.35,1.1)*exp(-s*s)*(.25+m.a); c*=1.-.45*smoothstep(.90,1.,r); gl_FragColor=vec4(paint(c),1.); }`, { t: { value: null }, glint: { value: -9 } },
    `uniform sampler2D t; void main(){ vec3 p=position; float h=texture2D(t,p.xy/${FACE.toFixed(2)}*.5+.5).a; p.z=.052+.045*h; vO=p; vN=normalize(normalMatrix*vec3(0,0,1)); vX=normalize(normalMatrix*vec3(1,0,0)); vY=normalize(normalMatrix*vec3(0,1,0)); vec4 q=modelViewMatrix*vec4(p,1.); vP=q.xyz; gl_Position=projectionMatrix*q; }`));
    this.front = face(); this.back = face(); this.back.rotation.y = Math.PI; this.back.material.uniforms.t.value = relief(reverse); this.coin = new THREE.Group(); this.coin.add(rim, this.front, this.back); this.scene = new THREE.Scene(); this.scene.add(this.coin);
    this.cam = new THREE.PerspectiveCamera(FOV, 1, 1, 12); this.cam.position.z = ROOM / Math.tan((FOV * Math.PI) / 360); this.cv = cv; this.r = r; this.#face('muon'); r.compile(this.scene, this.cam); return true;
  }
  #face(k) { if (!this.kinds.has(k)) this.kinds.set(k, relief((g, n) => strike(g, k, n))); this.front.material.uniforms.t.value = this.kinds.get(k); }

  /** Turn one in `slot`. `won` is what was just earned, and gets shown off
   *  first; `on` hears about each one, then about the landing. */
  set(slot, kind, won, on, calm) {
    if (!this.warm()) return false; slot.append(this.cv); Object.assign(this, { slot, on, calm, won: won?.length ? won : null, i: 0, t: 0, phase: 0, mode: won?.length ? 'award' : 'idle' }); this.#face(this.won ? this.won[0] : kind); this.fit(); this.done = null;
    if (this.won) { this.done = () => { this.done = null; this.mode = 'idle'; this.phase = 0; this.fit(); on('fly'); on('land'); }; on('show', this.won[0], 0); } return true;
  }
  get awarding() { return this.mode === 'award' && !!this.slot?.isConnected && !this.slot.closest('[hidden]'); }
  /** Seen enough: on to the next, or to the page. */
  hurry() { if (!this.awarding) return false; this.t = Math.max(this.t, this.#hold - FLIP); return true; }
  get #hold() { return this.i || this.won.length > 1 ? NEXT : HOLD; }
  fit() { const d = this.slot?.clientWidth || 80; this.small = d * ROOM; this.big = Math.min(innerWidth * 0.98, innerHeight * 0.66, 560); this.size = this.mode === 'idle' ? this.small : this.big; }

  update(dt) {
    if (!this.r || !this.slot?.isConnected || this.slot.closest('[hidden]')) return; this.time += dt; this.t += dt; const { coin } = this; let a, s = 1, x = 0, y = 0, tip = 0.13 * Math.sin(this.time * 0.8), roll = 0, glint = -9;
    if (this.mode === 'award') {
      const t = this.t, T = this.#hold, u = sat(t / (this.i ? 0.62 : IN)), left = (1 - u) ** 3, last = this.i === this.won.length - 1;
      a = 0.24 * (t - 1.15); glint = lerp(-1.6, 1.6, sat((t - (this.i ? 0.45 : 0.95)) / 0.7));
      if (this.i) a -= (Math.PI / 2) * left; else if (this.calm) s = lerp(0.9, 1, ease.outCubic(u)); else { a -= 5 * Math.PI * left; s = 0.06 + 0.94 * ease.outBack(sat(t / 0.85)); y = 90 * (1 - u) ** 2; tip -= 0.75 * (1 - u) ** 2; roll = 0.35 * (1 - u) ** 2; }
      const out = sat((t - T + FLIP) / FLIP); if (!last) a += (Math.PI / 2 - a) * out * out;
      if (t >= T) { this.t = 0; if (last) { this.mode = 'fly'; this.a0 = a; this.on('fly'); } else { this.i++; this.#face(this.won[this.i]); a = -Math.PI / 2; this.on('show', this.won[this.i], this.i); } }
    }
    const p = this.mode === 'fly' ? ease.inOut(sat(this.t / FLY)) : this.mode === 'idle' ? 1 : 0;
    if (this.mode === 'fly') { a = lerp(this.a0, this.calm ? 0 : TAU, p); s = lerp(1, this.small / this.big, p); if (this.t >= FLY) { this.mode = 'idle'; this.phase = 0; this.done = null; this.fit(); this.on('land'); } }
    if (this.mode === 'idle') { this.phase += dt * 0.95; a = this.phase - 0.6 * Math.sin(this.phase); s = 1; } // lingers on the side that says something
    if (this.mode !== 'idle') { const b = this.slot.getBoundingClientRect(); x = (innerWidth / 2 - b.left - b.width / 2) * (1 - p); y += (innerHeight * 0.42 - b.top - b.height / 2) * (1 - p) - Math.sin(p * Math.PI) * 26; }
    coin.rotation.set(tip, a, roll); coin.scale.setScalar(s); this.front.material.uniforms.glint.value = glint; this.a = a; this.at = [x, y];
  }
  draw() {
    if (!this.r || !this.at || !this.slot?.isConnected || this.slot.closest('[hidden]')) return; const { cv, r } = this, d = Math.round(this.size * Math.min(devicePixelRatio || 1, 2));
    if (cv.width !== d) { r.setSize(d, d, false); } if (this.css !== this.size) { this.css = this.size; cv.style.width = cv.style.height = `${this.size}px`; cv.style.margin = `${-this.size / 2}px`; } cv.style.transform = this.mode === 'idle' ? '' : `translate(${this.at[0].toFixed(1)}px,${this.at[1].toFixed(1)}px)`; r.render(this.scene, this.cam);
  }
}
