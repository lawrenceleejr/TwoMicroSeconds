// Runs in the page. Every piece of text on screen, and which of them collide.
// Within `pad` pixels counts: another machine draws the same letters wider.
const pad = 4; window.clash = () => {
  const out = [], ui = document.getElementById('ui'), seen = [], W = innerWidth, H = innerHeight, walk = document.createTreeWalker(ui, NodeFilter.SHOW_TEXT), alpha = new Map();
  const vis = (e) => { if (alpha.has(e)) return alpha.get(e); let a = 1; const c = getComputedStyle(e); if (c.display === 'none' || c.visibility === 'hidden') a = 0; else a = +c.opacity * (e === ui ? 1 : ((p) => (p ? shown(p) : 1))(e.parentElement)); alpha.set(e, a); return a; };
  const shown = (e) => { let a = 1; for (let q = e; q && q !== ui.parentElement; q = q.parentElement) { const c = getComputedStyle(q); if (c.display === 'none') return 0; a *= +c.opacity; } return a; };
  for (let n; (n = walk.nextNode());) {
    const t = n.textContent.trim(), e = n.parentElement; if (!t || vis(e) < 0.2) continue; const r = document.createRange(); r.selectNodeContents(n); let own = e; while (own.parentElement !== ui && !own.parentElement.matches('.scr,#hud') && !own.matches('li,p,h2,b,dt,dd,button,text,figure,#words>span,#tags>span')) own = own.parentElement;
    for (const b of r.getClientRects()) { if (b.width < 2) continue; const k = b.height * 0.2, q = { t: t.slice(0, 34), own, e, a: b.left, b: b.right, c: b.top + k, d: b.bottom - k }; if (q.d < 0 || q.c > H) continue; seen.push(q); }
  }
  // The dots that count your muons are not text, but nothing may land on them either.
  const pack = document.getElementById('pack'); if (shown(pack) >= 0.2) for (const e of pack.querySelectorAll('s:not(.x)')) { const b = e.getBoundingClientRect(); if (b.width > 2) seen.push({ t: 'dot', own: pack, e, a: b.left, b: b.right, c: b.top, d: b.bottom }); }
  const id = (q) => { let p = q.e; while (p !== ui && !p.id) p = p.parentElement; return `${p.id}“${q.t}”`; };
  for (let i = 0; i < seen.length; i++) { const p = seen[i]; if ((p.a < -1 || p.b > W + 1)) out.push(`${id(p)} runs off the screen`); for (let j = 0; j < i; j++) { const q = seen[j]; if (p.own === q.own) continue; const w = Math.min(p.b, q.b) - Math.max(p.a, q.a), h = Math.min(p.d, q.d) - Math.max(p.c, q.c); const kin = p.e.parentElement === q.e.parentElement || p.e.contains(q.e) || q.e.contains(p.e); if (w > (kin ? 1 : -pad) && h > 1) out.push(`${id(q)} × ${id(p)}`); } }
  return out;
};

/** Many falls, for looking hard. */
window.many = (from, n) => { const out = []; for (let i = from; i < from + n; i++) out.push(...fly(i % 7, i * 13 + 5, i % 3 ? { hawc: 1, cms: 1, icecube: 1 } : {}).map((t) => `#${i} ${t}`)); return out; };
// Everything arrives at once, so nothing hides behind an entrance.
window.still = () => { const s = document.createElement('style'); s.textContent = '*,*::before,*::after{animation-duration:0s!important;animation-delay:0s!important;transition:none!important}'; document.head.append(s); const m = __game.meta.d; Object.assign(m, { runs: 9, lesson: 5, papers: 1306, owned: 6, hits: { satellite: 2, lightning: 2, airplane: 2, rock: 2 }, met: { hawc: 1, cms: 1, icecube: 1 } }); };
window.note = (all, at) => { for (const c of clash()) { const k = c.replace(/[\d.,−]+/g, '#'); all[k] ??= [0, `${at}: ${c}`]; all[k][0]++; } };
const list = (all) => Object.values(all).sort((a, b) => b[0] - a[0]).map(([n, t]) => `${n}x ${t}`);
/** The same fall every time. */
const dice = (seed) => { let r = seed * 7919 + 1; Math.random = () => { r = (Math.imul(r, 48271) >>> 0) % 2147483647; return r / 2147483647; }; };
/** One whole fall, steering and zapping, to its last page. */
window.fly = (tier, seed, met) => {
  const { game: g, meta, input, act, step } = __game, all = {}; if (met) meta.d.met = met; meta.d.facts = {}; meta.d.tier = tier; g.seedFn = () => seed; let k = 0; dice(seed); input.bot = () => Math.sin(k++ / 40) * 0.8; act.start();
  for (let i = 0; i < 9000 && g.state !== 'receipt'; i++) { step(1 / 60); if (g.snap) g.render(); if (i % 5 === 0) note(all, `${g.state} ${i}`); if (i % 47 === 0) g.zap(); }
  step(1 / 60, 600); note(all, 'end'); return list(all);
};
/** Every page there is. */
window.leaf = (seed = 1) => {
  const { game: g, meta, act, step, tick, setPause } = __game, all = {}; let n = seed; g.seedFn = () => n++; dice(seed); const see = (n) => { step(1 / 60, 90); tick(1 / 60); note(all, n); };
  act.home(); see('title'); act.shop(); see('origins'); act.home(); act.settings(); see('settings'); act.reset(); see('are you sure'); act.keep(); act.back(); act.race(); see('race'); act.home(); meta.d.lesson = 0;
  for (let i = 0; i < 6; i++) { act.start(); step(1 / 60, 20); g.skip(); step(1 / 60, 60); g.pack.forEach((p) => { p.clock.life = p.clock.age + 0.4; }); for (let j = 0; j < 4000 && g.state !== 'receipt'; j++) step(1 / 60); see(`end ${i}`); for (let j = 0; j < 6; j++) { step(1 / 60, 50); tick(1 / 60); note(all, `medal ${i}`); } see(`lesson ${i}`); }
  act.run(); see('receipt'); act.physics(); see('physics'); for (const k of ['satellite', 'lightning', 'airplane', 'rock', 'hawc', 'cms', 'icecube', 'lz', 'wimp', 'flash']) { g.ui.explain(k, g); see(k); act.back(); }
  for (let i = 0; i < 6; i++) { meta.d.tier = i; act.start(); step(1 / 60, 20); g.skip(); step(1 / 60, 200 + i * 60); setPause(true); see(`pause ${i}`); setPause(false); } return list(all);
};
