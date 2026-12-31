// The orchestra and the desk. The music moves on only when you earn it: every
// thud starts the next four bars and brings in another player. Miss, and the
// same four bars come round again. Effects are tuned to the music, layered, and never identical twice.
import { clamp, lerp } from '../core/math.js';
import { hz, render, single, toRate } from './instruments.js';
import { BAR, FIGURE, HOME, HOMETUNE, RANK, SONG, STEP, degree } from './song.js';

import { ALL, GAIN, LEAD, LENGTH, Tape } from './tape.js';

const OUT = 0.35; // the last word on how loud all of it is, whatever the sliders say
const TRIM = { music: 0.27, sound: 0.44 }; // headroom, so loud things can be loud
const HISS = { rise: 0.3, fall: 0.4, wings: 0.6 }; // breath and air, well under the notes
const DULL = [1100, 1700, 2600, 4000, 6500, 11000]; // how bright a note can be
const LAST = { piano: 2.9, harp: 1.5, glass: 1.7 }; // after this you can't hear it any more
const R = Math.random, vary = (k) => 1 + (R() - 0.5) * k;
export class Audio {
  constructor({ light = false } = {}) { this.light = light; this.max = light ? 44 : 90; this.thin = this.live = 0; this.ctx = null; this.muted = false; this.vol = { music: 0.4, sound: 0.4 }; this.bank = {}; this.jobs = render(this.bank); this.sec = this.lift = 0; this.ch = SONG[0][1][0]; this.mel = 69; this.st = { speed: 0, under: 0, mode: 'fall', layer: 0, chain: 0, worry: 0, still: 1 }; }
  /** Render instruments in the gaps between frames, before anyone presses play. */
  prepare() { const go = () => { const t = performance.now(); try { while (performance.now() - t < (this.early ? 14 : 7)) if (this.jobs.next().done) { if (this.early) this.build(this.early); return; } } catch { return; } setTimeout(go, this.early ? 0 : 9); }; if (typeof AudioBuffer !== 'undefined') setTimeout(go, 300); }
  start() {
    if (this.ctx || this.early) return this.resume(); const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    // Play alongside your podcast, don't stop it. Has to be said before the first sound.
    try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch { /* not every browser lets a page ask */ }
    const c = this.#open(C); if (this.bank.done) this.build(c); else this.early = c; this.resume(); // pressed play first? the band walks on when it's ready
  }
  // A headset's processor is busy with two pictures: give it longer to answer.
  #open(C = window.AudioContext || window.webkitAudioContext) { return new C({ latencyHint: this.light ? 0.08 : 'interactive' }); }
  /** Is the sound keeping up? If it lags, the band thins out; if it has died, or
   *  turned to nonsense that would never clear, it starts again where it was. */
  #pulse(c) {
    const now = performance.now(), w = (this.watch ??= { at: now, t: c.currentTime, dead: 0 }), ms = now - w.at; if (ms < 1000) return; if (ms < 2500 && !this.asleep && c.state === 'running') { const L = (this.slip ??= { at: now, t: c.currentTime, n: 0, ms: 0 }); if (++L.n >= 6) { const lost = (now - L.at) - (c.currentTime - L.t) * 1000; if (lost > 250) { this.late = (this.late ?? 0) + lost; this.thin = Math.min(3, this.thin + 1); } this.slip = null; } } else this.slip = null; const ran = (c.currentTime - w.t) * 1000 / ms; w.at = now; w.t = c.currentTime; if (ms > 2500 || this.asleep) { w.dead = 0; return; } // we were away, not the sound
    if (c.state !== 'running') this.resume(); this.ear.getFloatTimeDomainData(this.heard ??= new Float32Array(this.ear.fftSize)); const bad = !this.heard.every(Number.isFinite); w.dead = ran < 0.05 ? w.dead + 1 : 0;
    if ((bad || w.dead >= 3) && now - (this.born ?? -1e9) > 8000) { this.born = now; const old = this.ctx; this.ctx = null; try { this.build(this.#open()); this.resume(); } catch { this.ctx = old; return; } old.close?.()?.catch?.(() => {}); return; }
  }
  /** What the sound is doing, for whoever is asked to read it out. */
  report() { const c = this.ctx; if (!c) return ''; const p = c.playbackStats ?? c.playoutStats, u = p?.underrunEvents ?? p?.fallbackFramesEvents; return `sound: ${c.state === 'running' ? '' : c.state + ', '}${this.tape?.now ? 'tape' : 'live'}, ${Math.round(((c.baseLatency || 0) + (c.outputLatency || 0)) * 1000)} ms, ${c.sampleRate / 1000} kHz, ${Math.round(this.late ?? 0)} ms lost${u === undefined ? '' : `, ${u} gaps`}`; }
  /** Record one tape: play it once through with its tails, then lay the tails
   *  back over the start, so that it goes round without a seam. */
  async record(key, sr = 48000) {
    const len = LENGTH(key), c = new OfflineAudioContext(2, Math.ceil((len + 7) * sr), sr), s = this.st; this.baking = true; this.vol = { music: 1, sound: 0 }; this.max = Infinity; this.build(c); this.lp.frequency.value = 20000; this.next = 0; this.i = 0; s.mode = key === 'home' ? 'home' : 'fall'; s.still = key === 'idle' ? 1 : 0; s.layer = key[0] === 'd' ? 5 : 0; s.chain = s.worry = 0; this.lift = this.sec = 0; if (/^[fd]\d/.test(key)) { this.lift = +key.slice(1); this.sec = this.lift % SONG.length; } this.b.drums.gain.value = s.still || !this.lift ? 0 : clamp(0.35 + this.lift * 0.08, 0, 0.95); this.schedule(len - 0.01);
    const b = await c.startRendering(), n = Math.round(len * sr), L = Math.round(LEAD * sr); return [0, 1].map((ch) => { const d = b.getChannelData(ch), o = new Float32Array(L + n + L); for (let i = n; i < d.length; i++) d[i - n] += d[i]; for (let i = 0; i < o.length; i++) o[i] = d[(i - L + n) % n]; return o; });
  }
  static get tapes() { return ALL; }
  build(c) {
    while (!this.jobs.next().done); const B = this.bank; this.ctx = c; this.early = null; if (this.light && !B.single) { B.single = true; for (const k of ['harp', 'glass']) for (const q of B[k]) q[1] = single(q[1]); } this.lanes = new Map(); this.set = new Map(); this.watch = null; this.live = 0; this.hushed = false; 
    const G = (v, ...to) => { const g = c.createGain(); g.gain.value = v; to.forEach((n) => g.connect(n)); return g; }, F = (type, f, q = 0.7, gain = 0) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.gain.value = gain; return b; };
    // Desk: glue, warmth, ceiling.
    const lim = c.createDynamicsCompressor(); Object.entries({ threshold: -4, knee: 2, ratio: 20, attack: 0.002, release: 0.12 }).forEach(([k, v]) => { lim[k].value = v; }); this.master = G(this.muted ? 0 : OUT, c.destination); lim.connect(this.master); this.ear = c.createAnalyser(); this.ear.fftSize = 256; lim.connect(this.ear);
    const sat = c.createWaveShaper(), n = 2049, cv = new Float32Array(n); for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; cv[i] = Math.tanh(x * 1.35) / Math.tanh(1.35); } sat.curve = cv; sat.oversample = this.light ? 'none' : '2x'; sat.connect(lim);
    const glue = c.createDynamicsCompressor(); Object.entries({ threshold: -20, knee: 14, ratio: 2.2, attack: 0.018, release: 0.26 }).forEach(([k, v]) => { glue[k].value = v; }); const airy = F('highshelf', 6000, 0.7, 4), low = F('highpass', this.light ? 62 : 28); /* small speakers only rattle down there */ glue.connect(low).connect(airy).connect(sat); // Rock. Everything goes through it, 24 dB an octave; in the air it is wide open.
    this.rock = [F('lowpass', 20000, -5.3), F('lowpass', 20000, 2.3)]; this.rock[0].connect(this.rock[1]); this.loud = G(1, glue); this.rock[1].connect(this.loud); const mix = this.baking ? G(GAIN, c.destination) : G(1.15, this.rock[0]);
    // One room for everything, so it all happens in the same place.
    this.mv = G(this.vol.music * TRIM.music, mix); this.sv = G(this.vol.sound * TRIM.sound, mix); let room; if (this.light) { // A room without long sums to finish on time: smear the sound, then let eight echoes feed each other.
      room = G(1); const out = G(0.36); let v = room; for (const d of [0.0053, 0.0089, 0.0131]) { const a = G(1), l = c.createDelay(0.05), y = G(1); l.delayTime.value = d; v.connect(a); a.connect(l); l.connect(G(0.6, a)); a.connect(G(-0.6, y)); l.connect(y); v = y; }
      // They drift a hair, each at its own pace, or they ring like a struck pipe.
      const N = 8, all = G(-2 / N), sway = [0.85, 1.13, 1.55].map((f) => { const w = c.createOscillator(); w.frequency.value = f; w.start(); return w; });
      for (let k = 0; k < N; k++) { const d = 0.031 * (0.074 / 0.031) ** (k / (N - 1)) * (1 + 0.013 * Math.sin(k * 7.3)), l = c.createDelay(0.1), f = F('lowpass', 3600, -3.01), g = G(10 ** (-3 * d / 1.5)), p = c.createStereoPanner(); l.delayTime.value = d; sway[k % 3].connect(G(k % 2 ? 0.0014 : -0.0014, l.delayTime)); p.pan.value = (k % 2 ? 1 : -1) * (0.9 - k * 0.07); v.connect(G(k % 3 ? 1 : -1, l)); l.connect(f).connect(g); g.connect(l); g.connect(all); all.connect(l); f.connect(p).connect(out); } this.roomOut = out; } else { room = c.createConvolver(); room.normalize = false; room.buffer = toRate(B.room, c.sampleRate); } this.roomLp = F('lowpass', 7000); (this.roomOut ?? room).connect(F('highpass', 170)).connect(this.roomLp).connect(G(0.42, mix)); this.mSend = G(this.vol.music * TRIM.music, room); this.sSend = G(this.vol.sound * TRIM.sound, room);
    this.rise = G(1, this.mv); this.duckG = G(1, this.rise); this.lp = F('lowpass', 14000, 0.5); this.lp.connect(this.duckG);
    const bus = (v, wet, echo = 0) => { const g = G(v, this.lp); if (wet) g.connect(G(wet, this.mSend)); if (echo) g.connect(G(echo, this.echo)); return g; };
    const dl = c.createDelay(2), dr = c.createDelay(2), fb = G(0.36), dlp = F('lowpass', 2600), pl = c.createStereoPanner(), pr = c.createStereoPanner(); dl.delayTime.value = STEP * 3; dr.delayTime.value = STEP * 3; pl.pan.value = -0.7; pr.pan.value = 0.7; this.echo = G(1, dl); dl.connect(pl); dl.connect(dr); dr.connect(pr); dr.connect(dlp).connect(fb).connect(dl); const eo = G(0.5, this.lp, this.mSend); pl.connect(eo); pr.connect(eo);
    this.b = { pad: bus(0.62, 0.35), harp: bus(0.5, 0.35, 0.35), keys: bus(0.95, 0.42, 0.12), lead: bus(0.6, 0.5, 0.10), glass: bus(0.34, 0.6, 0.4), bass: bus(0.72, 0), drums: bus(0, 0.10), heart: bus(0.8, 0.05) };
    this.fx = G(1, this.sv); this.fx.connect(G(0.30, this.sSend)); this.dry = G(1, this.sv); this.wet = G(0.8, this.sv); this.wet.connect(G(0.85, this.sSend));
    // Wind and ride: the same air through two mouths.
    const air = (f, q, to) => { const s = c.createBufferSource(); s.buffer = B.air; s.loop = true; const b = F('bandpass', f, q), g = G(0, to); s.connect(b).connect(g); s.start(); return { b, g }; }; this.w1 = air(260, 0.5, this.fx); this.w2 = air(1500, 0.9, this.fx);
    this.hum = G(0); this.humOn = false; const hf = (this.humF = F('lowpass', 700, 2)); hf.connect(this.hum); this.humO = [50, 57, 62, 69].map((m, i) => { const o = c.createOscillator(), p = c.createStereoPanner(); o.type = i % 2 ? 'triangle' : 'sawtooth'; o.frequency.value = hz(m); o.detune.value = i * 4 - 6; p.pan.value = (i - 1.5) * 0.5; o.connect(G(0.3, p)); p.connect(hf); o.start(); return o; });
    this.next = c.currentTime + 0.1; this.i = 0; this.#tune(); if (this.light && !this.baking) { const g = G(1 / (GAIN * TRIM.music), this.lp); if (this.tape) this.tape.move(c, g); else this.tape = new Tape(c, g); this.tape.cut(c.currentTime + 0.1); }
  }
  /** Where we are in the beat, in sixteenths, or null with no clock running. */
  phase() { const c = this.ctx; return !c || c.state !== 'running' || this.st.mode !== 'fall' ? null : this.tape?.now ? this.tape.at() / STEP : this.i - (this.next - c.currentTime) / STEP; }
  /** Top of the piece, one player. */
  rewind() { this.sec = this.lift = this.i = 0; this.ch = SONG[0][1][0]; this.mel = 69; this.#tune(); if (this.ctx) this.tape?.cut(this.ctx.currentTime + 0.03); }
  /** The nth note of the scale the band is in now, so nothing you do is out of key. */
  #deg(i, root) { return degree(i, root, SONG[this.st.mode === 'home' ? 0 : this.sec][0]); }
  #tune() { if (this.humO) [this.ch[0] + 12, this.ch[1], this.ch[2], this.ch[3] + 12].forEach((m, i) => this.#to(this.humO[i].frequency, hz(m), 0.05)); }
  /** Where a line wants to land: the closest note of the chord, sooner up than down. */
  #land(from) { let best = from, cost = 99; for (let d = -5; d <= 7; d++) if (d && this.ch.some((m) => (m - from - d) % 12 === 0)) { const c = d > 0 ? d : 1.5 - d; if (c < cost) { cost = c; best = from + d; } } return best > 88 ? best - 12 : best; }
  /** A thud: this instant is the downbeat of the next four bars. */
  advance(lift) {
    this.lift = lift; this.sec = (this.sec + 1) % SONG.length; this.ch = SONG[this.sec][1][0]; this.i = 0; const c = this.ctx; if (!c) return; const now = c.currentTime + 0.004; if (this.next < now + 0.06) this.next = Math.max(this.next, now - 0.03);
    this.#tune(); const top = (this.mel = this.#land(this.mel)); this.key('piano', top, now, { v: 0.6, bus: this.wet }); this.key('glass', top + 12, now + 0.02, { v: 0.26, bus: this.wet }); const ch = this.ch, k = 0.3 + 0.03 * Math.min(lift, 8); this.key('piano', ch[0], now, { v: k + 0.12, bus: this.b.keys }); ch.slice(1).forEach((m, j) => this.key('piano', m, now + 0.006 * j, { v: k, bus: this.b.keys, pan: (j - 1.5) * 0.25 })); this.tape?.cut(now); this.schedule(c.currentTime + 0.02);
  }
  /** A thud that isn't on the 1: the same weight on the chord we're in. */
  stab() { const c = this.ctx; if (!c) return; const now = c.currentTime + 0.004, p = this.phase(), ch = p === null ? this.ch : SONG[this.sec][1][Math.floor(p / 16) & 3] ?? this.ch; this.key('piano', ch[0], now, { v: 0.4, bus: this.b.keys }); ch.slice(1).forEach((m, j) => this.key('piano', m, now + 0.006 * j, { v: 0.32, bus: this.b.keys, pan: (j - 1.5) * 0.25 })); this.key('glass', ch[4] + 12, now, { v: 0.2, bus: this.wet }); }
  resume() { this.asleep = false; const c = this.ctx ?? this.early; if (c && c.state !== 'running') c.resume?.()?.catch?.(() => {}); }
  suspend() { this.asleep = true; (this.ctx ?? this.early)?.suspend?.()?.catch?.(() => {}); }
  /** Turn a knob only if it has somewhere new to go: a moving knob makes its
   *  part of the desk work several times harder. */
  #turn(p, v, k) { const was = this.set.get(p); if (was !== undefined && Math.abs(v - was) <= 0.012 * Math.abs(was) + 1e-4) return; this.set.set(p, v); this.#to(p, v, k); }
  #to(p, v, k = 0.12) { p.setTargetAtTime(v, this.ctx.currentTime, k); }
  mute(v) { this.muted = v; if (this.ctx) this.#to(this.master.gain, v ? 0 : OUT, 0.05); }
  volume(music, sound) { this.vol = { music, sound }; if (!this.ctx) return; for (const g of [this.mv, this.mSend]) this.#to(g.gain, music * TRIM.music, 0.04); for (const g of [this.sv, this.sSend]) this.#to(g.gain, sound * TRIM.sound, 0.04); }
  /** Nothing but the room. For the dark at the end. */
  hush(on) { if (!!this.hushed === on || !this.ctx) return; this.hushed = on; for (const g of [this.mv, this.mSend]) this.#to(g.gain, on ? 0 : this.vol.music * TRIM.music, on ? 0.35 : 0.2); }
  mode(m) { if (this.st.mode === m) return; this.st.mode = m; this.i = 0; if (this.ctx) { this.next = Math.max(this.ctx.currentTime + 0.08, this.next); this.tape?.cut(this.next); if (m === 'fall') this.#turn(this.b.drums.gain, 0); } }
  /** The music steps back for a moment, so a hit has room. */
  duck(to, t, back) { const g = this.duckG.gain; g.cancelScheduledValues(t); g.setTargetAtTime(to, t, 0.012); g.setTargetAtTime(1, t + 0.09, back); }

  // ------------------------------------------------------------ playing ----
  /** Notes that are about as bright and about as far over share one filter and
   *  one place in the room, instead of each bringing its own. */
  #lane(bus, pan = 0, lp = 0) {
    const n = Math.round(clamp(pan, -1, 1) * 3), b = lp && lp < 14000 ? DULL.reduce((a, f, i) => (Math.abs(Math.log(f / lp)) < Math.abs(Math.log(DULL[a] / lp)) ? i : a), 0) : -1; if (!n && b < 0) return bus;
    let L = this.lanes.get(bus); if (!L) this.lanes.set(bus, L = new Map()); const id = n * 10 + b; let q = L.get(id); if (q) return q; const c = this.ctx; q = bus;
    if (n) { const p = c.createStereoPanner(); p.pan.value = n / 3; p.connect(bus); q = p; } if (b >= 0) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = DULL[b]; f.connect(q); q = f; } L.set(id, q); return q;
  }
  /** Unplug it the moment it's done, rather than whenever someone sweeps up. */
  #once(src, ...rest) { this.live++; const c = this.ctx; src.onended = () => { if (c === this.ctx) this.live--; src.disconnect(); for (const n of rest) n.disconnect(); }; }
  hit(name, t, { v = 0.5, rate = 1, bus = this.fx, pan = 0, lp = 0, hp = 0, d = 0, rel } = {}) { this.#play(this.bank[name], t, { v: v * (HISS[name] ?? 1), rate, bus, pan, lp, hp, d, rel }); }
  #play(buf, t, { v, rate = 1, bus, pan = 0, lp = 0, hp = 0, d = 0, rel = 0.12 }) {
    if (this.live > this.max && v < 0.3) return; const c = this.ctx, s = c.createBufferSource(), g = c.createGain(), out = this.#lane(bus, pan, lp); s.buffer = buf; s.playbackRate.value = rate; g.gain.setValueAtTime(v, t); if (d) { g.gain.setValueAtTime(v, t + d); g.gain.setTargetAtTime(0, t + d, rel); }
    if (hp) { const b = c.createBiquadFilter(); b.type = 'highpass'; b.frequency.value = hp; s.connect(b).connect(g); this.#once(s, b, g); } else { s.connect(g); this.#once(s, g); } g.connect(out); s.start(t); if (d) s.stop(t + d + rel * 6);
  }
  /** A key on one of the pitched instruments. Softer is also darker. */
  #near(inst, m) { let best = this.bank[inst][0]; for (const k of this.bank[inst]) if (Math.abs(k[0] - m) < Math.abs(best[0] - m)) best = k; return best; }
  key(inst, m, t, { v = 0.5, bus = this.fx, pan = 0, d = 0, rel = 0.2 } = {}) { const best = this.#near(inst, m); if (!d) { d = LAST[inst] * (0.6 + 0.8 * Math.min(v, 0.5)); rel = 0.14; } this.#play(best[1], t, { v, rate: 2 ** ((m - best[0]) / 12), bus, pan, d, rel, lp: inst === 'glass' ? 0 : 900 + 9000 * v * v + hz(m) * 1.5 }); }
  osc(f, t, { type = 'sine', v = 0.2, a = 0.006, d = 0.4, to = 0, bus = this.fx, pan = 0, lp = 0 } = {}) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setTargetAtTime(0, t + a, d / 3.2); o.connect(g).connect(this.#lane(bus, pan, lp)); this.#once(o, g); o.start(t); o.stop(t + a + d * 2);
  }
  /** Strings: three players a note, none of them quite together. */
  strings(ch, t, len, v, bright) {
    const c = this.ctx, f = c.createBiquadFilter(), g = c.createGain(), end = t + len * 1.32; f.type = 'lowpass'; f.Q.value = 0.4; f.frequency.setValueAtTime(bright * 0.55, t); f.frequency.linearRampToValueAtTime(bright, t + len * 0.55); f.frequency.linearRampToValueAtTime(bright * 0.6, t + len * 1.2); try { f.frequency.automationRate = 'k-rate'; } catch { /* finer, then */ } g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + len * 0.32); g.gain.setValueAtTime(v, t + len * 0.8); g.gain.linearRampToValueAtTime(0, t + len * 1.3); f.connect(g).connect(this.b.pad);
    ch.forEach((m, i) => { const s = c.createBufferSource(), b = this.#near('pad', m); s.buffer = b[1]; s.loop = true; s.playbackRate.value = 2 ** ((m - b[0] + (R() - 0.5) * 0.04) / 12); s.connect(f); s.start(t, R() * 2.5); s.stop(end); this.#once(s, ...(i ? [] : [f, g])); });
  }
  /** A single bowed line that leans into its notes. */
  bow(m, t, len, v) {
    const c = this.ctx, f = c.createBiquadFilter(), g = c.createGain(), F = hz(m), s = c.createBufferSource(), b = this.#near('solo', m); f.type = 'lowpass'; f.Q.value = 0.8; f.frequency.setValueAtTime(F * 2, t); f.frequency.linearRampToValueAtTime(F * 4.5 + 500, t + len * 0.4); f.frequency.linearRampToValueAtTime(F * 2.2, t + len); try { f.frequency.automationRate = 'k-rate'; } catch { /* finer, then */ } g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + Math.min(0.22, len * 0.4)); g.gain.setTargetAtTime(0, t + len * 0.86, 0.13);
    s.buffer = b[1]; s.playbackRate.value = 2 ** ((m - b[0]) / 12); s.connect(f).connect(g).connect(this.b.lead); this.#once(s, f, g); s.start(t); s.stop(t + len + 0.7);
  }

  // -------------------------------------------------------------- score ----
  /** Called every frame. */
  update({ speed = 0, under = 0, ride = 0, quiet = 0, worry = 0, layer = 0, chain = 0, still = 0, drag = 0, cue = null }) {
    if (this.ctx) this.#pulse(this.ctx); const c = this.ctx; if (!c) return; const s = this.st; Object.assign(s, { under, worry, layer, chain, still }); s.speed = lerp(s.speed, speed, 0.03); const z = this.#turn.bind(this), home = s.mode === 'home';
    z(this.lp.frequency, home ? 12000 : lerp(15000, 650, Math.max(quiet, drag * 0.75)), 0.09); z(this.roomLp.frequency, 7500); const u = home ? under * 0.6 : still ? 0 : under; for (const f of this.rock) z(f.frequency, 20000 * (620 / 20000) ** u, 0.14); z(this.loud.gain, 1 + 0.12 * u, 0.14); // buried: the top goes, the weight stays
    if (!home) z(this.b.drums.gain, still || !this.lift ? 0 : clamp(0.35 + this.lift * 0.08, 0, 0.95) * (1 - quiet), 0.05);
    z(this.w1.g.gain, (0.015 + 0.11 * s.speed) * (1 - 0.8 * quiet) * (still ? 0.3 : 1)); z(this.w1.b.frequency, lerp(220, 700, s.speed) * (1 - 0.45 * under)); z(this.w2.g.gain, 0.035 * s.speed * s.speed * (1 - 0.8 * under) * (1 - quiet)); z(this.w2.b.frequency, 1200 + 2400 * s.speed); if (ride && !this.humOn) { this.humOn = true; this.hum.connect(this.wet); } this.humT = ride ? 90 : (this.humT ?? 0) - 1; if (this.humOn && this.humT < 0) { this.humOn = false; this.hum.disconnect(); } z(this.hum.gain, ride * 0.16, 0.09); z(this.humF.frequency, 420 + 1900 * ride, 0.25);
    if (this.next < c.currentTime - 0.4) this.next = c.currentTime + 0.06; // the tab was asleep
    z(this.rise.gain, home || still ? 1 : 0.5 + 0.0625 * Math.min(this.lift, 8), 0.02);
    // Close to a thud the band waits for it, so the downbeat is yours or nobody's.
    this.schedule(Math.min(c.currentTime + 0.24, cue === null ? Infinity : c.currentTime + cue - STEP * 0.4));
  }
  schedule(until) {
    const T = this.tape; if (T && T.failed < 4) { // on tape: only the chord has to be followed, so that what you hit is in key
      T.roll(this.st, this.lift); if (!T.now) return; const p = Math.max(0, T.at()), home = this.st.mode === 'home', bar = Math.floor(p / (home ? BAR * 1.22 : BAR)); if (this.st.still && !home) this.sec = Math.floor(bar / 4) % 4; const sec = /^[fd]/.test(T.now.key) ? +T.now.key.slice(1) % SONG.length : this.sec, ch = T.now.key === 'home' ? HOME[bar % 8] : SONG[sec][1][bar % 4]; if (ch !== this.ch) { this.ch = ch; this.#tune(); } if (this.st.worry > 0.3 && !home) for (const k = Math.floor(p / STEP); (this.beatN ?? -1) !== k; this.beatN = k) if (k % 16 === 0 || k % 16 === 3) this.hit('heart', this.ctx.currentTime + 0.01, { v: this.st.worry * (k % 16 ? 0.42 : 0.62), bus: this.b.heart }); return;
    }
    while (this.next < until) { this.st.mode === 'home' ? this.#home(this.i, this.next) : this.#sixteenth(this.i, this.next); this.i++; this.next += this.st.mode === 'home' ? STEP * 1.22 : STEP; }
  }
  #sixteenth(i, t0) {
    const s = this.st, q = i % 16, bar = Math.floor(i / 16) % 4, [, CH, TUNE] = SONG[this.sec], ch = CH[bar], beat = q / 4, t = t0 + R() * 0.007 + (q % 2 ? 0.012 : 0), up = s.still ? 0 : Math.min(this.lift, [99, 11, 8, 5][this.thin]), deep = !s.still && s.layer >= 5, L = deep ? 5 : Math.min(4, up >> 1), I = Math.min(up, 8) / 8, B = this.b, second = (this.sec + bar) % 2; if (s.still && i % 64 === 63) { this.sec = (this.sec + 1) % 4; this.i = -1; } // idling, it plays itself
    if (q === 0) {
      this.ch = ch; if (up >= 14) this.strings(ch.slice(2).map((m) => m + 12), t0, BAR, 0.012, 3600);
      this.strings(deep ? ch.slice(1, 4).map((m) => m - 12) : ch.slice(1), t0, BAR, deep ? 0.055 : (s.still ? 0.026 : 0.014 + 0.004 * Math.min(up, 8)) * (1 + 0.6 * I), [1500, 1700, 2000, 2700, 2700, 900][L] * (1 + 0.5 * I)); this.osc(hz(ch[0]), t0, { v: 0.32, a: 0.05, d: 2.6, bus: B.bass }); this.osc(hz(ch[0] + 12), t0, { type: 'triangle', v: 0.09, a: 0.03, d: 1.8, bus: B.bass, lp: 420 });
      if (L < 2 || deep) this.key('glass', this.#deg(5 + ((bar * 3 + this.sec) % 5), 62), t0 + STEP * 6, { v: 0.35, bus: B.glass, pan: R() - 0.5 });
    }
    // Rhythm section: one more part for every thud.
    if (!s.still) {
      if ((q === 6 || q === 10) && I > 0.12) this.osc(hz(ch[0] + (q === 10 ? 12 : 0)), t, { type: 'triangle', v: 0.17, d: 0.42, bus: B.bass, lp: 520 });
      const dr = (n, v, o = {}) => this.hit(n, t, { v: v * vary(0.25), bus: B.drums, rate: vary(0.04), ...o }); if (q === 0 || q === 10 || (I > 0.45 && q === 8) || (I > 0.75 && q % 4 === 0)) dr(deep ? 'tom' : 'kick', q === 0 ? 0.62 : 0.46); if ((q === 4 || q === 12) && (L >= 2 || I > 0.3)) dr(deep ? 'rim' : 'brush', deep ? 0.22 : 0.36); if (I > 0.12 && !deep) dr('shaker', (q % 4 === 2 ? 0.17 : 0.075) * (0.5 + I), { pan: 0.3 }); if (I > 0.55 && [3, 7, 14].includes(q)) dr('rim', 0.09, { pan: -0.35 });
      if (s.worry > 0.3 && (q === 0 || q === 3)) this.hit('heart', t0, { v: s.worry * (q ? 0.42 : 0.62), bus: B.heart });
    }
    // Harp: the sky coming at you.
    const notes = [...ch.slice(1), ...ch.slice(1).map((m) => m + 12)], dens = s.still ? 3 : deep ? 3 + I * 5 : 2 + Math.min(L, 3) * 1.4 + I * 10; if (RANK[q] < dens) { const m = notes[FIGURE[(q + (second ? 5 : 0)) % 16]]; this.key('harp', m + (deep ? 0 : 0), t, { v: (s.still ? 1 : 0.7 + 0.3 * I) * (0.36 + (q % 4 === 0 ? 0.14 : 0) + 0.12 * I) * vary(0.3), bus: B.harp, pan: Math.sin(i * 1.7) * 0.55 }); if (s.chain >= 6 && up < 15 && q % 2 === 0) this.key('glass', m + 12, t, { v: 0.12 + 0.01 * Math.min(s.chain, 24), bus: B.glass, pan: -Math.sin(i * 1.7) * 0.6 }); }
    // Then the piece keeps filling in: another idea for every thud past the eighth.
    if (up >= 9 && q % 8 === 0) this.bow(ch[1 + ((bar * 2 + q / 8 + this.sec) % 4)] - 12, t0, STEP * 7.6, 0.05); // a cello, moving inside the chord
    if (up >= 10 && (q === 4 || q === 8 || q === 12 || q === 14)) this.osc(hz(q === 8 ? ch[0] + 12 : ch[{ 4: 2, 12: 3, 14: 1 }[q]] - 12), t, { type: 'triangle', v: 0.13, d: 0.36, bus: B.bass, lp: 620 }); // the bass walks
    if (up >= 11 && i % 3 === 0) this.hit('tom', t, { v: (q ? 0.09 : 0.14) * vary(0.3), rate: i % 2 ? 1.75 : 1.5, bus: B.drums, pan: i % 2 ? 0.45 : -0.45 }); // three against four
    if (up >= 12 && RANK[(q + 13) % 16] < 9) this.key('harp', notes[FIGURE[(q + 13) % 16]] + 12, t, { v: 0.17 * vary(0.3), bus: B.harp, pan: -Math.sin(i * 1.7) * 0.7 }); // the harp answers itself
    if (up >= 15 && i % 5 < 3) this.key('glass', this.#deg([0, 2, 4, 3, 5, 7, 6][i % 7] + (bar % 2), 74), t, { v: 0.10 * vary(0.3), bus: B.glass, pan: Math.sin(i * 0.9) * 0.7 }); // fives over sevens
    if (up >= 16 && !deep) { if (q === 7 || q === 15) this.hit('kick', t, { v: 0.22, bus: B.drums }); if (bar % 2 && q >= 13) this.hit('tom', t, { v: 0.16 + (q - 13) * 0.06, rate: 1.4 - (q - 13) * 0.16, bus: B.drums, pan: (q - 14) * 0.4 }); }
    // The tune, passed between players as it goes, and out of the way of yours.
    const mine = this.ctx.currentTime < this.busy ? 0.4 : 1; for (const [b, m, len] of TUNE[bar]) if (Math.abs(b - beat) < 0.01) { const lenS = len * STEP * 4, B2 = this.sec >= 2; if (s.still || L <= 2 || !B2) this.key('piano', m, t, { v: (deep ? 0.34 : 0.5) * mine * vary(0.16), bus: B.keys, pan: (m - 74) * 0.018 }); if (L >= 2 && !deep && B2) this.bow(m, t0, lenS, 0.085 * (0.5 + 0.5 * mine)); if (deep) this.bow(m - 24, t0, lenS, 0.12); if (L >= 1 && !B2 && b === 0) this.key('piano', m - 12, t + 0.01, { v: 0.26, bus: B.keys, pan: -0.2 }); if (up >= 13) this.key('piano', m + (m < 80 ? 12 : -12), t + 0.012, { v: 0.24 * mine, bus: B.keys, pan: 0.25 }); }
  }
  #home(i, t0) {
    const q = i % 16, bar = Math.floor(i / 16) % 8, ch = HOME[bar], beat = q / 4, t = t0 + R() * 0.018, B = this.b, len = BAR * 1.22, on = i >= 128; if (q === 0) { this.strings(ch.slice(1), t0, len, on ? 0.052 : 0.034, on ? 2600 : 1500); this.osc(hz(ch[0] + 12), t0, { v: 0.26, a: 0.12, d: 3, bus: B.bass }); this.key('piano', ch[0] + 12, t, { v: 0.42, bus: B.keys, pan: -0.25 }); }
    if (q % 4 === 2 || (on && q % 2 === 0)) this.key('piano', ch[1 + ((q >> 1) % 4)], t, { v: 0.24 * vary(0.3), bus: B.keys, pan: -0.15 }); if (on && q % 4 === 3) this.key('harp', ch[1 + (q % 4)] + 12, t, { v: 0.3, bus: B.harp, pan: Math.sin(i) * 0.6 });
    for (const [b, m, l] of HOMETUNE[bar]) if (Math.abs(b - beat) < 0.01) { this.key('piano', m - 12, t, { v: 0.62 * vary(0.12), bus: B.keys, pan: 0.12 }); if (on) this.bow(m - 12, t0, l * STEP * 4.9, 0.07); }
  }

  // ------------------------------------------------------------ effects ----
  play(n, o = {}) {
    const c = this.ctx; if (!c || this.muted) return; const t = c.currentTime + 0.004, pan = o.pan || 0, i = clamp(o.i || 0, 0, 14), W = this.wet, r = () => vary(0.08);
    const chime = (ds, v, gap, inst = 'glass', root = 74) => ds.forEach((k, j) => this.key(inst, this.#deg(k, root), t + j * gap, { v: v * (1 - j * 0.05), bus: W, pan: pan + Math.sin(j * 2.1) * 0.35 }));
    switch (n) {
      case 'ion': { const k = o.k || 0; let m = this.#deg(i, 62); if (o.strong && !this.ch.some((c) => (c - m) % 12 === 0)) for (const d of [1, -1]) { const q = this.#deg(i + d, 62); if (this.ch.some((c) => (c - q) % 12 === 0)) { m = q; break; } } this.mel = m; if (k) this.busy = t + 0.7; this.key('glass', m + 12, t, { v: 0.13 + 0.1 * k, bus: W, pan }); if (k) this.key('piano', m, t, { v: 0.14 + 0.2 * k, bus: W, pan }); this.key('harp', m, t, { v: 0.2 + 0.22 * k, bus: this.fx, pan }); break; } // a run-up grows as it climbs
      case 'note': this.mel = this.#land(this.mel); this.key('piano', this.mel, t, { v: 0.46, bus: W, pan }); this.key('glass', this.mel + 12, t + 0.035, { v: 0.2, bus: W, pan: -pan }); this.hit('rise', t, { v: 0.16, rate: 1.5 * r(), pan }); break;
      case 'thump': this.hit('kick', t, { v: 0.6, rate: 0.9 * r() }); this.hit('impact', t, { v: 0.2, rate: 1.35, d: 0.25, lp: 1800 }); break;
      // Slower: down, dark, heavy. The music chokes with you.
      case 'hazard': this.hit('impact', t, { v: 0.72, rate: 1.05 * r() }); this.hit('stone', t, { v: 0.34, rate: 0.7 * r(), d: 0.16, lp: 2600 }); this.hit('fall', t + 0.02, { v: 0.42, rate: 0.9 }); this.key('piano', this.ch[0], t, { v: 0.5, bus: W, d: 0.5 }); this.key('piano', this.ch[0] + 12, t + 0.012, { v: 0.3, bus: W, d: 0.35 }); this.duck(0.3, t, 0.42); break; // heavy, and in the key of the music: bent metal rang against every chord
      case 'grind': this.hit('stone', t, { v: 0.30 * r(), rate: 0.75 * vary(0.3), d: 0.1, lp: 2200, pan: (R() - 0.5) * 0.6 }); this.osc(58 * vary(0.1), t, { type: 'sawtooth', v: 0.09, d: 0.15, lp: 320 }); this.duck(0.55, t, 0.2); break;
      case 'smash': this.hit('impact', t, { v: 0.55, rate: 1.3 }); this.hit('metal', t, { v: 0.3, rate: 1.35 * r(), d: 0.05, rel: 0.03 }); this.hit('stone', t, { v: 0.4, rate: 1.1 }); this.hit('rise', t, { v: 0.3, rate: 1.3 }); this.duck(0.6, t, 0.15); break;
      case 'graze': this.hit('rise', t, { v: 0.4, rate: 1.8 * r(), pan }); chime([4, 6], 0.24, 0.07, 'glass', 74); break;
      case 'glitch': { const m = this.ch[0] + 36; for (const [k, u] of [0, 1, 2, 4, 5, 7, 10].entries()) { this.osc(hz(k > 4 ? m - 12 : m), t + u * 0.032, { type: 'square', v: 0.026 * (1 - k * 0.08), a: 0.001, d: 0.02, lp: 3800, pan: k % 2 ? 0.5 : -0.5 }); this.hit('spark', t + u * 0.032, { v: 0.1, rate: 1.5, d: 0.012, hp: 1800, pan: k % 2 ? -0.5 : 0.5 }); } break; } // one note of the chord, stuck, and the line dropping out
      case 'decay': this.hit('impact', t, { v: 0.4, rate: 0.8 }); chime([9, 7, 5, 4, 2, 0], 0.34, 0.11); this.key('piano', this.ch[0] + 12, t, { v: 0.5, bus: W }); this.hit('fall', t, { v: 0.35, rate: 0.62, bus: W }); this.duck(0.3, t, 0.9); break;
      case 'pop': this.key('glass', this.#deg(3, 74), t, { v: 0.22, bus: W, pan }); this.key('glass', this.#deg(1, 74), t + 0.09, { v: 0.16, bus: W, pan }); break;
      case 'handoff': [0, 2, 4].forEach((k, j) => this.key('piano', this.#deg(k, 62), t + 0.13 * j + 0.16, { v: 0.4, bus: W, pan: (j - 1) * 0.3 })); break;
      case 'sibling': chime([0, 2, 3, 5], 0.26, 0.075); this.key('piano', this.#deg(0, 60), t, { v: 0.36, bus: W, pan }); break;
      case 'detect': this.duck(0.18, t, 1.1); this.hit('impact', t, { v: 0.6, rate: 0.72, bus: W }); [this.ch[0], this.ch[0] + 12, ...this.ch.slice(1), this.ch[1] + 12].forEach((m, j) => this.key('piano', m, t + j * 0.022, { v: 0.5 - j * 0.02, bus: W, pan: (j - 3) * 0.14 })); [1, 2, 4, 6, 7].map((k) => this.#deg(k, 74)).forEach((m, j) => this.key('glass', m, t + 0.22 + j * 0.11, { v: 0.2, bus: W, pan: Math.sin(j * 2) * 0.6 })); break;
      case 'counted': [this.ch[0] + 12, ...this.ch.slice(1)].forEach((m, j) => this.key('piano', m, t + 1.3 + j * 0.11, { v: 0.42, bus: W, pan: (j - 2) * 0.2 })); this.strings(this.ch.slice(1), t + 0.9, 4.2, 0.05, 2000); break;
      case 'collide': this.duck(0.3, t, 0.8); this.hit('impact', t, { v: 0.95, rate: 0.85 }); this.hit('stone', t, { v: 0.4, rate: 1.4, bus: W }); this.hit('metal', t, { v: 0.2, rate: 1.7, d: 0.05, rel: 0.03 }); break;
      // Wreckage raining down, thicker as it goes; then one note per muon, climbing.
      case 'cascade': for (let k = 0; k < 20; k++) { const u = Math.sqrt(k / 20); this.key('harp', this.#deg(9 - Math.floor(u * 9) + (k % 3), 74), t + 0.08 + u * 1.15, { v: 0.09 + 0.05 * R(), bus: W, pan: Math.sin(k * 2.3) * 0.6 }); } this.hit('shaker', t + 0.1, { v: 0.2, rate: 0.7 }); break;
      case 'muon': this.key('glass', this.#deg(i + 1, 74), t, { v: 0.3, bus: W, pan: (i % 2 ? 0.3 : -0.3) }); this.key('piano', this.#deg(i + 1, 62), t, { v: 0.24, bus: W }); break;
      case 'wind': for (let k = 0; k < 3; k++) this.hit('rise', t + k * 3.4, { v: 0.16, rate: 0.42 + k * 0.05, lp: 900, bus: W, pan: (k - 1) * 0.5 }); this.osc(hz(this.ch[0] - 12), t + 0.4, { v: 0.16, a: 2.5, d: 7 }); chime([0, 4, 2, 7, 5, 9], 0.14, 1.3, 'glass', 62); break;
      case 'galaxy': this.osc(hz(this.ch[0] - 12), t, { v: 0.2, a: 2, d: 7 }); chime([0, 2, 4, 5, 7, 9, 11, 12, 14], 0.17, 0.33, 'glass', 62); chime([0, 4, 7], 0.3, 0.05, 'piano', 50); break;
      case 's1': this.key('glass', 98, t, { v: 0.16, bus: W, pan: 0.2 }); this.osc(hz(57), t + 0.7, { to: hz(69), v: 0.03, a: 1.4, d: 4 }); break;
      case 's2': this.key('glass', 81, t, { v: 0.34, bus: W, pan: 0.25 }); this.key('glass', 88, t + 0.05, { v: 0.2, bus: W, pan: 0.25 }); this.osc(hz(45), t, { v: 0.14, a: 0.12, d: 2.6 }); break;
      case 'streak': this.hit('rise', t + (o.after || 0), { v: 0.5, rate: 0.82 }); break;
      case 'star': this.hit('fall', t, { v: 0.3, rate: 0.7, hp: 700, bus: W }); chime([9, 7, 6, 4, 2], 0.13, 0.12, 'glass', 86); break;
      case 'squeal': this.osc(780, t, { type: 'sawtooth', v: 0.045, a: 0.03, d: 0.8, to: 300, lp: 2600, pan }); for (let k = 0; k < 11; k++) this.hit('shaker', t + k * 0.066, { v: 0.35 - k * 0.025, rate: 0.7 - k * 0.02, pan: Math.sin(k) * 0.5 }); break;
      case 'birds': this.hit('wings', t, { v: 0.6, rate: r() }); for (let k = 0; k < 6; k++) { const f = 2300 + R() * 1300; this.osc(f, t + 0.04 + R() * 0.5, { v: 0.022, a: 0.012, d: 0.09, to: f * (1.12 + R() * 0.2), pan: R() * 1.6 - 0.8, bus: W }); } break;
      case 'thunder': this.hit('thunder', t, { v: 0.95, rate: r(), bus: W }); this.hit('spark', t, { v: 0.4, rate: 0.7 }); this.duck(0.45, t, 0.5); break;
      case 'strata': this.hit('tom', t, { v: 0.28, rate: 0.66 * r() }); this.hit('stone', t, { v: 0.12, rate: 0.7, lp: 1400, d: 0.12 }); break;
      case 'ride': this.key('harp', this.#deg(i, 74), t, { v: 0.24 * vary(0.3), bus: W, pan }); break;
      case 'launch': this.hit('rise', t, { v: 0.5, rate: 1.12 }); [0, 2, 4, 5].forEach((k, j) => this.key('harp', this.#deg(k, 62), t + j * 0.045, { v: 0.34, bus: W, pan: (j - 1.5) * 0.3 })); break;
      case 'task': this.key('glass', this.#deg(3, 74), t, { v: 0.24, bus: W, pan: 0.4 }); this.key('glass', this.#deg(5, 74), t + 0.1, { v: 0.24, bus: W, pan: 0.4 }); break;
      // A coin spun up on a table, coming to rest on a chord.
      case 'badge': { const w = i ? 0.3 : 0.95; this.hit('rise', t, { v: i ? 0.12 : 0.26, rate: i ? 1.7 : 1.15, bus: W }); if (!i) for (let k = 0; k < 9; k++) { const u = 1 - (1 - k / 9) ** 1.6; this.key('harp', this.#deg(k, 62), t + u * w, { v: 0.16 + k * 0.015, bus: W, pan: Math.sin(k * 1.9) * 0.5 }); } [0, 2, 4, 7].forEach((k, j) => this.key('glass', this.#deg(k + i, 74), t + w + j * 0.05, { v: 0.24, bus: W, pan: (j - 1.5) * 0.25 })); this.key('piano', this.ch[0] + 12, t + w, { v: 0.4, bus: W }); break; }
      case 'pinned': this.hit('rim', t, { v: 0.12, rate: 1.1 }); this.key('glass', this.#deg(4, 74), t, { v: 0.14, bus: W, pan: -0.3 }); break;
      case 'snap': this.hit('shutter', t, { v: 0.4 }); break;
      case 'ui': this.key('harp', this.#deg(0, 74), t, { v: 0.24, bus: this.fx, d: 0.12 }); this.hit('rim', t, { v: 0.08, rate: 1.3 }); break;
      case 'buy': [0, 2, 4, 5, 7].forEach((k, j) => { this.key('harp', this.#deg(k, 62), t + j * 0.06, { v: 0.4, bus: W, pan: (j - 2) * 0.25 }); this.key('glass', this.#deg(k, 74), t + j * 0.06 + 0.02, { v: 0.16, bus: W }); }); this.key('piano', 50, t, { v: 0.45, bus: W }); break;
      case 'deny': this.key('piano', 53, t, { v: 0.36, d: 0.1 }); this.key('piano', 52, t + 0.12, { v: 0.36, d: 0.16 }); break;
      case 'splash': this.duck(0.35, t, 0.5); this.hit('impact', t, { v: 0.85, rate: 0.75 }); this.hit('stone', t, { v: 0.6, rate: 0.8, bus: W }); break;
    }
  }
}
