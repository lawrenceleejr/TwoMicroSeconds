// Everything typographic. The world is the picture; the interface is the
// caption. Marks earn their ink or they go: no boxes, no grids, no legends.
import './style.css';
import * as THREE from 'three';
import { S, altitudeKm, depthM, railFrac, strataAt } from '../core/atmos.js';
import { Chain, shownGamma, survival } from '../core/physics.js';
import { TASKS, TIERS, mean } from '../core/meta.js';
import { sat } from '../core/math.js';
import { lifetimes } from './plot.js';

const $ = (q) => document.querySelector(q), NS = 'http://www.w3.org/2000/svg';
const el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; };
const svg = (t, a, s) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (s != null) e.textContent = s; return e; };
const v3 = new THREE.Vector3(), CW = 150, CH = 34, CMAX = 7;
const cx = (us) => (Math.min(us, CMAX) / CMAX) * CW, cy = (us) => 3 + (1 - survival(us)) * (CH - 5);
const curve = (to) => { let d = ''; for (let i = 0; i <= 40; i++) { const u = (to * i) / 40; d += `${i ? 'L' : 'M'}${cx(u).toFixed(1)} ${cy(u).toFixed(1)}`; } return d; };

export class UI {
  constructor() {
    this.t = {}; this.wordsL = []; this.e = Object.fromEntries(['hud', 'us', 'surv', 'pack', 'alt', 'sparks', 'gam', 'chain', 'card', 'say', 'hint', 'notes', 'photo', 'epi', 'title', 'receipt', 'shop', 'pause', 'rule', 'list'].map((i) => [i, $('#' + i)]));
    $('#cv-all').setAttribute('d', curve(CMAX)); this.past = $('#cv-past'); this.dot = $('#cv-dot'); this.cb = this.e.chain.querySelector('b'); this.ci = this.e.chain.querySelector('i'); this.words = $('#words');
  }
  /** Scheduled on the game's clock, so captions pause when it does. */
  #after(k, s, f) { this.t[k] = { s, f }; }
  #tick(dt) { for (const k in this.t) { const o = this.t[k]; o.s -= dt; if (o.s <= 0) { delete this.t[k]; o.f(); } } }
  #show(...on) { for (const k of ['title', 'receipt', 'shop', 'pause', 'hud']) this.e[k].hidden = !on.includes(k); }
  #clear() { this.t = {}; for (const k of ['card', 'say', 'hint', 'notes', 'epi']) { this.e[k].innerHTML = ''; } this.e.card.className = ''; this.e.say.className = ''; this.e.photo.hidden = true; this.wordsL.forEach((w) => w.e.remove()); this.wordsL = []; }

  title(meta) { this.#clear(); this.#show('title'); const t = meta.view(meta.d.tier); $('#b-origin').innerHTML = `born of ${/^[aeiou]/.test(t.name) ? 'an' : t.name.startsWith('the') || t.name.startsWith('?') ? '' : 'a'} ${t.name}`; this.how(); this.sparks(meta.d.sparks); }
  how(touch = matchMedia('(pointer:coarse)').matches) { $('#how').textContent = touch ? 'hold left or right to steer · tap to zap' : '← → steer · space zap · tab to-do'; this.isTouch = touch; }
  birth(t) { this.#clear(); this.#show('hud'); this.e.hud.style.visibility = 'hidden'; this.#note('say', t.name, `${t.energy} · ${t.flavor}`, 'org', 2.1); }
  #note(k, h, p, cls, sec) { const e = this.e[k]; if (k === 'say' && !/det|org/.test(cls)) this.e.card.innerHTML = ''; e.className = cls || ''; e.innerHTML = ''; if (h) e.append(el(k === 'card' ? 'h2' : 'b', '', h)); if (p) e.append(el('p', '', p)); this.#after(k, sec, () => { e.classList.add('out'); this.#after(k, 0.6, () => { e.innerHTML = ''; e.className = ''; }); }); }
  say(h, p, cls) { this.#note('say', h, p, cls, 2.1); }
  play(g) { this.e.hud.style.visibility = ''; this.#rule(); this.pack(g.pack.length, true); this.last = {}; }
  intro() { const T = this.isTouch, L = [[0.6, `you’re falling. ${T ? 'hold left or right' : 'steer with ← →'}. you can’t stop.`], [5.2, `${T ? 'tap' : 'space'} to throw lightning at whatever’s ahead`], [10.2, 'faster doesn’t slow your clock. it shrinks the sky.'], [15.4, 'when you go, one of the others carries on.']]; L.forEach(([s, t], i) => this.#after('in' + i, s, () => this.hint(t, 4))); }
  hint(t, sec = 3) { const h = this.e.hint; h.innerHTML = ''; const p = el('p', '', t); h.append(p); this.#after('hint', sec, () => { p.classList.add('out'); this.#after('hint', 0.5, () => p.remove()); }); }
  hush() { $('#ui').classList.remove('held'); for (const k in this.t) if (k.startsWith('in')) delete this.t[k]; this.e.hud.hidden = true; for (const k of ['card', 'hint', 'notes']) this.e[k].innerHTML = ''; }
  pack(n, reset) { const p = this.e.pack; if (reset) p.innerHTML = ''; const live = [...p.children].filter((c) => !c.classList.contains('x')); for (let i = live.length; i < n; i++) p.append(el('s')); for (let i = n; i < live.length; i++) live[i].classList.add('x'); [...p.children].filter((c) => !c.classList.contains('x')).forEach((c, i) => c.classList.toggle('l', i === 0)); }
  handoff(us, n) { this.#note('say', `${us.toFixed(1)} µs`, n > 1 ? `one of you is gone. ${n} carry on` : 'one of you is gone. it’s just you now', '', 1.5); }
  detected(q, g) { delete this.t.hint; this.e.hint.innerHTML = ''; this.#note('say', q.label, `${q.sub} · you were counted${q.kind === 'lz' ? '' : ' · +1 spark'}`, 'det', q.kind === 'lz' ? 3.2 : 2); }
  layer(L, i, tasks) {
    this.#note('card', L.name, L.line, '', 2.1); const n = this.e.notes, k = i === 0 ? 0 : i; n.innerHTML = '';
    TASKS.filter((t) => t.layer === k && !tasks.done.has(t.id)).forEach((t, j) => { const li = el('li', '', t.text); li.dataset.id = t.id; li.style.animationDelay = `${0.5 + j * 0.12}s`; n.append(li); });
    this.#after('notes', 7, () => { [...n.children].forEach((c) => c.classList.add('out')); this.#after('notes', 0.6, () => { n.innerHTML = ''; }); });
  }
  task(t, tasks) { if (t.id === 'detected') return; const n = this.e.notes; let li = [...n.children].find((c) => c.dataset.id === t.id && !c.classList.contains('out')); if (!li) { li = el('li', '', t.text); n.append(li); } li.style.animationDelay = '0s'; requestAnimationFrame(() => li.classList.add('done')); this.#after('task' + t.id, 2.6, () => { li.classList.add('out'); this.#after('task' + t.id, 0.5, () => li.remove()); }); }
  sparks(n, up) { const e = this.e.sparks; e.textContent = `${n} ✦`; if (up) { e.classList.remove('up'); void e.offsetWidth; e.classList.add('up'); } }
  chainEnd(n, pay) { this.e.chain.className = ''; if (pay) this.say(`${n} in a row`, `+${pay} spark${pay > 1 ? 's' : ''}`, 'gold'); this.cn = 0; }
  /** A word pinned to a place in the world. */
  word(text, x, y, s, cls = '') { const e = el('span', cls, text); this.words.append(e); this.wordsL.push({ e, x, y, s, t: 0 }); if (this.wordsL.length > 5) this.wordsL.shift().e.remove(); }
  #words(g, dt) { const near = g.viewS + 13; this.wordsL = this.wordsL.filter((w) => { w.t += dt; if (w.t > 1.15) { w.e.remove(); return false; } w.s = Math.max(w.s, near); const k = w.t / 1.15; v3.set(w.x, w.y + k * 1.6, g.viewS - w.s).project(g.cam); const X = Math.min(Math.max((v3.x * 0.5 + 0.5) * g.w, 90), g.w - 90), Y = Math.min(Math.max((0.5 - v3.y * 0.5) * g.cssH, g.cssH * 0.43), g.cssH - 150), p = 1 + 0.5 * Math.exp(-w.t * 9) * Math.cos(w.t * 22); w.e.style.transform = `translate(${X.toFixed(1)}px,${Y.toFixed(1)}px) scale(${p.toFixed(3)})`; w.e.style.opacity = sat((1 - k) * 3) * sat(w.t * 20); return true; }); }
  #rule() { const r = this.e.rule; r.innerHTML = ''; const H = r.clientHeight || 500; this.H = H; r.append(svg('line', { x1: 0, x2: 0, y1: 0, y2: H })); for (const [s, n] of [[0, '100 km'], [S.MESO, '85'], [S.STRATO, '50'], [S.TROPO, '12'], [S.GROUND, 'ground'], [S.LZ, 'LZ']]) { const y = railFrac(s) * H; r.append(svg('line', { x1: 0, x2: 5, y1: y, y2: y }), svg('text', { x: 9, y: y + 3.5 }, n)); } }
  frame(g, dt) {
    this.#tick(dt); this.#words(g, dt); if (!g.playing) return; const L = this.last, set = (k, v, f) => { if (L[k] !== v) { L[k] = v; f(v); } }, lead = g.pack.find((p) => p.m === g.lead), us = lead ? lead.clock.age : 0;
    set('us', us.toFixed(2), (v) => { this.e.us.textContent = v; }); set('cx', cx(us).toFixed(1), () => { this.dot.setAttribute('cx', cx(us)); this.dot.setAttribute('cy', cy(us)); this.past.setAttribute('d', curve(Math.min(us, CMAX))); });
    set('sv', Math.round(survival(us) * 100), (v) => { this.e.surv.textContent = `${v}% of muons get this far`; });
    const s = g.viewS, alt = s < S.GROUND ? altitudeKm(s) : 0, d = depthM(s); set('alt', s < S.GROUND ? `${alt < 12 ? alt.toFixed(1) : Math.round(alt)} km` : `−${Math.round(d)} m  ${strataAt(s)}`, (v) => { this.e.alt.textContent = v; });
    this.e.alt.style.top = `calc(${this.e.rule.getBoundingClientRect ? (this.ruleTop ??= this.e.rule.getBoundingClientRect().top) : 0}px + ${(railFrac(s) * this.H).toFixed(1)}px)`;
    set('g', shownGamma(g.fall.gamma).toFixed(1), (v) => { this.e.gam.innerHTML = `<b>${v}×</b>shorter sky`; });
    const n = g.chain.n; set('n', n, (v) => { if (v > 1) { this.cb.textContent = v; this.cb.classList.remove('k'); void this.cb.offsetWidth; this.cb.classList.add('k'); this.e.chain.classList.add('on'); } else this.e.chain.classList.remove('on'); this.e.chain.classList.toggle('ph', g.chain.phased); }); if (n > 1) this.ci.style.transform = `scaleX(${sat(g.chain.t / Chain.WINDOW).toFixed(3)})`;
  }
  resized() { this.ruleTop = undefined; if (!this.e.hud.hidden) this.#rule(); }
  polaroid(src, caption, g) { const c = document.createElement('canvas'), W = 340, H = 300, x = c.getContext('2d'); c.width = W; c.height = H; v3.copy(g.lead.pos).project(g.cam); const k = Math.min(src.width, src.height) * 0.92, sw = Math.min(k * (W / H), src.width), sh = (sw * H) / W, X = Math.min(Math.max((v3.x * 0.5 + 0.5) * src.width - sw / 2, 0), src.width - sw), Y = Math.min(Math.max((0.5 - v3.y * 0.5) * src.height - sh * 0.55, 0), src.height - sh); x.drawImage(src, X, Y, sw, sh, 0, 0, W, H); const f = this.e.photo; f.innerHTML = ''; f.append(c, el('figcaption', '', caption)); f.hidden = true; void f.offsetWidth; f.hidden = false; this.#after('photo', 3.2, () => { f.hidden = true; }); return { c, caption }; }

  epilogue(omg, r) {
    const life = `you lived ${r.total.toFixed(1)} µs of your own time.<br>${r.log.reduce((a, b) => a + b.lab, 0).toFixed(1)} µs of ours.`;
    const L = omg ? [['IMPOSSIBLE.', 'big'], ['you reached LZ. deeper than any cosmic ray has a right to go.'], ['you were the Oh-My-God particle.'], ['Utah, 1991. 3×10²⁰ eV.'], ['above the GZK limit: an energy that shouldn’t survive the trip.'], ['where it came from is still unknown.'], ['a nearby source? dark matter? something we haven’t named yet?'], [life], ['the mystery is still open.'], ['thank you for chasing it. &lt;3']]
      : [['you reached LZ.', 'big'], ['deeper than any muon this ordinary has a right to go.'], [life], ['somewhere above, something is throwing particles harder than this.'], ['nobody knows what.'], ['? ? ?', 'big']];
    const step = omg ? 2.75 : 2.8; L.forEach(([t, c], i) => this.#after('ep' + i, 0.3 + i * step, () => { const e = this.e.epi; e.innerHTML = ''; const p = el('p', c || '', t); e.append(p); this.#after('epo', step - 0.55, () => p.classList.add('out')); }));
  }
  receipt(r) {
    this.#clear(); this.#show('receipt'); const e = this.e.receipt, km = (s) => (s < S.GROUND ? `${altitudeKm(s).toFixed(1)} km up` : `${Math.round(depthM(s))} m down`), n = r.log.length; e.innerHTML = '';
    const left = el('div'), right = el('div');
    left.append(el('h2', '', r.lz ? 'counted.' : 'poof.'), el('p', 'lede', r.lz ? 'seven hundred metres of rock, and you got through.' : 'an electron, a neutrino, and an antineutrino carry on.'));
    const dl = el('dl'), row = (k, v) => dl.append(el('dt', '', k), el('dd', '', v));
    row('you got to', `${km(r.s)}${r.record && r.prev ? ' <em>deepest yet</em>' : ''}`); row(n > 1 ? `${n} lifetimes` : 'lifetime', r.log.map((q) => q.us.toFixed(1)).join(' · ') + ' µs'); row('seen from Earth', `${r.log.reduce((a, b) => a + b.lab, 0).toFixed(1)} µs`); row('peak γ', r.peak.toFixed(1)); if (r.deepest) row('counted by', r.deepest.label); row('longest chain', r.chain); row('mischief', `${r.tasks.count} of ${r.tasks.total}${r.tasks.perfect ? ' <em>★ A++ muon</em>' : ''}`); row('sparks', `+${r.sparks} <span style="color:var(--lilac)">(${r.bank} saved)</span>`); left.append(dl);
    const rw = el('p', 'row'); rw.append(this.#btn('again', 'fall again', 'go'), this.#btn('shop', this.shopLabel || 'choose an origin', 'ln'), this.#btn('home', 'title', 'ln')); left.append(rw);
    right.append(lifetimes(r.lives, r.log.map((q) => q.us), mean(r.lives))); if (r.photos.length) { const p = el('div', 'pics'); r.photos.slice(-3).forEach((q) => { const f = el('figure'); f.append(q.c, el('figcaption', '', q.caption)); p.append(f); }); right.append(p); } e.append(left, right); e.scrollTop = 0;
  }
  #btn(a, t, c) { const b = el('button', c, t); b.dataset.act = a; return b; }
  shop(meta, back) {
    this.#show('shop'); const e = this.e.shop, d = meta.d, top = e.scrollTop; const fresh = !e.dataset.open; e.dataset.open = 1; e.innerHTML = ''; e.append(el('h2', '', 'origins'), el('p', 'sub', `a harder kick, a shorter sky. ${d.sparks} ✦`)); const ol = el('ol');
    TIERS.forEach((_, i) => { const t = meta.view(i), li = el('li', [i <= d.owned ? 'own' : 'lock', i === d.tier ? 'eq' : '', i === d.owned + 1 ? 'next' : ''].join(' ')); if (i === d.owned + 1) li.classList.remove('lock'); const b = this.#btn('tier', `<span class="m"></span><span class="n">${t.name}</span><span class="e">${i <= d.owned ? t.energy : `${t.cost} ✦`}</span><small>${t.flavor}</small>`, ''); b.dataset.i = i; li.append(b); ol.append(li); });
    const r = el('p', 'row'); r.append(this.#btn('again', 'fall', 'go'), this.#btn('home', 'back', 'ln')); e.append(ol, r); if (!fresh) { [...e.children].forEach((c) => { c.style.animation = 'none'; }); e.scrollTop = top; }
  }
  deny(i) { const li = this.e.shop.querySelectorAll('li')[i]; if (li) { li.classList.remove('no'); void li.offsetWidth; li.classList.add('no'); } }
  shopClosed() { delete this.e.shop.dataset.open; }
  pause(on, g) { this.e.pause.hidden = !on; $('#ui').classList.toggle('held', on); if (!on) return; const l = this.e.list; l.innerHTML = ''; TASKS.filter((t) => t.id !== 'detected').forEach((t) => { l.append(el('li', g.tasks.done.has(t.id) ? 'done' : '', t.text)); }); this.opts(g.meta.d); }
  opts(d) { $('#b-mute').textContent = d.muted ? 'sound off' : 'sound on'; $('#b-calm').textContent = d.calm ? 'motion: calm' : 'motion: full'; }
}
