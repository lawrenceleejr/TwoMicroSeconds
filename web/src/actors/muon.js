// The muon: a small warm lamp with two ink dashes for a face. All character
// comes from motion. Body squash, gaze, blink and lean each run on their own
// spring, at different rates, so nothing ever moves in unison.
import * as THREE from 'three';
import { COMMON, U, lin } from '../render/glsl.js';
import { Spring, clamp, damp, lerp, noise1, sat } from '../core/math.js';

const GEO = new THREE.IcosahedronGeometry(1, 24);
const HALO = new THREE.PlaneGeometry(1, 1);
const V = () => new THREE.Vector3();
const tmp = V(), look = V(), right = V();

export const YOU = { body: lin('#ffd98a'), rim: lin('#ff9d1e') }, KIN = { body: lin('#aaa6d8'), rim: lin('#6d78d8') };

/** Which way is up for a face: the camera's idea of it. */
export const FACE_UP = new THREE.Vector3(0, 1, 0);

export class Muon {
  constructor({ radius = 0.62, color = '#fff3dc', rim = '#ffc06a', seed = 0 } = {}) {
    this.r = radius; this.seed = seed; this.pos = V(); this.group = new THREE.Group();
    this.sx = new Spring(1, 3.4, 0.28);          // stretch along travel
    this.wob = new Spring(0, 5.2, 0.16);         // jelly ring-down
    this.gx = new Spring(0, 2.6, 0.62); this.gy = new Spring(0.1, 2.6, 0.62); // where the face sits
    this.lid = new Spring(1, 7, 0.8); this.brow = new Spring(0, 4, 0.7); this.wide = new Spring(1, 5, 0.45);
    this.blinkIn = 1 + seed; this.blinkT = -1; this.mood = 'calm'; this.glance = null; this.glanceT = 0;
    this.worry = 0; this.focus = 0; this.vel = new THREE.Vector3(0, 0, -1); this.scale = new Spring(1, 3, 0.45); this.t = seed * 7;
    this.u = {
      ...U, uBody: { value: lin(color) }, uRim: { value: lin(rim) }, uFace: { value: new THREE.Vector3(0, 0, 1) }, uRight: { value: new THREE.Vector3(1, 0, 0) },
      uVel: { value: this.vel }, uSt: { value: 1 }, uWob: { value: 0 }, uLid: { value: 1 }, uBrow: { value: 0 }, uWide: { value: 1 }, uHeat: { value: 0 }, uJoy: { value: 0 }, uHit: { value: 0 },
    };
    this.mesh = new THREE.Mesh(GEO, new THREE.ShaderMaterial({
      uniforms: this.u,
      vertexShader: /* glsl */`${COMMON} uniform vec3 uVel; uniform float uSt,uWob; varying vec3 vN,vW,vO;
        void main(){ vec3 n=normalize(position); vO=n; float a=dot(n,uVel); vec3 par=uVel*a, per=n-par; float q=1./sqrt(max(uSt,.2));
          float w=1.+uWob*(sin(a*3.4+uTime*9.)*.5+cos(n.x*3.+n.y*4.+uTime*13.)*.35)+.012*sin(uTime*2.3+n.y*3.);
          vec3 p=(par*uSt*(1.+.10*max(-a,0.)*(uSt-1.)*3.)+per*q*(1.-.12*max(-a,0.)*(uSt-1.)*3.))*w;
          vN=normalize(mat3(modelMatrix)*(par/uSt+per/q)); vec4 W=modelMatrix*vec4(p,1.); vW=W.xyz; gl_Position=projectionMatrix*viewMatrix*W; }`,
      fragmentShader: /* glsl */`${COMMON} uniform vec3 uBody,uRim,uFace,uRight; uniform float uLid,uBrow,uWide,uHeat,uHit,uJoy; varying vec3 vN,vW,vO;
        float cap(vec2 p,float h,float r){ p.y-=clamp(p.y,-h,h); return length(p)-r; }
        void main(){ vec3 n=normalize(vN), v=normalize(cameraPosition-vW); float nv=sat(dot(n,v)), l=dot(n,uSun)*.5+.5;
          vec2 g=mat2(.866,.5,-.5,.866)*gl_FragCoord.xy/(3.6*uPx); float dt=mix((sin(g.x*PI)*sin(g.y*PI))*.5+.5,.5,uXr);
          float sh=smoothstep(.62,.28,l)*(1.-uUnder*.8); vec3 c=uBody*mix(.92,.62,sh); c=mix(c,uBody*mix(uRim,vec3(.55,.42,.75),.55)*.85,smoothstep(.25,.75,sh-dt*.35)*.55);
          float fr=pow(1.-nv,2.6); c+=uRim*fr*(1.1+uHeat*2.2); c+=uBody*pow(nv,3.)*(.10+.25*uHeat);
          c+=vec3(1.,.95,.85)*pow(sat(dot(reflect(-v,n),normalize(uSun+vec3(-.3,.9,.6)))),60.)*.55;
          // face: two dashes, painted on the sphere, so they foreshorten as it turns
          vec3 up=normalize(cross(uFace,uRight)); vec3 o=normalize(vO); float f=dot(o,uFace); vec2 p=vec2(dot(o,uRight),dot(o,up));
          float side=sign(p.x); vec2 e=vec2(abs(p.x)-.29,p.y-.06); float ang=uBrow*.5; vec2 je=e; e=mat2(cos(ang),-sin(ang),sin(ang),cos(ang))*e;
          e.y/=max(uLid,.12); e/=uWide; float d=cap(e,.115,.066);
          // Joy: the dashes fold into two little arches.
          float jy=je.y+.045; float arc=abs(length(vec2(je.x,jy))-.125)-.040; arc=max(arc,-jy-.012); d=mix(d,arc,uJoy); float aa=fwidth(d)+.004;
          float eye=smoothstep(aa,-aa,d)*step(0.,f); c=mix(c,INK*.55,eye);
          vec2 hl=e-vec2(.018*side,.10); c+=eye*smoothstep(.034,.018,length(hl))*.75*step(.6,uLid)*(1.-uJoy);
          float blush=exp(-dot(e-vec2(.12,-.27),e-vec2(.12,-.27))*42.)*step(0.,f); c=mix(c,uBody*uRim*1.15,blush*.38);
          c=mix(c,vec3(1.8,1.6,1.4),uHit); gl_FragColor=vec4(c,1.); }`,
    }));
    this.halo = new THREE.Mesh(HALO, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, premultipliedAlpha: true, uniforms: { c: { value: lin(rim) }, k: { value: 1 }, h: { value: lin(color) }, you: { value: 0 } },
      vertexShader: 'varying vec2 v; void main(){ v=position.xy*2.; vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.); float s=length(modelMatrix[0].xyz); c.xy+=position.xy*s; gl_Position=projectionMatrix*c; }',
      fragmentShader: 'varying vec2 v; uniform vec3 c,h; uniform float k,you; void main(){ float r=length(v); float a=pow(max(0.,1.-r),2.6), w=fwidth(r)*.8+.003, ring=smoothstep(w,0.,abs(r-.40)-.003); gl_FragColor=vec4((c*a*.55+h*pow(a,3.)*.7)*k+vec3(1.,.72,.26)*ring*you*.9,0.); }',
    }));
    this.halo.scale.setScalar(radius * 8);
    this.group.add(this.halo, this.mesh);
  }
  /** 1 is you: bigger, gold, ringed. 0 is everyone else. */
  be(you, ring = 0) {
    const u = this.u, h = this.halo; this.you = you; this.r = lerp(0.42, 0.76, you); u.uBody.value.lerpColors(KIN.body, YOU.body, you); u.uRim.value.lerpColors(KIN.rim, YOU.rim, you); h.material.uniforms.c.value.lerpColors(KIN.rim, YOU.rim, you); h.material.uniforms.h.value.copy(u.uBody.value); h.material.uniforms.you.value = you * ring; h.scale.setScalar(this.r * 8);
  }
  /** Squash (<0) or stretch (>0) impulse. */
  pop(k) { this.sx.kick(k * 9); this.wob.kick(Math.abs(k) * 1.6); }
  startle(k = 1) { this.wide.kick(4.5 * k); this.lid.x = 1.15; this.blinkIn = 0.5; }
  blink() { this.blinkT = 0; }
  /** Glance at something for a moment: x,y in face space, -1..1. */
  lookAt(x, y, hold = 0.6) { this.glance = [clamp(x, -1, 1), clamp(y, -1, 1)]; this.glanceT = hold; }

  update(dt, camPos, { steer = 0, speed = 0, heat = 0, idle = false } = {}) {
    this.t += dt; const t = this.t;
    this.sx.step(dt, 1 + 0.34 * speed); this.wob.step(dt, 0); this.scale.step(dt, 1);
    // Face: rests turned back toward the camera, slides into the steer, and
    // darts to whatever just became interesting.
    this.glanceT -= dt; if (this.glanceT < 0) this.glance = null;
    let tx = steer * 0.62 + noise1(t * 0.45, this.seed) * (idle ? 0.42 : 0.13), ty = 0.10 + noise1(t * 0.37, this.seed + 5) * (idle ? 0.2 : 0.07) - speed * 0.10;
    if (this.glance) { tx = this.glance[0] * 0.8; ty = this.glance[1] * 0.6; }
    this.gx.step(dt, tx); this.gy.step(dt, ty);
    this.blinkIn -= dt;
    if (this.blinkIn < 0) { this.blinkT = 0; this.blinkIn = (Math.random() < 0.18 ? 0.22 : 2.2 + Math.random() * 3.2) * (this.worry > 0.5 ? 0.6 : 1); }
    let lid = 1 - 0.28 * this.focus - 0.10 * this.worry;
    if (this.mood === 'sleep') lid = 0.12;
    this.lid.step(dt, lid);
    let shut = 1; if (this.blinkT >= 0) { this.blinkT += dt; const b = this.blinkT / 0.17; shut = b >= 1 ? 1 : Math.abs(b * 2 - 1) ** 1.5; if (b >= 1) this.blinkT = -1; }
    this.brow.step(dt, this.worry * 0.75 - this.focus * 0.45); this.wide.step(dt, 1 + 0.12 * this.worry);
    const u = this.u;
    look.subVectors(camPos, this.group.getWorldPosition(tmp)).normalize();
    right.copy(FACE_UP).cross(look).normalize(); const up = tmp.crossVectors(look, right);
    const lean = Math.sin(t * 1.1 + this.seed) * 0.05 - steer * 0.22;
    u.uFace.value.copy(look).addScaledVector(right, this.gx.x).addScaledVector(up, this.gy.x).normalize();
    u.uRight.value.copy(right).addScaledVector(up, lean); u.uRight.value.addScaledVector(u.uFace.value, -u.uRight.value.dot(u.uFace.value)).normalize();
    u.uSt.value = clamp(this.sx.x, 0.45, 2.1); u.uWob.value = clamp(this.wob.x, -0.22, 0.22) + this.worry * 0.012 * Math.sin(t * 40);
    u.uLid.value = clamp(this.lid.x, 0.05, 1.3) * shut; u.uBrow.value = this.brow.x; u.uWide.value = clamp(this.wide.x, 0.7, 1.5);
    u.uJoy.value = damp(u.uJoy.value, this.mood === 'joy' ? 1 : 0, 18, dt); u.uHeat.value = heat; u.uHit.value = damp(u.uHit.value, 0, 12, dt);
    this.halo.material.uniforms.k.value = lerp(0.45, 1, this.you ?? 1) * (0.75 + heat * 1.1) * (1 + 0.08 * Math.sin(t * 5.3 + this.seed)) * sat(this.scale.x);
    this.group.position.copy(this.pos); this.mesh.scale.setScalar(this.r * Math.max(this.scale.x, 0.001));
  }
}

/** A ribbon that remembers where you have been. History is stored in track
 *  space, so speeding up genuinely stretches it out behind you. */
export class Trail {
  constructor({ n = 72, width = 0.5, a = '#fff1d8', b = '#ff5c4d', c = '#6a5cff', every = 0.011, gain = 1 } = {}) {
    this.n = n; this.every = every; this.width = width; this.h = []; this.acc = 0; this.life = 1; this.gain = gain;
    const g = new THREE.BufferGeometry(); this.p = new Float32Array(n * 6);
    const uv = new Float32Array(n * 4), idx = [];
    for (let i = 0; i < n; i++) { uv.set([i / (n - 1), 0, i / (n - 1), 1], i * 4); if (i < n - 1) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
    this.u = { ...U, a: { value: lin(a) }, b: { value: lin(b) }, c: { value: lin(c) }, k: { value: 1 } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, premultipliedAlpha: true, uniforms: this.u,
      vertexShader: 'varying vec2 vUv; varying float vD; void main(){ vUv=uv; vec4 m=viewMatrix*vec4(position,1.); vD=-m.z; gl_Position=projectionMatrix*m; }',
      fragmentShader: /* glsl */`${COMMON} uniform vec3 a,b,c; uniform float k; varying vec2 vUv; varying float vD;
        void main(){ float t=clamp(vUv.x,0.,1.), y=min(1.,abs(vUv.y*2.-1.)); float core=exp(-y*y*14.), soft=pow(1.-y,2.);
          float f=pow(1.-t,1.5)*smoothstep(2.,10.,vD); vec3 col=mix(mix(a,b,smoothstep(.0,.10,t)),c,smoothstep(.12,.7,t));
          float fil=.75+.25*sin(t*60.-uTime*30.+y*3.); gl_FragColor=vec4((col*soft*.75*fil+mix(a,b,.35)*core*.55*pow(1.-t,3.))*f*k,0.); }`,
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 3;
  }
  clear() { this.h.length = 0; }
  update(dt, x, y, s, r, wide = 1) {
    this.acc += dt;
    if (!this.h.length || this.acc > this.every) { this.acc = 0; this.h.unshift({ x, y, s }); if (this.h.length > this.n) this.h.pop(); }
    this.h[0].x = x; this.h[0].y = y; this.h[0].s = s;
    const p = this.p, H = this.h;
    for (let i = 0; i < this.n; i++) {
      const q = H[Math.min(i, H.length - 1)], o = H[Math.min(i + 1, H.length - 1)], t = i / (this.n - 1);
      const z = Math.min((s - q.s), 60), w = this.width * wide * (r ?? 1) * (0.35 + 0.65 * Math.min(1, i / 3)) * Math.pow(1 - t, 0.6);
      const dx = q.x - o.x, dz = Math.max(o.s === q.s ? 1 : q.s - o.s, 0.001), l = Math.hypot(dx, dz);
      // Tilt the ribbon so it always shows the lens some face.
      p.set([q.x - (dz / l) * w, q.y + 0.18 * w, z - (dx / l) * w * 0.3, q.x + (dz / l) * w, q.y - 0.18 * w, z + (dx / l) * w * 0.3], i * 6);
    }
    this.mesh.geometry.attributes.position.needsUpdate = true;
  }
}
