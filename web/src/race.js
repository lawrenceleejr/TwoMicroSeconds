// A race: the same sky and the same lifetimes on two phones. Each phone runs
// its own fall and tells the other where it is eight times a second.
import { connect } from './net.js';
import { cleanCode, newCode, readState, skyprint, verdict } from './core/duel.js';
import { Spring, damp } from './core/math.js';

const HZ = 8, SILENCE = 12;
const WHY = { nobody: 'Nobody is hosting that code.', full: 'They’re already racing someone.', network: 'No connection.', left: 'They left.', old: 'One of you has an older version. Reload both.' };

export class Race {
  constructor({ game, ui, audio, begin, wire = connect, options }) { Object.assign(this, { game, ui, audio, begin, wire, options }); this.phase = 'off'; this.link = null; this.V = `${skyprint()}/2`; /* 2: positions say which race they belong to */ }
  /** Pages: menu, host, joining, ready, run, result. */
  get on() { return this.phase !== 'off'; }
  get running() { return this.phase === 'run'; }
  #to(phase, extra) { this.phase = phase; this.note = ''; Object.assign(this, extra); this.ui.race(this); }
  #cut() { this.link?.close(); this.link = null; this.me = this.them = false; this.rtt = 0.1; this.rival = this.game.rival = null; this.gone = false; }
  menu(why) { this.#cut(); this.#to('menu', { note: WHY[why] ?? '' }); }
  host() { this.#cut(); this.lead = true; this.code = newCode(); this.#to('host'); this.#dial(); }
  join(text) { const code = cleanCode(text); if (code.length < 4) return this.ui.nope(); this.#cut(); this.lead = false; this.code = code; this.#to('joining'); this.#dial(); }
  leave() { if (!this.on) return; this.link?.send({ k: 'bye' }); const l = this.link; this.link = null; setTimeout(() => l?.close(), 200); this.#cut(); this.phase = 'off'; }
  #dial() {
    const mine = (f) => (...a) => { if (this.link === link) f(...a); };
    const link = this.link = this.wire({ code: this.code, host: this.lead, options: this.options, on: { open: () => queueMicrotask(mine(() => { this.quiet = 0; this.link.send({ k: 'hi', v: this.V }); })), data: mine((m) => this.#hear(m)), close: mine(() => this.#lost('left')), free: () => this.phase === 'host' || this.phase === 'ready', fail: mine((w) => this.menu(w)), unsure: mine(() => { this.note = 'Nobody there yet. Is the code right, and is their game open?'; this.ui.race(this); }) } });
  }
  #lost(why) { if (this.phase === 'run' || this.phase === 'result') { this.link?.close(); this.link = null; if (this.gone) return; this.gone = !this.rival?.e; this.shut = true; if (this.phase === 'run') this.ui.hint('they left', 3); else this.ui.race(this); } else this.menu(why); }
  #hear(m) {
    this.quiet = 0;
    if (m.k === 'hi') { if (m.v !== this.V) { this.link.send({ k: 'hi', v: this.V }); const l = this.link; this.link = null; setTimeout(() => l.close(), 300); return this.menu('old'); } if (this.phase === 'host' || this.phase === 'joining') { this.audio.play('sibling'); this.shut = false; this.#to('ready'); } }
    else if (m.k === 'ping') this.link.send({ k: 'pong', t: m.t }); else if (m.k === 'pong') { const d = this.clock - m.t; if (d >= 0 && d < 3) this.rtt = d; }
    else if (m.k === 'ready') { this.them = true; if (this.phase !== 'run') this.ui.race(this); this.#both(); }
    else if (m.k === 'go' && !this.lead && this.me && Number.isInteger(m.seed)) this.#go(m.seed);
    else if (m.k === 'bye') this.#lost('left');
    else if (m.k === 'at' && this.rival && m.g === this.seed) { const q = readState(m), r = this.rival; Object.assign(r, q, { age: 0 }); if (!r.path.length || q.t - r.path[r.path.length - 1][0] > 0.12 || q.e) r.path.push([q.t, q.s]); if (q.e && !r.told) { r.told = true; if (this.phase === 'run') this.ui.hint(q.e === 2 ? 'they made it to LZ' : 'they decayed', 3); else this.ui.race(this); } }
  }
  /** Both have to say so, every time. */
  press() { if ((this.phase !== 'ready' && this.phase !== 'result') || this.me || !this.link || (this.phase === 'result' && !this.rival?.e)) return; this.audio.start(); this.audio.play('ui'); this.me = true; this.link.send({ k: 'ready' }); this.ui.race(this); this.#both(); }
  #both() { if (!this.lead || !this.me || !this.them) return; const seed = (Math.random() * 1e9) | 0, l = this.link; l.send({ k: 'go', seed }); this.me = this.them = false; setTimeout(() => { if (this.link === l) this.#go(seed); }, Math.min(this.rtt / 2, 0.4) * 1000); }
  /** `seed` also names the race: anything still in the air from the last one
   *  is not news about this one. */
  #go(seed) { this.seed = seed; this.me = this.them = false; this.gone = false; this.mine = null; this.path = [[0, 0]]; this.rival = this.game.rival = { s: 0, x: 0, r: 0, t: 0, e: 0, age: 0, at: 0, ax: 0, path: [[0, 0]], told: false, sx: new Spring(0, 1.9, 1) }; this.phase = 'run'; this.s0 = 0; this.begin({ seed }); }
  /** The game calls this when your part is over and the dust has settled. */
  finish() { if (this.phase !== 'run') return; this.phase = 'result'; this.ui.race(this); }
  get state() { const g = this.game, e = g.ended === 'lz' ? 2 : g.ended ? 1 : 0; return { s: g.fall.s, x: g.x, t: g.fall.lab, e }; }
  /** 1 you, -1 them, 0 neither, null not yet known. */
  get result() { const a = this.state, b = this.rival; if (this.gone) return 1; return a.e && b?.e ? verdict({ ...a, lz: a.e === 2 }, { ...b, lz: b.e === 2 }) : null; }
  frame(dt) {
    this.clock = (this.clock || 0) + dt; if (!this.link && !this.rival) return; const r = this.rival;
    if (this.link && this.phase !== 'host' && this.phase !== 'joining') { this.quiet = (this.quiet || 0) + dt; if (this.quiet > SILENCE) return this.#lost('left'); this.beat = (this.beat || 0) - dt; this.pingT = (this.pingT || 0) - dt; if (this.pingT <= 0) { this.pingT = 1; this.link.send({ k: 'ping', t: this.clock }); }
      if (r && this.beat <= 0) { const d = 1 / HZ, a = this.state; this.beat = d; this.link.send({ k: 'at', g: this.seed, ...a, r: Math.max(0, (a.s - this.s0) / (this.sent || d)) }); this.s0 = a.s; this.sent = 0; if (!this.path.length || a.t - this.path[this.path.length - 1][0] > 0.12) this.path.push([a.t, a.s]); } this.sent = (this.sent || 0) + dt; }
    if (r) { r.age += dt; const v = r.e ? 0 : r.r; r.at += v * dt; r.at = damp(r.at, r.s + v * Math.min(r.age, 0.6), 7, dt); if (Math.abs(r.at - r.s) > 400) r.at = r.s; r.ax = r.sx.step(Math.min(dt, 0.05), r.x); }
    if (this.phase === 'result') this.ui.raceLive(this);
  }
}
