// The one plot: every muon you have ever been, and the law they obey.
// Tufte rules: no frame, no grid, no legend; the axis spans only the data;
// the curve and the mean are labelled where they are.
import { MARKS, pathKm, railFrac } from '../core/atmos.js';
import { MUON_GEV, TAU_US, ends } from '../core/physics.js';
import { S } from '../core/atmos.js';
import { clamp, lerp, sat } from '../core/math.js';
const f = (v) => v.toFixed(1);
export function lifetimes(all, now, avg, tag = 'this run') {
  const NS = 'http://www.w3.org/2000/svg', W = 480, H = 210, L = 4, B = 34, TOP = 44, s = document.createElementNS(NS, 'svg'), bw = 0.5, last = 12, n = all.length;
  s.setAttribute('viewBox', `0 0 ${W} ${H}`); s.setAttribute('class', 'plot'); s.setAttribute('role', 'img'); s.setAttribute('aria-label', `Lifetimes of ${n} muons, mean ${avg.toFixed(2)} microseconds, expected ${TAU_US}`);
  const x = (u) => L + (Math.min(u, last) / last) * (W - L - 6), bins = Array(last / bw).fill(0), mine = Array(last / bw).fill(0); let over = 0;
  for (const u of all) { const i = Math.floor(u / bw); if (i < bins.length) bins[i]++; else over++; } for (const u of now) { const i = Math.floor(u / bw); if (i < mine.length) mine[i]++; }
  const ex = (u) => n * (bw / TAU_US) * Math.exp(-u / TAU_US), top = Math.max(...bins, ex(0), 1), y = (v) => H - B - (v / top) * (H - B - TOP), base = H - B; let h = '';
  // Few lives: show each one. Many: let them pile up into a shape.
  const unit = (H - B - TOP) / top, w = x(bw) - x(0) - 2;
  bins.forEach((b, i) => { if (!b) return; const X = x(i * bw) + 1; h += `<rect x="${f(X)}" y="${f(y(b))}" width="${f(w)}" height="${f(base - y(b))}" fill="#efe7d6" opacity=".52"/>`; if (mine[i]) h += `<rect x="${f(X)}" y="${f(base - mine[i] * unit)}" width="${f(w)}" height="${f(mine[i] * unit)}" fill="#ff5c4d"/>`; if (unit > 9) for (let k = 1; k < b; k++) h += `<line x1="${f(X)}" x2="${f(X + w)}" y1="${f(base - k * unit)}" y2="${f(base - k * unit)}" stroke="#171226" stroke-width="1.4"/>`; });
  let d = ''; for (let i = 0; i <= 60; i++) { const u = (last * i) / 60; d += `${i ? 'L' : 'M'}${f(x(u))} ${f(y(ex(u)))}`; } h += `<path d="${d}" fill="none" stroke="#ffb03a" stroke-width="1.1"/>`;
  const lx = 5.2; h += `<text x="${f(x(lx))}" y="${f(y(ex(lx)) - 9)}" style="fill:#ffb03a">expected, mean 2.2 µs</text>`;
  const far = Math.min(Math.max(...all, 2.2), last); h += `<line x1="${f(x(0))}" x2="${f(x(far))}" y1="${base + 5}" y2="${base + 5}" stroke="#efe7d6" stroke-width="1"/>`; for (const u of [0, 2.2, 5, 10]) if (u <= far + 0.01) h += `<line x1="${f(x(u))}" x2="${f(x(u))}" y1="${base + 5}" y2="${base + 9}" stroke="#efe7d6"/><text x="${f(x(u))}" y="${base + 21}" text-anchor="${u ? 'middle' : 'start'}">${u === 10 || u === 5 ? u : u || '0'}${u === (far >= 10 ? 10 : far >= 5 ? 5 : 2.2) ? ' µs' : ''}</text>`;
  if (over) h += `<text x="${W - 6}" y="28" text-anchor="end" class="q">${over} beyond</text>`;
  h += `<text x="${L}" y="13">${n} muon${n > 1 ? 's' : ''}</text><text x="${L}" y="28" class="q">mean life ${avg.toFixed(2)} µs</text>`; if (mine.some(Boolean)) h += `<text x="${W - 6}" y="13" text-anchor="end" class="c">${tag}</text>`;
  s.innerHTML = h; return s;
}

/** Two falls through one sky: where each was, by Earth's clock. Range axes,
 *  named lines, and the only two depths anybody asks about. */
export function falls(a, b, narrow) {
  const NS = 'http://www.w3.org/2000/svg', W = narrow ? 350 : 480, H = narrow ? 244 : 314, L = 78, R = 52, T = 12, B = 48, s = document.createElementNS(NS, 'svg'), end = (p) => p[p.length - 1] ?? [0, 0], tm = Math.max(end(a)[0], end(b)[0], 0.5);
  s.setAttribute('viewBox', `0 0 ${W} ${H}`); s.setAttribute('class', 'plot'); s.setAttribute('role', 'img'); s.setAttribute('aria-label', 'Depth against time for both of you');
  const deep = Math.max(railFrac(end(a)[1]), railFrac(end(b)[1]), 0.08), x = (t) => L + (t / tm) * (W - L - R), y = (q) => T + (railFrac(q) / deep) * (H - T - B), line = (p, c) => `<path d="${p.map(([t, q], i) => `${i ? 'L' : 'M'}${f(x(t))} ${f(y(q))}`).join('')}" fill="none" stroke="${c}" stroke-width="1.8" stroke-linejoin="round"/>`;
  let h = '', last = -99; for (const [q, n] of MARKS) if (railFrac(q) <= deep + 0.001 && y(q) - last > 15) { last = y(q); h += `<line x1="${L - 10}" x2="${L - 5}" y1="${f(y(q))}" y2="${f(y(q))}" stroke="#efe7d6"/><text x="${L - 14}" y="${f(y(q) + 4)}" text-anchor="end">${n}</text>`; }
  h += `<line x1="${L - 5}" x2="${L - 5}" y1="${T}" y2="${H - B}" stroke="#efe7d6" opacity=".5"/>`; const step = [0.5, 1, 2, 5, 10, 20, 50, 100].find((k) => tm / k <= 5) ?? 200, base = H - B + 6; h += `<line x1="${L}" x2="${f(x(tm))}" y1="${base}" y2="${base}" stroke="#efe7d6" opacity=".5"/>`; for (let t = 0; t <= tm; t += step) h += `<line x1="${f(x(t))}" x2="${f(x(t))}" y1="${base}" y2="${base + 4}" stroke="#efe7d6"/><text x="${f(x(t))}" y="${base + 18}" text-anchor="middle">${t}</text>`; h += `<text x="${L}" y="${base + 34}" class="q">seconds of falling</text>`;
  let ya = y(end(a)[1]) + 4, yb = y(end(b)[1]) + 4; if (Math.abs(ya - yb) < 15 && Math.abs(x(end(a)[0]) - x(end(b)[0])) < 46) { const m = (ya + yb) / 2, up = ya <= yb ? 1 : -1; ya = m - 7.5 * up; yb = m + 7.5 * up; }
  const both = [[b, '#ff9ddf', 'them', yb], [a, '#ffc06a', 'you', ya]].filter(([p]) => p.length); for (const [p, c] of both) h += line(p, c);
  for (const [p, c, n, Y] of both) h += `<circle cx="${f(x(end(p)[0]))}" cy="${f(y(end(p)[1]))}" r="3" fill="${c}"/><text x="${f(x(end(p)[0]) + 8)}" y="${f(Y)}" style="fill:${c};opacity:1;paint-order:stroke;stroke:#241a2c;stroke-width:5px;stroke-linejoin:round">${n}</text>`;
  s.innerHTML = h; return s;
}

/** How far a muon gets, against the energy it starts with. Each column is
 *  everyone who started with that much, and the brighter a spot is, the more of
 *  them ended there. Same law as the game: decay on the way, and in the ground
 *  the energy runs out. The dot is your last run. */
export function heat(last, narrow) {
  const NS = 'http://www.w3.org/2000/svg', W = narrow ? 350 : 480, H = narrow ? 300 : 330, L = 62, R = 8, T = 24, B = 44, s = document.createElementNS(NS, 'svg'), lo = 0, hi = Math.log10(5000), nx = 110, ny = 150, sky = 0.66, scale = (q) => (q < S.GROUND ? (sky * Math.max(pathKm(q), 0)) / 100 : sky + (1 - sky) * sat((q - S.GROUND) / (S.LZ - S.GROUND))); // the sky is to scale
  const x = (e) => L + ((Math.log10(clamp(e, 1, 5000)) - lo) / (hi - lo)) * (W - L - R), y = (q) => T + scale(q) * (H - T - B), c = document.createElement('canvas'), g = c.getContext('2d'); c.width = nx; c.height = ny; const im = g.createImageData(nx, ny);
  for (let i = 0; i < nx; i++) {
    const p = ends(10 ** (lo + ((i + 0.5) / nx) * (hi - lo)), ny, scale);
    for (let j = 0; j < ny; j++) { const v = Math.min(1, Math.sqrt(((p[j - 1] ?? 0) + 2 * p[j] + (p[j + 1] ?? 0)) / 4 / 0.2)), k = (j * nx + i) * 4, m = v * v; im.data.set([lerp(122, 255, m), lerp(108, 240, m), lerp(214, 214, m), 255 * Math.min(1, v * 1.15)], k); }
  }
  g.putImageData(im, 0, 0); s.setAttribute('viewBox', `0 0 ${W} ${H}`); s.setAttribute('class', 'plot'); s.setAttribute('role', 'img'); s.setAttribute('aria-label', 'How far muons travel, against the energy they start with. Slow ones transform in the sky, and fast ones are stopped in the ground');
  let h = `<image href="${c.toDataURL()}" x="${L}" y="${T}" width="${W - L - R}" height="${H - T - B}" preserveAspectRatio="none"/>`;
  for (const [q, n] of [[0, '0 km'], [S.STRATO, '50'], [S.GROUND, '100'], [S.LZ, '101.5']]) h += `<line x1="${L - 9}" x2="${L - 4}" y1="${f(y(q))}" y2="${f(y(q))}" stroke="#efe7d6"/><text x="${L - 13}" y="${f(y(q) + 4)}" text-anchor="end">${n}</text>`;
  const base = H - B + 6, gy = y(S.GROUND); for (const [e, n] of [[1, '1 GeV'], [10, '10'], [100, '100'], [1000, '1 TeV']]) h += `<line x1="${f(x(e))}" x2="${f(x(e))}" y1="${base}" y2="${base + 4}" stroke="#efe7d6"/><text x="${f(x(e))}" y="${base + 18}" text-anchor="${e === 1 ? 'start' : 'middle'}">${n}</text>`;
  h += `<text x="0" y="10" class="q">distance travelled</text><text x="${W - R}" y="${base + 34}" text-anchor="end" class="q">energy at the start</text><line x1="${L}" x2="${W - R}" y1="${f(gy)}" y2="${f(gy)}" stroke="#efe7d6" stroke-width=".8" stroke-dasharray="2 4" opacity=".6"/><text x="${W - R}" y="${f(gy - 7)}" text-anchor="end">the ground</text>`;
  const e = last && (last.e0 ?? (last.peak - 1) * MUON_GEV); if (e) { const X = x(e), Y = y(last.s), right = X > (L + W) / 2; h += `<circle cx="${f(X)}" cy="${f(Y)}" r="5" fill="#ffb03a" stroke="#171226" stroke-width="2"/><text x="${f(X + (right ? -11 : 11))}" y="${f(clamp(Math.abs(Y - gy + 3) < 16 && X > L + 20 ? gy - 23 : Y + 4, T + 10, H - B - 4))}" text-anchor="${right ? 'end' : 'start'}" style="fill:#ffb03a;opacity:1;paint-order:stroke;stroke:#171226;stroke-width:4px;stroke-linejoin:round">your last run</text>`; }
  s.innerHTML = h; return s;
}
