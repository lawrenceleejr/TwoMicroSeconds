// One small mark per explainer. Found: in colour, you in gold and light in
// blue, as in the drawings. Not found yet: the same mark, unlit.
const NS = 'http://www.w3.org/2000/svg', ring = (r, k = '') => `<circle class="${k}" cx="32" cy="32" r="${r}"/>`, p = (d, k = '') => `<path class="${k}" d="${d}"/>`, dot = (x, y, r, k) => `<circle class="${k}" cx="${x}" cy="${y}" r="${r}"/>`;
const ice = () => { let h = ''; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const x = 18.5 + i * 9, y = 18.5 + j * 9; h += dot(x, y, (1 + 2.6 * Math.exp(-Math.abs(x - y) / 7)).toFixed(1), 'b'); } return h; };
const ART = {
  muon: () => dot(32, 32, 12, 'g') + p('M27.8 25.6v3.6M36.2 25.6v3.6', 'k'),
  cosmic: () => p('M32 10V24M32 24L17 50M32 24L27 53M32 24L47 50') + p('M32 24L37.5 53', 'y') + dot(32, 24, 2.6, 'f'),
  time: () => ring(15) + p('M32 22V32L39 36', 'y'),
  length: () => p('M32 15a17 17 0 1 0 .01 0', 't') + '<ellipse cx="32" cy="32" rx="17" ry="6"/>' + p('M32 9V24', 'y'),
  tomography: () => p('M12 46L32 16L52 46Z') + '<ellipse class="b" cx="35" cy="33" rx="5" ry="2.4"/>' + p('M46 13L25 51', 'y'),
  satellite: () => p('M27 26h10v12h-10zM11 28h12v8H11zM41 28h12v8H41zM23 32h4M37 32h4M17 28v8M47 28v8') + p('M32 26V20M29 20h6'),
  lightning: () => p('M36 11L21 35H31L27 53L44 27H33Z', 'g'),
  airplane: () => p('M32 11c2.4 0 3 4 3 7v7l17 11v4l-17-5v9l5 4v3l-8-2-8 2v-3l5-4v-9l-17 5v-4l17-11v-7c0-3 .6-7 3-7Z'),
  rock: () => p('M12 26H52M14 36H50M20 46H44', 't') + p('M27 9L33 38', 'y') + dot(33, 38, 3, 'g'),
  hawc: () => p('M14 24V48H50V24') + p('M31 25L20 47M31 25L46 47', 'c') + p('M29 11L35.5 53', 'y'),
  icecube: ice,
  cms: () => ring(20) + ring(14.5) + ring(8, 't') + p('M25 10C34 24 36 32 31 54', 'y'),
  flash: () => dot(32, 32, 2.6, 'b') + p('M32 21V26M32 38V43M21 32H26M38 32H43', 'c'),
  wimp: () => p('M9 22H55M9 32H55M9 42H55', 'c') + ring(13) + p('M5 27H46', 'y'),
  lz: () => p('M15 16H49V50H15Z', 't') + p('M22 22H42V44H22Z') + dot(32, 33, 3.2, 'b') + p('M28 9L36 55', 'y'),
};
/** The same mark as a mould for the medal: red is gold, green is blue light,
 *  blue is plain wire, and ink is cut out. */
export function strike(g, kind, n) {
  const s = document.createElementNS(NS, 'svg'), at = (e, k) => +e.getAttribute(k); s.innerHTML = ART[kind](); g.translate(n / 2, n / 2); g.scale(n / 53, n / 53); g.translate(-32, -32); g.lineCap = g.lineJoin = 'round';
  for (const e of s.children) {
    const k = e.getAttribute('class') || '', t = e.tagName, d = t === 'path' ? new Path2D(e.getAttribute('d')) : new Path2D(), full = 'gbf'.includes(k) && k, ink = k === 'g' || k === 'y' ? '#f00' : k === 'b' || k === 'c' ? '#0f0' : '#00f'; if (t !== 'path') d.ellipse(at(e, 'cx'), at(e, 'cy'), at(e, t === 'circle' ? 'r' : 'rx'), at(e, t === 'circle' ? 'r' : 'ry'), 0, 0, 7);
    g.globalCompositeOperation = k === 'k' ? 'destination-out' : 'source-over'; g.fillStyle = g.strokeStyle = ink; g.lineWidth = { y: 2.9, t: 1.5, c: 1.9, k: 2.4 }[k] ?? 2.2; if (full) g.fill(d); else g.stroke(d);
  }
}
export function badge(kind, found = true) { const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 64 64'); s.setAttribute('class', `badge${found ? '' : ' dim'}`); s.setAttribute('aria-hidden', 'true'); s.innerHTML = ring(29.5, 'r') + ART[kind](); return s; }
