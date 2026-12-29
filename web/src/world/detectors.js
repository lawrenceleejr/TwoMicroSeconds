// The four instruments, and the ground they are buried in.
import * as THREE from 'three';
import { Kit, ball, box, cyl, lump, many, once, painted, torus } from './build.js';
import { U, ink, light, lin } from '../render/glsl.js';
import { TAU, damp, rng, sat, smooth } from '../core/math.js';
import { AMBER, CORAL, CREAM, PAPER, S, TEAL, VIOLET, INK } from '../core/atmos.js';

const Y = new THREE.Vector3(0, 1, 0);
/** A soft round dot. */
const glow = () => { const n = 32, a = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) { const r = Math.hypot((i % n) - 15.5, Math.floor(i / n) - 15.5) / 15.5, v = 255 * Math.max(0, 1 - r) ** 2.5; a.set([255, 236, 205, v], i * 4); } const t = new THREE.DataTexture(a, n, n); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
const vnoise = (x, y) => { const h = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); }; const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v; };
const ridge = (x, y) => { let a = 1, s = 0, f = 0.0022; for (let i = 0; i < 5; i++) { s += a * (1 - Math.abs(vnoise(x * f + 9, y * f + 4) * 2 - 1)); a *= 0.5; f *= 2.1; } return s / 1.94; };
/** Height of the land. Flat where the tanks stand; mountains further out. */
export const height = (x, z) => { const r = Math.hypot(x, z * 0.9), m = smooth(140, 900, r); return Math.pow(ridge(x, z), 2.2) * 330 * m + vnoise(x * 0.02, z * 0.02) * 7 * smooth(60, 160, r) - m * 40; };

export class Land { // HAWC, on its high plain at dusk
  constructor() {
    this.root = new THREE.Group(); this.root.visible = false; this.hit = { value: -1 }; this.hx = { value: 0 };
    const n = 150, g = new THREE.PlaneGeometry(2, 2, n, n), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const w = (t) => Math.sign(t) * Math.pow(Math.abs(t), 2.1) * 2600, x = w(p.getX(i)), z = w(p.getY(i)) - 500; p.setXYZ(i, x, height(x, z), z); }
    // PlaneGeometry winds for +z; after the remap we look down on it from +y.
    const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; }
    g.computeVertexNormals();
    this.ground = new THREE.Mesh(g, ink({ color: '#ffffff', far: 5200, near: 0.5, uniforms: { hit: this.hit, hx: this.hx }, fdecl: 'uniform float hit,hx;', fragment: `float hgt=vL.y; float sl=1.-sat(dot(n,uUp)); vec2 q=vL.xz; float f=vn(q*.012)*.6+vn(q*.05)*.4;
      vec3 low=mix(vec3(.055,.075,.085),vec3(.17,.12,.10),f), hi=mix(vec3(.12,.065,.13),vec3(.24,.12,.16),f); base=mix(low,hi,smoothstep(6.,80.,hgt)); base=mix(base,vec3(.13,.07,.15),smoothstep(.12,.42,sl)); base=mix(base,vec3(.95,.80,.78),smoothstep(165.,215.,hgt+f*50.)*smoothstep(.5,.25,sl));
      float road=smoothstep(2.6,1.8,abs(q.x-34.-sin(q.y*.012)*26.))*smoothstep(60.,20.,hgt); base=mix(base,vec3(.42,.32,.25),road*.6); base*=.86+.3*vn(q*.35);
      float rv=smoothstep(7.,5.,abs(q.x+78.+sin(q.y*.009)*64.+sin(q.y*.031)*9.))*smoothstep(26.,10.,hgt); base*=1.-rv; emit+=mix(uFog,uKey*vec3(1.,.62,.5),.45)*rv*.55; base*=.72+.5*smoothstep(.35,.65,vn(q*.021+3.));
      if(hit>=0.){ float k=length(q-vec2(hx,0.))-hit*90.; emit+=vec3(.20,.55,1.)*exp(-k*k*.02)*exp(-hit*1.4)*1.2; }` })); this.ground.frustumCulled = false; this.root.add(this.ground);
    const r = rng(5), tanks = [], trees = [], ku = 7.4;
    for (let i = -9; i <= 9; i++) for (let j = -7; j <= 7; j++) { const x = i * ku + (j & 1) * ku * 0.5, z = j * ku * 0.87 - 6; if (Math.hypot(x / 68, (z + 6) / 46) < 1 && Math.hypot(x, z) > 6) tanks.push({ p: [x, 0, z], s: 1, r: [0, r() * 3, 0] }); }
    this.tanks = many(once('tankG', () => { const k = new Kit(); k.add(cyl(2.9, 2.9, 3.4, 26), '#cfc2b2', { p: [0, 1.7, 0] }).add(new THREE.SphereGeometry(2.95, 26, 8, 0, TAU, 0, 1.0), '#f3e8d6', { p: [0, 1.85, 0] }).add(cyl(3.0, 3.0, 0.2, 26), CORAL, { p: [0, 3.35, 0] }).add(cyl(3.0, 3.0, 0.15, 26), '#8d7f86', { p: [0, 1.6, 0] }); return k.done(); }),
      painted({ far: 2600, uniforms: { hit: this.hit, hx: this.hx }, vdecl: 'varying vec2 vI;', vertex: 'vI=vec2(0.);\n#ifdef USE_INSTANCING\n vI=instanceMatrix[3].xz;\n#endif\n', fdecl: 'uniform float hit,hx; varying vec2 vI;', fragment: 'if(hit>=0.){ float d=length(vI-vec2(hx,0.)), a=hit-d*.0075; float k=step(0.,a)*exp(-a*2.6)*(.4+.6*h21(vI)); emit=vec3(.16,.52,1.25)*k*1.9*(.25+.75*sat(vL.y*.3)); }' }), tanks); this.root.add(this.tanks);
    for (let i = 0; i < 900; i++) { const a = r() * TAU, d = 85 + Math.pow(r(), 0.7) * 760, x = Math.cos(a) * d, z = Math.sin(a) * d - 120, h = height(x, z); if (h > 95 || Math.hypot(x / 80, z / 60) < 1) continue; trees.push({ p: [x, h, z], s: [r.range(2.2, 4), r.range(6, 13), r.range(2.2, 4)] }); }
    this.root.add(many(once('treeG', () => { const k = new Kit(); for (const [r, h, y] of [[1, 0.5, 0.25], [0.78, 0.45, 0.5], [0.5, 0.4, 0.76]]) k.add(new THREE.ConeGeometry(r, h, 9), '#ffffff', { p: [0, y, 0] }); return k.done(); }), ink({ color: '#1c2f33', far: 1700, fragment: 'base*=.6+vL.y*.9;' }), trees));
    const house = once('houseG', () => new Kit().add(box(9, 4, 6), PAPER, { p: [0, 2, 0] }).add(cyl(0.1, 4.6, 3, 4), CORAL, { p: [0, 5.4, 0], r: [0, Math.PI / 4, 0], s: [1.35, 1, 0.9] }).add(box(1.2, 1.2, 0.1), AMBER, { p: [-2, 2.2, 3.02] }).add(box(1.2, 1.2, 0.1), AMBER, { p: [2, 2.2, 3.02] }).done());
    const hm = new THREE.Mesh(house, painted({ far: 2400, fragment: 'emit=vec3(1.4,.8,.3)*step(.75,base.r)*step(.3,base.g)*step(base.b,.12);' })); hm.position.set(52, 0, 30); hm.rotation.y = 0.4; this.root.add(hm);
  }
  update(dt, g) {
    const z = g.viewS - S.GROUND; this.root.visible = z * U.uSquash.value > -1500 && z < 2; if (this.hit.value >= 0) this.hit.value += dt; if (!this.root.visible) return;
    this.root.position.z = z; this.root.quaternion.setFromUnitVectors(Y, U.uUp.value);
  }
}

/** Rock, streaming past forever; the lamp does the rest. All on the GPU. */
export class Rocks {
  constructor(n = 300) {
    const r = rng(21), L = []; for (let i = 0; i < n; i++) { const a = r() * TAU, q = 1 + Math.pow(r(), 1.3) * 2.2; L.push({ p: [Math.cos(a) * 25 * q, Math.sin(a) * 9.5 * q - (Math.sin(a) > 0 ? -2.5 : 2), -r() * 260], r: [r() * 6, r() * 6, r() * 6], s: [r.range(1.2, 6) * q ** 0.7, r.range(1.2, 4.6) * q ** 0.7, r.range(1.2, 6) * q ** 0.7] }); }
    // Every rock takes its colour and shape from its own depth, so a new layer
    // comes up from ahead. It never changes around you.
    this.at = { value: 0 }; const T = ['#7d5a4c', '#6b4656', '#4f8fae', '#4c3a63', '#3b3668'].map(lin), v3 = (c) => `vec3(${[c.r, c.g, c.b].map((x) => x.toFixed(4)).join()})`, f = (x) => x.toFixed(1), step = (s, w = 70) => `smoothstep(${f(s - w * 0.3)},${f(s + w * 0.7)},dep)`;
    this.m = ink({ flat: true, far: 250, near: 9, uniforms: { at: this.at }, vdecl: 'uniform float at; varying float vR,vIce; varying vec3 vT;', vertex: 'vR=0.; vIce=0.; vT=vec3(1.); ', fdecl: 'varying float vR,vIce; varying vec3 vT;', fragment: 'float ice=vIce; vec3 tint=vT; base=tint*(.55+.9*h11(floor(vR*97.))); float fr=pow(1.-sat(dot(n,v)),2.); gloss=ice*.9+.15; emit=mix(tint*fr*.05,vec3(.10,.42,.75)*(fr*.55+.10),ice);' });
    this.m.vertexShader = this.m.vertexShader.replace('p = (im*vec4(p,1.)).xyz;', `vR=im[3].x*.37+im[3].z*.11; im[3].z=mod(im[3].z+mod(at,260.),260.)-250.; float dep=at-im[3].z, ice=${step(S.ICE)}*(1.-${step(S.DEEP)}); vIce=ice;
      vT=mix(${v3(T[0])},${v3(T[1])},${step(S.ROCK)}); vT=mix(vT,${v3(T[2])},${step(S.ICE)}); vT=mix(vT,${v3(T[3])},${step(S.DEEP)}); vT=mix(vT,${v3(T[4])},${step(S.DEEP + 700, 300)});
      p*=1.-ice*.35; p.y*=1.+ice*1.6; im[3].xy*=1.+ice*.45; p*=smoothstep(44.,58.,abs(dep-${f(S.CMS)}))*(1.-smoothstep(${f(S.LZ - 330)},${f(S.LZ - 300)},dep)); p=(im*vec4(p,1.)).xyz;`);
    this.mesh = many(lump(1, 1, 0.3, 5, true), this.m, L);
  }
  update(s) { this.mesh.visible = s > S.GROUND - 2 && s < S.LZ - 290; this.at.value = s; this.m.uniforms.uFar.value = 12 + 238 * U.uSquash.value; }
}

class Det { constructor(s) { this.s = s; this.root = new THREE.Group(); this.root.visible = false; this.on = -1; this.build(); } update(dt, g) { const z = g.viewS - this.s; this.root.visible = z * U.uSquash.value > -(this.ahead || 420) && z < (this.behind || 90); if (this.on >= 0) this.on += dt; if (!this.root.visible) return; this.root.position.z = z; this.tick(dt, g, z); } fire(g) { this.on = 0; } tick() {} }

export class IceCube extends Det {
  build() {
    this.ahead = 330; const r = rng(3), doms = [], str = []; const sp = 17;
    for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) { const x = i * sp + (j & 1) * sp * 0.5, z = j * sp * 0.87; if (Math.hypot(x, z) > 68 || Math.hypot(x, z) < 5) continue; str.push({ p: [x, 0, z], s: [0.05, 130, 0.05] }); for (let k = 0; k < 15; k++) doms.push({ p: [x + r.range(-0.4, 0.4), (k - 7) * 8.4, z], s: 1 }); }
    // The real event display: size by light collected, colour by arrival time.
    this.h = { value: -1 }; this.hx = { value: 0 };
    const m = ink({ color: '#a9c9d8', gloss: 1, far: 320, near: 7, uniforms: { hit: this.h, hx: this.hx }, vdecl: 'uniform float hit,hx; varying float vT,vK;', vertex: 'vT=0.; vK=0.;', fdecl: 'varying float vT,vK;', fragment: 'vec3 rb=.55+.55*cos(6.283*(vT*.72+vec3(0.,.33,.67))); emit=rb*min(vK,1.)*(.30+1.5*pow(sat(dot(n,v)),2.)+1.2*pow(1.-sat(dot(n,v)),3.))+vec3(.10,.55,.70)*(.35+.25*sin(uTime*2.+vW.x));' });
    m.vertexShader = m.vertexShader.replace('p = (im*vec4(p,1.)).xyz;', `vec3 c=(modelMatrix*vec4(im[3].xyz,1.)).xyz; float dz=c.z-modelMatrix[3].z; float dr=length(c.xy-vec2(hx,0.)); float at=dr*.022+max(-dz,0.)*.0045+max(dz,0.)*.012; vT=clamp(at*.62,0.,1.); float a=hit-at; vK=hit>=0.?step(0.,a)*exp(-max(a,0.)*.8)*exp(-dr*.030):0.; p*=.62+vK*2.6; p=(im*vec4(p,1.)).xyz;`);
    this.root.add(many(ball(0.9, 3), m, doms), many(cyl(1, 1, 1, 5), once('cabM', () => ink({ color: '#7fa9bd', far: 300 })), str));
  }
  fire(g) { super.fire(g); this.hx.value = g.lead.pos.x; }
  tick() { this.root.quaternion.setFromUnitVectors(Y, U.uUp.value); this.h.value = this.on; }
}

/** You come in through the side, as cosmic muons do: the beams run left to
 *  right and you cross every layer on the way to where they meet. The barrel is
 *  cut away along your path; in the cut the layers are glass, and light where
 *  you go through them. */
export class CMS extends Det {
  build() {
    this.ahead = 380; this.behind = 60; this.h = { value: -1 }; this.hp = { value: new THREE.Vector2() }; this.mx = { value: -400 };
    this.root.position.y = -1.7; const b = this.barrel = new THREE.Group(); b.rotation.y = Math.PI / 2; this.root.add(b); const CUT = Math.PI / 6, wide = Math.PI - 2 * CUT, kit = new Kit(), RED = '#c8372d';
    // One arch over your path, or under it. Ring plane is xy, beam is z.
    const arch = (ro, ri, d, n, up) => { const a0 = up ? CUT : Math.PI + CUT, sh = new THREE.Shape(), at = (i) => a0 + (wide * i) / n; for (let i = 0; i <= n; i++) sh[i ? 'lineTo' : 'moveTo'](Math.cos(at(i)) * ro, Math.sin(at(i)) * ro); for (let i = n; i >= 0; i--) sh.lineTo(Math.cos(at(i)) * ri, Math.sin(at(i)) * ri); const g = new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false }); g.translate(0, 0, -d / 2); return g; };
    for (const up of [1, 0]) {
      // Iron yoke (red), muon chambers between (silver), coil, calorimeters.
      for (const [ro, ri] of [[37, 33], [31, 27.6], [25.6, 22.8]]) kit.add(arch(ro, ri, 13, 4, up), RED);
      for (const [R, w] of [[32, 16], [26.6, 13], [21.9, 10.6]]) for (let i = 0; i < 4; i++) { const a = (up ? 0 : Math.PI) + CUT + ((i + 0.5) / 4) * wide; kit.add(box(w * 0.98, 0.95, 12.4), i % 2 ? '#d9d2c8' : '#bdb5b2', { p: [Math.cos(a) * R * 0.985, Math.sin(a) * R * 0.985, 0.3], r: [0, 0, a + Math.PI / 2] }); }
      kit.add(arch(20.4, 19, 13.4, 24, up), '#cfc7c2').add(arch(18.2, 14.6, 12.8, 18, up), '#8a5a26').add(arch(14, 12.4, 12.8, 24, up), '#1f6158');
    }
    const m = painted({ gloss: 0.35, far: 360, near: 1.5, side: THREE.DoubleSide, uniforms: { hit: this.h, hp: this.hp }, fdecl: 'uniform float hit; uniform vec2 hp;', fragment: `float r=length(vL.xy); if(hit>=0.){ float d=length(vW.xy-hp); emit+=vec3(1.4,.62,.16)*exp(-d*.24)*exp(-hit*1.4)*.35; float w=r-hit*30.; emit+=base*exp(-w*w*.05)*exp(-hit*1.4)*.8; } emit+=base*vec3(.16,.11,.13)+base*vec3(.5,.42,.40)*exp(-max(r-6.,0.)*.06)*.35; float lt=step(.965,h21(floor(vec2(vL.z*1.7,r*.9+atan(vL.y,vL.x)*9.)))); emit+=vec3(.35,1.3,.9)*lt*(1.-step(.3,abs(n.x)))*(.5+.5*sin(uTime*3.+r))*.5;` });
    b.add(many(kit.done(), m, [-34, -17, 0, 17, 34].map((z) => ({ p: [0, 0, z] }))));
    // The same layers where you cross them.
    const gl = []; for (const R of [35, 29.3, 24.2, 19.7, 16.4, 13.2]) for (const t of [-1, 1]) { const g = new THREE.CylinderGeometry(R, R, 82, 20, 1, true, (t < 0 ? Math.PI * 1.5 : Math.PI * 0.5) - CUT, 2 * CUT); g.rotateX(Math.PI / 2); gl.push(g); }
    const glass = light({ side: THREE.DoubleSide, uniforms: { mx: this.mx, hp: this.hp }, fdecl: 'uniform float mx; uniform vec2 hp;', fragment: `float r=length(vL.xy); col=r>22.?vec3(1.,.20,.14):r>19.?vec3(.85,.80,.78):r>15.?vec3(1.,.60,.22):vec3(.20,1.,.80);
      float gap=smoothstep(.0,.05,abs(fract((vL.z+8.5)/17.)-.5)-.10); float edge=pow(1.-abs(dot(normalize(vN),v)),2.); float grid=smoothstep(.90,.97,abs(fract(vL.z*.5)*2.-1.))*.5+smoothstep(.93,.98,abs(fract(vL.y*.4)*2.-1.))*.4;
      a=.006+.030*edge+.020*grid; float past=mx-vL.x, d=length(vec2(vL.z-hp.x,vL.y-hp.y-1.7)); if(past>0.) { float k=exp(-past*.075); a+=k*(exp(-d*d*.7)*1.5+exp(-d*.9)*.10+exp(-pow(d-past*.35,2.)*2.)*.16); col=mix(col,vec3(1.,.86,.55),exp(-d*d*.5)); } a*=smoothstep(2.5,14.,dist)*(1.-smoothstep(200.,330.,dist));` }); gl.forEach((g) => { const q = new THREE.Mesh(g, glass); q.renderOrder = 4; b.add(q); });
    const rings = []; for (const R of [11, 9.2, 7.4, 5.4, 3.6]) for (let z = -40; z <= 40; z += 8) rings.push({ p: [0, 0, z], s: [R, R, 1] }); b.add(many(torus(1, 0.006, 4, 64), light({ fragment: 'col=vec3(.50,.46,.95); a=.22*smoothstep(1.5,8.,dist);' }), rings));
    // The beam pipe, and a bunch of protons coming each way.
    b.add(new THREE.Mesh(cyl(0.16, 0.16, 90, 10).rotateX(Math.PI / 2), ink({ color: '#b9b2cf', gloss: 1, far: 360, near: 1 }))); this.beam = { value: 9 }; this.vx = { value: 0 };
    b.add(new THREE.Mesh(cyl(0.30, 0.30, 90, 10, true).rotateX(Math.PI / 2), light({ side: THREE.DoubleSide, uniforms: { bt: this.beam, vz: this.vx }, fdecl: 'uniform float bt,vz;', fragment: 'float q=abs(vL.z-vz)-bt*46.; col=vec3(1.,.95,.85); a=bt>0.?exp(-q*q*.10)*2.4:0.;' })));
    // Tracks from the collision, bent by the field the way it bends them. Each
    // vertex knows how far along it is, so they grow outward at one speed.
    const pts = [], cols = [], far = [], r = rng(8), ca = [lin(AMBER), lin(TEAL), lin('#9d93ff'), lin(CORAL)]; for (let i = 0; i < 72; i++) { const a = r() * TAU, c = r.range(-0.13, 0.13), v = r.range(-1.2, 1.2), L = r.range(8, 13), col = ca[i % 4]; let px = 0, py = 0, pz = 0; for (let k = 1; k <= 18; k++) { const t = (k / 18) * L, w = a + c * t, x = px + Math.cos(w) * L / 18, y = py + Math.sin(w) * L / 18, z = pz + v * L / 18; pts.push(px, py, pz, x, y, z); cols.push(col.r, col.g, col.b, col.r, col.g, col.b); far.push(((k - 1) / 18) * L, t); px = x; py = y; pz = z; } }
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); lg.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); lg.setAttribute('far', new THREE.Float32BufferAttribute(far, 1)); this.front = { value: 0 }; this.fade = { value: 0 };
    this.lines = new THREE.LineSegments(lg, new THREE.ShaderMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, uniforms: { front: this.front, fade: this.fade }, vertexShader: 'attribute vec3 color; attribute float far; varying vec3 c; varying float d; void main(){ c=color; d=far; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 c; varying float d; uniform float front,fade; void main(){ float q=front-d; if(q<0.) discard; gl_FragColor=vec4(c*(1.+2.5*exp(-q*1.3)),fade); }' })); b.add(this.lines);
    this.flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); b.add(this.flash); this.big = -1;
  }
  fire(g) { super.fire(g); this.big = -0.45; const x = g.lead.pos.x; this.hp.value.set(x, g.lead.pos.y); this.vx.value = x + (x > 0 ? -1 : 1) * 2.0; }
  /** Collisions tick over while you approach. The one you get is timed to you,
   *  runs on the real clock while everything else is slowed, and stays. */
  tick(dt, g, z) {
    this.root.position.y = -1.7; this.h.value = this.on; this.mx.value = z; if (this.on < 0) { this.big = -1; this.hp.value.set(g.lead.pos.x, g.lead.pos.y); } const near = smooth(-340, -200, z), raw = Math.min(Math.max(g.time - (this.t0 ?? g.time), 0), 0.05); this.t0 = g.time;
    if (this.on >= 0) { const was = this.big; this.big += raw; const t = this.big; this.beam.value = t < 0 ? -t : 0; if (was < 0 && t >= 0) { g.audio.play('collide'); g.dir.shake(0.35); g.flashW = Math.max(g.flashW || 0, 0.22); } this.front.value = Math.max(0, t) * 7.5; this.fade.value = t < 0 ? 0 : 0.95 * (1 - smooth(3.2, 5.5, t)); this.flash.material.opacity = t < 0 ? 0 : Math.exp(-t * 2.2); this.flash.scale.setScalar(5 + Math.max(0, t) * 3); this.lines.rotation.z = 0.7; }
    else { const q = g.time * 0.5, n = Math.floor(q), t = (q - n) * 2; this.vx.value = Math.sin(n * 7.3) * 7; this.beam.value = t > 1.55 ? 2 - t : 0; this.front.value = t * 20; this.fade.value = 0.9 * near * (1 - smooth(1.1, 1.9, t)); this.lines.rotation.z = n * 2.4; this.flash.material.opacity = near * Math.exp(-t * 7); this.flash.scale.setScalar(6); }
    this.lines.position.z = this.flash.position.z = this.vx.value;
  }
}

export class LZ extends Det {
  build() {
    this.ahead = 420; this.behind = 9999; this.k = { value: 0 }; const R = 10.5, H = 23;
    const xe = new THREE.Mesh(cyl(R, R, H, 64, true), light({ uniforms: { k: this.k }, fdecl: 'uniform float k;', fragment: 'float f=pow(1.-abs(dot(normalize(vN),v)),1.6); float y=vL.y/23.; col=mix(vec3(.22,.16,1.),vec3(.30,.75,1.),.5+y); a=(.10+f*.75)*(.75+.25*sin(y*40.+uTime*.6))+k*.9; ' }));
    const inner = new THREE.Mesh(cyl(R * 0.97, R * 0.97, H, 48, false), light({ uniforms: { k: this.k }, side: THREE.BackSide, fdecl: 'uniform float k;', fragment: 'col=vec3(.16,.14,.75); a=.16+.10*vn(vL.xy*.4+uTime*.2)+k*.5;' })); this.root.add(inner, xe);
    const rings = []; for (let i = 0; i <= 15; i++) rings.push({ p: [0, (i / 15 - 0.5) * H, 0], r: [Math.PI / 2, 0, 0] }); this.root.add(many(torus(R + 0.25, 0.12, 6, 72), ink({ color: '#6f678f', gloss: 0.8, emissive: '#2b2670', glow: 0.35, far: 420 }), rings));
    const pm = []; for (const d of [-1, 1]) for (let i = -7; i <= 7; i++) for (let j = -7; j <= 7; j++) { const x = i * 1.36 + (j & 1) * 0.68, z = j * 1.18; if (Math.hypot(x, z) < R - 0.6) pm.push({ p: [x, d * (H / 2 + 0.7), z], s: [0.52, 0.4, 0.52] }); }
    this.root.add(many(ball(1, 3), ink({ color: '#ffb770', gloss: 1.5, far: 420, uniforms: { k: this.k }, fdecl: 'uniform float k;', fragment: 'emit=vec3(1.,.55,.22)*(.35+.2*sin(uTime*1.5+vW.x*2.))+vec3(.5,.8,1.6)*k*3.;' }), pm));
    const k = new Kit(), T = '#4a4560'; for (const d of [-1, 1]) k.add(cyl(R + 1.4, R + 1.4, 0.8, 48), T, { p: [0, d * (H / 2 + 1.6), 0] }).add(new THREE.SphereGeometry(R + 1.4, 48, 14, 0, TAU, 0, Math.PI / 2), '#5b5575', { p: [0, d * (H / 2 + 2), 0], s: [1, 0.42 * d, 1] }); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; k.add(cyl(0.32, 0.32, H + 14, 10), T, { p: [Math.cos(a) * (R + 3), -4, Math.sin(a) * (R + 3)] }); } k.add(cyl(26, 28, 1.4, 40), '#3a3452', { p: [0, -H / 2 - 9, 0] });
    this.root.add(new THREE.Mesh(k.done(), painted({ gloss: 0.8, far: 420, side: THREE.DoubleSide, fragment: 'emit=base*vec3(.14,.13,.38);' })));
    this.spots = []; for (let i = 0; i < 7; i++) this.spots.push({ a: (i / 7) * TAU });
    this.root.add(many(cyl(0.3, 5, 60, 20, true), light({ far: 420, fragment: 'float y=vUv.y; col=vec3(.45,.42,1.); a=pow(y,2.)*.10*pow(abs(dot(normalize(vN),v)),1.5);' }), this.spots.map((q) => ({ p: [Math.cos(q.a) * 30, 22, Math.sin(q.a) * 30], r: [Math.sin(q.a) * 0.35, 0, -Math.cos(q.a) * -0.35] }))));
  }
  tick(dt) { this.root.quaternion.setFromUnitVectors(Y, U.uUp.value); const t = this.on; let k = 0; if (t >= 0) k = Math.exp(-t * 5) * 2.4 + Math.exp(-((t - 1.15) ** 2) * 16) * 3.2; this.k.value = k; }
}
