// The whole score, synthesised. D minor-ish, 66 bpm, a heart rather than a
// beat. Layers open as you speed up, close as you go underground, and every
// thing you catch plays the next note of the same key.
import { clamp, lerp } from '../core/math.js';

const CH = [[146.83, 174.61, 220, 329.63], [116.54, 146.83, 174.61, 220], [174.61, 220, 261.63, 392], [130.81, 164.81, 196, 293.66], [146.83, 174.61, 220, 329.63], [116.54, 146.83, 174.61, 220], [98, 233.08, 293.66, 440], [110, 293.66, 329.63, 392]];
const ARP = [[0, -1, 1, -1, 2, -1, 3, 2], [-1, 0, -1, 2, 1, -1, 3, -1]];
const LEAD = [587.33, 0, 440, 523.25, 587.33, 698.46, 0, 587.33, 523.25, 0, 392, 440, 659.26, 587.33, 0, 0];
const DISC = [[130.81, 164.81, 196, 246.94], [164.81, 196, 246.94, 293.66], [110, 130.81, 164.81, 196], [87.31, 130.81, 174.61, 220]];
const DBELL = [659.26, 783.99, 987.77, 783.99, 587.33, 783.99, 659.26, 493.88, 523.25, 659.26, 783.99, 880, 698.46, 659.26, 523.25, 440];
const PENTA = [0, 3, 5, 7, 10];
export const degree = (i, base = 293.66) => base * 2 ** ((PENTA[i % 5] + 12 * Math.floor(i / 5)) / 12);

export class Audio {
  constructor() { this.ctx = null; this.muted = false; this.st = { speed: 0, under: 0, on: 1, mode: 'fall' }; }
  start() {
    if (this.ctx) { if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {}); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return; const c = (this.ctx = new C({ latencyHint: 'interactive' }));
    const G = (v, to) => { const g = c.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -15; comp.ratio.value = 4; comp.release.value = 0.22; comp.connect(c.destination);
    this.master = G(this.muted ? 0 : 1.4, comp); this.sfxB = G(0.75, this.master);
    this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 9000; this.lp.connect(this.master);
    this.music = G(0.8, this.lp); this.pads = G(0.9, this.music); this.arpB = G(0.5, this.music); this.leadB = G(0.8, this.music); this.beat = G(0, this.music);
    const len = 3.4 * c.sampleRate, ir = c.createBuffer(2, len, c.sampleRate); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); let lpz = 0; for (let i = 0; i < len; i++) { const t = i / len; lpz += (Math.random() * 2 - 1 - lpz) * lerp(0.7, 0.12, t); d[i] = lpz * (1 - t) ** 3.2; } }
    this.rev = c.createConvolver(); this.rev.buffer = ir; this.rev.connect(G(0.55, this.lp)); this.sendS = G(0.22, this.rev); this.sfxB.connect(this.sendS); this.pads.connect(G(0.3, this.rev)); this.arpB.connect(G(0.5, this.rev)); this.leadB.connect(G(0.6, this.rev));
    const n = 2 * c.sampleRate; this.nb = c.createBuffer(1, n, c.sampleRate); const nd = this.nb.getChannelData(0); for (let i = 0; i < n; i++) nd[i] = Math.random() * 2 - 1;
    // Wind: two bands of the same noise. The high one only exists at speed.
    const wind = (f, q) => { const s = c.createBufferSource(); s.buffer = this.nb; s.loop = true; const b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; const g = G(0, this.master); s.connect(b).connect(g); s.start(); return { b, g }; };
    this.w1 = wind(240, 0.6); this.w2 = wind(1400, 1.2); this.next = c.currentTime + 0.12; this.step = 0;
    const rid = c.createOscillator(); rid.type = 'sawtooth'; rid.frequency.value = 146.83; const rid2 = c.createOscillator(); rid2.type = 'sawtooth'; rid2.frequency.value = 220.6; const rf = (this.rideF = c.createBiquadFilter()); rf.type = 'lowpass'; rf.frequency.value = 500; rf.Q.value = 5; this.rideG = G(0, this.rev); this.rideG.connect(this.sfxB); rid.connect(rf); rid2.connect(rf); rf.connect(this.rideG); rid.start(); rid2.start();
    this.resume();
  }
  resume() { if (this.ctx?.state === 'suspended') this.ctx.resume().catch(() => {}); }
  mute(v) { this.muted = v; if (this.ctx) this.master.gain.setTargetAtTime(v ? 0 : 1.4, this.ctx.currentTime, 0.05); }
  mode(m) { if (this.st.mode === m) return; this.st.mode = m; this.step = 0; if (this.ctx) this.next = Math.max(this.ctx.currentTime + 0.05, this.next); }

  // ---- voices
  tone(f, t, { type = 'sine', v = 0.2, a = 0.004, d = 0.4, to = null, bus = this.sfxB, pan = 0, cut = 0, det = 0 } = {}) {
    const c = this.ctx; if (!c) return; const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); o.detune.value = det;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); let n = o; if (cut) { const l = c.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = cut; n = n.connect(l); } n = n.connect(g);
    if (pan) { const p = c.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); n = n.connect(p); } n.connect(bus); o.start(t); o.stop(t + a + d + 0.05);
  }
  noise(t, { f = 1000, q = 1, v = 0.2, d = 0.3, to = null, type = 'bandpass', bus = this.sfxB, a = 0.003, pan = 0 } = {}) {
    const c = this.ctx; if (!c) return; const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.nb; b.type = type; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + d); b.Q.value = q;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); let n = s.connect(b).connect(g); if (pan) { const p = c.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); n = n.connect(p); } n.connect(bus); s.start(t, Math.random()); s.stop(t + a + d + 0.05);
  }
  bell(f, t, v = 0.12, bus = this.sfxB, pan = 0) { this.tone(f, t, { v, d: 1.1, bus, pan }); this.tone(f * 2.76, t, { v: v * 0.28, d: 0.35, bus, pan }); this.tone(f * 5.4, t, { v: v * 0.1, d: 0.12, bus, pan }); }
  pad(ch, t, len) {
    const c = this.ctx; ch.forEach((f, i) => { const g = c.createGain(), l = c.createBiquadFilter(); l.type = 'lowpass'; l.frequency.setValueAtTime(420, t); l.frequency.linearRampToValueAtTime(1050, t + len * 0.5); l.frequency.linearRampToValueAtTime(460, t + len * 1.2); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.05, t + len * 0.3); g.gain.linearRampToValueAtTime(0.036, t + len * 0.85); g.gain.linearRampToValueAtTime(0, t + len * 1.35);
      for (const d of [-7, 6]) { const o = c.createOscillator(); o.type = i % 2 ? 'triangle' : 'sawtooth'; o.frequency.value = f; o.detune.value = d + i; o.connect(l); o.start(t); o.stop(t + len * 1.4); } l.connect(g).connect(this.pads); });
  }
  heart(t, v) { this.tone(62, t, { v: v, d: 0.22, to: 40, bus: this.music }); this.tone(56, t + 0.24, { v: v * 0.6, d: 0.2, to: 38, bus: this.music }); }

  /** Called every frame. */
  update({ speed = 0, under = 0, ride = 0, quiet = 0, worry = 0 }) {
    const c = this.ctx; if (!c) return; const t = c.currentTime, s = this.st, set = (p, v, k = 0.12) => p.setTargetAtTime(v, t, k); s.speed = speed; s.under = under; s.worry = worry;
    set(this.lp.frequency, lerp(lerp(9000, 1500, under), 420, quiet)); set(this.arpB.gain, 0.22 + 0.5 * speed); set(this.beat.gain, clamp((speed - 0.22) * 1.5, 0, 0.85) * (1 - quiet));
    set(this.w1.g.gain, (0.02 + 0.14 * speed) * (1 - quiet)); set(this.w1.b.frequency, lerp(200, 620, speed) * (1 - 0.5 * under)); set(this.w2.g.gain, 0.05 * speed * speed * (1 - under) * (1 - quiet)); set(this.w2.b.frequency, 1100 + 1900 * speed);
    set(this.rideG.gain, ride * 0.05, 0.08); set(this.rideF.frequency, 380 + 1500 * ride, 0.3);
    if (this.next < t - 0.5) this.next = t + 0.05; // tab was asleep
    while (this.next < t + 0.18) { this.#eighth(this.step, this.next); this.step++; this.next += s.mode === 'discover' ? 0.425 : 0.4545; }
  }
  #eighth(i, t) {
    const s = this.st, k = i % 8, bar = Math.floor(i / 8);
    if (s.mode === 'discover') { const c = DISC[bar % 4]; if (k === 0) { this.pad(c, t, 3.4); this.tone(c[0] / 2, t, { v: 0.16, d: 3, a: 0.2, bus: this.music }); } if (k % 2 === 0) this.bell(DBELL[(bar * 4 + k / 2) % 16], t, 0.11, this.leadB, Math.sin(i) * 0.5); if (k % 2) this.bell(c[(k >> 1) % 4] * 4, t, 0.03, this.arpB, -Math.sin(i) * 0.6); return; }
    const c = CH[bar % 8]; if (k === 0) { this.pad(c, t, 3.636); this.tone(c[0] / 2, t, { v: 0.15, d: 3.2, a: 0.08, bus: this.music }); } if (k === 0 || k === 4) this.heart(t, 0.2 + 0.12 * (s.worry || 0));
    const a = ARP[bar % 2][k]; if (a >= 0) this.tone(c[a] * 2, t, { type: 'triangle', v: 0.15, d: 0.5, cut: 2600, bus: this.arpB, pan: (a - 1.5) * 0.3 });
    if (k % 4 === 0 && bar % 16 >= 4) { const f = LEAD[(bar % 8) * 2 + k / 4]; if (f) { this.tone(f, t, { v: 0.085, a: 0.05, d: 1.5, bus: this.leadB }); this.tone(f, t, { type: 'triangle', v: 0.03, a: 0.06, d: 1.2, bus: this.leadB, det: 6 }); } }
    if ((i * 7) % 11 === 0) this.bell(c[(i * 3) % 4] * 4, t + 0.1, 0.018, this.leadB, Math.sin(i * 2));
    // The beat fades in with speed: brushes, then a kick.
    this.noise(t, { f: 7200, q: 0.8, v: k % 2 ? 0.05 : 0.028, d: 0.05, bus: this.beat }); this.noise(t + 0.227, { f: 8200, q: 0.8, v: 0.02, d: 0.04, bus: this.beat }); if (k % 4 === 0 || k === 6) this.tone(108, t, { v: 0.3, d: 0.16, to: 42, bus: this.beat }); if (k % 4 === 2) this.noise(t, { f: 1900, q: 0.7, v: 0.13, d: 0.13, bus: this.beat });
  }

  // ---- one-shots
  play(n, o = {}) {
    const c = this.ctx; if (!c || this.muted) return; const t = c.currentTime + 0.003, p = o.pan || 0, i = o.i || 0;
    switch (n) {
      case 'ion': this.bell(degree(clamp(i, 0, 14), 587.33), t, 0.05, this.sfxB, p); break;
      case 'note': { const f = degree(clamp(i, 0, 14)); this.bell(f, t, 0.15, this.sfxB, p); this.tone(f / 2, t, { type: 'triangle', v: 0.13, d: 0.4, pan: p }); this.tone(f * 1.5, t + 0.05, { v: 0.05, d: 0.5, pan: -p }); break; }
      case 'thump': this.tone(120, t, { v: 0.45, d: 0.22, to: 36 }); this.noise(t, { f: 900, to: 200, v: 0.22, d: 0.18 }); break;
      case 'zap': this.tone(1500, t, { type: 'sawtooth', v: 0.09, d: 0.16, to: 180, cut: 5200, pan: p }); this.noise(t, { f: 4200, to: 900, q: 0.8, v: 0.2, d: 0.12, pan: p }); break;
      case 'miss': this.tone(420, t, { type: 'triangle', v: 0.06, d: 0.1, to: 210 }); this.noise(t, { f: 3000, v: 0.05, d: 0.06 }); break;
      case 'hazard': this.tone(170, t, { type: 'sawtooth', v: 0.26, d: 0.34, to: 40, cut: 900 }); this.noise(t, { f: 500, to: 120, q: 0.5, v: 0.5, d: 0.35 }); this.tone(233, t, { type: 'square', v: 0.04, d: 0.2, to: 220, cut: 1400 }); break;
      case 'grind': this.noise(t, { f: 340 + Math.random() * 160, to: 140, q: 1.2, v: 0.2, d: 0.12 }); this.tone(92, t, { type: 'sawtooth', v: 0.07, d: 0.11, to: 70, cut: 600 }); break;
      case 'smash': this.noise(t, { f: 2600, to: 300, q: 0.5, v: 0.4, d: 0.3 }); this.tone(90, t, { v: 0.5, d: 0.25, to: 34 }); break;
      case 'graze': this.noise(t, { f: 900, to: 4200, q: 2, v: 0.2, d: 0.25, a: 0.08 }); this.bell(1174.7, t + 0.1, 0.09); break;
      case 'glitch': for (let k = 0; k < 6; k++) this.tone(200 + Math.random() * 1600, t + k * 0.028, { type: 'square', v: 0.045, d: 0.025 }); break;
      case 'decay': this.tone(880, t, { v: 0.16, d: 1.6, to: 110 }); this.bell(1174.66, t, 0.12); this.bell(1396.9, t + 0.09, 0.08, this.sfxB, -0.5); this.bell(1760, t + 0.18, 0.06, this.sfxB, 0.5); this.noise(t, { f: 6000, to: 400, v: 0.12, d: 0.9 }); break;
      case 'pop': this.tone(520, t, { v: 0.12, d: 0.14, to: 1300, pan: p }); this.bell(1046.5, t + 0.05, 0.05, this.sfxB, p); break;
      case 'handoff': [0, 2, 4].forEach((k, j) => this.bell(degree(k + 3, 440), t + 0.12 * j + 0.15, 0.11)); break;
      case 'sibling': [0, 2, 3, 5].forEach((k, j) => this.bell(degree(k, 587.33), t + 0.06 * j, 0.09, this.sfxB, p)); break;
      case 'detect': this.bell(293.66, t, 0.3); this.bell(440, t + 0.02, 0.2); this.bell(659.26, t + 0.05, 0.14); this.tone(73.4, t, { v: 0.4, d: 2.2 }); [0, 1, 2, 3, 4, 5, 6, 7].forEach((k) => this.bell(degree(k + 2, 587.33), t + 0.12 + k * 0.09, 0.05, this.sfxB, Math.sin(k * 2))); break;
      case 'collide': this.noise(t, { f: 200, type: 'lowpass', v: 0.9, d: 0.7 }); this.tone(200, t, { v: 0.5, d: 0.8, to: 28 }); this.noise(t, { f: 5000, to: 600, v: 0.35, d: 0.5 }); break;
      case 'streak': this.noise(t, { f: 300, to: 3600, q: 1.5, v: 0.24, d: 0.9, a: 0.7 }); break;
      case 'star': this.noise(t, { f: 5200, to: 700, q: 2, v: 0.14, d: 1.3, a: 0.4 }); [7, 5, 4, 2].forEach((k, j) => this.bell(degree(k, 1174.7), t + 0.3 + j * 0.1, 0.03)); break;
      case 'squeal': this.tone(700, t, { type: 'sawtooth', v: 0.07, d: 1.1, to: 260, cut: 2400 }); for (let k = 0; k < 14; k++) this.noise(t + k * 0.07, { f: 1500 - k * 60, q: 4, v: 0.12, d: 0.05 }); break;
      case 'birds': for (let k = 0; k < 9; k++) this.tone(2100 + Math.random() * 1500, t + Math.random() * 0.5, { v: 0.045, d: 0.07, to: 3300, pan: Math.random() * 2 - 1 }); for (let k = 0; k < 8; k++) this.noise(t + k * 0.05, { f: 800, v: 0.08, d: 0.04 }); break;
      case 'thunder': this.noise(t, { f: 3500, to: 100, q: 0.4, v: 0.7, d: 0.35 }); this.noise(t + 0.1, { f: 160, type: 'lowpass', v: 0.9, d: 1.8 }); break;
      case 'strata': this.noise(t, { f: 260, type: 'lowpass', v: 0.22, d: 0.22 }); this.tone(70, t, { v: 0.14, d: 0.2, to: 48 }); break;
      case 'ride': this.tone(degree(i, 587.33), t, { type: 'triangle', v: 0.045, d: 0.22, pan: p }); break;
      case 'launch': this.noise(t, { f: 500, to: 3800, q: 1, v: 0.2, d: 0.35 }); this.tone(220, t, { type: 'triangle', v: 0.14, d: 0.3, to: 660 }); break;
      case 'task': this.bell(880, t, 0.1); this.bell(1318.5, t + 0.1, 0.09); this.noise(t, { f: 2600, q: 2, v: 0.05, d: 0.18, a: 0.05 }); break;
      case 'snap': this.noise(t, { f: 3000, v: 0.3, d: 0.03 }); this.noise(t + 0.09, { f: 1800, v: 0.22, d: 0.04 }); break;
      case 'ui': this.tone(660, t, { type: 'triangle', v: 0.08, d: 0.08 }); break;
      case 'buy': [0, 2, 4, 5, 7].forEach((k, j) => this.bell(degree(k, 440), t + j * 0.07, 0.12)); this.tone(110, t, { v: 0.25, d: 0.6 }); break;
      case 'deny': this.tone(196, t, { type: 'triangle', v: 0.14, d: 0.12 }); this.tone(185, t + 0.1, { type: 'triangle', v: 0.14, d: 0.16 }); break;
      case 'splash': this.noise(t, { f: 400, type: 'lowpass', v: 0.8, d: 0.6 }); this.tone(60, t, { v: 0.6, d: 0.7, to: 30 }); break;
    }
  }
}
