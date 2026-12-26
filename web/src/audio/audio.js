// The orchestra and the desk. The music moves on only when you earn it: every
// thud starts the next four bars and brings in another player. Miss, and the
// same four bars come round again. Effects are tuned to the music, layered, and never identical twice.
import { clamp, lerp } from '../core/math.js';
import { hz, render, toRate } from './instruments.js';
import { BAR, FALL, FIGURE, HOME, HOMETUNE, RANK, STEP, TUNE, degree } from './song.js';

const TRIM = { music: 0.27, sound: 0.44 }; // headroom, so loud things can be loud
const HISS = { rise: 0.3, fall: 0.4, wings: 0.6 }; // breath and air, well under the notes
const R = Math.random, vary = (k) => 1 + (R() - 0.5) * k;
export class Audio {
  constructor() { this.ctx = null; this.muted = false; this.vol = { music: 0.8, sound: 0.8 }; this.bank = {}; this.jobs = render(this.bank); this.st = { speed: 0, under: 0, mode: 'fall', layer: 0, chain: 0, worry: 0, still: 1 }; }
  /** Render instruments in the gaps between frames, before anyone presses play. */
  prepare() { const go = () => { const t = performance.now(); try { while (performance.now() - t < (this.early ? 14 : 7)) if (this.jobs.next().done) { if (this.early) this.build(this.early); return; } } catch { return; } setTimeout(go, this.early ? 0 : 9); }; if (typeof AudioBuffer !== 'undefined') setTimeout(go, 300); }
  start() {
    if (this.ctx || this.early) return this.resume(); const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    // Play alongside your podcast, don't stop it. Has to be said before the first sound.
    try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch { /* not every browser lets a page ask */ }
    const c = new C({ latencyHint: 'interactive' }); if (this.bank.done) this.build(c); else this.early = c; this.resume(); // pressed play first? the band walks on when it's ready
  }
  build(c) {
    while (!this.jobs.next().done); this.ctx = c; this.early = null; const B = this.bank;
    const G = (v, ...to) => { const g = c.createGain(); g.gain.value = v; to.forEach((n) => g.connect(n)); return g; }, F = (type, f, q = 0.7, gain = 0) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.gain.value = gain; return b; };
    // Desk: glue, warmth, ceiling.
    const lim = c.createDynamicsCompressor(); Object.entries({ threshold: -4, knee: 2, ratio: 20, attack: 0.002, release: 0.12 }).forEach(([k, v]) => { lim[k].value = v; }); this.master = G(this.muted ? 0 : 1, c.destination); lim.connect(this.master);
    const sat = c.createWaveShaper(), n = 2049, cv = new Float32Array(n); for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; cv[i] = Math.tanh(x * 1.35) / Math.tanh(1.35); } sat.curve = cv; sat.oversample = '2x'; sat.connect(lim);
    const glue = c.createDynamicsCompressor(); Object.entries({ threshold: -20, knee: 14, ratio: 2.2, attack: 0.018, release: 0.26 }).forEach(([k, v]) => { glue[k].value = v; }); const airy = F('highshelf', 6000, 0.7, 4), low = F('highpass', 28); glue.connect(low).connect(airy).connect(sat); const mix = G(1.15, glue);
    // One room for everything, so it all happens in the same place.
    this.mv = G(this.vol.music * TRIM.music, mix); this.sv = G(this.vol.sound * TRIM.sound, mix); const room = c.createConvolver(); room.normalize = false; room.buffer = toRate(B.room, c.sampleRate); this.roomLp = F('lowpass', 7000); room.connect(F('highpass', 170)).connect(this.roomLp).connect(G(0.42, mix)); this.mSend = G(this.vol.music * TRIM.music, room); this.sSend = G(this.vol.sound * TRIM.sound, room);
    this.rise = G(1, this.mv); this.duckG = G(1, this.rise); this.lp = F('lowpass', 14000, 0.5); this.lp.connect(this.duckG);
    const bus = (v, wet, echo = 0) => { const g = G(v, this.lp); if (wet) g.connect(G(wet, this.mSend)); if (echo) g.connect(G(echo, this.echo)); return g; };
    const dl = c.createDelay(2), dr = c.createDelay(2), fb = G(0.36), dlp = F('lowpass', 2600), pl = c.createStereoPanner(), pr = c.createStereoPanner(); dl.delayTime.value = STEP * 3; dr.delayTime.value = STEP * 3; pl.pan.value = -0.7; pr.pan.value = 0.7; this.echo = G(1, dl); dl.connect(pl); dl.connect(dr); dr.connect(pr); dr.connect(dlp).connect(fb).connect(dl); const eo = G(0.5, this.lp, this.mSend); pl.connect(eo); pr.connect(eo);
    this.b = { pad: bus(0.62, 0.35), harp: bus(0.5, 0.35, 0.35), keys: bus(0.95, 0.42, 0.12), lead: bus(0.6, 0.5, 0.10), glass: bus(0.34, 0.6, 0.4), bass: bus(0.72, 0), drums: bus(0, 0.10), heart: bus(0.8, 0.05) };
    this.fx = G(1, this.sv); this.fx.connect(G(0.30, this.sSend)); this.dry = G(1, this.sv); this.wet = G(0.8, this.sv); this.wet.connect(G(0.85, this.sSend));
    // Wind and ride: the same air through two mouths.
    const air = (f, q, to) => { const s = c.createBufferSource(); s.buffer = B.air; s.loop = true; const b = F('bandpass', f, q), g = G(0, to); s.connect(b).connect(g); s.start(); return { b, g }; }; this.w1 = air(260, 0.5, this.fx); this.w2 = air(1500, 0.9, this.fx);
    this.hum = G(0, this.wet); const hf = (this.humF = F('lowpass', 700, 2)); hf.connect(this.hum); this.humO = [50, 57, 62, 69].map((m, i) => { const o = c.createOscillator(), p = c.createStereoPanner(); o.type = i % 2 ? 'triangle' : 'sawtooth'; o.frequency.value = hz(m); o.detune.value = i * 4 - 6; p.pan.value = (i - 1.5) * 0.5; o.connect(G(0.3, p)); p.connect(hf); o.start(); return o; });
    this.next = c.currentTime + 0.1; this.i = 0; this.sec = 0; this.lift = 0; this.hold = null;
  }
  /** Where we are in the beat, in sixteenths, or null with no clock running. */
  phase() { const c = this.ctx; return !c || c.state !== 'running' || this.st.mode !== 'fall' ? null : this.i - (this.next - c.currentTime) / STEP; }
  /** Top of the piece, one player. */
  rewind() { this.sec = this.lift = this.i = 0; }
  /** A thud: this instant is the downbeat of the next four bars. */
  advance(lift) {
    this.lift = lift; this.sec = ((this.sec || 0) + 1) % 4; this.i = 0; const c = this.ctx; if (!c) return; const now = c.currentTime + 0.004; if (this.next < now + 0.06) this.next = Math.max(this.next, now - 0.03);
    const ch = FALL[this.sec * 4], k = 0.3 + 0.03 * Math.min(lift, 8); this.key('piano', ch[0], now, { v: k + 0.12, bus: this.b.keys }); ch.slice(1).forEach((m, j) => this.key('piano', m, now + 0.006 * j, { v: k, bus: this.b.keys, pan: (j - 1.5) * 0.25 })); this.schedule(c.currentTime + 0.02);
  }
  resume() { const c = this.ctx ?? this.early; if (c && c.state !== 'running') c.resume?.()?.catch?.(() => {}); }
  suspend() { (this.ctx ?? this.early)?.suspend?.()?.catch?.(() => {}); }
  #to(p, v, k = 0.12) { p.setTargetAtTime(v, this.ctx.currentTime, k); }
  mute(v) { this.muted = v; if (this.ctx) this.#to(this.master.gain, v ? 0 : 1, 0.05); }
  volume(music, sound) { this.vol = { music, sound }; if (!this.ctx) return; for (const g of [this.mv, this.mSend]) this.#to(g.gain, music * TRIM.music, 0.04); for (const g of [this.sv, this.sSend]) this.#to(g.gain, sound * TRIM.sound, 0.04); }
  mode(m) { if (this.st.mode === m) return; this.st.mode = m; this.i = 0; if (this.ctx) { this.next = Math.max(this.ctx.currentTime + 0.08, this.next); if (m === 'fall') this.#to(this.b.drums.gain, 0); } }
  /** The music steps back for a moment, so a hit has room. */
  duck(to, t, back) { const g = this.duckG.gain; g.cancelScheduledValues(t); g.setTargetAtTime(to, t, 0.012); g.setTargetAtTime(1, t + 0.09, back); }

  // ------------------------------------------------------------ playing ----
  #out(bus, pan) { if (!pan) return bus; const p = this.ctx.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); p.connect(bus); return p; }
  hit(name, t, { v = 0.5, rate = 1, bus = this.fx, pan = 0, lp = 0, hp = 0, d = 0 } = {}) { this.#play(this.bank[name], t, { v: v * (HISS[name] ?? 1), rate, bus, pan, lp, hp, d }); }
  #play(buf, t, { v, rate = 1, bus, pan = 0, lp = 0, hp = 0, d = 0, rel = 0.12 }) {
    const c = this.ctx, s = c.createBufferSource(), g = c.createGain(); s.buffer = buf; s.playbackRate.value = rate; g.gain.setValueAtTime(v, t); if (d) { g.gain.setValueAtTime(v, t + d); g.gain.setTargetAtTime(0, t + d, rel); } let n = s;
    for (const [type, f] of [['lowpass', lp], ['highpass', hp]]) if (f) { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; n = n.connect(b); } n.connect(g).connect(this.#out(bus, pan)); s.start(t); if (d) s.stop(t + d + rel * 6);
  }
  /** A key on one of the pitched instruments. Softer is also darker. */
  key(inst, m, t, { v = 0.5, bus = this.fx, pan = 0, d = 0, rel = 0.2 } = {}) { let best = this.bank[inst][0]; for (const k of this.bank[inst]) if (Math.abs(k[0] - m) < Math.abs(best[0] - m)) best = k; this.#play(best[1], t, { v, rate: 2 ** ((m - best[0]) / 12), bus, pan, d, rel, lp: inst === 'glass' ? 0 : 900 + 9000 * v * v + hz(m) * 1.5 }); }
  osc(f, t, { type = 'sine', v = 0.2, a = 0.006, d = 0.4, to = 0, bus = this.fx, pan = 0, lp = 0 } = {}) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setTargetAtTime(0, t + a, d / 3.2); let n = o; if (lp) { const b = c.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = lp; n = n.connect(b); } n.connect(g).connect(this.#out(bus, pan)); o.start(t); o.stop(t + a + d * 2);
  }
  /** Strings: three players a note, none of them quite together. */
  strings(ch, t, len, v, bright) {
    const c = this.ctx, lfo = [4.3, 5.2, 4.8].map((f) => { const l = c.createOscillator(), g = c.createGain(); l.frequency.value = f + R() * 0.5; g.gain.value = 3.5; l.connect(g); l.start(t); l.stop(t + len * 1.32); return g; }); ch.forEach((m, i) => { const f = c.createBiquadFilter(), g = c.createGain(); f.type = 'lowpass'; f.Q.value = 0.4; f.frequency.setValueAtTime(bright * 0.55, t); f.frequency.linearRampToValueAtTime(bright, t + len * 0.55); f.frequency.linearRampToValueAtTime(bright * 0.6, t + len * 1.2); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + len * 0.32); g.gain.setValueAtTime(v, t + len * 0.8); g.gain.linearRampToValueAtTime(0, t + len * 1.3); f.connect(g).connect(this.b.pad);
      for (let k = -1; k <= 1; k++) { const o = c.createOscillator(), p = c.createStereoPanner(), lg = lfo[k + 1]; o.type = 'sawtooth'; o.frequency.value = hz(m); o.detune.value = k * 7 + (R() - 0.5) * 4; lg.connect(o.detune); p.pan.value = clamp(k * 0.75 + (i - 1.5) * 0.12, -1, 1); o.connect(p).connect(f); o.start(t); o.stop(t + len * 1.32); } });
  }
  /** A single bowed line that leans into its notes. */
  bow(m, t, len, v) {
    const c = this.ctx, f = c.createBiquadFilter(), g = c.createGain(), l = c.createOscillator(), lg = c.createGain(), F = hz(m); f.type = 'lowpass'; f.Q.value = 0.8; f.frequency.setValueAtTime(F * 2, t); f.frequency.linearRampToValueAtTime(F * 4.5 + 500, t + len * 0.4); f.frequency.linearRampToValueAtTime(F * 2.2, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + Math.min(0.22, len * 0.4)); g.gain.setTargetAtTime(0, t + len * 0.86, 0.13); l.frequency.value = 5.1; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(9, t + Math.min(0.9, len)); l.connect(lg);
    for (const [k, q] of [[-4, -0.25], [5, 0.25]]) { const o = c.createOscillator(), p = c.createStereoPanner(); o.type = 'sawtooth'; o.frequency.setValueAtTime(F * 0.985, t); o.frequency.exponentialRampToValueAtTime(F, t + 0.07); o.detune.value = k; lg.connect(o.detune); p.pan.value = q; o.connect(p).connect(f); o.start(t); o.stop(t + len + 0.9); } f.connect(g).connect(this.b.lead); l.start(t); l.stop(t + len + 0.9);
  }

  // -------------------------------------------------------------- score ----
  /** Called every frame. */
  update({ speed = 0, under = 0, ride = 0, quiet = 0, worry = 0, layer = 0, chain = 0, still = 0, drag = 0, cue = null }) {
    const c = this.ctx; if (!c) return; const s = this.st; Object.assign(s, { under, worry, layer, chain, still }); s.speed = lerp(s.speed, speed, 0.03); const z = this.#to.bind(this), home = s.mode === 'home';
    z(this.lp.frequency, home ? 12000 : lerp(lerp(15000, 3800, under), 650, Math.max(quiet, drag * 0.75)), 0.09); z(this.roomLp.frequency, lerp(7500, 3000, under)); if (!home) z(this.b.drums.gain, still || !this.lift ? 0 : clamp(0.35 + this.lift * 0.08, 0, 0.95) * (1 - quiet), 0.05);
    z(this.w1.g.gain, (0.015 + 0.11 * s.speed) * (1 - 0.8 * quiet) * (still ? 0.3 : 1)); z(this.w1.b.frequency, lerp(220, 700, s.speed) * (1 - 0.45 * under)); z(this.w2.g.gain, 0.035 * s.speed * s.speed * (1 - 0.8 * under) * (1 - quiet)); z(this.w2.b.frequency, 1200 + 2400 * s.speed); z(this.hum.gain, ride * 0.16, 0.09); z(this.humF.frequency, 420 + 1900 * ride, 0.25);
    if (this.next < c.currentTime - 0.4) this.next = c.currentTime + 0.06; // the tab was asleep
    z(this.rise.gain, home || still ? 1 : 0.5 + 0.0625 * Math.min(this.lift, 8), 0.02);
    // Close to a thud the band waits for it, so the downbeat is yours or nobody's.
    this.schedule(Math.min(c.currentTime + 0.24, cue === null ? Infinity : c.currentTime + cue - STEP * 0.4));
  }
  schedule(until) { while (this.next < until) { this.st.mode === 'home' ? this.#home(this.i, this.next) : this.#sixteenth(this.i, this.next); this.i++; this.next += this.st.mode === 'home' ? STEP * 1.22 : STEP; } }
  #sixteenth(i, t0) {
    const s = this.st, q = i % 16, bar = this.sec * 4 + (Math.floor(i / 16) % 4), ch = FALL[bar], beat = q / 4, t = t0 + R() * 0.007 + (q % 2 ? 0.012 : 0), up = s.still ? 0 : Math.min(this.lift, 8), deep = !s.still && s.layer >= 5, L = deep ? 5 : Math.min(4, up >> 1), I = up / 8, B = this.b, second = up > 5; if (s.still && i % 64 === 63) { this.sec = (this.sec + 1) % 4; this.i = -1; } // idling, it plays itself
    if (q === 0) {
      this.strings(deep ? ch.slice(1, 4).map((m) => m - 12) : ch.slice(1), t0, BAR, deep ? 0.055 : (s.still ? 0.026 : 0.014 + 0.004 * Math.min(up, 8)) * (1 + 0.6 * I), [1500, 1700, 2000, 2700, 2700, 900][L] * (1 + 0.5 * I)); this.osc(hz(ch[0]), t0, { v: 0.32, a: 0.05, d: 2.6, bus: B.bass }); this.osc(hz(ch[0] + 12), t0, { type: 'triangle', v: 0.09, a: 0.03, d: 1.8, bus: B.bass, lp: 420 });
      if (L < 2 || deep) this.key('glass', degree(5 + ((bar * 3) % 5)), t0 + STEP * 6, { v: 0.35, bus: B.glass, pan: R() - 0.5 });
    }
    // Rhythm section: one more part for every thud.
    if (!s.still) {
      if ((q === 6 || q === 10) && I > 0.12) this.osc(hz(ch[0] + (q === 10 ? 12 : 0)), t, { type: 'triangle', v: 0.17, d: 0.42, bus: B.bass, lp: 520 });
      const dr = (n, v, o = {}) => this.hit(n, t, { v: v * vary(0.25), bus: B.drums, rate: vary(0.04), ...o }); if (q === 0 || q === 10 || (I > 0.45 && q === 8) || (I > 0.75 && q % 4 === 0)) dr(deep ? 'tom' : 'kick', q === 0 ? 0.62 : 0.46); if ((q === 4 || q === 12) && (L >= 2 || I > 0.3)) dr(deep ? 'rim' : 'brush', deep ? 0.22 : 0.36); if (I > 0.12 && !deep) dr('shaker', (q % 4 === 2 ? 0.17 : 0.075) * (0.5 + I), { pan: 0.3 }); if (I > 0.55 && [3, 7, 14].includes(q)) dr('rim', 0.09, { pan: -0.35 });
      if (s.worry > 0.3 && (q === 0 || q === 3)) this.hit('heart', t0, { v: s.worry * (q ? 0.42 : 0.62), bus: B.heart });
    }
    // Harp: the sky coming at you.
    const notes = [...ch.slice(1), ...ch.slice(1).map((m) => m + 12)], dens = s.still ? 3 : deep ? 3 + I * 5 : 2 + Math.min(L, 3) * 1.4 + I * 10; if (RANK[q] < dens) { const m = notes[FIGURE[(q + (second ? 5 : 0)) % 16]]; this.key('harp', m + (deep ? 0 : 0), t, { v: (s.still ? 1 : 0.7 + 0.3 * I) * (0.36 + (q % 4 === 0 ? 0.14 : 0) + 0.12 * I) * vary(0.3), bus: B.harp, pan: Math.sin(i * 1.7) * 0.55 }); if (s.chain >= 6 && q % 2 === 0) this.key('glass', m + 12, t, { v: 0.12 + 0.01 * Math.min(s.chain, 24), bus: B.glass, pan: -Math.sin(i * 1.7) * 0.6 }); }
    // The tune, passed between players as you come down.
    for (const [b, m, len] of TUNE[bar]) if (Math.abs(b - beat) < 0.01) { const lenS = len * STEP * 4, B2 = bar >= 8; if (s.still || L <= 2 || !B2) this.key('piano', m, t, { v: (deep ? 0.34 : 0.5) * vary(0.16), bus: B.keys, pan: (m - 70) * 0.018 }); if (L >= 2 && !deep && B2) this.bow(m, t0, lenS, 0.085); if (deep) this.bow(m - 24, t0, lenS, 0.12); if (L >= 1 && !B2 && b === 0) this.key('piano', m - 12, t + 0.01, { v: 0.26, bus: B.keys, pan: -0.2 }); }
  }
  #home(i, t0) {
    const q = i % 16, bar = Math.floor(i / 16) % 8, ch = HOME[bar], beat = q / 4, t = t0 + R() * 0.018, B = this.b, len = BAR * 1.22, on = i >= 128; if (q === 0) { this.strings(ch.slice(1), t0, len, on ? 0.052 : 0.034, on ? 2600 : 1500); this.osc(hz(ch[0] + 12), t0, { v: 0.26, a: 0.12, d: 3, bus: B.bass }); this.key('piano', ch[0] + 12, t, { v: 0.42, bus: B.keys, pan: -0.25 }); }
    if (q % 4 === 2 || (on && q % 2 === 0)) this.key('piano', ch[1 + ((q >> 1) % 4)], t, { v: 0.24 * vary(0.3), bus: B.keys, pan: -0.15 }); if (on && q % 4 === 3) this.key('harp', ch[1 + (q % 4)] + 12, t, { v: 0.3, bus: B.harp, pan: Math.sin(i) * 0.6 });
    for (const [b, m, l] of HOMETUNE[bar]) if (Math.abs(b - beat) < 0.01) { this.key('piano', m - 12, t, { v: 0.62 * vary(0.12), bus: B.keys, pan: 0.12 }); if (on) this.bow(m - 12, t0, l * STEP * 4.9, 0.07); }
  }

  // ------------------------------------------------------------ effects ----
  play(n, o = {}) {
    const c = this.ctx; if (!c || this.muted) return; const t = c.currentTime + 0.004, pan = o.pan || 0, i = clamp(o.i || 0, 0, 14), W = this.wet, r = () => vary(0.08);
    const chime = (ds, v, gap, inst = 'glass', root = 74) => ds.forEach((k, j) => this.key(inst, degree(k, root), t + j * gap, { v: v * (1 - j * 0.05), bus: W, pan: pan + Math.sin(j * 2.1) * 0.35 }));
    switch (n) {
      case 'ion': { const k = o.k || 0; this.key('glass', degree(i, 74), t, { v: 0.15 + 0.1 * k, bus: W, pan }); this.key('harp', degree(i, 62), t, { v: 0.2 + 0.22 * k, bus: this.fx, pan }); break; } // a run-up grows as it climbs
      case 'note': this.key('piano', degree(i, 62), t, { v: 0.52, bus: W, pan }); this.key('glass', degree(i + 2, 74), t + 0.035, { v: 0.2, bus: W, pan: -pan }); this.hit('rise', t, { v: 0.16, rate: 1.5 * r(), pan }); break;
      case 'thump': this.hit('kick', t, { v: 0.6, rate: 0.9 * r() }); this.hit('impact', t, { v: 0.2, rate: 1.35, d: 0.25, lp: 1800 }); break;
      case 'zap': this.hit('spark', t, { v: 0.42, rate: r() * 1.05, pan, hp: 250 }); this.osc(1900, t, { type: 'triangle', v: 0.09, d: 0.13, to: 260, pan }); break;
      case 'miss': this.hit('spark', t, { v: 0.11, rate: 1.7, d: 0.05, hp: 900 }); break;
      // Slower: down, dark, heavy. The music chokes with you.
      case 'hazard': this.hit('impact', t, { v: 0.72, rate: 1.05 * r() }); this.hit('metal', t, { v: 0.34, rate: 0.8 * r(), lp: 3600, bus: W }); this.hit('fall', t + 0.02, { v: 0.42, rate: 0.9 }); this.osc(196, t, { type: 'sawtooth', v: 0.10, d: 0.5, to: 73, lp: 900, bus: W }); this.duck(0.22, t, 0.42); break;
      case 'grind': this.hit('stone', t, { v: 0.30 * r(), rate: 0.75 * vary(0.3), d: 0.1, lp: 2200, pan: (R() - 0.5) * 0.6 }); this.osc(58 * vary(0.1), t, { type: 'sawtooth', v: 0.09, d: 0.15, lp: 320 }); this.duck(0.55, t, 0.2); break;
      case 'smash': this.hit('impact', t, { v: 0.55, rate: 1.3 }); this.hit('metal', t, { v: 0.36, rate: 1.35 * r(), bus: W }); this.hit('stone', t, { v: 0.4, rate: 1.1 }); this.hit('rise', t, { v: 0.3, rate: 1.3 }); this.duck(0.6, t, 0.15); break;
      case 'graze': this.hit('rise', t, { v: 0.4, rate: 1.8 * r(), pan }); chime([4, 6], 0.24, 0.07, 'glass', 74); break;
      case 'glitch': for (let k = 0; k < 7; k++) this.osc(hz(degree(Math.floor(R() * 9), 74)), t + k * 0.03, { type: 'square', v: 0.028, a: 0.001, d: 0.022, lp: 5200, pan: (R() - 0.5) * 1.4, bus: W }); break;
      case 'decay': this.hit('impact', t, { v: 0.4, rate: 0.8 }); chime([9, 7, 5, 4, 2, 0], 0.34, 0.11); this.key('piano', 50, t, { v: 0.5, bus: W }); this.hit('fall', t, { v: 0.35, rate: 0.62, bus: W }); this.duck(0.3, t, 0.9); break;
      case 'pop': this.key('glass', degree(3, 74), t, { v: 0.22, bus: W, pan }); this.key('glass', degree(1, 74), t + 0.09, { v: 0.16, bus: W, pan }); break;
      case 'handoff': [0, 2, 4].forEach((k, j) => this.key('piano', degree(k, 62), t + 0.13 * j + 0.16, { v: 0.4, bus: W, pan: (j - 1) * 0.3 })); break;
      case 'sibling': chime([0, 2, 3, 5], 0.26, 0.075); this.key('piano', 62, t, { v: 0.36, bus: W, pan }); break;
      case 'detect': this.duck(0.18, t, 1.1); this.hit('impact', t, { v: 0.6, rate: 0.72, bus: W }); [38, 50, 57, 62, 66, 69, 74].forEach((m, j) => this.key('piano', m, t + j * 0.022, { v: 0.5 - j * 0.02, bus: W, pan: (j - 3) * 0.14 })); [78, 81, 86, 90, 93].forEach((m, j) => this.key('glass', m, t + 0.22 + j * 0.11, { v: 0.2, bus: W, pan: Math.sin(j * 2) * 0.6 })); break;
      case 'counted': [50, 57, 62, 66, 69].forEach((m, j) => this.key('piano', m, t + 1.3 + j * 0.11, { v: 0.42, bus: W, pan: (j - 2) * 0.2 })); this.strings([50, 57, 62, 66], t + 0.9, 4.2, 0.05, 2000); break;
      case 'collide': this.duck(0.3, t, 0.8); this.hit('impact', t, { v: 0.95, rate: 0.85 }); this.hit('stone', t, { v: 0.4, rate: 1.4, bus: W }); this.hit('metal', t, { v: 0.22, rate: 1.7, bus: W }); break;
      case 'streak': this.hit('rise', t, { v: 0.5, rate: 0.82 }); break;
      case 'star': this.hit('fall', t, { v: 0.3, rate: 0.7, hp: 700, bus: W }); chime([9, 7, 6, 4, 2], 0.13, 0.12, 'glass', 86); break;
      case 'squeal': this.osc(780, t, { type: 'sawtooth', v: 0.045, a: 0.03, d: 0.8, to: 300, lp: 2600, pan }); for (let k = 0; k < 11; k++) this.hit('shaker', t + k * 0.066, { v: 0.35 - k * 0.025, rate: 0.7 - k * 0.02, pan: Math.sin(k) * 0.5 }); break;
      case 'birds': this.hit('wings', t, { v: 0.6, rate: r() }); for (let k = 0; k < 6; k++) { const f = 2300 + R() * 1300; this.osc(f, t + 0.04 + R() * 0.5, { v: 0.022, a: 0.012, d: 0.09, to: f * (1.12 + R() * 0.2), pan: R() * 1.6 - 0.8, bus: W }); } break;
      case 'thunder': this.hit('thunder', t, { v: 0.95, rate: r(), bus: W }); this.hit('spark', t, { v: 0.4, rate: 0.7 }); this.duck(0.45, t, 0.5); break;
      case 'strata': this.hit('tom', t, { v: 0.28, rate: 0.66 * r() }); this.hit('stone', t, { v: 0.12, rate: 0.7, lp: 1400, d: 0.12 }); break;
      case 'ride': this.key('harp', degree(i, 74), t, { v: 0.24 * vary(0.3), bus: W, pan }); break;
      case 'launch': this.hit('rise', t, { v: 0.5, rate: 1.12 }); [0, 2, 4, 5].forEach((k, j) => this.key('harp', degree(k, 62), t + j * 0.045, { v: 0.34, bus: W, pan: (j - 1.5) * 0.3 })); break;
      case 'task': this.key('glass', 81, t, { v: 0.24, bus: W, pan: 0.4 }); this.key('glass', 86, t + 0.1, { v: 0.24, bus: W, pan: 0.4 }); break;
      case 'snap': this.hit('shutter', t, { v: 0.4 }); break;
      case 'ui': this.key('harp', 74, t, { v: 0.24, bus: this.fx, d: 0.12 }); this.hit('rim', t, { v: 0.08, rate: 1.3 }); break;
      case 'buy': [0, 2, 4, 5, 7].forEach((k, j) => { this.key('harp', degree(k, 62), t + j * 0.06, { v: 0.4, bus: W, pan: (j - 2) * 0.25 }); this.key('glass', degree(k, 74), t + j * 0.06 + 0.02, { v: 0.16, bus: W }); }); this.key('piano', 50, t, { v: 0.45, bus: W }); break;
      case 'deny': this.key('piano', 53, t, { v: 0.36, d: 0.1 }); this.key('piano', 52, t + 0.12, { v: 0.36, d: 0.16 }); break;
      case 'splash': this.duck(0.35, t, 0.5); this.hit('impact', t, { v: 0.85, rate: 0.75 }); this.hit('stone', t, { v: 0.6, rate: 0.8, bus: W }); break;
    }
  }
}
