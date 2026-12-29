// The band, on tape. Everything the band can play is a loop per stage of the
// piece, recorded from the same score (tools/tape.mjs), so a headset plays one
// file where it would otherwise have to play every note in time, twice a second
// of drawing notwithstanding. If a tape won't load, the band plays live.
import { BAR, SONG } from './song.js';

export const LEAD = 0.25, GAIN = 2; // a little of the loop before it starts, and how hot it was recorded
const N = SONG.length, KEEP = 7;
/** Which tape. The piece moves on with every thud, and after once round the
 *  whole band is in, so it goes round again as it is. */
export const cue = ({ mode, still, layer }, lift) => (mode === 'home' ? 'home' : still ? 'idle' : `${layer >= 5 ? 'd' : 'f'}${lift < N * 2 ? lift : N + (lift % N)}`);
export const LENGTH = (key) => (key === 'home' ? BAR * 1.22 * 16 : key === 'idle' ? BAR * 16 : BAR * 4);
export const ALL = ['home', 'idle', ...['f', 'd'].flatMap((k) => Array.from({ length: N * 2 }, (_, i) => k + i))];

export class Tape {
  constructor(ctx, out) { this.c = ctx; this.out = out; this.got = new Map(); this.now = null; this.t0 = 0; this.failed = 0; this.ok = false; }
  /** A new context after a fault: the tapes are still good. */
  move(ctx, out) { this.c = ctx; this.out = out; this.now = null; }
  get(key) {
    let q = this.got.get(key); if (q) { this.got.delete(key); this.got.set(key, q); return q.buf; }
    q = { buf: null }; this.got.set(key, q); for (const [k, v] of this.got) if (this.got.size > KEEP && k !== key && k !== this.now?.key && v.buf) this.got.delete(k);
    fetch(`tape/${key}.ogg`).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then((b) => this.c.decodeAudioData(b)).then((b) => { q.buf = b; this.ok = true; this.failed = 0; }).catch(() => { this.failed++; this.got.delete(key); }); return null;
  }
  /** Start again from the top at `t`. */
  cut(t) { this.t0 = t; this.fresh = true; }
  /** Keep the right one turning, and have the next ones ready. */
  roll(st, lift) {
    const key = cue(st, lift), c = this.c, t = c.currentTime; if (key !== this.now?.key || this.fresh) {
      const buf = this.get(key); if (buf) { const at = Math.max(t + 0.005, this.t0), len = LENGTH(key), s = c.createBufferSource(), g = c.createGain(), was = this.now, quick = this.fresh; s.buffer = buf; s.loop = true; s.loopStart = LEAD; s.loopEnd = LEAD + len; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(1, at + (quick ? 0.01 : 0.6)); s.connect(g).connect(this.out); s.onended = () => { s.disconnect(); g.disconnect(); }; if (!was || !quick && (key === 'idle' || key === 'home')) this.t0 = at; s.start(at, LEAD + ((at - this.t0) % len));
        if (was) { was.g.gain.cancelScheduledValues(at); was.g.gain.setTargetAtTime(0, at, quick ? 0.09 : 0.25); was.s.stop(at + 1.6); } this.now = { key, s, g, t0: this.t0 }; this.fresh = false; }
    }
    if (key[0] === 'f' || key[0] === 'd') { this.get(cue(st, lift + 1)); if (st.layer === 4) this.get(cue({ ...st, layer: 5 }, lift)); } else this.get('f0');
  }
  /** Seconds into what's playing. */
  at() { return this.c.currentTime - (this.now?.t0 ?? this.t0); }
}
