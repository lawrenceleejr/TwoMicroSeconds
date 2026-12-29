// Shared shader vocabulary: noise, the ink palette, and the light every
// material in the world agrees on.
import * as THREE from 'three';
import * as A from '../core/atmos.js';

const c3 = (hex) => { const c = new THREE.Color(hex); return `vec3(${c.r.toFixed(5)},${c.g.toFixed(5)},${c.b.toFixed(5)})`; };
export const lin = (hex) => new THREE.Color(hex);

/** One set of uniforms, shared by reference by every material. */
export const U = {
  uTime: { value: 0 },
  uUp: { value: new THREE.Vector3(0, 1, 0) },
  uFwd: { value: new THREE.Vector3(0, 0, -1) },
  uSun: { value: new THREE.Vector3(0, 0.1, -1) },
  uKey: { value: new THREE.Color(1, 0.7, 0.5) },
  uAmb: { value: new THREE.Color(0.2, 0.18, 0.3) },
  uShade: { value: new THREE.Color(0.05, 0.03, 0.1) },
  uFog: { value: new THREE.Color(0.1, 0.08, 0.2) },
  uFogK: { value: 0 },
  uLamp: { value: 0 },
  uLampPos: { value: new THREE.Vector3() },
  uUnder: { value: 0 },
  uSquash: { value: 1 },
  uPx: { value: 1 }, uH: { value: 760 },
  uXr: { value: 0 }, // 1 in a headset: no screen patterns, which would differ between the eyes
};

export const COMMON = /* glsl */`
#define PI 3.14159265
uniform float uTime, uFogK, uLamp, uUnder, uSquash, uPx, uXr;
uniform vec3 uUp, uFwd, uSun, uKey, uAmb, uShade, uFog, uLampPos;
const vec3 INK=${c3(A.INK)}, PAPER=${c3(A.PAPER)}, CREAM=${c3(A.CREAM)}, CORAL=${c3(A.CORAL)}, TEAL=${c3(A.TEAL)},
  AMBER=${c3(A.AMBER)}, VIOLET=${c3(A.VIOLET)}, LILAC=${c3(A.LILAC)}, RAIN=${c3(A.RAIN)};
float sat(float x){return clamp(x,0.,1.);}
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.1;a*=.5;}return s;}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
`;

const LIGHT = /* glsl */`
// Print shading: a soft key, a cool shade, and a halftone screen that only
// exists in the terminator between them.
vec3 inkLight(vec3 base, vec3 n, vec3 v, vec3 wp, float gloss){
  float l = dot(n, uSun)*.5+.5;
  vec2 g = mat2(.866,.5,-.5,.866)*gl_FragCoord.xy/(4.2*uPx);
  float dotp = mix((sin(g.x*PI)*sin(g.y*PI))*.5+.5,.5,uXr);
  float edge = smoothstep(.36,.62,l);
  float k = smoothstep(.0,.42, edge - (1.-edge)*dotp*.5*step(.001,edge));
  float up = dot(n,uUp)*.5+.5;
  vec3 day = base*(uAmb*(.55+.75*up) + uKey*k*1.25);
  float fr = pow(1.-sat(dot(n,v)),3.);
  day += uKey*fr*(.35+.65*sat(dot(-v,uSun)))*.9;
  day += uKey*gloss*pow(sat(dot(reflect(-v,n),uSun)),40.)*2.;
  // Below ground the only light is the one you carry.
  vec3 L = uLampPos-wp; float d2 = dot(L,L); L/=sqrt(d2+1e-4);
  float lam = sat(dot(n,L)*.75+.25), att = uLamp*330./(d2+90.);
  float band = smoothstep(.02,.3,lam*att - dotp*.10);
  vec3 lamp = mix(vec3(1.,.62,.30),vec3(1.,.86,.62),sat(att*.5));
  vec3 night = base*(uAmb*.5 + lamp*att*mix(lam,band,.4)) + lamp*fr*att*.16 + lamp*gloss*pow(lam,20.)*att;
  return mix(day,night,uUnder);
}
`;

/** The house material. Handles instancing, vertex colour, emission, the far
 *  dissolve, and the near dissolve that keeps props from slapping the lens. */
export function ink({ color = '#ffffff', emissive = '#000000', glow = 0, gloss = 0, side = THREE.FrontSide,
  flat = false, vertex = '', vdecl = '', fragment = '', fdecl = '', uniforms = {}, far = 1000, near = 3.2, vcolor = false } = {}) {
  return new THREE.ShaderMaterial({
    side,
    uniforms: { ...U, uColor: { value: lin(color) }, uEmit: { value: lin(emissive) }, uGlow: { value: glow }, uGloss: { value: gloss }, uFar: { value: far }, uNear: { value: near }, uVeil: { value: 1 }, ...uniforms },
    vertexShader: /* glsl */`${COMMON}
      ${vcolor ? 'attribute vec3 color;' : ''}
      varying vec3 vN, vW, vC, vL; varying vec2 vUv;
      ${vdecl}
      void main(){
        vec3 p = position, n = normal; vUv = uv; vL = position; vC = vec3(1.);
        ${vcolor ? 'vC = color;' : ''}
        #ifdef USE_INSTANCING_COLOR
          vC *= instanceColor;
        #endif
        ${vertex}
        #ifdef USE_INSTANCING
          mat4 im = instanceMatrix; p = (im*vec4(p,1.)).xyz; n = mat3(im)*n;
        #endif
        vec4 w = modelMatrix*vec4(p,1.); vW = w.xyz; vN = normalize(mat3(modelMatrix)*n/vec3(1.,1.,uSquash*uSquash));
        gl_Position = projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader: /* glsl */`${COMMON}${LIGHT}
      uniform vec3 uColor, uEmit; uniform float uGlow, uGloss, uFar, uNear, uVeil;
      varying vec3 vN, vW, vC, vL; varying vec2 vUv;
      ${fdecl}
      void main(){
        vec3 toC = cameraPosition-vW; float dist = length(toC); vec3 v = toC/dist;
        float fade = smoothstep(uFar,uFar*.72,dist)*smoothstep(uNear*.45,uNear,dist)*uVeil;
        if(fade < ign(gl_FragCoord.xy)*.98+.01) discard;
        ${flat ? 'vec3 n = normalize(cross(dFdx(vW),dFdy(vW)));' : 'vec3 n = normalize(vN);'}
        if(!gl_FrontFacing ${flat ? '&& false' : ''}) n=-n;
        vec3 base = uColor*vC, emit = uEmit*uGlow; float gloss = uGloss;
        ${fragment}
        vec3 c = inkLight(base,n,v,vW,gloss)+emit;
        c = mix(c, uFog, (1.-exp(-dist*uFogK)));
        gl_FragColor = vec4(c,1.);
      }`,
  });
}

/** Additive light: glows, curtains, beams. `fragment` writes `col` and `a`. */
export function light({ vertex = '', vdecl = '', fragment = '', fdecl = '', uniforms = {}, side = THREE.DoubleSide, far = 1000, depthTest = true, blending = THREE.AdditiveBlending } = {}) {
  return new THREE.ShaderMaterial({
    side, transparent: true, depthWrite: false, depthTest, blending, premultipliedAlpha: true,
    uniforms: { ...U, uFar: { value: far }, uA: { value: 1 }, uVeil: { value: 1 }, ...uniforms },
    vertexShader: /* glsl */`${COMMON} varying vec2 vUv; varying vec3 vW, vN, vL; ${vdecl}
      void main(){ vec3 p=position, n=normal; vUv=uv; vL=position; ${vertex}
        #ifdef USE_INSTANCING
          p=(instanceMatrix*vec4(p,1.)).xyz; n=mat3(instanceMatrix)*n;
        #endif
        vec4 w=modelMatrix*vec4(p,1.); vW=w.xyz; vN=normalize(mat3(modelMatrix)*n/vec3(1.,1.,uSquash*uSquash)); gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: /* glsl */`${COMMON} uniform float uFar, uA, uVeil; varying vec2 vUv; varying vec3 vW, vN, vL; ${fdecl}
      void main(){ float dist=length(cameraPosition-vW); vec3 v=normalize(cameraPosition-vW); vec3 col=vec3(1.); float a=1.;
        // MSAA extrapolates past thin edges; unclamped, light would subtract.
        vec2 uv0=vUv; vec2 vUv=clamp(uv0,0.,1.);
        ${fragment}
        a*=uA*uVeil*smoothstep(uFar,uFar*.6,dist)*smoothstep(1.,5.,dist);
        a=max(a,0.); gl_FragColor=vec4(col*a, ${blending === THREE.AdditiveBlending ? '0.' : 'a'}); }`,
  });
}
