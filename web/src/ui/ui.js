// Everything typographic. The world is the picture; the interface is the
// caption. Marks earn their ink or they go: no boxes, no grids, no legends.
import './style.css';
import * as THREE from 'three';
import { DETECTORS, MARKS, S, altitudeKm, depthM, railFrac, strataAt } from '../core/atmos.js';
import { beta, betaDigits, gammaOf, gev, micro, percent, reach, survival, times, unlucky } from '../core/physics.js';
import { PAPERS, TIERS, mean, papers } from '../core/meta.js';
import { FACTS, WRONG, readTime } from '../core/facts.js';
import { ruler } from '../world/cosmos.js';
import { COURSE, ENCOUNTERS, EXPERIMENTS, LESSONS } from '../core/experiments.js';
import { drawing } from './drawings.js';
import { badge } from './badges.js';
import { Medal } from './medal.js';
import { clamp, sat } from '../core/math.js';
import { caps } from '../core/case.js';
import { falls, heat, lifetimes } from './plot.js';

const $ = (q) => document.querySelector(q), NS = 'http://www.w3.org/2000/svg';
const TITLED = ['h2', 'h3', 'dt', 'b', 'figcaption', 'button']; // a paragraph is a sentence; these never are
const el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = TITLED.includes(t) ? caps(h) : h; return e; };
const svg = (t, a, s) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (s != null) e.textContent = s; return e; };
const v3 = new THREE.Vector3(), CW = 150, CH = 34, CMAX = 7;
const SEC = 9, HZ = 10;
const PAGES = ['title', 'receipt', 'shop', 'pause', 'physics', 'exp', 'settings', 'race'];
const whole = (v) => Math.round(v).toLocaleString('en');
const height = (s) => (s < S.GROUND ? altitudeKm(s) : -depthM(s) / 1000), gap = (km) => (km < 0.995 ? `${Math.round(km * 1000)} m` : `${km < 10 ? km.toFixed(1) : Math.round(km)} km`);
const cx = (us) => (Math.min(us, CMAX) / CMAX) * CW, cy = (us) => 3 + (1 - survival(us)) * (CH - 5);
const curve = (to) => { let d = ''; for (let i = 0; i <= 40; i++) { const u = (to * i) / 40; d += `${i ? 'L' : 'M'}${cx(u).toFixed(1)} ${cy(u).toFixed(1)}`; } return d; };

export class UI {
  constructor() {
    this.medal = new Medal(); this.wait = {}; this.box = []; this.#shape(); this.t = {}; this.stack = []; this.wordsL = []; this.e = Object.fromEntries(['hud', 'us', 'lab', 'pack', 'alt', 'papers', 'speed', 'card', 'say', 'hint', 'notes', 'photo', 'epi', 'title', 'receipt', 'shop', 'pause', 'rule', 'list', 'fact', 'physics', 'exp', 'settings', 'you', 'ask', 'tags', 'race', 'foe', 'foeat', 'ruler', 'reach', 'gain'].map((i) => [i, $('#' + i)]));
    $('#cv-all').setAttribute('d', curve(CMAX)); this.past = $('#cv-past'); this.dot = $('#cv-dot'); this.words = $('#words'); this.sb = $('#sp-b'); this.sd = $('#sp-d'); this.sl = $('#sp-t line'); this.sp = $('#sp-t path'); this.sc = $('#sp-t circle'); this.trace = []; this.digits = 4;
  }
  /** Scheduled on the game's clock, so captions pause when it does. */
  #after(k, s, f) { this.t[k] = { s, f }; }
  /** One message at a time. An announcement beats a fact, and on a small screen
   *  either beats the to-do list. Whatever waits is paused, not lost. */
  #turns() {
    const say = !!this.e.say.firstChild, fact = !!this.e.fact.firstChild, card = this.short && !!this.e.card.firstChild, wait = this.wait = { fact: say, notes: this.tight && (say || fact || card), card: this.short && (say || fact) }, k = `${say}${fact}${card}`; if (this.turn === k) return;
    this.turn = k; $('#ui').classList.toggle('saying', say); $('#ui').classList.toggle('telling', fact); $('#ui').classList.toggle('naming', card); this.boxT = 0;
  }
  #tick(dt) { this.#turns(); for (const k in this.t) { if (this.wait[k]) continue; const o = this.t[k]; o.s -= dt; if (o.s <= 0) { delete this.t[k]; o.f(); } } }
  #show(k) { this.stack = []; for (const p of [...PAGES, 'hud']) this.e[p].hidden = p !== k; }
  /** A page on top of a page. `back` returns to the one beneath. */
  #open(k) { const from = PAGES.find((p) => !this.e[p].hidden); if (from !== k) this.stack.push(from); PAGES.forEach((p) => { this.e[p].hidden = p !== k; }); this.e[k].scrollTop = 0; }
  back() { const k = this.stack.pop(); if (k === 'exp') return this.explain(...this.ending); PAGES.forEach((p) => { this.e[p].hidden = p !== k; }); }
  #clear() { this.t = {}; for (const k of ['card', 'say', 'hint', 'notes', 'epi', 'fact']) { this.e[k].innerHTML = ''; } this.e.card.className = ''; this.e.say.className = ''; this.e.photo.hidden = true; this.wordsL.forEach((w) => w.e.remove()); this.wordsL = []; }

  title(meta) { this.meta = meta; this.#clear(); this.#show('title'); const t = meta.view(meta.d.tier); $('#b-origin').innerHTML = caps(t.name); $('#b-origin').hidden = !meta.open; $('#b-last').hidden = !meta.d.last; this.how(); this.papers(meta.d.papers); this.e.papers.hidden = !meta.known; }
  how(touch = matchMedia('(pointer:coarse)').matches) { $('#how').textContent = touch ? 'Hold ← → to Steer' : '← → to Steer'; this.isTouch = touch; }
  birth(t) { this.#clear(); this.#show('hud'); this.e.hud.style.visibility = 'hidden'; this.#note('say', t.name, t.energy, 'org', 2.1); }
  /** What the collision made. It stays up into the first moments of play. */
  born(n) { this.#note('say', `${n} muon${n > 1 ? 's' : ''}`, n > 1 ? `They ${n > 2 ? 'all' : 'both'} came out of that, and you’re one of them.` : 'It came out of that, and it’s you.', '', 2.6); }
  /** Names pinned to things in the opening. Each one is just text beside its thing. */
  #tags(g) { const T = g.state === 'birth' ? g.shape.tags : g.cosmos.tags, e = this.e.tags; if (this.tagN !== T) { this.tagN = T; e.innerHTML = ''; T.forEach((t) => e.append(el('span', t.cls || '', caps(t.text)))); } T.forEach((t, i) => { const c = e.children[i]; c.classList.toggle('on', t.on); if (!t.on && !(t.p.x || t.p.y)) return; v3.copy(t.p); if (!t.cls && !t.w) v3.applyMatrix4(g.shape.group.matrixWorld); v3.project(g.cam); if (t.on) c.classList.toggle('on', v3.y < 0.94); const x = Math.max(10, Math.min((v3.x * 0.5 + 0.5) * g.w, g.w - c.offsetWidth - 10)); c.style.transform = `translate(${x.toFixed(1)}px,${((0.5 - v3.y * 0.5) * g.cssH).toFixed(1)}px) translateY(-50%)`; }); }
  #note(k, h, p, cls, sec) { this.boxT = 0; this.e.gain.style.opacity = 0; /* until it has found room again */ const e = this.e[k]; if (k === 'say' && !/det|org/.test(cls)) this.e.card.innerHTML = ''; e.className = cls || ''; e.innerHTML = ''; if (h) e.append(el(k === 'card' ? 'h2' : 'b', '', h)); if (p) e.append(el('p', '', p)); this.#after(k, sec, () => { e.classList.add('out'); this.#after(k, 0.6, () => { e.innerHTML = ''; e.className = ''; }); }); }
  say(h, p, cls) { this.#note('say', h, p, cls, 2.1); }
  play(g) { this.bare = !!g.duel; this.e.hud.style.visibility = ''; this.#rule(); this.pack(g.pack.length, true); this.last = {}; this.digits = betaDigits(g.fall.gamma); this.usD = (g.fall.gamma > 3000 && !this.tall ? 4 : g.fall.gamma > 300 ? 3 : 2) + (this.roomy && (g.fall.gamma <= 3000 || g.fall.gamma > 8000) ? 1 : 0); this.labD = this.roomy ? 2 : 1; this.e.papers.hidden = !g.meta.known; this.trace = []; this.traceT = 0; this.ev = this.pop = null; this.speedD = undefined; this.e.gain.style.opacity = 0; }
  intro() { this.#after('in0', 0.6, () => this.hint(this.isTouch ? 'hold ← →' : '← →', 4)); }
  hint(t, sec = 3) { const h = this.e.hint; h.innerHTML = ''; const p = el('p', '', caps(t)); h.append(p); this.#after('hint', sec, () => { p.classList.add('out'); this.#after('hint', 0.5, () => p.remove()); }); }
  fact(t, sec) { this.boxT = 0; const f = this.e.fact; f.innerHTML = ''; const p = el('p', '', t); f.append(p); this.#after('fact', sec, () => { p.classList.add('out'); this.#after('fact', 0.5, () => p.remove()); }); }
  hush() { $('#ui').classList.remove('held'); for (const k in this.t) if (k.startsWith('in')) delete this.t[k]; this.e.hud.hidden = true; for (const k of ['card', 'hint', 'notes', 'fact']) this.e[k].innerHTML = ''; }
  pack(n, reset) { const p = this.e.pack; if (reset) p.innerHTML = ''; const live = [...p.children].filter((c) => !c.classList.contains('x')); for (let i = live.length; i < n; i++) p.append(el('s')); for (let i = n; i < live.length; i++) live[i].classList.add('x'); [...p.children].filter((c) => !c.classList.contains('x')).forEach((c, i) => c.classList.toggle('l', i === 0)); }
  handoff(us, n, deep) { this.#note('say', deep ? `it stopped ${whole(deep)} m down` : `it lived ${us.toFixed(us < 1 ? 2 : 1)} µs`, n > 1 ? `Now you’re the next one, with ${n - 1} more beside you.` : 'Now you’re the next one, and the last.', '', 2.4); }
  /** The last one. Every number says what it is. */
  #quiet() { this.ev = this.pop = null; this.e.gain.style.opacity = 0; this.wordsL.forEach((w) => w.e.remove()); this.wordsL = []; }
  stopped(deep) { this.#quiet(); this.#note('say', 'stopped', `The dense ground took all your energy ${whole(Math.max(deep, 1))} m down.`, '', 2.6); }
  lived(us, rest) { this.#quiet(); this.#note('say', rest ? 'you transformed' : `you lived ${us.toFixed(1)} µs`, rest ? `After Sitting Still for ${rest.toFixed(1)} µs` : unlucky(us) ? 'The average is 2.2 µs, but sometimes you’re just unlucky.' : '', '', !rest && unlucky(us) ? 4.2 : 2.4); }
  detected(q, brief, n, saw) { delete this.t.hint; delete this.t.fact; this.e.hint.innerHTML = this.e.fact.innerHTML = ''; this.#note('say', q.label, `<em>+${caps(papers(n))}</em>${saw ? `<br><em>+${PAPERS.multi} Multimessenger</em><br>${['Two', 'Three', 'Four', 'Five'][saw - 2]} Kinds of Detector Saw You` : ''}${brief ? '' : `<br>${FACTS[q.kind]}`}`, 'det', brief ? (saw ? 4 : 3) : Math.min(readTime(FACTS[q.kind]), q.kind === 'lz' ? 4.7 : 99)); /* LZ has more to say, five seconds in */ }
  layer(L, i, tasks, bare) {
    this.#note('card', L.name, '', '', 1.7); const n = this.e.notes, k = i === 0 ? 0 : i; n.innerHTML = ''; if (bare) return;
    tasks.list.filter((t) => (t.layer === k || (i === 0 && t.layer < 5)) && !tasks.done.has(t.id)).forEach((t, j) => { const li = el('li', '', caps(t.text)); li.dataset.id = t.id; li.style.animationDelay = `${0.5 + j * 0.12}s`; n.append(li); });
    this.#after('notes', 7, () => { [...n.children].forEach((c) => c.classList.add('out')); this.#after('notes', 0.6, () => { n.innerHTML = ''; }); });
  }
  task(t) { if (this.bare) return; const n = this.e.notes; let li = [...n.children].find((c) => c.dataset.id === t.id && !c.classList.contains('out')); if (!li) { li = el('li', '', caps(t.text)); n.append(li); } li.style.animationDelay = '0s'; this.word(`+${papers(t.pays)}`, this.leadX ?? 0, 3.4, this.at + 14, 'gold'); requestAnimationFrame(() => li.classList.add('done')); this.#after('task' + t.id, 2.6, () => { li.classList.add('out'); this.#after('task' + t.id, 0.5, () => li.remove()); }); }
  papers(n, up) { const e = this.e.papers; if (up) e.hidden = false; e.textContent = caps(papers(n)); if (up) { e.classList.remove('up'); void e.offsetWidth; e.classList.add('up'); } }
  scramble(hard) { if (!hard) return; const e = $('#ui'); e.classList.remove('torn'); void e.offsetWidth; e.classList.add('torn'); this.#after('torn', 0.7, () => e.classList.remove('torn')); }
  /** A word pinned to a place in the world. */
  word(text, x, y, s, cls = '', d = null) { const e = el('span', cls, caps(text)); this.words.append(e); this.wordsL.push({ e, x, y, s, t: 0 }); if (this.wordsL.length > 5) this.wordsL.shift().e.remove(); }
  /** Where the messages are, so names in the world can keep off them. */
  #boxes(g, dt) { this.boxT = (this.boxT ?? 0) - dt; if (this.boxT > 0) return this.box; this.boxT = 0.2; this.box = ['say', 'fact', 'card', 'notes'].filter((k) => this.e[k].firstChild && !this.wait[k]).map((k) => { const r = this.e[k].getBoundingClientRect(); return { a: r.left, b: r.right, c: r.top, d: r.bottom, low: r.top > g.cssH * 0.45 }; }); return this.box; }
  #words(g, dt) {
    if (!this.wordsL.length) return; const near = g.viewS + 13, H = g.cssH, box = this.#boxes(g, 0), left = (this.railX ??= this.e.rule.getBoundingClientRect().left) + this.gutter, put = [this.youAt, this.foeAt, this.gainAt].filter(Boolean);
    this.wordsL = this.wordsL.filter((w) => { w.t += dt; if (w.t > 1.15) w.e.remove(); return w.t <= 1.15; });
    // Newest first: it gets the spot, and older ones move up out of its way.
    for (let i = this.wordsL.length - 1; i >= 0; i--) {
      const w = this.wordsL[i], k = w.t / 1.15; w.w ??= w.e.offsetWidth; w.s = Math.max(w.s, near); v3.set(w.x, w.y + k * 1.6, (g.viewS - w.s) * g.thin.x).project(g.cam); const p = 1 + Math.max(0, Math.min(0.5, (g.w - left - 14) / w.w - 1)) * Math.exp(-w.t * 9) * Math.cos(w.t * 22), h = (w.w / 2) * Math.max(p, 1) + 6, X = Math.max(Math.min((v3.x * 0.5 + 0.5) * g.w, g.w - h), left + h); let lo = H * 0.4, hi = H - 150; for (const b of box) if (X + h > b.a && X - h < b.b) { if (b.low) hi = Math.min(hi, b.c - 34); else lo = Math.max(lo, b.d + 6); }
      let Y = Math.min(Math.max((0.5 - v3.y * 0.5) * H, lo), hi); for (let n = 0; n < 6; n++) { const q = put.find((q) => X + h > q.a && X - h < q.b && Y + 29 > q.c && Y < q.d); if (!q) break; Y = q.c - 30; } const fits = Y >= lo - 1; if (fits) put.push({ a: X - h, b: X + h, c: Y, d: Y + 29 });
      w.e.style.transform = `translate(${X.toFixed(1)}px,${Y.toFixed(1)}px) translate(-50%) scale(${p.toFixed(3)})`; w.e.style.opacity = fits ? sat((1 - k) * 3) * sat(w.t * 20) : 0;
    }
  }
  /** What you just gained, above you, for an instant. There is only ever one: the
   *  next wipes it, and a string of ions or a ride counts up in place. */
  #gained(d, why) {
    const p = this.pop; if (!d) { if (p) p.age = 9; return; } if (p && p.why !== why && why === 'ions' && p.age < 0.5) return;
    if (p && p.why === why && p.age < 0.4) { p.d += d; if (p.age > 0.04) p.kick = 0.35; p.age = Math.min(p.age, 0.08); } else this.pop = { d, why, age: 0, kick: 1, txt: '' };
  }
  #gain(g, dt) {
    const p = this.pop, e = this.e.gain; this.gainAt = null; if (!p) return; const end = 0.7; p.age += dt; p.kick *= Math.exp(-dt * 13); if (p.age > end || !g.playing) { this.pop = null; e.style.opacity = 0; e.textContent = ''; return; }
    if (p.d < 0.1) { if (e.textContent) { e.style.opacity = 0; e.textContent = ''; } p.age = Math.min(p.age, 0.3); if ((p.wait = (p.wait || 0) + dt) > 1) this.pop = null; return; } this.gainT = (this.gainT ?? 0) - dt; if (!p.txt || this.gainT <= 0) { this.gainT = 0.07; const [n, unit] = (p.d < 1 ? `${p.d.toFixed(1)} GeV` : gev(p.d)).split(' '), t = `+${n}<i>${unit}</i>`; if (t !== p.txt) { p.txt = t; e.innerHTML = t; p.w = e.offsetWidth; p.h = e.offsetHeight; } }
    // Up above you, clear of the messages, and faint enough to look past.
    const H = g.cssH, left = (this.railX ??= this.e.rule.getBoundingClientRect().left) + this.gutter; let lo = H * 0.2, hi = H * 0.49; for (const b of this.#boxes(g, 0)) if (b.low) hi = Math.min(hi, b.c - 8); else lo = Math.max(lo, b.d + 8); lo = Math.max(lo, this.speedD ??= this.e.speed.getBoundingClientRect().bottom + 8); if (hi === H * 0.49) hi = Math.max(hi, Math.min(lo + p.h * 0.45, H * 0.57)); // squeezed by a message, it slips lower rather than go missing
    const k = Math.min(1, (g.w - left - 12) / (p.w * 1.06), (hi - lo) / (p.h * 0.8)), out = sat((p.age - (end - 0.2)) / 0.2); if (k < 0.3) { e.style.opacity = 0; return; }
    const z = k * Math.min(Math.max(1, Math.min((g.w - left - 8) / (p.w * k), (hi - lo) / (p.h * k * 0.86))), 1 + p.kick * 0.35 * (this.calm ??= matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 1)), h = (p.w * z) / 2 + 4, X = Math.max(Math.min(g.w / 2, g.w - h - 10), left + h), Y = hi - p.h * z * 0.43, tilt = -4 * p.kick * this.calm * sat((z / k - 1) * 5);
    e.style.transform = `translate(${X.toFixed(1)}px,${Y.toFixed(1)}px) translate(-50%,-50%) rotate(${tilt.toFixed(2)}deg) scale(${z.toFixed(3)})`; e.style.opacity = 0.6 * (1 - out * out); this.gainAt = { a: X - h - 6, b: X + h + 6, c: Y - p.h * z * 0.5 - h * 0.07 * p.kick - 8, d: Y + p.h * z * 0.5 }; if (this.youAt && this.youAt.c < this.gainAt.d && this.youAt.d > this.gainAt.c) { this.e.you.style.opacity = 0; this.youK = -1; }
  }
  /** A change of energy and what caused it. One cause at a time: its changes add
   *  up, and stray ions never get credited to something bigger. */
  sped(d, why, bad) { this.vr?.felt(bad); this.#gained(bad ? 0 : d, why); const up = !bad, v = this.ev; if (!d && up) return; if (v && v.why === why && v.up === up) { v.d += d; v.t = 1.4; } else if (!v || why !== 'ions') this.ev = { d, why, up, t: 1.4 }; }
  /** v/c, always on screen while you exist, over a trace of the last few seconds. */
  #speed(g, dt) {
    const st = g.state, on = st === 'fall' || (st === 'birth' && g.beat >= 3) || st === 'decay' || st === 'rest' || (st === 'discover' && g.t < 5.2) || st === 'counted', e = this.e.speed; if (e.hidden === on) e.hidden = !on; if (!on) return;
    const L = (this.last ??= {}), f = g.fall, b = f.beta, D = this.digits, txt = percent(b, D); if (L.b !== txt) { L.b = txt; this.sb.textContent = txt; const n = txt.length > 9 ? 'xl' : txt.length > 7 ? 'l' : ''; if (L.bn !== n) this.sb.className = L.bn = n; }
    const v = this.ev; if (v) { v.t -= dt; if (v.t <= 0) this.ev = null; } const strata = depthM(g.viewS) > 0 ? strataAt(g.viewS) : ''; if (g.playing && L.st !== strata) { L.st = strata; this.rockT = strata ? 2.5 : 0; } this.rockT = (this.rockT || 0) - dt; if (st === 'decay') this.ev = null; const rock = !this.ev && g.playing && this.rockT > 0, cls = this.ev ? (this.ev.up ? 'up' : 'dn') : rock ? 'dn soft' : ''; if (L.sc !== cls) { L.sc = cls; e.className = cls; }
    const note = this.ev ? `${caps(this.ev.why)}<em>${this.ev.up ? '+' : '−'}${gev(this.ev.d)}</em>` : rock ? caps(strata) : `<small>of Light Speed, ${gev(f.energy)}</small>`; if (L.sn !== note) { L.sn = note; this.sd.innerHTML = note; }
    this.traceT -= g.playing ? dt : 0; if (this.traceT > 0 && this.trace.length) return; this.traceT = 1 / HZ; if (g.playing || !this.trace.length) this.trace.push(Math.log(Math.max(f.energy, 0.01))); if (this.trace.length > SEC * HZ) this.trace.shift();
    const lo = Math.log(f.energy0 * 0.45), hi = Math.log(f.energy0 * 3), y = (q) => (24 - 22 * sat((q - lo) / (hi - lo))).toFixed(1), n = this.trace.length, x = (i) => (150 - (n - 1 - i) * (150 / (SEC * HZ - 1))).toFixed(1), y0 = y(Math.log(f.energy0));
    this.sp.setAttribute('d', this.trace.map((q, i) => `${i ? 'L' : 'M'}${x(i)} ${y(q)}`).join('')); this.sc.setAttribute('cx', 150); this.sc.setAttribute('cy', y(this.trace[n - 1])); this.sl.setAttribute('y1', y0); this.sl.setAttribute('y2', y0);
  }
  /** Which one is you: said at the start, and again whenever it changes. */
  #you(g) { const e = this.e.you, k = g.playing ? sat(g.youT * 2.5) : 0; if (this.youK !== k) { this.youK = k; e.style.opacity = k; } if (!k) { this.youAt = null; return; } v3.copy(g.lead.pos); v3.y += 1.5; v3.project(g.cam); const x = Math.min(Math.max((v3.x * 0.5 + 0.5) * g.w, this.tall ? this.gutter + 44 : 26), g.w - 26); let y = (0.5 - v3.y * 0.5) * g.cssH; for (const b of this.#boxes(g, 0)) if (!b.low && x + 26 > b.a && x - 26 < b.b) y = Math.max(y, b.d + 56); this.youAt = { a: x - 26, b: x + 26, c: y - 54, d: y }; e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; }
  /** The other one: named where they are, and marked on the scale. */
  #foe(g) {
    const e = this.e.foe, r = g.rival, z = g.foeZ, on = z != null && z < -2.5; if (e.hidden === on) e.hidden = !on; if (on) { v3.copy(g.foe.m.pos); v3.y += 1.3; v3.project(g.cam); const x = Math.max((v3.x * 0.5 + 0.5) * g.w, (this.railX ??= this.e.rule.getBoundingClientRect().left) + this.gutter + 38), u = this.youAt; let y = (0.5 - v3.y * 0.5) * g.cssH; if (u && x + 32 > u.a && x - 32 < u.b && y > u.c && y - 32 < u.d) y = u.c - 2; for (const b of this.box) if (!b.low && x + 32 > b.a && x - 32 < b.b) y = Math.max(y, b.d + 36); this.foeAt = { a: x - 32, b: x + 32, c: y - 36, d: y - 6 }; { const q = this.gainAt, f = this.foeAt; e.style.opacity = q && f.a < q.b && f.b > q.a && f.c < q.d && f.d > q.c ? 0 : 1; } e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; } else this.foeAt = null;
    const a = this.e.foeat, s = g.playing && r ? r.at : null; if (a.hidden !== (s === null)) a.hidden = s === null; this.foeY = null; if (s === null) return; const apart = this.tall ? 26 : 15, y0 = railFrac(g.viewS) * this.H, y1 = railFrac(s) * this.H, y = Math.abs(y1 - y0) < apart ? y0 + apart * (s >= g.viewS ? 1 : -1) : y1, d = height(g.viewS) - height(s), t = `Them<i>${gap(Math.abs(d))} ${d >= 0 ? 'Ahead' : 'Behind'}</i>`; if (this.last.foe !== t) { this.last.foe = t; a.innerHTML = t; }
    this.foeY = y; a.style.top = `calc(${this.ruleTop ??= this.e.rule.getBoundingClientRect().top}px + ${y.toFixed(1)}px)`; a.style.setProperty('--dy', `${(y1 - y).toFixed(1)}px`);
  }
  #rule() { const r = this.e.rule; r.innerHTML = ''; const H = r.clientHeight || 500; this.H = H; r.append(svg('line', { x1: 0, x2: 0, y1: 0, y2: H }), this.fell = svg('line', { class: 'fell', x1: 0, x2: 0, y1: 0, y2: 0 })); const met = this.meta?.d.met ?? {}; for (const [s, n] of MARKS) { const y = railFrac(s) * H, q = DETECTORS.find((d) => d.s === s && s > S.GROUND), un = q && !met[q.kind]; r.append(svg('line', { x1: 0, x2: this.roomy ? 10 : 5, y1: y, y2: y }), svg('text', { x: this.roomy ? 20 : 9, y: y + (this.roomy ? 5.5 : 3.5), class: un ? 'un' : '' }, un ? '?' : q ? (this.tall ? q.label : `${q.label} ${n}`) : n)); } this.marks = [...r.querySelectorAll('text')].map((e) => ({ e, y: +e.getAttribute('y') - (this.roomy ? 5.5 : 3.5), off: false })); }
  /** Upright, the scale has a column of its own and its labels keep to it. */
  #shape() { const q = (m) => matchMedia(m).matches; this.tall = q('(orientation:portrait)'); this.short = q('(max-height:470px)'); this.tight = this.tall || this.short; this.roomy = q('(orientation:landscape) and (min-width:1100px) and (min-height:560px)'); this.gutter = this.tall ? 72 : this.roomy ? 200 : 104; }
  frame(g, dt) {
    this.#tick(dt); this.at = g.viewS; this.leadX = g.lead.pos.x; if (this.vr) { this.#speed(g, dt); return this.vr.hudFrame(g, dt); } this.medal.update(dt); this.#boxes(g, dt); this.#you(g); this.#gain(g, dt); this.#foe(g); this.#words(g, dt); this.#speed(g, dt); this.#tags(g); this.#ruler(g); if (!g.playing) return; const L = this.last, set = (k, v, f) => { if (L[k] !== v) { L[k] = v; f(v); } }, lead = g.pack.find((p) => p.m === g.lead), us = lead ? lead.clock.age : 0;
    set('us', us.toFixed(this.usD), (v) => { this.e.us.textContent = v; }); set('lab', (lead ? lead.clock.lab : 0).toFixed(this.tall && lead?.clock.lab >= 99.95 ? 0 : this.labD), (v) => { this.e.lab.textContent = v; }); set('cx', cx(us).toFixed(1), () => { this.dot.setAttribute('cx', cx(us)); this.dot.setAttribute('cy', cy(us)); this.past.setAttribute('d', curve(Math.min(us, CMAX))); });
    const s = g.viewS, alt = s < S.GROUND ? altitudeKm(s) : 0, d = depthM(s); set('alt', s < S.GROUND ? `${alt < 12 ? alt.toFixed(1) : Math.round(alt)} km` : `−${whole(d)} m`, (v) => { this.e.alt.textContent = v; });
    this.e.alt.style.top = `calc(${this.e.rule.getBoundingClientRect ? (this.ruleTop ??= this.e.rule.getBoundingClientRect().top) : 0}px + ${(railFrac(s) * this.H).toFixed(1)}px)`;
    // How far down your energy would take you, if nothing else happened.
    const far = g.fall.reach, fy = railFrac(far) * this.H, gap = fy - railFrac(s) * this.H; set('far', far > S.LZ ? '' : fy.toFixed(1), (v) => { this.e.reach.hidden = !v; this.e.reach.style.top = `calc(${this.ruleTop}px + ${v}px)`; }); set('fare', gev(g.fall.energy).replace(' ', '\u00a0'), (v) => { this.e.reach.lastChild.textContent = v; }); { const y = (railFrac(s) * this.H).toFixed(1); set('fell', y, (v) => this.fell.setAttribute('y2', v)); } const big = this.roomy ? 10 : 0, room = (this.tall ? 38 : 26) + big, shut = gap < room || (this.foeY != null && Math.abs(fy - this.foeY) < room + 6); set('faro', shut ? 0 : 1, (v) => { this.e.reach.style.transitionDuration = v ? '' : '0s'; this.e.reach.style.opacity = v; }); // it makes way at once, and comes back slowly
    for (const m of this.marks) { const off = Math.abs(m.y - railFrac(s) * this.H) < 21 + big * 2.2 || (far < S.LZ && !shut && Math.abs(m.y - fy) < (this.tall ? 28 : 22) + big * 0.8) || (this.foeY != null && Math.abs(m.y - this.foeY) < (this.tall ? 20 : 14) + big); if (m.off !== off) { m.off = off; m.e.style.opacity = off ? 0 : ''; } }
    
  }
  resized() { this.medal.fit(); this.#shape(); this.ruleTop = this.railX = this.speedD = undefined; if (!this.e.hud.hidden) this.#rule(); }
  /** You, in the very middle, with a little of where you are. Never the black bars. */
  #frame(g, w, h, shape) {
    const bar = g.post.u.bars.value * 0.5 * h, at = (dy) => { v3.copy(g.lead.pos); v3.y += dy; v3.project(g.cam); return [(v3.x * 0.5 + 0.5) * w, (0.5 - v3.y * 0.5) * h]; }, [, top] = at(0.62), [cx, cy] = at(0), x = clamp(cx, w * 0.2, w * 0.8), y = clamp(cy, h * 0.25, h * 0.75);
    const sw = Math.min(Math.abs(cy - top) * 2 * 3.1, 2 * Math.min(x, w - x), 2 * Math.min(y - bar, h - bar - y) * shape), sh = sw / shape; return { X: x - sw / 2, Y: y - sh / 2, sw, sh };
  }
  polaroid(src, caption, g) { if (g.aspect < 0.85) { delete this.t.fact; this.e.fact.innerHTML = ''; } const c = document.createElement('canvas'), W = 340, H = 300, x = c.getContext('2d'); c.width = W; c.height = H; const { X, Y, sw, sh } = this.#frame(g, src.width, src.height, W / H); x.drawImage(src, X, Y, sw, sh, 0, 0, W, H); const f = this.e.photo; f.innerHTML = ''; f.append(c, el('figcaption', '', caption)); f.hidden = true; void f.offsetWidth; f.hidden = false; this.#after('photo', 3.2, () => { f.hidden = true; }); return { c, caption }; }

  epilogue(omg, r) {
    const L = [[0.3, 3.7, omg ? 'You were the<br>Oh-My-God particle,' : 'They buried LZ this deep<br>to keep muons out,'], [4.5, 4.4, omg ? 'unless you weren’t<br>a muon after all,' : 'so maybe you weren’t<br>a muon after all,'], [10, 4.2, 'and you came in instead<br>on the dark matter wind,'], [16.8, 3.7, 'which blows through everything<br>at 220 km a second'], [23.2, 2.6, 'and has never been seen.'], [25.9, 3.4, 'A dark matter<br>particle?', 'big'], [32.8, 3.4, 'On 16 June 2023,<br>at 21:22:39,'], [36.9, 2.6, 'something in here<br>bumped into an atom,'], [39.8, 2.3, 'and the electrons it shook loose<br>drifted up'], [42.3, 2.7, 'to make one little flash'], [45.5, 3.4, 'that nobody has<br>been able to explain.']];
    L.forEach(([at, sec, t, c], i) => this.#after('ep' + i, at, () => { const e = this.e.epi; e.innerHTML = ''; const p = el('p', c || '', t); e.append(p); this.#after('epo', sec - 0.75, () => p.classList.add('out')); }));
  }
  /** How big all this is: a ruler, and nothing else. */
  #ruler(g) {
    const b = g.cosmos.bar, e = this.e.ruler; if (e.hidden === !!b) e.hidden = !b; if (!b) return; const u = b.px * g.cssH, [text, len] = ruler(b.km, Math.min(190, g.w * 0.36) / u); e.firstChild.style.width = `${(len * u).toFixed(1)}px`; if (this.ruleText !== text) { this.ruleText = text; e.lastChild.textContent = caps(text); }
  }
  /** What this fall was worth and to whom: one page for every paper. */
  #tally(L, bare) {
    const box = el('div', 'tally'), sum = L.reduce((a, q) => a + q.n, 0), top = Math.max(...L.map((q) => q.n), 1), w = Math.min(7, 184 / top); if (!bare) box.append(el('p', '', `<b>${caps(papers(sum))}</b>`));
    if (sum) { const dl = el('dl'); for (const q of L) { let h = ''; for (let i = 0; i < q.n; i++) h += `<path d="M${(i * w).toFixed(1)} 1h${(w * 0.68).toFixed(1)}v8h${(-w * 0.68).toFixed(1)}z"/>`; dl.append(el('dt', '', q.of > 1 && q.k !== 'multi' && q.k !== 'todo' ? `${q.of} ${q.label}s` : q.label), el('dd', '', `<svg width="${(q.n * w).toFixed(0)}" height="10" aria-hidden="true">${h}</svg>${q.n}`)); } box.append(dl); } return box;
  }
  /** If a better origin has opened, the end of a run says so and takes you there. */
  #upgrade(m) {
    const i = m.fresh; if (!m.open || !i) return []; const b = this.#btn('shop', `<b>You can upgrade</b><span>${m.view(i).name} has opened</span>`, 'upgrade'); return [b];
  }
  /** The numbers of a run: at its end, or later on top of another page. */
  receipt(r, later) {
    if (later) this.#open('receipt'); else { this.#clear(); this.#show('receipt'); } this.e.receipt.classList.toggle('later', !!later); this.e.receipt.classList.toggle('deep', !later && !!r.lz); const e = this.e.receipt, km = (s) => (s < S.GROUND ? `${altitudeKm(s).toFixed(1)} km Up` : `${whole(depthM(s))} m Down`); e.innerHTML = '';
    const left = el('div'), right = el('div');
    const run = r.run ?? r.trip, time = (us) => `${us < 10 ? micro(us) : whole(us)}<small>µs</small>`, score = el('dl', 'score'), put = (k, v) => { const d = el('div'); d.append(el('dt', '', k), el('dd', '', v)); score.append(d); };
    left.append(el('h2', '', later ? 'last run' : r.lz ? 'LZ' : r.met ?? (r.stop ? 'stopped' : 'gone'))); if (!r.stop && !r.lz && !r.met && unlucky(r.trip.us)) left.append(el('p', 'lede', 'Sometimes you’re just unlucky.'));
    put('your clock', time(run.us)); put('Earth’s clock', time(run.lab)); if (r.known) { put('papers', whole(r.tally.reduce((a, q) => a + q.n, 0))); score.lastChild.className = 'p'; } left.append(score);
    const dl = el('dl'), row = (k, v) => dl.append(el('dt', '', k), el('dd', '', v));
    row('depth', `${km(r.s)}${r.best ? ' <em>Best</em>' : ''}`); row('top speed', `${percent(beta(r.peak), betaDigits(r.peak))}%`); if (r.of) row('to-do', `${r.done} of ${r.of}${r.done === r.of ? ' <em>A++</em>' : ''}`); left.append(dl); if (r.known) left.append(this.#tally(r.tally, true));
    const up = later ? [] : this.#upgrade(this.meta); left.append(...up); const rw = el('p', 'row'); if (later) rw.append(this.#btn('back', 'back', 'go'), this.#btn('physics', 'physics', 'ln')); else rw.append(this.#btn('again', 'again', 'go'), ...(r.shop && !up.length ? [this.#btn('shop', 'origins', 'ln')] : []), this.#btn('physics', 'physics', 'ln'), this.#btn('home', 'title', 'ln')); left.append(rw);
    right.append(lifetimes(r.lives, r.log.map((q) => q.us), mean(r.lives), later ? 'Last Run' : undefined)); if (r.photos.length) { const p = el('div', 'pics'); r.photos.slice(-3).forEach((q) => { const f = el('figure'); f.append(q.c, el('figcaption', '', q.caption)); p.append(f); }); right.append(p); } e.append(left, right); e.scrollTop = 0;
  }
  #btn(a, t, c) { const b = el('button', c, t); b.dataset.act = a; return b; }
  shop(meta, back) {
    this.#show('shop'); const e = this.e.shop, d = meta.d, top = e.scrollTop; const fresh = !e.dataset.open; e.dataset.open = 1; e.innerHTML = ''; e.append(el('h2', '', 'origins'), el('p', 'sub', `You have ${papers(d.papers)}, and every detector that measures you will write more.`), el('p', 'pays', [['balloon', 'balloon'], ['hawc', 'HAWC'], ['cms', 'CMS'], ['icecube', 'IceCube'], ['lz', 'LZ']].map(([k, n]) => `<span>${k === 'balloon' || d.met[k] ? caps(n) : '?'} <b>${PAPERS[k]}</b></span>`).join('')), el('p', 'marks', [[S.GROUND, 'ground'], [S.CMS, 'cms'], [S.ICECUBE, 'icecube'], [S.LZ, 'lz']].map(([s, k]) => `<span style="left:${((s - 5600) / (S.LZ - 5600) * 100).toFixed(1)}%">${k === 'ground' ? 'Ground' : d.met[k] ? DETECTORS.find((q) => q.kind === k).label : '?'}</span>`).join(''))); const ol = el('ol');
    const nxt = meta.fresh || TIERS.findIndex((_, i) => !meta.has(i)); TIERS.forEach((_, i) => { const t = meta.view(i), li = el('li', [meta.has(i) ? 'own' : 'lock', i === d.tier ? 'eq' : '', i === nxt ? 'next' : ''].join(' ')); if (i === nxt) li.classList.remove('lock'); const b = this.#btn('tier', `<span class="m"></span><span class="n">${t.name}</span><span class="e">${meta.has(i) ? t.energy : `at ${papers(t.at)}`}</span>${this.#far(TIERS[i].muon)}`, ''); b.dataset.i = i; li.append(b); ol.append(li); });
    const r = el('p', 'row'); r.append(this.#btn('again', 'go', 'go'), this.#btn('home', 'back', 'ln')); e.append(ol, r); if (!fresh) { [...e.children].forEach((c) => { c.style.animation = 'none'; }); e.scrollTop = top; }
  }
  /** How deep an origin takes you as it comes, and how deep if you play well. */
  #far(e) { const x = (s) => ((Math.min(s, S.LZ) - 5600) / (S.LZ - 5600) * 100).toFixed(1), a = x(reach(e)), b = x(reach(e * 2)); return `<svg class="far" viewBox="0 0 100 9" preserveAspectRatio="none" aria-hidden="true"><line x1="0" x2="${a}" y1="5" y2="5"/><line class="may" x1="${a}" x2="${b}" y1="5" y2="5"/>${[S.GROUND, S.CMS, S.ICECUBE, S.LZ].map((s) => `<line class="tick" x1="${x(s)}" x2="${x(s)}" y1="2" y2="8"/>`).join('')}</svg>`; }
  /** One badge for each thing explained, lit once you've earned it, and how
   *  far a muon gets. */
  physics(g) {
    this.#open('physics'); const e = this.e.physics, d = g.meta.d, all = { ...LESSONS, ...ENCOUNTERS, ...EXPERIMENTS }, found = (k) => (LESSONS[k] ? COURSE.indexOf(k) < d.lesson : ENCOUNTERS[k] ? d.hits[k] === 2 : !!d.met[k]), left = el('div'), right = el('div'), ul = el('ul'), r = el('p', 'row'); e.innerHTML = '';
    for (const k in all) { if (all[k].plain) continue; const y = found(k), b = this.#btn('detector', '', ''), li = el('li'); b.dataset.k = k; b.disabled = !y; b.append(badge(k, y), el('span', '', y ? caps(all[k].name) : '?')); if (!y) b.setAttribute('aria-label', 'not found yet'); li.append(b); ul.append(li); }
    r.append(this.#btn('back', 'back', 'go'), this.#btn('wrong', 'physics disclaimer', 'ln')); left.append(el('h2', '', 'physics'), ul); right.append(heat(d.last, innerWidth < 760), r); e.append(left, right); e.scrollTop = 0;
  }
  /** What isn't true. */
  wrong() { this.#open('exp'); const e = this.e.exp, left = el('div'), ul = el('ul', 'wrong'), r = el('p', 'row'); e.classList.remove('award', 'awarded'); e.classList.add('lesson'); e.innerHTML = ''; WRONG.forEach((t) => ul.append(el('li', '', t))); r.append(this.#btn('back', 'back', 'go')); left.append(el('h2', '', 'physics disclaimer'), ul, r); e.append(left); }
  /** A detector: what it is for, what it saw of you, what it has found. */
  explain(kind, g, end, won) {
    const lab = EXPERIMENTS[kind], x = lab ?? LESSONS[kind] ?? ENCOUNTERS[kind], life = g.life(), e = this.e.exp, left = el('div'), r = el('p', 'row'); e.classList.toggle('lesson', !lab); const say = (t) => (typeof t === 'function' ? t(life) : t);
    if (end) { this.ending = [kind, g, end, won]; this.#clear(); this.#show('exp'); } else this.#open('exp'); e.innerHTML = ''; e.classList.remove('award', 'awarded');
    const slot = el('div', 'medal'); if (!x.plain) left.append(slot); left.append(el('h2', '', x.name), ...(x.where ? [el('p', 'sub', caps(x.where))] : []), ...x.text.map((t) => el('p', '', say(t)))); if (x.paper) { const p = el('p', 'cite'), a = el('a', '', caps(x.paper[0])); a.href = x.paper[1]; a.target = '_blank'; a.rel = 'noopener'; p.append(a); left.append(p); } if (won && kind !== 'lz') left.append(el('p', 'inv', 'Now that you know about it, you’ll fly straight through next time.'));
    if (end) r.append(this.#btn('again', 'again', 'go'), this.#btn('run', 'this run', 'ln'), this.#btn('physics', 'physics', 'ln'), this.#btn('home', 'title', 'ln')); else r.append(this.#btn('back', 'back', 'go')); if (end && g.meta.known) left.append(this.#tally(g.tally)); if (end) left.append(...this.#upgrade(g.meta)); left.append(r); const side = el('div', 'side'); side.append(drawing(kind, life)); if (kind === 'lz') side.append(drawing('wind', life)); if (end && kind !== 'lz' && g.meta.d.lives.length) side.append(lifetimes(g.meta.d.lives, g.log.map((q) => q.us), mean(g.meta.d.lives))); e.append(left, side); e.scrollTop = 0;
    // Whatever you just earned gets its moment before the page does.
    if (x.plain) return; const won_ = end && g.earned.length ? [...g.earned.filter((k) => k !== kind), kind] : null; if (end) g.earned = []; if (won_) e.classList.add('award');
    if (!this.medal.set(slot, kind, won_, (what, k, i) => this.#award(e, g, what, k, i), g.dir.calm)) { slot.replaceWith(badge(kind)); e.classList.remove('award'); }
  }
  #award(e, g, what, k, i) {
    e.querySelector('.won')?.remove(); if (what === 'show') { const all = { ...LESSONS, ...ENCOUNTERS, ...EXPERIMENTS }, p = el('p', `won${i ? ' next' : ''}`, caps(all[k].name)); p.setAttribute('role', 'status'); e.append(p); g.sfx('badge', { i }); }
    else if (what === 'fly') { e.classList.replace('award', 'awarded'); } else g.sfx('pinned');
  }
  /** Every page of a race. The code is the only thing on it that shouts. */
  race(r) {
    if (r.phase === 'run') return; const e = this.e.race, end = r.phase === 'result'; if (end && e.hidden) { this.#clear(); this.#show('race'); } else if (e.hidden) this.#open('race');
    const left = el('div'), row = el('p', 'row'), P = (t, c) => left.append(el('p', c || '', c ? caps(t) : t)), H = (t, c) => left.append(el('h2', c || '', t)); e.className = `scr ${r.phase}`; e.innerHTML = '';
    if (r.phase === 'menu') { H('race'); P('You and a friend fall through the same sky, and whoever gets deeper wins.'); const f = el('form', '', '<input id="code" type="text" maxlength="4" placeholder="Their Code" aria-label="Their Code" autocapitalize="characters" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="go"><button class="ln">Join</button>'); left.append(f); if (r.note) left.append(el('p', 'note', r.note)); row.append(this.#btn('host', 'host', 'go'), this.#btn('home', 'back', 'ln')); }
    else if (r.phase === 'host') { P('your code', 'sub'); H(r.code, 'code'); P('waiting for them', 'wait'); left.append(el('p', 'note', 'Send it to them, then come back here and wait.')); row.append(this.#btn('invite', 'send a link', 'ln'), this.#btn('home', 'back', 'ln')); }
    else if (r.phase === 'joining') { H(r.code, 'code'); P('looking for them', 'wait'); if (r.note) left.append(el('p', 'note', r.note)); row.append(this.#btn('home', 'back', 'ln')); }
    else if (r.phase === 'ready') { H('you’re both here'); P('You’ll have the same sky and the same lifetimes, so whoever gets deeper played it better.'); if (r.me) P('waiting for them', 'wait'); else { if (r.them) P('they’re ready', 'note'); row.append(this.#btn('again', 'go', 'go')); } row.append(this.#btn('home', 'leave', 'ln')); }
    else {
      const w = r.result, a = r.state, b = r.rival, where = (q) => (q.e === 2 ? `LZ in ${q.t.toFixed(1)} s` : q.s < S.GROUND ? `${altitudeKm(q.s).toFixed(1)} km Up` : `${whole(depthM(q.s))} m Down`); H(r.gone ? 'they left' : w === null ? (a.e === 2 ? 'LZ' : 'gone') : w > 0 ? 'you won' : w < 0 ? 'they won' : 'a tie');
      const dl = el('dl'); dl.append(el('dt', 'y', 'you'), el('dd', '', where(a)), el('dt', 't', 'them'), el('dd', '', where(b))); dl.lastChild.id = 'live'; left.append(dl); if (w === null) P('they’re still falling', 'wait'); else if (r.shut && !r.gone) P('they left', 'note'); else if (r.me) P('waiting for them', 'wait'); else if (r.them) P('they want another go', 'note');
      if (!r.shut && w !== null && !r.me) row.append(this.#btn('again', 'again', 'go')); row.append(this.#btn('home', w === null ? 'leave' : 'title', 'ln')); this.where = where; e.append(left); left.append(row); if (w !== null) e.append(falls(r.path.concat([[a.t, a.s]]), b.path, innerWidth < 760)); return;
    }
    left.append(row); e.append(left);
  }
  raceLive(r) { if (r.result !== null || !this.where) return; const t = this.where(r.rival), q = $('#live'); if (q && q.textContent !== t) q.textContent = t; }
  nope() { const i = $('#code'); i.classList.remove('no'); void i.offsetWidth; i.classList.add('no'); i.focus(); }
  settings(d) { this.confirm(false); this.opts(d); this.#open('settings'); }
  confirm(on) { const a = this.e.ask; a.innerHTML = ''; if (!on) return void a.append(this.#btn('reset', 'start from scratch', 'ln')); a.append(el('span', '', 'Erase your papers, origins, detectors and log?'), this.#btn('erase', 'erase', 'ln warn'), this.#btn('keep', 'keep', 'ln')); }
  deny(i) { const li = this.e.shop.querySelectorAll('li')[i]; if (li) { li.classList.remove('no'); void li.offsetWidth; li.classList.add('no'); } }
  shopClosed() { delete this.e.shop.dataset.open; }
  pause(on, g) { this.stack = []; for (const k of ['physics', 'exp', 'settings', 'receipt']) this.e[k].hidden = true; $('#b-last2').hidden = !g.meta.d.last; this.e.pause.hidden = !on; $('#pause h2').textContent = g.duel ? 'Still Falling' : 'Paused'; $('#ui').classList.toggle('held', on); if (!on) return; const G = g.fall.gamma; $('#gam').innerHTML = `<b>Gamma ${G < 100 ? G.toFixed(1) : whole(G)}</b><br>To someone on Earth your clock is running ${times(G)} slow, and to you their planet is ${times(G)} flatter.`; const l = this.e.list; l.innerHTML = ''; g.tasks.list.forEach((t) => { const n = g.tasks.got[t.id] || 0; l.append(el('li', g.tasks.done.has(t.id) ? 'done' : '', `${caps(t.text)}${n && n < t.n ? ` <em>${n} So Far</em>` : ''} <em>+${t.pays}</em>`)); }); this.opts(g.meta.d); }
  opts(d) { $('#b-mute').textContent = d.muted ? 'Sound Off' : 'Sound On'; $('#b-calm').textContent = d.calm ? 'Motion: Calm' : 'Motion: Full'; $('#b-room').textContent = d.room ? 'Passthrough On' : 'Passthrough Off'; for (const k of ['music', 'sound']) { const r = $('#v-' + k); r.value = d[k] * 100; r.style.setProperty('--v', `${d[k] * 100}%`); } }
}
