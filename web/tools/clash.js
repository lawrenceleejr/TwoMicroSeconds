// Runs in the page. Every piece of text on screen, and which of them collide.
window.clash = () => {
  const out = [], ui = document.getElementById('ui'), seen = [], W = innerWidth, H = innerHeight, walk = document.createTreeWalker(ui, NodeFilter.SHOW_TEXT), alpha = new Map();
  const vis = (e) => { if (alpha.has(e)) return alpha.get(e); let a = 1; const c = getComputedStyle(e); if (c.display === 'none' || c.visibility === 'hidden') a = 0; else a = +c.opacity * (e === ui ? 1 : ((p) => (p ? shown(p) : 1))(e.parentElement)); alpha.set(e, a); return a; };
  const shown = (e) => { let a = 1; for (let q = e; q && q !== ui.parentElement; q = q.parentElement) { const c = getComputedStyle(q); if (c.display === 'none') return 0; a *= +c.opacity; } return a; };
  for (let n; (n = walk.nextNode());) {
    const t = n.textContent.trim(), e = n.parentElement; if (!t || vis(e) < 0.2) continue; const r = document.createRange(); r.selectNodeContents(n); let own = e; while (own.parentElement !== ui && !own.parentElement.matches('.scr,#hud') && !own.matches('li,p,h2,b,dt,dd,button,text,figure,#words>span,#tags>span')) own = own.parentElement;
    for (const b of r.getClientRects()) { if (b.width < 2) continue; const k = b.height * 0.2, q = { t: t.slice(0, 34), own, e, a: b.left, b: b.right, c: b.top + k, d: b.bottom - k }; if (q.d < 0 || q.c > H) continue; seen.push(q); }
  }
  const id = (q) => { let p = q.e; while (p !== ui && !p.id) p = p.parentElement; return `${p.id}“${q.t}”`; };
  for (let i = 0; i < seen.length; i++) { const p = seen[i]; if ((p.a < -1 || p.b > W + 1)) out.push(`${id(p)} runs off the screen`); for (let j = 0; j < i; j++) { const q = seen[j]; if (p.own === q.own) continue; const w = Math.min(p.b, q.b) - Math.max(p.a, q.a), h = Math.min(p.d, q.d) - Math.max(p.c, q.c); if (w > 1 && h > 1) out.push(`${id(q)} × ${id(p)}`); } }
  return out;
};
