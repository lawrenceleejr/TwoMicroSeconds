// One pooled, instanced particle system for every spark, chip and drop, and
// one for the speed motes that sell how fast the world is coming.
import * as THREE from 'three';
import { COMMON, U, lin } from '../render/glsl.js';
import { lerp } from '../core/math.js';

const quad = () => { const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); return g; };
export const SHAPE = { DOT: 0, STREAK: 1, RING: 2, CHIP: 3, STAR: 4 };
const colorCache = new Map();
const col = (c) => { if (typeof c !== 'string') return c; if (!colorCache.has(c)) colorCache.set(c, lin(c)); return colorCache.get(c); };

export class Particles {
  constructor(n = 900) {
    this.n = n; this.i = 0; this.live = []; this.behind = 12; // how far past the camera's muon they are kept
    for (let i = 0; i < n; i++) this.live.push({ life: 0 });
    const g = quad(); this.A = new Float32Array(n * 4); this.B = new Float32Array(n * 4); this.C = new Float32Array(n * 4);
    for (const [k, a] of [['iA', this.A], ['iB', this.B], ['iC', this.C]]) g.setAttribute(k, new THREE.InstancedBufferAttribute(a, 4).setUsage(THREE.DynamicDrawUsage));
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: U,
      vertexShader: /* glsl */`uniform float uSquash; attribute vec4 iA,iB,iC; varying vec2 v; varying vec4 c; varying float sh; varying float th;
        void main(){ th=.10/(1.+iA.w*.28); v=uv*2.-1.; c=iC; sh=floor(iB.w+.5); vec3 thin=vec3(1.,1.,uSquash); vec4 m=viewMatrix*vec4(iA.xyz*thin,1.); vec2 p=position.xy*iA.w;
          vec2 d=(viewMatrix*vec4(iB.xyz*thin,0.)).xy; float L=length(d);
          if(sh>.5&&sh<1.5){ vec2 u=L>1e-4?d/L:vec2(0.,1.); float len=1.+min(L,9.)*2.2; p=u*position.y*iA.w*len+vec2(u.y,-u.x)*position.x*iA.w*.42; }
          else if(sh>2.5&&sh<3.5){ float a=iB.x*3.+iB.y; p=mat2(cos(a),sin(a),-sin(a),cos(a))*(p*vec2(1.,abs(cos(iB.z))*.9+.1)); }
          m.xy+=p; gl_Position=projectionMatrix*m; c.a*=smoothstep(.8,3.,-m.z); }`,
      fragmentShader: /* glsl */`varying vec2 v; varying vec4 c; varying float sh; varying float th; void main(){ vec2 v0=v; vec2 v=clamp(v0,-1.,1.); float r=length(v),a; float add=1.;
          if(sh<.5) a=exp(-r*r*4.5)*(1.-r*step(1.,r)); else if(sh<1.5) a=exp(-v.x*v.x*5.)*smoothstep(1.,.0,abs(v.y)); else if(sh<2.5) a=smoothstep(th,.0,abs(r-.86)); else if(sh<3.5){ a=step(max(abs(v.x),abs(v.y)),.9); add=0.; } else { float q=pow(abs(v.x),.55)+pow(abs(v.y),.55); a=smoothstep(1.,.72,q); }
          a*=c.a; if(a<.003||r>1.42) discard; gl_FragColor=vec4(c.rgb*a,a*(1.-add)); }`,
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 5;
  }
  /** Positions are track-relative: x, y, and s (world depth), so a burst stays
   *  where it happened while you leave it behind. */
  emit(o) {
    const p = this.live[this.i]; this.i = (this.i + 1) % this.n;
    p.x = o.x; p.y = o.y; p.s = o.s; p.vx = o.vx || 0; p.vy = o.vy || 0; p.vs = o.vs || 0; p.life = p.max = o.life || 0.6;
    p.size = o.size || 0.2; p.grow = o.grow || 0; p.drag = o.drag ?? 2; p.g = o.g || 0; p.c = col(o.color || '#ffffff'); p.k = o.glow ?? 1.4; p.shape = o.shape || 0; p.rot = Math.random() * 6; p.spin = (Math.random() - 0.5) * 12;
    return p;
  }
  burst(n, x, y, s, { speed = 8, colors = ['#ffb03a'], up = 0, fwd = 0, spread = 1, ...o } = {}) {
    for (let i = 0; i < n; i++) {
      const z = Math.random() * 2 - 1, a = Math.random() * 6.283, q = Math.sqrt(1 - z * z), v = speed * (0.35 + 0.65 * Math.random());
      this.emit({ ...o, x, y, s, vx: q * Math.cos(a) * v * spread, vy: q * Math.sin(a) * v * spread + up, vs: z * v + fwd, color: colors[i % colors.length], life: (o.life || 0.7) * (0.6 + 0.6 * Math.random()), size: (o.size || 0.2) * (0.6 + 0.8 * Math.random()) });
    }
  }
  update(dt, s) {
    let j = 0; const { A, B, C } = this;
    for (const p of this.live) {
      if (p.life <= 0) continue; p.life -= dt; if (p.life <= 0) continue;
      const e = Math.exp(-p.drag * dt); p.vx *= e; p.vs *= e; p.vy = p.vy * e - p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.s += p.vs * dt; p.size += p.grow * dt; p.rot += p.spin * dt;
      const z = s - p.s; if (z > this.behind) { p.life = 0; continue; }
      const t = p.life / p.max, f = p.shape === 2 ? t * t : Math.min(1, t * 2.2), o = j * 4;
      A[o] = p.x; A[o + 1] = p.y; A[o + 2] = z; A[o + 3] = Math.max(p.size, 0);
      if (p.shape === 3) { B[o] = p.rot; B[o + 1] = p.rot * 0.7; B[o + 2] = p.rot * 1.3; } else { B[o] = p.vx * 0.12; B[o + 1] = p.vy * 0.12; B[o + 2] = -p.vs * 0.12; }
      B[o + 3] = p.shape; C[o] = p.c.r * p.k; C[o + 1] = p.c.g * p.k; C[o + 2] = p.c.b * p.k; C[o + 3] = f; j++;
    }
    const g = this.mesh.geometry; g.instanceCount = j; if (j) for (const k of ['iA', 'iB', 'iC']) g.attributes[k].needsUpdate = true; this.mesh.visible = j > 0;
  }
}

/** Dust that wraps around you forever: the only thing in shot whose job is to
 *  be fast. Star-dust above, ice in the middle, embers below. Runs on the GPU. */
export class Motes {
  constructor(n = 420) {
    const g = quad(), a = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { const r = 2.4 + Math.pow(Math.random(), 0.7) * 34, t = Math.random() * 6.283; a.set([Math.cos(t) * r, Math.sin(t) * r * 0.8, Math.random(), Math.random()], i * 4); }
    g.setAttribute('i', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n;
    this.u = { ...U, uS: { value: 0 }, uLen: { value: 0.1 }, uCol: { value: lin('#fff') }, uK: { value: 1 }, uX: { value: 0 }, uZ: { value: 0 } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, premultipliedAlpha: true, side: THREE.DoubleSide, uniforms: this.u,
      vertexShader: /* glsl */`${COMMON} attribute vec4 i; uniform float uS,uLen,uX,uZ; varying vec2 v; varying float f;
        void main(){ v=uv*2.-1.; float z=mod(i.z*170.+uS*(.75+.5*i.w),170.)-158.; vec3 c=vec3(i.x+uX,i.y+sin(uTime*.7+i.w*9.)*.3,z+uZ+position.y*uLen);
          vec4 m=viewMatrix*vec4(c,1.); vec4 m2=viewMatrix*vec4(c+vec3(0.,0.,.5),1.); vec2 d=normalize((m2.xy/-m2.z)-(m.xy/-m.z)+1e-5); float w=.020+.028*i.w;
          m.xy+=vec2(d.y,-d.x)*position.x*w*(1.+.02*-m.z)*2.; gl_Position=projectionMatrix*m; f=smoothstep(158.,96.,-z)*smoothstep(1.,6.,-m.z); }`,
      fragmentShader: 'varying vec2 v; varying float f; uniform vec3 uCol; uniform float uK; void main(){ float a=max(0.,1.-v.x*v.x)*max(0.,1.-abs(v.y)); gl_FragColor=vec4(uCol*a*f*uK,0.); }',
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 2;
  }
  update(s, rate, k, c, x, z = 0) { const u = this.u; u.uS.value = (s - z) % 170000; u.uZ.value = z; u.uLen.value = lerp(0.12, 1, Math.min(1, rate / 60)) * Math.min(26, 0.15 + rate * 0.045); u.uK.value = k; u.uCol.value.copy(c); u.uX.value = x; }
}
