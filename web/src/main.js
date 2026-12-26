import * as THREE from 'three';
import { Game } from './game.js';
import { UI } from './ui/ui.js';
import { Audio } from './audio/audio.js';
import { Input } from './input.js';
import { Meta } from './core/meta.js';
import { Race } from './race.js';
import { cleanCode } from './core/duel.js';
import { clamp } from './core/math.js';

const q = new URLSearchParams(location.search), canvas = document.getElementById('gl'), test = q.has('test');
let store = null; try { store = window.localStorage; } catch { /* sandboxed */ }
const meta = new Meta(test ? null : store); if (!store?.getItem?.('two-microseconds-v2') && matchMedia('(prefers-reduced-motion: reduce)').matches) meta.d.calm = true;
let renderer; try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false }); } catch { document.getElementById('ui').innerHTML = '<p style="position:absolute;inset:0;display:grid;place-items:center;padding:30px;text-align:center">needs WebGL 2</p>'; throw new Error('no webgl'); }
renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping; renderer.setPixelRatio(1);
const ui = new UI(), audio = new Audio(), input = new Input(canvas), game = new Game({ renderer, ui, audio, input, meta }); audio.mute(meta.d.muted); audio.volume(meta.d.music, meta.d.sound); audio.prepare(); game.paused = false;
const race = new Race({ game, ui, audio, begin: (duel) => { setPause(false); ui.shopClosed(); game.begin(duel); } }); game.onDuel = () => race.finish();

// ---- size and quality: hold the frame rate, spend what is left on pixels
let quality = 1, ema = 16, calm = 0; const dprMax = () => Math.min(devicePixelRatio || 1, 2) * quality;
function resize() { const w = innerWidth, h = innerHeight; let s = q.has('scale') ? +q.get('scale') : dprMax(); s = Math.min(s, Math.sqrt(4.2e6 / (w * h))); renderer.setSize(Math.round(w * s), Math.round(h * s), false); game.resize(w, h, s); ui.resized(); }
addEventListener('resize', resize); resize(); game.warm();
function pace(ms) { ema += (Math.min(ms, 80) - ema) * 0.05; calm = ema < 13 || (ema < 17.4 && ms < 17.4) ? calm + ms : 0; if (ema > 21 && quality > 0.42) { quality = Math.max(0.42, quality * 0.86); ema = 16; calm = 0; resize(); } else if (calm > 9000 && quality < 1 && ema < 12) { quality = Math.min(1, quality * 1.1); calm = 0; resize(); } }

// ---- actions
const act = {
  start: () => { if (race.on) return race.press(); if (document.activeElement?.blur) document.activeElement.blur(); setPause(false); ui.shopClosed(); game.begin(); },
  home: () => { race.leave(); audio.start(); ui.shopClosed(); setPause(false); game.quit(); audio.play('ui'); },
  shop: () => { if (game.state === 'title' || game.state === 'receipt') { audio.start(); audio.play('ui'); ui.shop(meta); } },
  tier: (i) => { const r = meta.choose(i); audio.play(r === 'buy' ? 'buy' : r === 'deny' ? 'deny' : 'ui'); if (r === 'deny') ui.deny(i); else { if (r === 'buy') { game.flashW = 0.3; } ui.shop(meta); } },
};
act.again = act.start; act.physics = () => { audio.play('ui'); ui.physics(game); }; act.back = () => { audio.play('ui'); ui.back(); };
act.detector = (_, k) => { audio.play('ui'); ui.explain(k, game); }; act.run = () => { audio.play('ui'); ui.receipt(game.summary()); };
act.race = () => { audio.start(); audio.play('ui'); race.menu(); }; act.host = () => { audio.play('ui'); race.host(); };
act.invite = async (_, k, b) => { const url = `${location.origin}${location.pathname}?race=${race.code}`; try { if (navigator.share && matchMedia('(pointer:coarse)').matches) await navigator.share({ url }); else { await navigator.clipboard.writeText(url); b.textContent = 'link copied'; } } catch (e) { if (e.name !== 'AbortError') b.textContent = 'couldn’t copy'; } };
document.getElementById('ui').addEventListener('submit', (e) => { e.preventDefault(); audio.start(); document.activeElement?.blur?.(); race.join(document.getElementById('code').value); });
act.settings = () => { audio.start(); audio.play('ui'); ui.settings(meta.d); }; act.reset = () => { audio.play('ui'); ui.confirm(true); }; act.keep = () => { audio.play('ui'); ui.confirm(false); };
act.erase = () => { setPause(false); game.toTitle(); meta.reset(); audio.play('decay'); ui.title(meta); };
function setPause(v) { if (v && !(game.playing || game.state === 'birth')) return; game.paused = v && !race.running; ui.pause(v, game); }
document.getElementById('ui').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; const a = b.dataset.act; if (a) act[a](+b.dataset.i, b.dataset.k, b); });
for (const k of ['music', 'sound']) { const r = document.getElementById('v-' + k); r.addEventListener('input', () => { meta.d[k] = r.value / 100; audio.volume(meta.d.music, meta.d.sound); ui.opts(meta.d); }); r.addEventListener('change', () => { meta.save(); if (k === 'sound') audio.play('note', { i: 3 }); }); }
const on = (id, f) => document.getElementById(id).addEventListener('click', f); on('b-fall', act.start); on('b-origin', act.shop); on('b-pause', () => toggle()); on('b-resume', () => setPause(false)); on('b-quit', act.home);
const toggle = () => setPause(document.getElementById('pause').hidden);
const mute = () => { meta.d.muted = !meta.d.muted; meta.save(); audio.mute(meta.d.muted); ui.opts(meta.d); }; on('b-mute', mute); on('b-calm', () => { meta.d.calm = !meta.d.calm; game.dir.calm = meta.d.calm; meta.save(); ui.opts(meta.d); });
const full = () => { try { const d = document; if (d.fullscreenElement) d.exitFullscreen(); else d.documentElement.requestFullscreen?.()?.catch?.(() => {}); } catch { /* not allowed here */ } }; on('b-full', full); if (!document.fullscreenEnabled) document.getElementById('b-full').hidden = true;
const idle = () => game.state === 'title' || (game.state === 'receipt');
Object.assign(input.on, { zap: () => { if (idle()) { if (input.used !== 'touch' && input.used !== 'mouse') act.start(); } else if (!game.paused) game.zap(); }, go: () => { if (idle()) act.start(); else if (game.paused || !document.getElementById('pause').hidden) setPause(false); else game.skip(); }, list: () => toggle(), pause: () => { if (race.on && !race.running) act.home(); else if (ui.stack.length) act.back(); else if (!document.getElementById('shop').hidden) act.home(); else toggle(); }, again: () => { if (game.state !== 'title') act.start(); }, shop: () => { if (meta.open && !race.on) act.shop(); }, mute, full });
canvas.addEventListener('pointerdown', () => audio.resume()); addEventListener('keydown', () => audio.resume());
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (!race.running) setPause(true); audio.suspend(); } else audio.resume(); });
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); setTimeout(() => location.reload(), 400); });

// ---- the loop
let last = 0; const frame = (now) => { requestAnimationFrame(frame); const ms = last ? now - last : 16; last = now; if (ms > 250) { return; } if (!test) pace(ms); tick(clamp(ms / 1000, 0.001, 1 / 20)); };
function tick(dt) { race.frame(dt); if (!game.paused) game.update(dt); else { game.post.u.fade.value += ((ui.stack.length ? 0.84 : 0.5) - game.post.u.fade.value) * 0.2; audio.update({ quiet: 1 }); } game.render(); }
document.fonts?.ready?.then(() => ui.resized());
{ const code = cleanCode(q.get('race')); if (code.length === 4) { history.replaceState(null, '', location.pathname); race.menu(); race.join(code); } }
if (test) window.__game = { race, game, act, meta, input, audio, tick, setPause, step: (dt, n = 1) => { for (let i = 0; i < n; i++) game.update(dt); } }; else requestAnimationFrame(frame);
