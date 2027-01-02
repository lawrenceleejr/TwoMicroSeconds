// The fall, from a seat inside it. Each eye is drawn through the same finishing
// pass as the flat game, so it is the same picture, and the seat never moves in
// a way you didn't ask for: no shake, no roll, no zoom, and a blink instead of
// a camera move. What you read hangs in the sky in front of you.
import { caps } from '../core/case.js';
import * as THREE from 'three';
import { Post } from './post.js';
import { U } from './glsl.js';
import { BIRTH } from '../actors/shower.js';
import { COSMOS } from '../world/cosmos.js';
import { DETECTORS, MARKS, S, altitudeKm, depthM, railFrac } from '../core/atmos.js';
import { gev } from '../core/physics.js';
import { Pace } from '../core/pace.js';
import { AMBER, CREAM, Card, FAR, LILAC, RED, SANS, SERIF, TEAL, YOU, put, wrap } from './card.js';
import { Menu, Pointer } from './vrmenu.js';
import { TIERS, papers } from '../core/meta.js';
import { clamp, damp, sat, smooth, DEG } from '../core/math.js';

export { wrap };

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Y = V(0, 1, 0);
const SCALE = 3; // units to a real metre: you are the size of a big melon, three metres off
const SHELL = 2.6, TURN = new THREE.Matrix4(), LENS = new THREE.Matrix4(); // metres to the edge of the game, when it hangs in your room
const FOLLOW = 0.86; // how much of your sideways move the seat makes with you
const TRI = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));

/** How far to steer, from -1 to 1. A thumbstick wins; otherwise you lean, or tip
 *  your head, and holding still is holding straight. */
export function lean(x, roll, stick = 0) {
  if (Math.abs(stick) > 0.15) return clamp((stick - Math.sign(stick) * 0.15) / 0.75, -1, 1);
  const v = x / 0.16 + roll / (24 * DEG), a = Math.abs(v); return a < 0.12 ? 0 : clamp(Math.sign(v) * (a - 0.12) / 0.88, -1, 1);
}

const words = (e) => (e?.innerHTML ? [...e.childNodes].flatMap((n) => (n.innerHTML ?? n.textContent).split(/<br\s*\/?>/)).map((t) => t.replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').trim()).filter(Boolean) : []);
const out = (e) => !!e?.querySelector?.('.out') || !!e?.classList?.contains('out');

export class VR {
  static async possible(mode = 'ar') { try { return !!(await navigator.xr?.isSessionSupported?.(`immersive-${mode}`)); } catch { return false; } }
  constructor({ renderer, game, ui, audio, input, on }) { Object.assign(this, { renderer, game, ui, audio, input, on }); this.live = false; }

  /** 'vr' puts you inside it; 'ar' hangs it in the room you're in. */
  async enter(mode = 'ar') {
    if (this.live || this.asking) return false; this.asking = true; this.kind = mode.toUpperCase(); let s = null;
    try {
      s = await navigator.xr.requestSession(`immersive-${mode}`, { optionalFeatures: ['local-floor', 'hand-tracking'] }); const gl = this.renderer.getContext(); if (!gl.getContextAttributes()?.xrCompatible) await gl.makeXRCompatible?.();
      const layer = this.layer = this.#layer(s, gl, true);
      s.updateRenderState({ baseLayer: layer, depthNear: 0.2, depthFar: 6000 }); this.ref = await s.requestReferenceSpace('local'); this.s = s; this.#open(); this.ref.addEventListener?.('reset', () => { this.zero = null; });
      s.addEventListener('end', () => this.#close()); s.addEventListener('selectstart', (e) => { this.point.use(e.inputSource); this.held = this.last; this.swallow = false; }); s.addEventListener('selectend', () => { this.held = null; if (this.slid) { this.slid = false; this.on.save(); } }); s.addEventListener('select', () => this.#press()); s.addEventListener('visibilitychange', () => { if (s.visibilityState === 'hidden' || s.visibilityState === 'visible-blurred') this.on.pause(true); });
      // Ask for frames first. The headset only confirms a new rate once they
      // are arriving, so waiting for it here would wait for ever.
      s.requestAnimationFrame(this.frame); if (s.supportedFrameRates?.includes?.(72) && s.frameRate !== 72) s.updateTargetFrameRate(72)?.catch?.(() => {}); setTimeout(() => { if (this.s === s && !this.drawn) this.#fail('the headset sent no pictures to draw'); }, 8000); return true;
    } catch (e) { if (s && !this.live) s.end().catch(() => {}); if (this.live) this.#fail(e.message); throw e; } finally { this.asking = false; }
  }
  /** Never a black screen: go back to the page and say what went wrong. */
  #fail(why) { console.warn(this.kind, why); this.why = why; this.leave(); this.#close(); this.on.fail(why); }
  /** Whether the game fills everything, or leaves your room around it. */
  #solid() { return this.kind !== 'AR' || this.ui.meta?.d.room === false ? 1 : 0; }
  leave() { this.s?.end?.()?.catch?.(() => {}); }

  #open() {
    const g = this.game, r = this.renderer, L = this.layer; this.live = true; this.last = 0; this.drawn = 0; this.why = null; this.fault = ''; this.trace = true; this.zero = null; this.rate = new Pace(); this.dark = 1; this.mode = null; this.seatX = 0; this.pressed = {}; this.held = null; this.slid = this.swallow = false; this.dim = 0; this.leak = 0; this.solid = this.#solid(); this.menu = new Menu((page) => this.#choices(page), () => this.#buzz(0.12, 12)); this.t = 0; this.idleT = 0;
    this.#aim(L); this.tries = 0; this.next = null; this.healthT = -1e9; this.ms = 14;
    this.post = new Post(r, { samples: 4, depth: false, room: this.kind === 'AR' }); this.eye = new THREE.PerspectiveCamera(); this.eye.matrixAutoUpdate = this.eye.matrixWorldAutoUpdate = false; this.rig = new THREE.Matrix4(); this.head = new THREE.Matrix4();
    // The sky is the dearest thing here and the softest, so it is drawn smaller.
    this.skyRT = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }); this.skyScene = new THREE.Scene(); this.skyScene.add(g.sky.mesh);
    this.back = new THREE.Mesh(TRI, new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: this.skyRT.texture } }, vertexShader: 'varying vec2 v; void main(){ v=position.xy*.5+.5; gl_Position=vec4(position.xy,1.,1.); }', fragmentShader: 'varying vec2 v; uniform sampler2D t; void main(){ gl_FragColor=vec4(texture2D(t,v).rgb,1.); }' })); this.back.frustumCulled = false; this.back.renderOrder = -100; g.scene.add(this.back);
    this.renderer.getContext().getError(); /* anything older isn't ours */ this.#cards(); U.uXr.value = 1; U.uPx.value = 1; g.vr = this.ui.vr = this; g.dir.calm = true; this.input.xr = 0;
  }
  #close() {
    if (!this.live) return; const g = this.game; this.live = false; this.s = null; g.scene.remove(this.back); g.scene.add(g.sky.mesh); this.back.material.dispose(); this.skyRT.dispose(); this.post.dispose(); this.hud.traverse((o) => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); });
    U.uXr.value = 0; g.vr = this.ui.vr = null; this.input.xr = null; this.renderer.setRenderTarget(null); this.on.end();
  }

  /** The menu: A, B, X or Y, or a trigger or a pinch held down. */
  toMenu() { this.on.pause(true); this.menu.open(); this.audio.play('ui'); }
  #back() { const m = this.menu; if (!m.page) return this.toMenu(); this.audio.play('ui'); if (m.page !== 'main') return m.open(); this.#shut(); }
  #shut() { this.menu.close(); this.on.pause(false); }
  #choices(page) {
    const g = this.game, d = this.ui.meta?.d ?? {}, M = this.ui.meta, up = g.state === 'title' || g.over, plain = (t) => t.replace(/<[^>]*>/g, ''), go = (f) => () => { this.menu.close(); this.zero = g.over ? null : this.zero; f(); };
    if (page === 'origins') return { title: 'origins', sub: `${papers(d.papers)} so far`, rows: [...TIERS.map((_, i) => { const t = M.view(i), has = M.has(i); return { t: plain(t.name), v: has ? t.energy : `at ${papers(t.at)}`, off: !has, lit: i === d.tier, go: () => this.on.origin(i) }; }), { t: 'back', go: () => { this.audio.play('ui'); this.menu.open(); } }] };
    if (page === 'read') { const e = this.ui.e.exp; return { title: e.querySelector('h2')?.textContent ?? '', text: this.#prose(e), rows: [{ t: 'back', go: () => { this.audio.play('ui'); this.menu.open(); } }] }; }
    if (page === 'debugging') return { title: 'debugging', text: this.#health(), rows: [{ t: 'back', go: () => { this.audio.play('ui'); this.menu.open(); } }] };
    const vol = (k) => ({ t: k === 'music' ? 'music' : 'sounds', slide: d.muted ? 0 : d[k] ?? 0.4, set: (v) => { this.on.volume(k, v); this.slid = true; } });
    return { title: g.paused ? 'paused' : 'menu', rows: [up ? { t: g.over ? 'go again' : 'go', go: go(this.on.again) } : { t: 'carry on', go: () => { this.audio.play('ui'); this.#shut(); } }, ...(up ? [] : [{ t: 'start over', go: go(this.on.again) }]), ...(g.over && !this.ui.e.exp.hidden ? [{ t: `read about ${this.ui.e.exp.querySelector('h2')?.textContent ?? 'it'}`, go: () => { this.audio.play('ui'); this.menu.open('read'); } }] : []), ...(M?.open ? [{ t: 'origins', v: plain(M.view(d.tier).name), go: () => { this.audio.play('ui'); this.menu.open('origins'); } }] : []), vol('music'), vol('sound'), ...(this.kind === 'AR' ? [{ t: 'passthrough', v: d.room ? 'on' : 'off', go: () => { this.audio.play('ui'); this.on.room(); } }] : []), ...(g.state === 'title' ? [] : [{ t: 'title page', go: go(this.on.home) }]), { t: 'debugging', go: () => { this.audio.play('ui'); this.menu.open('debugging'); } }, { t: 'leave', go: () => { this.menu.close(); this.leave(); } }] };
  }
  #health() { const t = performance.now(); if (!(t - this.healthT < 1000)) { this.healthT = t; this.health = [this.audio.report(), this.report()]; } return this.health; } // not every frame: the card is redrawn when it changes
  #prose(e) { return [...e.querySelectorAll('p:not(.row), li')].filter((p) => !p.closest('figure, svg')).map((p) => p.textContent.trim()).filter(Boolean); }
  #buzz(v, ms) { const i = this.point.src; i?.gamepad?.hapticActuators?.[0]?.pulse?.(v, ms)?.catch?.(() => {}); }

  /** The trigger, or a pinch: start, skip, carry on, or choose. */
  #press() { if (this.swallow) { this.swallow = false; return; } if (this.menu.page) { if (!this.slid) this.menu.press(); return; } if (this.idleT > 0.7 || !this.game.over) { if (this.game.over) this.zero = null; this.on.press(); } }
  /** A tick in the hand when something speeds you up or slows you down. */
  felt(bad) { for (const i of this.s?.inputSources ?? []) i.gamepad?.hapticActuators?.[0]?.pulse?.(bad ? 0.8 : 0.3, bad ? 110 : 40)?.catch?.(() => {}); }

  #hands(pose, frame) {
    const p = pose.transform.position, o = pose.transform.orientation, q = this.q ??= new THREE.Quaternion(), e = this.eu ??= new THREE.Euler(); q.set(o.x, o.y, o.z, o.w); e.setFromQuaternion(q, 'YXZ');
    if (!this.zero) this.zero = { p: V(p.x, p.y, p.z), yaw: e.y }; const at = V(p.x, p.y, p.z).sub(this.zero.p).applyAxisAngle(Y, -this.zero.yaw); let stick = 0;
    for (const i of this.s.inputSources) { const a = i.gamepad?.axes, b = i.gamepad?.buttons; if (a) { const x = a.length > 2 ? a[2] : a[0] || 0; if (Math.abs(x) > Math.abs(stick)) stick = x; } for (const n of [4, 5]) { const k = i.handedness + n, d = !!b?.[n]?.pressed; if (d && !this.pressed[k]) this.#back(); this.pressed[k] = d; } if (a && this.menu.page) { const x = a.length > 2 ? a[2] : a[0] || 0, y = a.length > 2 ? a[3] : a[1] || 0, k = i.handedness + 'stick', far = Math.abs(x) > 0.6 || Math.abs(y) > 0.6; if (far && !this.pressed[k]) { this.point.use(i); if (Math.abs(y) > Math.abs(x)) this.menu.step(Math.sign(y)); else if (this.menu.nudge(Math.sign(x) * 0.1)) { this.slid = false; this.on.save(); } } if (far || Math.abs(x) + Math.abs(y) < 0.4) this.pressed[k] = far; } }
    if (this.held !== null && this.last - this.held > 600 && this.game.playing && !this.menu.page) { this.swallow = true; this.toMenu(); }
    const hit = this.menu.page ? this.point.aim(this.s, frame, this.ref, this.zero, SCALE, this.panel) : this.point.hide(); if (hit) { this.menu.at(hit.x, hit.y); if (this.held !== null && !this.swallow) this.menu.drag(hit.x); }
    this.input.xr = this.menu.page ? 0 : lean(at.x, -e.z, stick);
  }

  frame = (now, frame) => {
    if (!this.live) return; this.s.requestAnimationFrame(this.frame); try { this.#step(now, frame); } catch (e) { this.#fail(e.message); }
  };
  #step(now, frame) {
    const ms = this.last ? now - this.last : 14; this.last = now; if (!this.fixed && ms < 400) this.rate.step(ms * 60 / (this.s.frameRate || 72));
    if (ms < 100) this.ms += (ms - this.ms) * 0.03; const L = this.s.renderState?.baseLayer; if (L && L !== this.layer) this.#aim(L); // a new layer starts with a new frame
    const pose = frame.getViewerPose(this.ref); if (pose) this.#hands(pose, frame); if (ms < 400) this.on.tick(clamp(ms / 1000, 0.001, 1 / 20)); if (pose && this.live) { this.#look(() => this.#draw(pose)); this.drawn++; }
  }

  /** Draw, and for the first few frames see whether the graphics complained. A
   *  complaint is worth knowing about but it isn't the end: most of them cost
   *  one call and nothing you'd notice. So find the call, note it for the menu,
   *  and carry on. Only a lost context stops the show. */
  #look(draw) {
    const gl = this.renderer.getContext(), n = this.drawn; if ((n > 4 && !this.trace) || this.next) return draw(); if (gl.isContextLost()) throw new Error('the graphics were lost');
    { const e = gl.getError(); if (e) { this.fault ||= `${e} between frames`; while (gl.getError() && !gl.isContextLost()); } } // not this frame's doing
    if (!this.trace) { draw(); const e = gl.getError(); if (e) { this.fault ||= `error ${e}`; this.trace = true; while (gl.getError() && !gl.isContextLost()); } return; }
    const undo = [], ext = gl.getExtension('WEBGL_multisampled_render_to_texture'); let found = '';
    for (const o of [gl, ext]) if (o) for (const k in o) { const f = o[k]; if (typeof f !== 'function' || k === 'getError' || k === 'isContextLost') continue; o[k] = (...a) => { const r = f.apply(o, a); if (!found) { const e = gl.getError(); if (e) found = `${e} from ${k}(${a.map((v) => (typeof v === 'number' ? v : v === null ? 'null' : typeof v)).join(' ').slice(0, 60)})`; } return r; }; undo.push(() => delete o[k]); }
    try { draw(); } finally { undo.forEach((f) => f()); } if (!found) { if (this.tries > 1) this.fault += `, not with ${this.tries === 2 ? 'a plain layer' : 'rough edges'}`; this.trace = false; return; }
    this.fault = found; console.warn('graphics:', found); const smooth = (samples) => { this.post.dispose(); this.post = new Post(this.renderer, { samples, depth: false, room: this.kind === 'AR' }); };
    // Look again, in case it was only the once. Then try without the sharp
    // layer, then without the smooth edges, and keep whichever cures it. If
    // neither does it was something else, so have both back and carry on.
    if (++this.tries === 2) this.#swap(false); else if (this.tries === 3) { this.#swap(true); smooth(0); } else if (this.tries > 3) { smooth(4); this.trace = false; this.drawn = 99; }
  }
  /** What the headset shows us through. Its own default is well short of the
   *  panel, so ask for the panel and a little over, because the lenses stretch
   *  the middle; and for no coarsening towards the edge. */
  #layer(s, gl, sharp) {
    const full = XRWebGLLayer.getNativeFramebufferScaleFactor?.(s) || 1.25, L = new XRWebGLLayer(s, gl, { antialias: false, depth: false, stencil: false, ...(sharp && { framebufferScaleFactor: clamp(full * 1.1, 1.2, 1.5) }) }); if ('fixedFoveation' in L) L.fixedFoveation = sharp ? 0 : 0.5; L.sharp = sharp; return L;
  }
  #swap(sharp) { this.next = this.#layer(this.s, this.renderer.getContext(), sharp); this.s.updateRenderState({ baseLayer: this.next }); }
  #aim(L) { this.layer = L; if (this.next === L) this.next = null; const c = this.renderer.domElement; this.rt = new THREE.WebGLRenderTarget(L.framebufferWidth || c.width, L.framebufferHeight || c.height, { depthBuffer: false }); this.renderer.setRenderTargetFramebuffer(this.rt, L.framebuffer ?? null); this.rt.scissorTest = true; }
  /** How the picture is doing, for whoever is asked to read it out. */
  report() { const p = this.post; return `picture: ${this.vw} × ${this.vh}, drawn at ${Math.round(100 * p.W / (this.vw || 1))}%, ${Math.round(1000 / this.ms)} a second${this.fault ? `; ${this.fault}` : ''}`; }

  // ------------------------------------------------------------ the seat ----
  /** Where you sit. Called by the game each frame, after its own camera. */
  seat(dt) {
    const g = this.game, c = g.cam, B = BIRTH, t = g.t; this.t += dt; const mode = g.state === 'birth' && t < B.TURN + 0.5 ? 'side' : g.cosmos.on ? 'space' : 'fall';
    if (mode !== this.mode) { this.mode = mode; this.dark = 1; this.seatX = g.lead.pos.x * FOLLOW; } // a blink
    const soon = mode === 'side' ? smooth(B.TURN + 0.1, B.TURN + 0.45, t) : g.state === 'discover' && !g.cosmos.on ? smooth(COSMOS.FROM - 0.6, COSMOS.FROM - 0.1, t) : 0; this.dark = Math.max(soon, damp(this.dark, 0, 5, dt)); if (this.dark < 0.01) this.dark = 0;
    { this.solid = damp(this.solid, this.#solid(), 4, dt); if (Math.abs(this.solid - this.#solid()) < 0.004) this.solid = this.#solid(); const out = g.over || g.state === 'counted' ? 1 : g.state === 'decay' ? 0.7 : 0; this.leak = damp(this.leak, out, out ? 1.1 : 2.2, dt); } // the run is over: let the room back in
    if (mode === 'fall') this.seatX = damp(this.seatX, (g.state === 'decay' || g.state === 'rest' || g.over && g.ended === 'decay' ? g.graveX.x : g.lead.pos.x) * FOLLOW, 3.6, dt); else this.seatX = 0;
    if (mode === 'side') { const k = sat((t - B.HIT - 0.1) / 1), go = B.DRIFT * (k ** 3 - k ** 4 / 2 + Math.max(0, Math.min(t, B.TURN) - B.HIT - 1.1)); c.position.set(0, -50, g.shape.z0 + 8 - go); c.up.set(0, 0, 1); c.lookAt(0, 0, c.position.z); }
    else { c.position.set(this.seatX, 2.6, 9.6); c.up.set(0, 1, 0); c.quaternion.identity(); }
    if (c.fov !== 60 || c.aspect !== 1.4) { c.fov = 60; c.aspect = 1.4; c.updateProjectionMatrix(); } c.updateMatrixWorld(); this.rig.copy(c.matrixWorld);
  }

  // ---------------------------------------------------------- both eyes ----
  #draw(pose) {
    const g = this.game, r = this.renderer, E = this.eye, u = this.post.u, w = g.post.u, m = new THREE.Matrix4(), q = this.fixed ?? 0.92 * this.rate.quality; g.snap = null;
    for (const k of ['time', 'bloom', 'doppler', 'sat_', 'expo']) u[k].value = w[k].value; u.white.value = w.white.value * 0.35; const ar = this.kind === 'AR', open = 1 - this.solid; u.there.value = 1 - this.dark; u.leak.value = this.leak; u.solid.value = this.solid; u.fade.value = Math.max(Math.min(w.fade.value, 0.72) * (1 - 0.7 * this.leak * open), this.dark * this.solid, this.dim * 0.62); /* a blink is to black, or to the room */ u.paper.value = 0; for (const k of ['fringe', 'speed', 'glitch', 'dof', 'vig', 'bars', 'danger']) u[k].value = 0;
    this.head.makeRotationY(-this.zero.yaw).premultiply(this.rig); this.hud.matrix.copy(this.rig); this.hud.matrixWorldNeedsUpdate = true; this.back.visible = g.sky.mesh.visible; const z = this.zero.p;
    for (const v of pose.views) {
      const p = this.layer.getViewport(v); if (!p || !p.width) continue; const t = v.transform; E.projectionMatrix.fromArray(v.projectionMatrix); E.projectionMatrixInverse.copy(E.projectionMatrix).invert(); const P = E.projectionMatrix.elements; E.near = 0.2; E.far = 6000;
      m.fromArray(t.matrix).setPosition((t.position.x - z.x) * SCALE, (t.position.y - z.y) * SCALE, (t.position.z - z.z) * SCALE); E.matrixWorld.multiplyMatrices(this.head, m); E.matrixWorldInverse.copy(E.matrixWorld).invert(); E.position.setFromMatrixPosition(E.matrixWorld); E.quaternion.setFromRotationMatrix(E.matrixWorld);
      if (ar) { const L = u.lens.value; L.fromArray(t.matrix).setPosition(0, 0, 0).premultiply(TURN.makeRotationY(-this.zero.yaw)).multiply(LENS.set(1 / P[0], 0, P[8] / P[0], 0, 0, 1 / P[5], P[9] / P[5], 0, 0, 0, -1, 0, 0, 0, 0, 1)); u.eye.value.set(t.position.x - z.x, t.position.y - z.y, t.position.z - z.z).applyAxisAngle(Y, -this.zero.yaw).divideScalar(SHELL).clampLength(0, 0.9); }
      this.vw = p.width; this.vh = p.height; this.post.size(p.width, p.height, q); const H = this.post.H; U.uH.value = P[5] * H * 0.55; g.sky.starU.uH.value = H * 0.6; for (const q of [g.cosmos.stars, g.cosmos.disc, g.cosmos.halo, g.cosmos.tpc.cloud]) q.material.uniforms.px.value = P[5] * H * 0.5;
      if (this.back.visible) { const W = Math.round(this.post.W * 0.66), h = Math.round(H * 0.66); if (this.skyRT.width !== W || this.skyRT.height !== h) this.skyRT.setSize(W, h); g.sky.u.uCam.value.copy(E.position); g.sky.u.uInv.value.multiplyMatrices(E.matrixWorld, E.projectionMatrixInverse); r.autoClear = false; r.setRenderTarget(this.skyRT); r.render(this.skyScene, E); }
      const a = V(0, 0, -900).add(E.position).project(E); u.vp.value.set(a.x * 0.5 + 0.5, a.y * 0.5 + 0.5);
      this.rt.viewport.set(p.x, p.y, p.width, p.height); this.rt.scissor.copy(this.rt.viewport); this.post.render(g.scene, E, this.rt); r.render(this.hudScene, E);
    }
    r.setRenderTarget(null);
  }

  // ------------------------------------------------- what there is to read ----
  #cards() {
    this.hudScene = new THREE.Scene(); const H = this.hud = new THREE.Group(); H.matrixAutoUpdate = false; this.hudScene.add(H); const card = (o) => new Card(H, o);
    this.speed = card({ w: 768, h: 200, deg: 27 }).at(0, 18); this.clocks = card({ w: 448, h: 320, deg: 15 }).at(-27, 13); this.count = card({ w: 384, h: 96, deg: 11 }).at(30, 17); this.say = card({ w: 1024, h: 384, deg: 42, order: 12 }).at(0, 4); this.fact = card({ w: 1024, h: 256, deg: 42, order: 12 }).at(0, -27); this.pop = card({ w: 640, h: 224, deg: 25, order: 13 }).at(0, -5); this.panel = card({ w: 1024, h: 768, deg: 50, order: 14 }).at(0, 1, 9);
    this.rail = card({ w: 256, h: 1024, deg: 7.5 }).at(-26, -14); this.here = card({ w: 384, h: 64, deg: 10.5 }); this.reach = card({ w: 512, h: 64, deg: 13 }); this.pins = Array.from({ length: 10 }, () => { const c = new Card(this.hudScene, { w: 512, h: 72, deg: 17 }); c.pin = true; return c; });
    this.point = new Pointer(H);
    for (const f of [SERIF(40), SANS(40)]) document.fonts?.load?.(f)?.catch?.(() => {});
  }
  /** Something with a place in the world, always the same size to look at. */
  #pin(c, p, text, color, o, dy = 0, side = false) { c.draw(`${text}|${color}|${side}`, (x, w) => put(x, text, w / 2 + (side ? 10 : 0), 50, SANS(38), color, side ? 'left' : 'center')); c.m.position.copy(p); const d = c.m.position.distanceTo(this.game.cam.position), s = Math.max(d, 1) * 2 * Math.tan(c.deg * DEG / 2); c.m.position.addScaledVector(this.game.cam.up, dy * s); c.m.quaternion.copy(this.game.cam.quaternion); c.m.scale.setScalar(s); c.show(o); }

  /** Everything the page would have said, a dozen times a second. */
  hudFrame(g, dt) {
    const ui = this.ui, on = g.playing, up = g.state === 'title' || g.over, lit = 1 - this.dark, slowT = (this.slowT = (this.slowT ?? 0) - dt) <= 0; if (slowT) this.slowT = 1 / 12; this.idleT = up ? this.idleT + dt : 0;
    const shown = on || g.state === 'rest' || g.state === 'decay' || g.state === 'counted' || (g.state === 'discover' && g.t < 5.2) || (g.state === 'birth' && g.t > BIRTH.TURN + 0.5);
    if (slowT) {
      const pct = ui.sb.textContent, note = ui.sd.textContent, k = ui.last?.sc ?? '', col = k.startsWith('up') ? TEAL : k.startsWith('dn') ? RED : CREAM, tr = ui.trace, e = ui.ev, line = e ? [caps(e.why), `${e.up ? '+' : '−'}${gev(e.d)}`] : [note];
      this.speed.draw(`${pct}${line}${col}${tr.length ? tr.at(-1).toFixed(2) : ''}`, (x, w) => { x.font = SERIF(104, 400); const a = x.measureText(pct).width, b = 58, l = (w - a - b) / 2; put(x, pct, l, 96, SERIF(104, 400), col); put(x, '%', l + a + 8, 96, SERIF(58, 400), col); if (tr.length > 1) { const lo = Math.log(g.fall.energy0 * 0.45), hi = Math.log(g.fall.energy0 * 3), X = (i) => w / 2 + 130 - (tr.length - 1 - i) * (260 / 89), Yy = (q) => 142 - 24 * sat((q - lo) / (hi - lo)); x.beginPath(); tr.forEach((q, i) => (i ? x.lineTo(X(i), Yy(q)) : x.moveTo(X(i), Yy(q)))); x.strokeStyle = LILAC; x.lineWidth = 2; x.stroke(); x.beginPath(); x.arc(X(tr.length - 1), Yy(tr.at(-1)), 5, 0, 7); x.fillStyle = AMBER; x.fill(); } put(x, line.join('  '), w / 2, 184, SANS(30), col === CREAM ? LILAC : col, 'center'); });
      const p = g.pack.find((q) => q.m === g.lead)?.clock, us = p ? p.age.toFixed(2) : null, lab = p ? (p.lab < 100 ? p.lab.toFixed(1) : Math.round(p.lab)) : null;
      if (us) this.clocks.draw(`${us}|${lab}`, (x) => { put(x, 'Your Clock', 4, 40, SANS(28), LILAC); let a = put(x, us, 0, 124, SERIF(86), YOU); put(x, 'µs', a + 12, 124, SANS(28), YOU); put(x, 'Earth’s Clock', 4, 196, SANS(28), LILAC); a = put(x, `${lab}`, 0, 280, SERIF(86), CREAM); put(x, 'µs', a + 12, 280, SANS(28), CREAM); });
      const n = ui.e.papers.hidden ? '' : ui.e.papers.textContent; this.count.draw(n, (x, w) => put(x, n, w - 4, 62, SERIF(54), AMBER, 'right'));
      this.#rail(g);
    }
    if (g.paused && !this.menu.page) this.menu.open(); const held = g.paused || !!this.menu.page; this.dim = damp(this.dim, this.menu.page ? 1 : 0, 10, dt); const o = shown ? lit * (held ? 0 : 1) : 0; this.speed.show(o); this.clocks.show(on ? o : 0); this.count.show(on ? o : 0); this.rail.show(on ? o * 0.9 : 0); this.here.show(on ? o : 0); this.reach.show(on && this.deep ? o : 0);
    this.#messages(g, dt, up || held, lit); this.#names(g, dt, lit); this.#panel(g, up, dt);
  }
  /** How far down you are, and how far you'd get. */
  #rail(g) {
    const met = ui => ui.meta?.d.met ?? {}, M = met(this.ui), TOP = 40, LEN = 940, un = DETECTORS.map((d) => (M[d.kind] ? 1 : 0)).join(''), y = (s) => TOP + clamp(railFrac(s), 0, 1) * LEN; this.rail.draw(`r${un}`, (x) => { x.strokeStyle = LILAC; x.lineWidth = 2; x.beginPath(); x.moveTo(20, TOP); x.lineTo(20, TOP + LEN); x.stroke(); for (const [s, n] of MARKS) { const q = DETECTORS.find((d) => d.s === s && s > S.GROUND), t = q ? (M[q.kind] ? q.label : '?') : n; x.beginPath(); x.moveTo(20, y(s)); x.lineTo(34, y(s)); x.stroke(); put(x, t, 46, y(s) + 10, SANS(30), LILAC); } });
    const s = g.viewS, far = g.fall.reach, h = s < S.GROUND ? `${altitudeKm(s) < 12 ? altitudeKm(s).toFixed(1) : Math.round(altitudeKm(s))} km` : `−${Math.round(depthM(s)).toLocaleString('en')} m`, half = 2 * Math.tan(this.rail.deg * DEG / 2) * FAR * 2, el = (q) => -14 + Math.atan2((0.5 - y(q) / 1024) * half, FAR) / DEG;
    this.here.draw(h, (x, w) => { x.beginPath(); x.moveTo(w - 4, 32); x.lineTo(w - 24, 22); x.lineTo(w - 24, 42); x.fillStyle = AMBER; x.fill(); put(x, h, w - 34, 44, SANS(34), AMBER, 'right'); }).at(-35.2, el(s));
    this.deep = far < S.LZ && railFrac(far) - railFrac(s) > 0.06; const t = `Stopping Point at ${gev(g.fall.energy)}`; if (this.deep) this.reach.draw(t, (x, w) => { put(x, t, w - 8, 42, SANS(28), YOU, 'right'); x.fillStyle = YOU; x.fillRect(w - 4, 24, 4, 20); }).at(-36.4, el(far));
  }
  /** One message in the middle, one below: whichever the game is showing. */
  #messages(g, dt, up, lit) {
    const E = this.ui.e, pick = E.epi.innerHTML ? E.epi : E.say.innerHTML ? E.say : E.card.innerHTML ? E.card : null, L = pick ? words(pick) : [], cls = pick?.className ?? '', serif = pick === E.epi; if (L.length) this.say.draw(L.join('|') + cls, (x, w) => { let y = 80; L.forEach((t, i) => { const big = serif || i === 0, f = big ? SERIF(serif ? 66 : 82) : SANS(32), c = /^\+.*(paper|multi)/i.test(t) || (cls.includes('gold') && big) ? AMBER : cls.includes('teal') && big ? TEAL : CREAM; x.font = f; for (const l of wrap((s) => x.measureText(s).width, t, w - 40)) { put(x, l, w / 2, y, f, c, 'center'); y += big ? 78 : 44; } }); });
    const s = L.length && !out(pick) && !up; this.say.show(damp(this.say.o, s ? (serif ? 1 : lit) : 0, s ? 12 : 8, dt)); const low = serif ? 2 : cls.includes('org') ? 1 : 0; if (pick && low !== this.low) { this.low = low; this.say.at(low === 2 ? -14 : 0, low ? -22 : 4); }
    const h = E.hint.textContent && g.playing ? 'Lean to Steer, or Use a Thumbstick' : '', f = h || E.fact.textContent; if (f) this.fact.draw(f, (x, w) => { x.font = SANS(34); wrap((s) => x.measureText(s).width, f, w - 60).forEach((l, i) => put(x, l, w / 2, 50 + i * 48, SANS(34), CREAM, 'center')); }); this.fact.show(damp(this.fact.o, f && !up && !out(E.fact) && (h || !s || !L[1]) ? lit : 0, 9, dt));
    const p = this.ui.pop; if (p) { p.age += dt; p.kick *= Math.exp(-dt * 13); if (p.age > 0.8 || !g.playing) this.ui.pop = null; else if (p.d < 0.1) { p.age = Math.min(p.age, 0.3); if ((p.wait = (p.wait || 0) + dt) > 1) this.ui.pop = null; /* small change adds up before it's worth saying */ } else { const t = `+${p.d < 1 ? `${p.d.toFixed(1)} GeV` : gev(p.d)}`, [n, unit] = t.split(' '); this.pop.draw(t, (x, w) => { x.font = SERIF(150, 500); const a = x.measureText(n).width; x.font = SERIF(70, 440); const b = x.measureText(unit).width, l = (w - a - b - 14) / 2; put(x, n, l, 150, SERIF(150, 500), TEAL); put(x, unit, l + a + 14, 150, SERIF(70, 440), TEAL); }); this.pop.at(Math.atan2(g.lead.pos.x - g.cam.position.x, 9.6) / DEG, -5); this.pop.m.scale.multiplyScalar(1 + p.kick * 0.25); } }
    const q = this.ui.pop; this.pop.show(q && q.d >= 0.1 && !up ? 0.85 * (1 - sat((q.age - 0.55) / 0.25) ** 2) * lit : 0);
  }
  /** Names beside things, and words where something just happened. */
  #names(g, dt, lit) {
    const P = this.pins, ui = this.ui; let n = 0; const p = V(); ui.wordsL = ui.wordsL.filter((w) => { w.t += dt; if (w.t > 1.15) w.e.remove(); return w.t <= 1.15; });
    if (g.playing && g.youT > 0) this.#pin(P[n++], p.copy(g.lead.pos), 'You', YOU, sat(g.youT * 2.5) * lit, 0.27);
    for (const w of ui.wordsL.slice(-4)) { const k = w.t / 1.15; w.s = Math.max(w.s, g.viewS + 13); this.#pin(P[n++], p.set(w.x, w.y + k * 1.6, (g.viewS - w.s) * g.thin.x), w.e.textContent, w.e.className.includes('gold') ? AMBER : CREAM, sat((1 - k) * 3) * lit, 0.05); }
    const T = g.state === 'birth' ? g.shape.tags : g.cosmos.on ? g.cosmos.tags : []; for (const t of T) { if (!t.on || n >= P.length) continue; p.copy(t.p); if (!t.cls && !t.w) p.applyMatrix4(g.shape.group.matrixWorld); this.#pin(P[n++], p, t.text, t.cls ? YOU : CREAM, lit, 0, true); }
    for (; n < P.length; n++) P[n].show(0);
  }
  /** Before and after: what to do, and how it went. */
  #panel(g, up, dt) {
    if (this.menu.page) { this.menu.draw(this.panel); this.panel.show(damp(this.panel.o, 1, 16, dt)); return; }
    const ui = this.ui, r = up && g.over ? g.recall() : null, page = r && !ui.e.exp.hidden ? ui.e.exp.querySelector('h2')?.textContent ?? '' : '', hands = [...this.s.inputSources].some((i) => i.hand), more = hands ? 'Hold a pinch for the menu.' : 'Press A or B for the menu.', key = r ? `r${r.run?.us}${r.s}${page}${hands}` : up ? `t${hands}` : ''; if (!key) { this.panel.show(damp(this.panel.o, 0, 12, dt)); return; }
    this.panel.draw(key, (x, w) => {
      const mid = w / 2, say = (t, y, px = 34, c = LILAC) => put(x, t, mid, y, SANS(px), c, 'center');
      if (!r) { put(x, 'Two', mid, 190, SERIF(140, 360), CREAM, 'center'); put(x, 'Microseconds', mid, 310, SERIF(140, 360), CREAM, 'center'); say('Lean left or right to steer,', 396, 34, CREAM); say('or use a thumbstick.', 442, 34, CREAM); say('Pull the trigger or pinch to go.', 520, 34, YOU); return say(more, 572, 30); }
      put(x, r.lz ? 'LZ' : r.met ?? (r.stop ? 'Stopped' : 'Gone'), mid, 160, SERIF(140, 360), CREAM, 'center'); const T = r.run ?? r.trip, sum = r.tally.reduce((a, q) => a + q.n, 0), num = (v) => (v < 10 ? v.toFixed(2) : v < 100 ? v.toFixed(1) : Math.round(v).toLocaleString('en'));
      [['Your Clock', num(T.us), 'µs', YOU], ['Earth’s Clock', num(T.lab), 'µs', CREAM], ...(r.known ? [['Papers', `${sum}`, '', AMBER]] : [])].forEach(([l, v, un, c], i, A) => { const X = mid + (i - (A.length - 1) / 2) * 310; put(x, l, X, 270, SANS(30), LILAC, 'center'); x.font = SERIF(100); const a = x.measureText(v).width; put(x, v, X - (un ? 26 : 0), 370, SERIF(100), c, 'center'); if (un) put(x, un, X - 26 + a / 2 + 10, 370, SANS(28), c); });
      say(r.s < S.GROUND ? `${altitudeKm(r.s).toFixed(1)} km Up` : `${Math.round(depthM(r.s)).toLocaleString('en')} m Down`, 450); say('Pull the trigger to go again.', 580, 34, YOU); say(page ? `${more.slice(0, -1)}, and to read about ${page}.` : more, 642, 30, page ? CREAM : LILAC);
    }); this.panel.show(damp(this.panel.o, this.idleT > 0.4 ? 1 : 0, 8, dt));
  }
}
