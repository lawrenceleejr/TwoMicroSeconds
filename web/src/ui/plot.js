// The one plot: every muon you have ever been, and the law they obey.
// Tufte rules: no frame, no grid, no legend; the axis spans only the data;
// the curve and the mean are labelled where they are.
import { TAU_US } from '../core/physics.js';
const f = (v) => v.toFixed(1);
export function lifetimes(all, now, avg) {
  const NS = 'http://www.w3.org/2000/svg', W = 480, H = 210, L = 4, B = 34, TOP = 44, s = document.createElementNS(NS, 'svg'), bw = 0.5, last = 12, n = all.length;
  s.setAttribute('viewBox', `0 0 ${W} ${H}`); s.setAttribute('class', 'plot'); s.setAttribute('role', 'img'); s.setAttribute('aria-label', `Lifetimes of ${n} muons, mean ${avg.toFixed(2)} microseconds, expected ${TAU_US}`);
  const x = (u) => L + (Math.min(u, last) / last) * (W - L - 6), bins = Array(last / bw).fill(0), mine = Array(last / bw).fill(0); let over = 0;
  for (const u of all) { const i = Math.floor(u / bw); if (i < bins.length) bins[i]++; else over++; } for (const u of now) { const i = Math.floor(u / bw); if (i < mine.length) mine[i]++; }
  const ex = (u) => n * (bw / TAU_US) * Math.exp(-u / TAU_US), top = Math.max(...bins, ex(0), 1), y = (v) => H - B - (v / top) * (H - B - TOP), base = H - B; let h = '';
  // Few lives: show each one. Many: let them pile up into a shape.
  const unit = (H - B - TOP) / top, w = x(bw) - x(0) - 2;
  bins.forEach((b, i) => { if (!b) return; const X = x(i * bw) + 1; h += `<rect x="${f(X)}" y="${f(y(b))}" width="${f(w)}" height="${f(base - y(b))}" fill="#efe7d6" opacity=".52"/>`; if (mine[i]) h += `<rect x="${f(X)}" y="${f(base - mine[i] * unit)}" width="${f(w)}" height="${f(mine[i] * unit)}" fill="#ff5c4d"/>`; if (unit > 9) for (let k = 1; k < b; k++) h += `<line x1="${f(X)}" x2="${f(X + w)}" y1="${f(base - k * unit)}" y2="${f(base - k * unit)}" stroke="#171226" stroke-width="1.4"/>`; });
  let d = ''; for (let i = 0; i <= 60; i++) { const u = (last * i) / 60; d += `${i ? 'L' : 'M'}${f(x(u))} ${f(y(ex(u)))}`; } h += `<path d="${d}" fill="none" stroke="#ffb03a" stroke-width="1.1"/>`;
  const lx = 5.2; h += `<text x="${f(x(lx))}" y="${f(y(ex(lx)) - 9)}" style="fill:#ffb03a">what physics expects</text>`;
  const far = Math.min(Math.max(...all, 2.2), last); h += `<line x1="${f(x(0))}" x2="${f(x(far))}" y1="${base + 5}" y2="${base + 5}" stroke="#efe7d6" stroke-width="1"/>`; for (const u of [0, 2.2, 5, 10]) if (u <= far + 0.01) h += `<line x1="${f(x(u))}" x2="${f(x(u))}" y1="${base + 5}" y2="${base + 9}" stroke="#efe7d6"/><text x="${f(x(u))}" y="${base + 21}" text-anchor="${u ? 'middle' : 'start'}">${u === 10 || u === 5 ? u : u || '0'}${u === (far >= 10 ? 10 : far >= 5 ? 5 : 2.2) ? ' µs' : ''}</text>`;
  if (over) h += `<text x="${W - 6}" y="28" text-anchor="end" class="q">${over} outlived this axis</text>`;
  h += `<text x="${L}" y="13">${n === 1 ? 'the first muon you’ve been' : `every muon you’ve been, all ${n}`}</text><text x="${L}" y="28" class="q">mean ${avg.toFixed(2)} µs. nature’s is 2.20.</text>`; if (mine.some(Boolean)) h += `<text x="${W - 6}" y="13" text-anchor="end" class="c">this run</text>`;
  s.innerHTML = h; return s;
}
