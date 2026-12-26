// Steering, for hands of any kind. One analogue axis and one button.
import { clamp } from './core/math.js';

export class Input {
  constructor(el) {
    this.keys = new Set(); this.touch = null; this.on = {}; this.steer = 0; this.pad = {}; this.used = 'keys'; this.bot = null;
    const map = { ArrowLeft: 'L', KeyA: 'L', ArrowRight: 'R', KeyD: 'R' }, act = { Space: 'zap', KeyZ: 'zap', KeyX: 'zap', Enter: 'go', Tab: 'list', KeyU: 'shop', Escape: 'pause', KeyP: 'pause', KeyR: 'again', KeyF: 'full', KeyM: 'mute', ArrowUp: 'up', ArrowDown: 'down' };
    addEventListener('keydown', (e) => { if (e.target.type === 'text') { if (e.code === 'Escape') this.on.pause?.(); return; } if (e.metaKey || e.ctrlKey || e.altKey) return; this.used = 'keys'; const m = map[e.code], a = act[e.code]; if (m) this.keys.add(m); if (m || a) { if (!(e.code === 'Enter' || e.code === 'Space') || e.target === document.body) e.preventDefault(); } if (a && !e.repeat && !((a === 'zap' || a === 'go') && e.target.tagName === 'BUTTON')) this.on[a]?.(); });
    addEventListener('keyup', (e) => { const m = map[e.code]; if (m) this.keys.delete(m); });
    addEventListener('blur', () => { this.keys.clear(); this.touch = null; });
    el.addEventListener('pointerdown', (e) => { this.used = e.pointerType === 'mouse' ? 'mouse' : 'touch'; if (this.touch && this.touch.id !== e.pointerId) { this.on.zap?.(); return; } this.touch = { id: e.pointerId, x: e.clientX, x0: e.clientX, y0: e.clientY, t: performance.now(), far: 0 }; try { el.setPointerCapture(e.pointerId); } catch { /* synthetic */ } });
    el.addEventListener('pointermove', (e) => { const t = this.touch; if (t && t.id === e.pointerId) { t.x = e.clientX; t.far = Math.max(t.far, Math.hypot(e.clientX - t.x0, e.clientY - t.y0)); } });
    const up = (e) => { const t = this.touch; if (!t || t.id !== e.pointerId) return; if (performance.now() - t.t < 220 && t.far < 14) this.on.zap?.(); this.touch = null; };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', () => { this.touch = null; }); el.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  read() {
    if (this.bot) { this.steer = clamp(this.bot(), -1, 1); return this.steer; }
    let v = (this.keys.has('R') ? 1 : 0) - (this.keys.has('L') ? 1 : 0); const t = this.touch;
    // A quick tap is a zap, not a swerve: steering eases in after a beat.
    if (t) { const w = innerWidth, q = clamp((t.x - w / 2) / (w * 0.32), -1, 1), hold = clamp((performance.now() - t.t - 60) / 120, t.far > 10 ? 1 : 0, 1); v = q * hold; }
    const p = navigator.getGamepads?.()?.find?.((g) => g); if (p) {
      const a = p.axes[0] || 0; if (Math.abs(a) > 0.14) { v = a; this.used = 'pad'; } if (p.buttons[14]?.pressed) v = -1; if (p.buttons[15]?.pressed) v = 1;
      for (const [i, n] of [[0, 'zap'], [2, 'zap'], [9, 'pause'], [3, 'list'], [1, 'again'], [12, 'up'], [13, 'down']]) { const d = !!p.buttons[i]?.pressed; if (d && !this.pad[i]) { this.used = 'pad'; this.on[n]?.(); if (i === 0) this.on.go?.(); } this.pad[i] = d; }
    }
    return (this.steer = clamp(v, -1, 1));
  }
}
