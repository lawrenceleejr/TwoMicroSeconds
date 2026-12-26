// The two marks the whole game agrees on. ▲ teal: this speeds you up. ▼ red:
// this slows you down. They live in the world, on the thing they are about; the
// display uses only the colours. The shape carries the meaning as well as the colour does.
import * as THREE from 'three';
import { many, once } from './build.js';
import { light, lin } from '../render/glsl.js';
import { CORAL, TEAL } from '../core/atmos.js';

const quad = () => once('signG', () => new THREE.PlaneGeometry(2, 2));
const tint = (push) => ({ c: { value: push > 0 ? lin(TEAL) : lin('#ff2f22') }, up: { value: push } });
/** Solid triangle with an ink edge, so it reads on any sky. */
const badgeMat = (push) => once('badge' + push, () => light({ blending: THREE.NormalBlending, far: 1400, uniforms: tint(push), fdecl: 'uniform vec3 c; uniform float up;', fragment: 'vec2 p=vUv*2.-1.; p.y=p.y*up+.16; float d=max(abs(p.x)*.866+p.y*.5,-p.y)-.40; float w=fwidth(d)+.01; float f=smoothstep(w,-w,d); col=mix(INK,c*1.7,f); a=smoothstep(.13+w,.13-w,d);' }));
/** Chevrons on the floor of a ride, or pointing back at you out of a hazard. */
const arrowMat = (push) => once('arrow' + push, () => light({ blending: THREE.NormalBlending, uniforms: tint(push), fdecl: 'uniform vec3 c; uniform float up;', fragment: 'vec2 p=vUv*2.-1.; float d=abs(p.y-.42+abs(p.x)*.8)-.17; float w=fwidth(d)+.01; col=c*1.5; a=smoothstep(w,-w,d)*step(abs(p.x),.8)*(.35+.6*pow(.5+.5*sin(uTime*7.+up*vW.z*.12),2.));' }));

export function badge(push) { const m = new THREE.Mesh(quad(), badgeMat(push)); m.frustumCulled = false; m.renderOrder = 6; m.position.set(0, 0, -70); return m; }
export function arrows(len, push, px, y) {
  const L = []; for (let u = 9; u < len - 4; u += 15) { const yaw = Math.atan2(px(u + 1) - px(u - 1), 2); L.push({ p: [px(u), y, -u], r: [-Math.PI / 2, 0, (push > 0 ? 0 : Math.PI) - yaw], s: 1.35 }); }
  const im = many(quad(), arrowMat(push), L); im.renderOrder = 4; return im;
}
