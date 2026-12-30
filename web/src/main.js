import * as THREE from 'three';
import { Game } from './game.js';
import { UI } from './ui/ui.js';
import { Audio } from './audio/audio.js';
import { Input } from './input.js';
import { Meta } from './core/meta.js';
import { Race } from './race.js';
import { cleanCode } from './core/duel.js';
import { Pace } from './core/pace.js';
import { clamp } from './core/math.js';
import { VR } from './render/vr.js';

const q = new URLSearchParams(location.search), canvas = document.getElementById('gl'), test = q.has('test');
let store = null, vr = null; try { store = window.localStorage; } catch { /* sandboxed */ }
const meta = new Meta(test ? null : store); if (!store?.getItem?.('two-microseconds-v2') && matchMedia('(prefers-reduced-motion: reduce)').matches) meta.d.calm = true;
// A headset wants to know at birth that this will be drawn in it.
const headsetLike = /OculusBrowser|Quest|Pico|Wolvic/i.test(navigator.userAgent), own = headsetLike && canvas.getContext('webgl2', { alpha: true, depth: false, stencil: false, antialias: false, premultipliedAlpha: true, powerPreference: 'high-performance', xrCompatible: true });
let renderer; try { renderer = new THREE.WebGLRenderer({ canvas, ...(own && { context: own }), antialias: false, powerPreference: 'high-performance', stencil: false, depth: false }); } catch { document.getElementById('ui').innerHTML = '<p style="position:absolute;inset:0;display:grid;place-items:center;padding:30px;text-align:center">Needs WebGL 2</p>'; throw new Error('no webgl'); }
renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping; renderer.setPixelRatio(1);
const ui = new UI(), audio = new Audio({ light: headsetLike }), input = new Input(canvas), game = new Game({ renderer, ui, audio, input, meta }); audio.mute(meta.d.muted); audio.volume(meta.d.music, meta.d.sound); audio.prepare(); game.paused = false;
const race = new Race({ game, ui, audio, begin: (duel) => { setPause(false); ui.shopClosed(); game.begin(duel); } }); game.onDuel = () => race.finish();

// ---- size and quality: hold the frame rate, spend what is left on pixels
const rate = new Pace(), dprMax = () => Math.min(devicePixelRatio || 1, 2) * rate.quality;
function resize() { if (vr?.live) return; const w = innerWidth, h = innerHeight; let s = q.has('scale') ? +q.get('scale') : dprMax(); s = Math.min(s, Math.sqrt(4.2e6 / (w * h))); renderer.setSize(Math.round(w * s), Math.round(h * s), false); game.resize(w, h, s); ui.resized(); }
addEventListener('resize', resize); resize(); game.warm();

// ---- actions
const act = {
  start: () => { if (race.on) return race.press(); if (document.activeElement?.blur) document.activeElement.blur(); setPause(false); ui.shopClosed(); game.begin(); },
  home: () => { race.leave(); audio.start(); ui.shopClosed(); setPause(false); game.quit(); audio.play('ui'); },
  shop: () => { if (game.state === 'title' || game.state === 'receipt') { audio.start(); audio.play('ui'); ui.shop(meta); } },
  tier: (i) => { const r = meta.choose(i); audio.play(r === 'new' ? 'buy' : r === 'deny' ? 'deny' : 'ui'); if (r === 'deny') ui.deny(i); else { if (r === 'new') { game.flashW = 0.3; } ui.shop(meta); } },
};
act.again = act.start; act.physics = () => { audio.start(); audio.play('ui'); ui.physics(game); }; act.back = () => { audio.play('ui'); ui.back(); };
act.wrong = () => { audio.play('ui'); ui.wrong(); };
act.detector = (_, k) => { audio.play('ui'); ui.explain(k, game); }; act.run = () => { audio.play('ui'); ui.receipt(game.recall()); }; act.last = () => { audio.start(); audio.play('ui'); ui.receipt(game.recall(), true); };
act.race = () => { audio.start(); audio.play('ui'); race.menu(); }; act.host = () => { audio.play('ui'); race.host(); };
act.invite = async (_, k, b) => { const url = `${location.origin}${location.pathname}?race=${race.code}`; try { if (navigator.share && matchMedia('(pointer:coarse)').matches) await navigator.share({ url }); else { await navigator.clipboard.writeText(url); b.textContent = 'Link Copied'; } } catch (e) { if (e.name !== 'AbortError') b.textContent = 'Couldn’t Copy'; } };
document.getElementById('ui').addEventListener('submit', (e) => { e.preventDefault(); audio.start(); document.activeElement?.blur?.(); race.join(document.getElementById('code').value); });
act.settings = () => { audio.start(); audio.play('ui'); ui.settings(meta.d); }; act.reset = () => { audio.play('ui'); ui.confirm(true); }; act.keep = () => { audio.play('ui'); ui.confirm(false); };
act.erase = () => { setPause(false); game.toTitle(); game.earned = []; meta.reset(); audio.play('decay'); ui.title(meta); };
function setPause(v) { if (v && !(game.playing || game.state === 'birth')) return; game.paused = v && !race.running; ui.pause(v, game); }
document.getElementById('ui').addEventListener('click', (e) => { if (ui.medal.hurry()) return; const b = e.target.closest('button'); if (!b) return; const a = b.dataset.act; if (a) act[a](+b.dataset.i, b.dataset.k, b); });
for (const k of ['music', 'sound']) { const r = document.getElementById('v-' + k); r.addEventListener('input', () => { meta.d[k] = r.value / 100; audio.volume(meta.d.music, meta.d.sound); ui.opts(meta.d); }); r.addEventListener('change', () => { meta.save(); if (k === 'sound') audio.play('note', { i: 3 }); }); }
const on = (id, f) => document.getElementById(id).addEventListener('click', f); on('b-fall', act.start); on('b-origin', act.shop); on('b-pause', () => toggle()); on('b-resume', () => setPause(false)); on('b-quit', act.home);
const toggle = () => setPause(document.getElementById('pause').hidden);
const mute = () => { meta.d.muted = !meta.d.muted; meta.save(); audio.mute(meta.d.muted); ui.opts(meta.d); }; on('b-mute', mute); on('b-calm', () => { meta.d.calm = !meta.d.calm; game.dir.calm = meta.d.calm; meta.save(); ui.opts(meta.d); });
const full = () => { try { const d = document; if (d.fullscreenElement) d.exitFullscreen(); else d.documentElement.requestFullscreen?.()?.catch?.(() => {}); } catch { /* not allowed here */ } }; on('b-full', full); if (!document.fullscreenEnabled) document.getElementById('b-full').hidden = true;
const room = () => { meta.d.room = !meta.d.room; meta.save(); ui.opts(meta.d); };
const idle = () => !ui.stack.length && (game.state === 'title' || game.state === 'receipt');
Object.assign(input.on, { tap: () => { if (ui.medal.hurry() || idle() || game.paused) return; game.skip(); }, go: () => { if (ui.medal.hurry()) return; if (idle()) act.start(); else if (game.paused || !document.getElementById('pause').hidden) setPause(false); else game.skip(); }, list: () => toggle(), pause: () => { if (race.on && !race.running) act.home(); else if (ui.stack.length) act.back(); else if (!document.getElementById('shop').hidden) act.home(); else toggle(); }, again: () => { if (game.state !== 'title') act.start(); }, shop: () => { if (meta.open && !race.on) act.shop(); }, mute, full });
canvas.addEventListener('pointerdown', () => audio.resume()); addEventListener('keydown', () => audio.resume());
document.addEventListener('visibilitychange', () => { if (vr.live || vr.asking) return; if (document.hidden) { if (!race.running) setPause(true); audio.suspend(); } else audio.resume(); });
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); setTimeout(() => location.reload(), 400); });

// ---- a headset, if there is one: the same game from a seat inside it
vr = new VR({ renderer, game, ui, audio, input, on: {
  tick: (dt) => { if (game.paused) { ui.vr.hudFrame(game, dt); audio.update({ quiet: 1 }); } else game.update(dt); },
  press: () => { audio.resume(); if (!game.paused && (game.state === 'title' || game.over)) act.start(); else if (game.paused) setPause(false); else game.skip(); },
  pause: (v) => { if (v && !(game.playing || game.state === 'birth')) return; setPause(v ?? !game.paused); }, again: act.start, home: act.home, room, save: () => meta.save(),
  volume: (k, v) => { if (meta.d.muted) mute(); meta.d[k] = v; audio.volume(meta.d.music, meta.d.sound); ui.opts(meta.d); }, origin: (i) => { const r = meta.choose(i); audio.play(r === 'new' ? 'buy' : r === 'deny' ? 'deny' : 'ui'); }, end: () => { game.dir.calm = meta.d.calm; resize(); game.paused = false; game.update(1e-4); setPause(true); last = 0; },
  fail: (why) => { act.home(); const p = document.getElementById('vr-why'); p.textContent = `${vr.kind} stopped: ${why}`; p.hidden = false; },
} });
{ // One way in: with your room around it. A headset that can't show you the room gets the game without.
  const b = document.getElementById('b-ar'), set = document.getElementById('b-room'); let how = 'ar';
  const look = async () => { const phone = !headsetLike && /Android/.test(navigator.userAgent), ar = !phone && await VR.possible('ar'), any = ar || (!phone && await VR.possible('vr')); how = ar ? 'ar' : 'vr'; b.textContent = `Enter ${how.toUpperCase()}`; b.hidden = !any; set.hidden = !ar; }; look(); // a phone's idea of AR is a camera held up, and this isn't that
  navigator.xr?.addEventListener?.('devicechange', look); set.addEventListener('click', room);
  b.addEventListener('click', () => { audio.start(); const p = document.getElementById('vr-why'); p.hidden = true; vr.enter(how).catch((e) => { p.textContent = `${how.toUpperCase()} didn’t start: ${e.message}`; p.hidden = false; }); });
}

// ---- the loop
let last = 0; const frame = (now) => { requestAnimationFrame(frame); const ms = last ? now - last : 16; last = now; if (ms > 250 || vr.live) return; if (!test && rate.step(ms)) resize(); tick(clamp(ms / 1000, 0.001, 1 / 20)); };
function tick(dt) { race.frame(dt); if (!game.paused) game.update(dt); else { game.post.u.fade.value += ((ui.stack.length ? 0.84 : 0.5) - game.post.u.fade.value) * 0.2; audio.update({ quiet: 1 }); ui.medal.update(dt); } game.render(); ui.medal.draw(); }
document.fonts?.ready?.then(() => ui.resized());
{ const code = cleanCode(q.get('race')); if (code.length === 4) { history.replaceState(null, '', location.pathname); race.menu(); race.join(code); } }
if (!test) setTimeout(() => ui.medal.warm(), 1500);
if (test) window.__game = { vr, race, game, act, meta, input, audio, tick, setPause, step: (dt, n = 1) => { for (let i = 0; i < n; i++) game.update(dt); } }; else requestAnimationFrame(frame);
