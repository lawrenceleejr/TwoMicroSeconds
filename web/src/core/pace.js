// Hold the frame rate, spend what is left on pixels. Judged on the median of a
// short window, so one hitch never costs you resolution for the rest of the day.
const WINDOW = 40, SLOW = 21, FINE = 17.6, LOW = 0.42;
export class Pace {
  constructor() { this.quality = 1; this.w = []; this.cap = 0; this.capLeft = 0; this.capFor = 30000; this.good = 0; this.wait = 12000; this.up = false; this.run = null; }
  /** One frame took `ms`. True if the quality changed. */
  step(ms) {
    this.w.push(ms); if (this.w.length < WINDOW) return false;
    const t = this.w.reduce((a, b) => a + b, 0), m = this.w.sort((a, b) => a - b)[WINDOW >> 1], was = this.quality; this.w = [];
    if (this.cap && (this.capLeft -= t) <= 0) this.cap = 0;
    if (m > Math.max(SLOW, this.cap)) this.#slow(m); else { this.run = null; this.up = false; this.good = m < FINE ? this.good + t : 0; if (this.quality < 1 && this.good > this.wait) { this.quality = Math.min(1, this.quality / 0.86); this.up = true; this.good = 0; } }
    return this.quality !== was;
  }
  #slow(m) {
    this.good = 0; if (this.up) { this.wait = Math.min(this.wait * 2, 120000); this.up = false; } this.run ??= { from: this.quality, m, n: 0 };
    // Three cuts and no faster: something else sets the pace (a phone saving
    // power runs at 30 whatever you draw). Give the pixels back and leave it.
    if (this.run.n >= 3 && m > this.run.m * 0.9) { this.quality = this.run.from; this.cap = m * 1.25; this.capLeft = this.capFor; this.capFor *= 2; this.run = null; return; }
    this.quality = Math.max(LOW, this.quality * 0.86); this.run.n++;
  }
}
