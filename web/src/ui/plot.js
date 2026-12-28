// The one plot: every muon you have ever been, and the law they obey.
// Tufte rules: no frame, no grid, no legend; the axis spans only the data;
// the curve and the mean are labelled where they are.
import { MARKS, railFrac } from '../core/atmos.js';
import { KM_PER_US, TAU_US, beta, gammaOf, times } from '../core/physics.js';
import { S } from '../core/atmos.js';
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

/** The whole idea in one line: how far an average life gets you, against speed.
 *  Every step to the right is ten times closer to the speed of light. `g` is
 *  the last run's best. */
export function stretch(g, narrow) {
  const NS = 'http://www.w3.org/2000/svg', W = narrow ? 350 : 480, H = narrow ? 216 : 240, L = 6, R = 14, T = 20, B = 46, s = document.createElementNS(NS, 'svg'), short = (b) => -Math.log10(1 - b), gam = (n) => { const b = 1 - 10 ** -n; return 1 / Math.sqrt((1 - b) * (1 + b)); };
  const most = Math.max(5, Math.ceil(g ? Math.log10(g * g * (1 + beta(g))) + 0.15 : 0)), km = (q) => KM_PER_US * TAU_US * q * beta(q), x = (n) => L + ((n - 1) / (most - 1)) * (W - L - R), lo = Math.log10(km(gam(1))), hi = Math.log10(Math.max(km(gam(most)), 200)), y = (k) => H - B - ((Math.log10(k) - lo) / (hi - lo)) * (H - T - B), base = H - B + 7;
  s.setAttribute('viewBox', `0 0 ${W} ${H}`); s.setAttribute('class', 'plot'); s.setAttribute('role', 'img'); s.setAttribute('aria-label', `How far an average muon gets before it decays, against its speed${g ? `; your last run lived ${times(g)} longer` : ''}`);
  let d = ''; for (let i = 0; i <= 60; i++) { const n = 1 + ((most - 1) * i) / 60; d += `${i ? 'L' : 'M'}${f(x(n))} ${f(y(km(gam(n))))}`; }
  let h = `<path d="${d}" fill="none" stroke="#efe7d6" stroke-width="1.6"/><line x1="${L}" x2="${f(x(most))}" y1="${base}" y2="${base}" stroke="#efe7d6" opacity=".5"/>`;
  const every = most > 6 ? 2 : 1; for (let n = 1; n <= most; n += every) h += `<line x1="${f(x(n))}" x2="${f(x(n))}" y1="${base}" y2="${base + 4}" stroke="#efe7d6"/><text x="${f(x(n))}" y="${base + 19}" text-anchor="${n === 1 ? 'start' : n + every > most ? 'end' : 'middle'}">${n === 1 ? '90' : n === 2 ? '99' : `99.${'9'.repeat(n - 2)}`}${n === 1 ? '%' : ''}</text>`;
  h += `<text x="${f(x(most))}" y="${base + 36}" text-anchor="end">of light speed</text>`;
  const sky = y(100), at = x(Math.log10((100 / (KM_PER_US * TAU_US)) ** 2 * 2)); h += `<line x1="${L}" x2="${f(x(most))}" y1="${f(sky)}" y2="${f(sky)}" stroke="#efe7d6" stroke-width=".8" stroke-dasharray="2 4" opacity=".7"/><text x="${L}" y="${f(sky - 7)}">the ground is 100 km away</text><text x="${f(Math.min(at, x(most) - 6) - 4)}" y="${f(sky + 19)}" text-anchor="end" class="q"></text>`;
  h += `<text x="${f(x(1) + 4)}" y="${f(y(km(gam(1))) - 26)}">how far you’d get</text><text x="${f(x(1) + 4)}" y="${f(y(km(gam(1))) - 11)}">in an average life</text>`;
  if (g > 2.4) { const X = x(Math.log10(g * g * (1 + beta(g)))), Y = y(km(g)), k = km(g); h += `<circle cx="${f(X)}" cy="${f(Y)}" r="4" fill="#ffc06a"/><text x="${f(Math.min(X + 8, W - R))}" y="${f(Y + 20)}" text-anchor="${X > W * 0.62 ? 'end' : 'start'}" style="fill:#ffc06a;opacity:1">your last run, ${k < 1000 ? Math.round(k) : (Math.round(k / 100) * 100).toLocaleString('en-US')} km</text>`; }
  s.innerHTML = h; return s;
}

/** Who carried it, and how far: one line down, handed from muon to muon. */
export function relay(L, narrow) {
  const NS = 'http://www.w3.org/2000/svg', W = narrow ? 350 : 440, H = 52, s = document.createElementNS(NS, 'svg'), end = Math.max(L[L.length - 1].s, 1), x = (q) => 2 + (Math.min(q, end) / end) * (W - 6); let h = '', at = 0, free = -9;
  s.setAttribute('viewBox', `0 0 ${W} ${H}`); s.setAttribute('class', 'relay'); s.setAttribute('role', 'img'); s.setAttribute('aria-label', `The fall, handed on ${L.length - 1} times`);
  L.forEach((q, i) => { const a = x(at), b = Math.max(x(q.s), a + 3), t = `${q.us.toFixed(1)}${i ? '' : ' µs'}`, w = t.length * 6.8; h += `<path d="M${f(a)} 26H${f(b - 2)}" stroke="${['#ffc06a', '#efe7d6'][i % 2]}"/>`; const m = Math.min(Math.max((a + b) / 2 - w / 2, 0), W - w); if (m > free) { h += `<text x="${f(m)}" y="16">${t}</text>`; free = m + w + 6; } at = q.s; });
  s.innerHTML = h + `<text x="2" y="45" class="q">100 km up</text>`; return s;
}
