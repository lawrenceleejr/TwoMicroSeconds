// The sky, the planet, and the cloud deck: one full-screen shader that is
// continuous from 100 km up to standing on the ground, then becomes rock.
// Every ray is intersected with a (small, storybook) sphere, so the limb
// flattens and rises as you fall because that is what limbs do.
import * as THREE from 'three';
import { COMMON, U, lin } from './glsl.js';
import { S, altitudeKm, diveAngle, underground } from '../core/atmos.js';
import { damp, inv, lerp, smooth, rng } from '../core/math.js';

const KEYS = [ // s, zenith, mid, horizon, key light, ambient, shade
  [-400, '#07050f', '#1d1440', '#ff9a6b', '#ffb48a', '#3a2f66', '#0c0818'],
  [1400, '#070a22', '#1f2a72', '#ff8f7a', '#ffae90', '#3c4288', '#0f0a20'],
  [3000, '#0e1440', '#3a3f92', '#ff9a86', '#ffb396', '#4c4c96', '#1a1238'],
  [4600, '#1b1a4c', '#6a3f86', '#ff9c72', '#ffb488', '#5d4c8c', '#2c2050'],
  [5700, '#241c50', '#7d3f78', '#ff9a62', '#ffb47e', '#5e4a84', '#3a2a55'],
  [6900, '#251f58', '#8a4274', '#ffa864', '#ffb878', '#5b4a82', '#3d2f58'],
].map(([s, ...c]) => [s, ...c.map(lin)]);
const ROCK = [ // s, near tint, deep tint, fog density
  [S.GROUND, '#3a2430', '#1b0f1c', 0.010], [S.ROCK - 30, '#352230', '#170d1a', 0.010],
  [S.ROCK + 25, '#3b1f2b', '#140b18', 0.008], [S.CMS + 250, '#2a1630', '#0d0714', 0.0075], [S.ICE - 25, '#2a1630', '#0d0714', 0.0075],
  [S.ICE + 25, '#1d5a78', '#0a1d3c', 0.0045], [S.DEEP - 20, '#174a68', '#081735', 0.005],
  [S.DEEP + 25, '#1c1238', '#070410', 0.006], [S.LZ - 260, '#1a1440', '#05030c', 0.005], [S.LZ, '#1c1a55', '#04030c', 0.003],
].map(([s, a, b, k]) => [s, lin(a), lin(b), k]);

function ramp(keys, s, out) {
  let i = 0; while (i < keys.length - 2 && s > keys[i + 1][0]) i++;
  const a = keys[i], b = keys[i + 1], t = inv(a[0], b[0], s);
  out.forEach((o, k) => { const x = a[k + 1], y = b[k + 1]; if (o.isColor) o.copy(x).lerp(y, t); else o.v = lerp(x, y, t); });
}

export class Sky {
  constructor() {
    this.u = {
      ...U, uInv: { value: new THREE.Matrix4() }, uCam: { value: new THREE.Vector3() },
      uZen: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uHor: { value: new THREE.Color() },
      uRockA: { value: new THREE.Color() }, uRockB: { value: new THREE.Color() },
      uAlt: { value: 100 }, uAir: { value: 0 }, uScroll: { value: 0 }, uWhite: { value: 0 }, uFlash: { value: 0 },
    };
    this.mat = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, uniforms: this.u,
      vertexShader: 'varying vec2 vP; void main(){ vP=position.xy; gl_Position=vec4(position.xy,1.,1.); }',
      fragmentShader: /* glsl */`${COMMON}
        varying vec2 vP; uniform mat4 uInv; uniform vec3 uCam,uZen,uMid,uHor,uRockA,uRockB; uniform float uAlt,uAir,uScroll,uWhite,uFlash;
        const float R=1200., DECK=9.5;
        float oct(vec2 q,float wl,float fp){return (vn(q/wl)-.5)*smoothstep(1.2*fp,5.*fp,wl);}
        float land(vec2 q,float fp){return oct(q,310.,fp)+.5*oct(q+31.,140.,fp)+.26*oct(q+7.,61.,fp)+.15*oct(q+3.,26.,fp)+.09*oct(q,11.,fp)+.06*oct(q,4.6,fp);}
        float cloud(vec2 q,float fp){ q+=vec2(uTime*.12,0.); vec2 w=vec2(vn(q/80.),vn(q/80.+9.))*46.; q+=w;
          return .5+oct(q*vec2(.62,1.),120.,fp)+.55*oct(q,48.,fp)+.34*oct(q+5.,19.,fp)+.22*oct(q,7.5,fp)+.14*oct(q,3.,fp)+.09*oct(q,1.2,fp);}
        void main(){
          vec4 f=uInv*vec4(vP,1.,1.); vec3 d=normalize(f.xyz/f.w-uCam);
          float du=dot(d,uUp), dh=dot(d,uFwd), dx=d.x, h=max(uAlt,.02);
          float eH=-acos(R/(R+h)), rel=asin(clamp(du,-1.,1.))-eH;
          float sd=max(dot(d,uSun),0.), edge=max(fwidth(rel),1e-6);
          // --- air ---
          float w=mix(.055,.62,uAir), g=exp(-max(rel,0.)/w), g2=exp(-max(rel,0.)/(w*2.9));
          vec3 sky=mix(uZen,uMid,g2*.92); sky=mix(sky,uHor,pow(g,1.35)*mix(.78,.9,uAir));
          float az=.25+.75*pow(sat(dot(normalize(vec2(dx,dh)),normalize(vec2(uSun.x,dot(uSun,uFwd))))*.5+.5),3.);
          sky=mix(sky,mix(uZen*1.4,sky,az),mix(.75,.35,uAir));
          sky+=TEAL*.16*(1.-uAir)*exp(-pow((rel-.115)/.02,2.))*az;         // airglow
          vec3 glow=CORAL*pow(sd,7.)*.32+AMBER*pow(sd,46.)*.7+vec3(1.,.86,.66)*pow(sd,420.)*2.2;
          sky+=glow*(.35+.65*g2);
          sky+=vec3(1.,.93,.8)*smoothstep(.99935,.9997,sd)*9.*smoothstep(-.004,.004,rel);
          vec3 col=sky;
          // --- planet ---
          az=.25+.75*pow(sat(dot(normalize(vec2(dx,dh)+1e-5),normalize(vec2(uSun.x,dot(uSun,uFwd))))*.5+.5),3.); float b=du*(R+h), disc=b*b-h*(2.*R+h);
          float px=.0016;
          if(rel<0.&&disc>0.){
            float t=-b-sqrt(disc); vec2 q=vec2(dx,dh/uSquash)*t+vec2(0.,uScroll); // the ground contracts along the way you're going
            float fp=t*px*(1.+.6/max(-du,.12))/sqrt(uSquash);
            float L=land(q,fp), m=smoothstep(-.015,.03,L);
            float toward=smoothstep(-.05,1.15,dh*t/mix(520.,330.,uAir))*(.62+.38*az)+.30*uAir;
            vec3 sea=mix(vec3(.010,.010,.052),vec3(.085,.040,.15),toward);
            float gl=pow(sat(1.-abs(dx*t)/(60.+dh*t*.36)),2.)*smoothstep(60.,420.,dh*t);
            sea+=mix(CORAL,AMBER,.5)*gl*(.22+.5*vn(q*vec2(.5,2.)))*.7;
            vec3 dirt=mix(vec3(.034,.022,.075),vec3(.26,.11,.16),toward)*(.8+1.1*sat(L*2.));
            float slope=land(q+vec2(0.,fp*2.+.6),fp)-L; dirt+=uKey*sat(-slope*9.)*.32*toward;
            vec3 p=mix(sea,dirt,m); p+=CORAL*.10*exp(-abs(L)*90.)*toward;
            // a few towns, still awake
            vec2 cq=q/5.; vec2 ci=floor(cq); float town=step(.93,h21(ci))*smoothstep(.42,.62,vn(q/38.));
            float cd=length(fract(cq)-.2-.6*h22(ci+4.));
            p+=AMBER*1.5*town*m*smoothstep(.12+fp*.05,.0,cd)*smoothstep(9.,2.,fp*3.)*(1.-toward*.7);
            float hz=1.-exp(-t/mix(560.,95.,uAir)); hz=max(hz,exp(rel/.05)*.8);
            col=mix(p,mix(uMid*.62,uHor,(.06+.80*az)*exp(rel/mix(.13,.10,uAir)))*(.72+.28*uAir),sat(hz));
            col+=glow*.35*exp(rel/.10);
          }
          // --- cloud deck: a floor from above, a ceiling from below ---
          float dt=(DECK-h)/du; float curve=uAlt>DECK+2.?1.:0.;
          if(dt>0.&&(rel<0.||h<DECK)&&h>3.){
            if(curve>.5){ float hc=h-DECK, dc=b*b-hc*(2.*R+h+DECK); if(dc>0.) dt=-b-sqrt(dc); }
            vec2 q=vec2(dx,dh/uSquash)*dt+vec2(0.,uScroll); float fp=dt*px*(1.+.6/max(abs(du),.12))/sqrt(uSquash);
            float c=cloud(q,fp), th=mix(.60,.40,smoothstep(40.,12.,h)); float a=smoothstep(th,th+.20,c);
            float c2=cloud(q+vec2(0.,2.6+fp*1.5),fp); float lit=sat(.42+(c-c2)*4.2);
            float below=step(h,DECK);
            float dusk=smoothstep(.02,1.05,dh*dt/mix(460.,300.,uAir))*(.45+.55*az)+.14*uAir;
            vec3 top=mix(mix(vec3(.020,.017,.075),uMid*.60,dusk),mix(vec3(.10,.075,.25),uKey*1.05,dusk*dusk*.85+dusk*.15),lit*lit), bot=mix(uMid*.50,uHor*.9,lit*.75);
            vec3 cc=mix(top,bot,below);
            float hz=1.-exp(-dt/mix(620.,120.,uAir));
            cc=mix(cc,mix(uMid*.66,uHor,(.08+.80*az)*exp(-abs(rel)/.12)),hz*.9);
            col=mix(col,cc,a*(1.-hz*.45)*.96*smoothstep(0.,.03,abs(du))*smoothstep(3.,5.5,h));
          }
          if(rel<0.) col=mix(sky,col,sat(-rel/(edge*1.6))); // the horizon, over a pixel and not between two
          col=mix(col,mix(uMid*.8,uHor,.30)*.8,uWhite);
          // --- rock ---
          if(uUnder>.001){
            float ahead=sat(dot(d,vec3(0.,0.,-1.)));
            float band=du*9.+vn(vec2(dx*2.6,du*5.))*1.3; float line=smoothstep(.46,.5,abs(fract(band*1.6)-.5));
            vec3 r=mix(uRockA*.55,uRockB,smoothstep(.55,1.,ahead)); r*=1.+.16*line; r+=uRockA*.10*fbm(d.xy*6.);
            col=mix(col,r,uUnder);
          }
          col+=uFlash*vec3(.9,.8,1.)*(.2+.8*pow(sat(du+.3),1.));
          gl_FragColor=vec4(max(col,0.),1.);
        }`,
    });
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)), this.mat);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = -100;
    this.flash = 0;
    this.stars = this.#stars();
  }

  #stars() {
    const r = rng(9), n = 1700, p = new Float32Array(n * 3), a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const z = r() * 2 - 1, th = r() * 6.283, q = Math.sqrt(1 - z * z);
      // A denser band: the galaxy, faintly.
      const band = i % 3 === 0 ? 0.22 : 1;
      p.set([q * Math.cos(th), z * band + (i % 3 === 0 ? q * Math.cos(th) * 0.5 : 0), q * Math.sin(th)], i * 3);
      a.set([Math.pow(r(), 5) * 3.2 + 0.7, r() * 6.283, r()], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('a', new THREE.BufferAttribute(a, 3));
    this.starU = { ...U, uFade: { value: 1 }, uH: { value: 700 }, uDip: { value: 0 }, uStretch: { value: 0 } };
    const m = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, premultipliedAlpha: true, uniforms: this.starU,
      vertexShader: /* glsl */`${COMMON} attribute vec3 a; uniform float uFade,uH,uDip; varying vec4 vC; varying float vS;
        void main(){ vec3 d=normalize(position); float rel=asin(dot(d,uUp))-uDip;
          float tw=.72+.28*sin(uTime*(1.+a.z*2.6)+a.y); float f=uFade*smoothstep(.04,.42,rel)*tw;
          vec3 c=mix(vec3(1.,.95,.86),a.z<.25?vec3(.65,.72,1.):vec3(1.,.72,.55),step(.62,fract(a.z*7.))*.8);
          vC=vec4(c*(.55+a.x*.55),f); vS=a.x; vec4 q=projectionMatrix*viewMatrix*vec4(cameraPosition+d*900.,1.);
          gl_Position=q; gl_PointSize=(a.x*1.6+1.1)*uH/720.; }`,
      fragmentShader: /* glsl */`varying vec4 vC; varying float vS; void main(){ vec2 p=gl_PointCoord*2.-1.; float r=length(p);
          float cr=max(0.,1.-abs(p.x)*9.)*max(0.,1.-abs(p.y))+max(0.,1.-abs(p.y)*9.)*max(0.,1.-abs(p.x));
          float k=exp(-r*r*7.)+(vS>2.2?cr*.8:0.); gl_FragColor=vec4(vC.rgb*vC.a*k,0.); }`,
    }));
    m.frustumCulled = false; m.renderOrder = -99; return m;
  }

  /** `s` is where the camera is, which in the finale is not where the muon is. */
  update(s, cam, h, dt) {
    const u = this.u, th = diveAngle(s), c = Math.cos(th), n = Math.sin(th);
    U.uUp.value.set(0, c, n); U.uFwd.value.set(0, n, -c);
    const dip = -Math.acos(1200 / (1200 + Math.max(altitudeKm(s), 0.02)));
    const sunEl = dip + lerp(0.035, 0.16, smooth(2000, 6600, s)), az = 0.30;
    U.uSun.value.copy(U.uFwd.value).multiplyScalar(Math.cos(az)).add(new THREE.Vector3(Math.sin(az), 0, 0)).multiplyScalar(Math.cos(sunEl)).addScaledVector(U.uUp.value, Math.sin(sunEl)).normalize();
    ramp(KEYS, s, [u.uZen.value, u.uMid.value, u.uHor.value, U.uKey.value, U.uAmb.value, U.uShade.value]);
    const under = underground(s); U.uUnder.value = under;
    const k = { v: 0 }; ramp(ROCK, s, [u.uRockA.value, u.uRockB.value, k]);
    const white = Math.exp(-(((s - S.CLOUDS) / 46) ** 2)) * 0.9;
    u.uWhite.value = white;
    U.uFogK.value = lerp(lerp(0.00004, 0.00034, smooth(3000, 6600, s)) + white * 0.05, k.v, under);
    U.uFog.value.copy(u.uMid.value).multiplyScalar(0.6).lerp(u.uHor.value, 0.10 + 0.32 * white).lerp(u.uRockB.value, under);
    if (under > 0) U.uAmb.value.lerp(u.uRockA.value, under * 0.8);
    u.uAlt.value = altitudeKm(s); u.uAir.value = smooth(100, 6500, s) ** 1.3; u.uScroll.value = s * 0.035;
    this.flash = damp(this.flash, 0, 7, dt); u.uFlash.value = this.flash;
    u.uCam.value.copy(cam.position); u.uInv.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse);
    this.starU.uFade.value = (1 - smooth(1500, 5000, s)) * (1 - under); this.starU.uDip.value = dip; this.starU.uH.value = h;
    this.stars.visible = this.starU.uFade.value > 0.01;
  }
}
