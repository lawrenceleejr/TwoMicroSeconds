// Plays the built game in headless Chromium and fails if anything is wrong:
// real clicks, keys and touches first, then every beat of a run on a fixed
// clock, then both endings. Screenshots go to --out.
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { RELAYS, unpack } from '../src/net.js';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[process.argv.indexOf('--out') + 1] || 'shots', url = new URL('../dist/index.html', import.meta.url).href; mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });

async function open(q, view) {
  const page = await browser.newPage(view), bad = []; page.on('pageerror', (e) => bad.push(e.stack)); page.on('console', (m) => { if (m.type() === 'error' || /THREE|shader|WebGL.*(INVALID|error)/i.test(m.text())) bad.push(m.text()); });
  await page.goto(url + q); await page.waitForFunction(() => document.querySelector('#title:not([hidden])')); return { page, bad, shot: (n) => page.screenshot({ path: `${out}/${n}.png` }) };
}
const wide = { viewport: { width: 1280, height: 720 } }, phone = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 };

/** A person: only the real UI, on the real clock. */
async function person(name, view, touch) {
  const { page, bad, shot } = await open('?scale=0.3', view); await page.waitForTimeout(500);
  await page.evaluate(() => localStorage.setItem('two-microseconds-v2', JSON.stringify({ lesson: 5 }))); await page.reload(); await page.waitForSelector('#title:not([hidden])'); const t0 = Date.now(); await (touch ? page.tap('#b-origin') : page.click('#b-origin')); await page.waitForSelector('#shop:not([hidden])').catch(async (e) => {
    const s = await page.evaluate(() => new Promise((ok) => { let n = 0, t = performance.now(); const f = () => { n++; if (performance.now() - t > 2000) ok({ fps: n / 2, open: [...document.querySelectorAll('.scr:not([hidden])')].map((x) => x.id), focus: document.activeElement.id }); else requestAnimationFrame(f); }; f(); })); await shot(`${name}-stuck`); throw new Error(`origins never opened after ${Date.now() - t0} ms: ${JSON.stringify(s)} ${bad.join(' | ')} ${e.message}`); }); await page.click('#shop [data-act=home]'); await page.waitForSelector('#title:not([hidden])');
  await (touch ? page.tap('#b-fall') : page.click('#b-fall')); await page.waitForSelector('#hud:not([hidden])'); await page.waitForTimeout(400);
  if (touch) await page.touchscreen.tap(300, 500); else await page.keyboard.press('Enter'); // skip the birth
  await page.waitForFunction(() => +document.getElementById('us').textContent > 0, null, { timeout: 20000 });
  if (!touch) { await page.keyboard.down('ArrowLeft'); await page.waitForTimeout(400); await page.keyboard.up('ArrowLeft'); await page.keyboard.press('Space'); }
  await page.click('#b-pause'); await page.waitForSelector('#pause:not([hidden])'); const a = await page.textContent('#us'); await page.waitForTimeout(500); assert.equal(await page.textContent('#us'), a, 'the clock must stop when paused'); await page.waitForTimeout(700); await shot(`${name}-pause`);
  await page.click('#pause [data-act=physics]'); await page.waitForSelector('#physics:not([hidden])'); await page.waitForTimeout(1100); await shot(`${name}-physics`); await page.click('#physics [data-act=back]'); await page.waitForSelector('#pause:not([hidden])');
  await page.click('#pause [data-act=settings]'); await page.waitForSelector('#settings:not([hidden])'); await page.fill('#v-music', '40'); assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('two-microseconds-v2')).music), 0.4); await page.waitForTimeout(1000); await page.click('[data-act=reset]'); await shot(`${name}-settings`); await page.click('[data-act=keep]');
  await page.click('#b-mute'); await page.click('#b-calm'); await page.click('#settings [data-act=back]'); await page.click('#b-resume'); await page.waitForTimeout(400); await page.click('#b-pause'); await page.click('#b-quit'); await page.waitForSelector('#title:not([hidden])');
  // The last run is there afterwards, and still there after closing the page.
  for (const again of [0, 1]) { if (again) { await page.reload(); await page.waitForSelector('#title:not([hidden])'); } await page.click('#title [data-act=last]'); await page.waitForSelector('#receipt.later:not([hidden])'); assert.match(await page.textContent('#receipt dl'), /top speed.*% of light speed/); await page.click('#receipt [data-act=physics]'); await page.waitForSelector('#physics:not([hidden])'); assert.deepEqual(await page.evaluate(() => [document.querySelectorAll('#physics .badge').length, document.querySelectorAll('#physics button:disabled').length]), [14, 9]); await page.click('#physics [data-k=time]'); await page.waitForSelector('#exp:not([hidden])'); for (const w of ['physics', 'receipt', 'title']) { await page.click(`.scr:not([hidden]) [data-act=back]`); await page.waitForSelector(`#${w}:not([hidden])`); } }
  await page.click('#title [data-act=settings]'); await page.click('[data-act=reset]'); await page.click('[data-act=erase]'); await page.waitForSelector('#title:not([hidden])'); const d = await page.evaluate(() => JSON.parse(localStorage.getItem('two-microseconds-v2'))); assert.deepEqual([d.runs, d.lives, d.met, d.last, d.muted, d.music], [0, [], {}, null, true, 0.4], 'reset erases progress, keeps preferences'); assert.deepEqual(bad, []); await page.close();
}

/** The director: a fixed clock, a fixed sky, every beat. */
async function director(name, view) {
  const { page, bad, shot } = await open('?test&scale=0.75', view); const run = (f, a) => page.evaluate(f, a);
  await run(() => { const { game: g, input, step, tick, audio, meta } = window.__game; g.seedFn = () => 42; g.fusionU = () => 0.9; Object.assign(meta.d.met, { hawc: 1, icecube: 1, cms: 1 }); meta.d.lesson = 5; audio.start(); window.g = g; window.step = step; window.go = (n) => { for (let i = 0; i < n; i++) { step(1 / 60); if (g.snap) g.render(); } tick(1 / 60); }; window.keep = () => g.pack.forEach((p) => { p.clock.life = 99; });
    window.fall = () => { __game.act.start(); go(20); g.skip(); go(50); }; window.to = (s) => { g.slow = null; g.dir.to('chase'); g.fall.s = g.viewS = s; g.world.live.forEach((t) => { t.end = true; }); g.world.list.forEach((e) => { if (e.s < s - 5) e.up = true; }); }; input.bot = () => 0; go(60); });
  await page.waitForTimeout(1200); await shot(`${name}-01-title`);
  await run(() => { __game.act.start(); go(104); }); await shot(`${name}-02-birth-a-proton`); await run(() => go(70)); await shot(`${name}-02-birth-b-shower`); await run(() => go(68)); await shot(`${name}-02-birth-c-muons`);
  // Nobody turns: from birth to play you only ever move along the fall.
  assert.ok(await run(() => { const p = g => [g.lead.pos.x, g.lead.pos.y, g.viewS - g.lead.pos.z], g = __game.game, a = p(g); let s = a[2]; window.__straight = () => { const b = p(g), ok = b[0] === 0 && b[1] === 0 && b[2] > s; s = b[2]; return ok; }; go(1); return __straight(); }), 'you turned');
  // The count on screen is the count you get, whether or not you sit through it.
  const count = () => run(() => [document.querySelector('#say b')?.textContent, `${__game.game.pack.length} muons`]); assert.ok(await run(() => { for (let i = 0; i < 49; i++) { go(1); if (!__straight()) return false; } return true; }), 'you turned'); { const [a, b] = await count(); assert.equal(a, b); } await shot(`${name}-02-birth-d-count`);
  await run(() => { keep(); go(125); }); // nobody may decay before they are counted
  assert.equal(await run(() => __game.game.pack.length === __game.game.shower + 1 && !__game.game.shape.group.visible && __game.game.pool.every((p) => p.m.group.scale.x === 1)), true);
  await run(() => { const g = __game.game; g.seedFn = () => 7; __game.act.start(); go(20); g.skip(); go(4); }); { const [a, b] = await count(); assert.equal(a, b); } await run(() => { __game.game.seedFn = () => 42; go(46); keep(); go(30); }); assert.equal(await run(() => __game.game.state), 'fall'); await shot(`${name}-03-thermosphere`);
  const beats = [['04-mesosphere', 1500, 60], ['05-stratosphere', 3300, 60], ['06-clouds', 5120, 60], ['07-ground', 6480, 60], ['08-hawc', 6815, 130], ['09-cms', 7965, 90], ['10-icecube', 9360, 120], ['11-deep', 10200, 60]];
  for (const [n, s, k] of beats) { await run(([s, k]) => { to(s); keep(); go(k); }, [s, k]); await page.waitForTimeout(350); await shot(`${name}-${n}`); }
  // Every kind of thing can be met, touched, zapped and thrown away.
  const speed = () => run(() => { const e = document.querySelector('#speed'), r = e.getBoundingClientRect(); return !e.hidden && r.right <= innerWidth && r.bottom < innerHeight * 0.4 && /^\d\d\.\d{2,3}$/.test(document.querySelector('#sp-b').textContent); });
  assert.ok(await speed(), 'v/c must be on screen');
  const kinds = await run(() => { const { game: g, step } = __game, seen = new Set(); to(200); for (const e of g.world.list) { if (seen.has(e.k)) continue; seen.add(e.k); const t = g.world.spawn({ ...e, ph: null, s: g.s + 14, aim: 0, x: g.x }, g); if (t.zapped) t.zapped(g); g.zap(); step(1 / 60, 40); keep(); } return [...seen]; }); assert.ok(kinds.length >= 25, `only ${kinds}`);
  // Hand-off, then the end.
  // What is buried never bounces: it keeps its size, and fades in smoothly.
  assert.deepEqual(await run(() => { fall(); keep(); to(7000); let n = 0, bad = 0; const was = new Map(); for (let i = 0; i < 90; i++) { keep(); step(1 / 60); for (const t of g.world.live) if (t.buried) { const v = was.get(t); if (Math.abs(t.root.scale.x - 1) > 1e-6 || (v !== undefined && (t.veil < v || t.veil > v + 0.12))) bad++; if (v === undefined) { n++; if (t.veil > 0.3 && t.s - g.s > 170) bad++; } was.set(t, t.veil); } } return [n > 5, bad]; }), [true, 0]);
  await run(() => { to(3000); keep(); go(20); __game.game.pack.find((p) => p.m === __game.game.lead).clock.life = 0; go(25); }); await shot(`${name}-12-handoff`);
  await run(() => { const g = __game.game; for (let i = 0; i < 6 && g.state === 'fall'; i++) { g.pack.forEach((p) => { p.clock.life = 1 + Math.random(); p.clock.age = p.clock.life; }); step2(); } function step2() { __game.step(1 / 60, 3); } go(20); }); assert.equal(await run(() => __game.game.state), 'decay'); assert.ok(await speed(), 'v/c must stay through the decay'); await shot(`${name}-13-decay`);
  await run(() => go(300)); assert.equal(await run(() => __game.game.state), 'receipt'); await page.waitForTimeout(1200); await shot(`${name}-14-receipt`);
  await run(() => { __game.meta.d.papers = 1e5; for (let i = 1; i < 7; i++) __game.meta.choose(i); __game.act.shop(); go(2); }); await page.waitForTimeout(1200); await shot(`${name}-15-origins`);
  // The finale, as the particle it was always about.
  await run(() => { fall(); keep(); to(11125); keep(); go(110); }); assert.equal(await run(() => __game.game.state), 'discover'); await shot(`${name}-16-lz`);
  for (const [n, k] of [['17-rise', 480], ['18-wind', 480], ['18-sun', 380]]) { await run((k) => go(k), k); await page.waitForTimeout(400); await shot(`${name}-${n}`); if (n !== '17-rise') assert.ok(await run(() => { const q = __game.game.cosmos; return q.full && q.wind.visible && !__game.game.world.root.visible && document.querySelector('#ruler span').textContent; }), n); }
  for (const [n, k] of [['19-galaxy', 460]]) { await run((k) => go(k), k); await page.waitForTimeout(500); await shot(`${name}-${n}`); } await run(() => { for (let i = 0; i < 1500 && !__game.game.cosmos.blip.visible; i++) step(1 / 60); go(12); }); assert.ok(await run(() => { const c = __game.game.cosmos; return c.dark && c.blip.visible && !c.disc.visible; }), 'one little flash'); await shot(`${name}-19-the-flash`); await run(() => go(540)); assert.equal(await run(() => __game.game.state), 'receipt'); assert.ok(await run(() => __game.meta.d.discovered && __game.meta.d.met.wimp && __game.meta.d.met.flash)); assert.equal(await page.getAttribute('#exp .cite a', 'href'), 'https://arxiv.org/abs/2609.02823'); assert.ok(await page.isVisible('#exp svg.draw')); await page.waitForTimeout(2400);
  assert.match(await page.textContent('#exp .tally'), /papers? about you[^]*LZ60/); await shot(`${name}-20-counted`);
  assert.doesNotMatch(await page.evaluate(() => document.body.textContent), /WIMP/);
  // The second time you can skip to the question, and afterwards the world comes back.
  await run(() => { fall(); keep(); to(11125); keep(); go(20); go(480); g.skip(); go(3); }); await page.click('#exp [data-act=run]'); assert.ok(await page.isVisible('#receipt .tally')); await page.waitForTimeout(1200); await shot(`${name}-20-receipt-lz`); await run(() => { fall(); }); assert.ok(await run(() => __game.game.world.root.visible && __game.game.sky.mesh.visible && !__game.game.cosmos.on));
  // The first time in each detector ends the run and explains it; the second doesn't.
  await run(() => { __game.meta.d.met = {}; __game.meta.d.tier = 0; });
  for (const [k, s] of [['hawc', 6815], ['cms', 8025], ['icecube', 9400]]) { await run((s) => { fall(); keep(); to(s); go(90); }, s); assert.equal(await run(() => __game.game.state), 'counted', k); if (k === 'hawc') await shot(`${name}-21-counted`); await run(() => go(200)); assert.equal(await run(() => __game.game.state), 'receipt'); assert.ok(await page.isVisible('#exp svg.draw')); await page.waitForTimeout(2600); await shot(`${name}-22-${k}`); }
  // Falls that hit nothing new: five lessons, then the plain receipt.
  await run(() => { __game.meta.d.lesson = 0; __game.meta.d.hits = { satellite: 2, lightning: 2, airplane: 2 }; }); for (let i = 0; i < 6; i++) { await run(() => { fall(); const g = __game.game; g.pack.forEach((p) => { p.clock.life = 0.4 + Math.random(); }); for (let n = 0; n < 3000 && g.state !== 'receipt'; n++) __game.step(1 / 60); go(1); }); assert.equal(await page.isVisible('#exp.lesson svg.draw'), i < 5, `lesson ${i}`); if (i < 5) { await page.waitForTimeout(2400); await shot(`${name}-24-lesson${i + 1}`); } }
  await run(() => { __game.meta.d.hits = {}; });
  // Hit something with a story for the first time and that run ends with it, once.
  for (const k of ['satellite', 'lightning', 'airplane']) for (const again of [0, 1]) { await run((k) => { fall(); const g = __game.game, t = { x: 0, y: 0, s: g.s }; if (k === 'lightning') g.reward(1, k, t); else g.hazard(1, k, t, ['#fff']); g.pack.forEach((p) => { p.clock.life = 0.01; }); for (let n = 0; n < 900 && g.state !== 'receipt'; n++) __game.step(1 / 60); go(1); }, k); assert.equal(await page.isVisible('#exp.lesson svg.draw'), !again, `${k} ${again}`); if (!again) { await page.waitForTimeout(1500); await shot(`${name}-25-${k}`); } }
  await run(() => { fall(); keep(); to(8025); __game.meta.d.met = {}; go(290); });
  await page.click('#exp [data-act=run]'); await page.waitForSelector('#receipt:not([hidden])'); await page.waitForTimeout(1100); await shot(`${name}-23-counted-receipt`); await run(() => { __game.meta.d.met = { hawc: 1 }; fall(); keep(); to(6815); go(90); }); assert.equal(await run(() => __game.game.state), 'fall');
  assert.deepEqual(bad, []); await page.close();
}

/** The camera never teleports, except on an authored cut. */
async function dolly() {
  const { page } = await open('?test&scale=0.1', { viewport: { width: 320, height: 180 } });
  const worst = await page.evaluate(() => { const { game: g, act, step } = __game; g.seedFn = () => 42; g.dir.shake = () => {}; __game.meta.d.met = { hawc: 1, icecube: 1, cms: 1 }; step(1 / 60, 30); act.start(); let w = { d: 0 }, p = null, q = null; const run = (n) => { for (let i = 0; i < n; i++) { g.pack.forEach((m) => { m.clock.life = 99; }); step(1 / 60); const c = g.cam.position, a = g.cam.quaternion; if (p) { const d = c.distanceTo(p), r = a.angleTo(q); if (d > w.d) w = { ...w, d, at: `${g.state}/${g.dir.name}@${g.s | 0}` }; if (r > (w.r || 0)) w = { ...w, r, rAt: `${g.state}/${g.dir.name}@${g.s | 0}` }; } p = c.clone(); q = a.clone(); } }; run(60 * 9); g.fall.s = g.viewS = 6700; run(60 * 20); act.start(); run(60 * 6); return w; });
  console.log('fastest camera move per frame', worst); assert.ok(worst.d < 1.6 && worst.r < 0.12, 'camera jumped'); await page.close();
}
/** Two phones and a wire: code, both ready, same dice, one winner, again, and
 *  what happens when someone walks away. The wire is a relay, so no network. */
async function race() {
  const A = await open('?test&scale=0.5', phone), B = await open('?test&scale=0.5', wide), hosts = new Map(), box = { a: [], b: [] }, late = {};
  for (const [me, q] of [['a', A], ['b', B]]) { const peer = me === 'a' ? 'b' : 'a'; await q.page.exposeFunction('__send', (m) => { box[peer].push(m); if (m.k === 'at') late[peer] = m; }); await q.page.exposeFunction('__host', (c) => { hosts.set(c, me); }); await q.page.exposeFunction('__find', (c) => hosts.has(c));
    await q.page.evaluate(() => { const { race: r } = __game; r.wire = ({ code, host, on }) => { window.__on = on; let up = host; if (host) __host(code); else __find(code).then((y) => (y ? (up = true, on.open(), __send('open')) : on.fail('nobody'))); return { send: (m) => __send(m), close() { if (up) __send('close'); } }; }; const { game: g, step, tick } = __game; g.pack && (window.go = (n) => { for (let i = 0; i < n; i++) { r.frame(1 / 60); step(1 / 60); if (g.snap) g.render(); } tick(1 / 60); }); __game.input.bot = () => 0; go(10); }); }
  const pump = async () => { for (let k = 0; k < 6; k++) for (const [me, q] of [['a', A], ['b', B]]) { const L = box[me].splice(0); if (L.length) await q.page.evaluate((L) => { for (const m of L) m === 'open' ? __on.open() : m === 'close' ? __on.close() : __on.data(m); }, L); } };
  const both = async (n, f = 12) => { for (let i = 0; i < n; i += f) { await Promise.all([A, B].map((q) => q.page.evaluate((f) => go(f), f))); await pump(); } };
  await A.page.click('[data-act=race]'); await A.page.waitForSelector('#race.menu'); await A.page.waitForTimeout(900); await A.shot('race-01-menu'); await A.page.click('[data-act=host]'); const code = await A.page.textContent('#race .code'); assert.match(code, /^[B-Z]{4}$/); await A.page.waitForTimeout(900); await A.shot('race-02-host');
  await B.page.click('[data-act=race]'); await B.page.fill('#code', 'BBBB' === code ? 'CCCC' : 'BBBB'); await B.page.keyboard.press('Enter'); await B.page.waitForSelector('#race.menu .note'); await B.page.click('#code'); await B.page.keyboard.type(code.toLowerCase()); await B.page.keyboard.press('Enter'); await B.page.waitForTimeout(100); await pump(); await B.page.waitForSelector('#race.ready'); await A.page.waitForSelector('#race.ready');
  await B.page.click('#race .go'); await pump(); await A.page.waitForSelector('#race .note'); await A.page.waitForTimeout(900); await A.shot('race-03-ready'); await A.page.click('#race .go'); await pump(); await A.page.waitForTimeout(500);
  await both(395); const dice = (q) => q.page.evaluate(() => [__game.game.seed, __game.game.pack.map((p) => p.clock.life), __game.game.world.list.map((e) => [e.k, e.s | 0, e.x])]); assert.deepEqual(await dice(A), await dice(B), 'both phones must have the same sky and the same lifetimes'); assert.equal(await A.page.evaluate(() => __game.game.state), 'fall');
  for (const q of [A, B]) await q.page.evaluate(() => { __game.game.pack.forEach((p) => { p.clock.life = 9; }); }); await B.page.evaluate(() => { __game.game.fall.s += 60; }); await both(60); await A.page.waitForTimeout(400); await A.shot('race-04-chasing'); assert.ok(await A.page.isVisible('#foeat')); assert.match(await A.page.textContent('#foeat'), /ahead/); assert.match(await B.page.textContent('#foeat'), /behind/);
  await A.page.click('#b-pause'); const s0 = await A.page.evaluate(() => __game.game.s); await both(24); assert.ok(await A.page.evaluate(() => __game.game.s) > s0, 'nobody can stop a race'); await A.page.click('#b-resume');
  const drop = (q) => q.page.evaluate(() => { __game.game.pack.forEach((p) => { p.clock.life = p.clock.age + 0.001; }); }); for (let i = 0; i < 5; i++) { await drop(A); await both(12); } await both(420); await A.page.waitForSelector('#race.result'); await A.page.waitForTimeout(900); await A.shot('race-05-waiting'); assert.match(await A.page.textContent('#race'), /still falling/);
  for (let i = 0; i < 5; i++) { await drop(B); await both(12); } await both(420); for (const [q, w] of [[A, 'they won'], [B, 'you won']]) assert.equal(await q.page.textContent('#race h2'), w); await A.page.waitForTimeout(1000); await A.shot('race-06-lost'); await B.shot('race-07-won');
  const old = { ...late }; await A.page.click('#race .go'); await pump(); await B.page.click('#race .go'); await pump(); await A.page.waitForTimeout(500); for (const [me, q] of [['a', A], ['b', B]]) await q.page.evaluate((m) => __on.data(m), old[me]); await both(395); assert.deepEqual(await dice(A), await dice(B));
  // Nothing from the last race may leak into this one.
  await both(240); for (const q of [A, B]) { const r = await q.page.evaluate(() => { const r = __game.race.rival; return { p: r.path, told: r.told, e: r.e }; }); assert.ok(!r.told && !r.e, 'told they had finished'); assert.ok(r.p.length > 8 && r.p[0][1] < 30 && r.p.every(([t, s], i) => !i || (t > r.p[i - 1][0] && s >= r.p[i - 1][1])), `their line: ${JSON.stringify(r.p.slice(0, 4))} of ${r.p.length}`); }
  await B.page.click('#b-pause'); await B.page.click('#b-quit'); await pump(); assert.match(await A.page.textContent('#hint'), /they left/);
  for (let i = 0; i < 5; i++) { await drop(A); await both(12); } await both(300); assert.equal(await A.page.textContent('#race h2'), 'they left'); await A.page.click('#race [data-act=home]'); await A.page.waitForSelector('#title:not([hidden])');
  await A.page.evaluate(() => { __game.meta.d.lesson = 5; __game.act.start(); go(20); __game.game.skip(); go(50); }); assert.equal(await A.page.evaluate(() => !!__game.game.duel || __game.race.on), false, 'and then it is an ordinary fall again');
  assert.deepEqual([...A.bad, ...B.bad], []); await A.page.close(); await B.page.close();
}
/** The connection itself, through pretend relays: one that is down, one that
 *  loses its line, a guest who is early, a host who left for another app, and
 *  a third person with the same code. */
async function wire() {
  const subs = new Set(), relay = (dead) => (ws) => { if (dead) return ws.close(); const me = { ws, t: '' }; ws.onMessage((d) => { const b = new Uint8Array(d), [ps] = unpack(b); for (const [h, p] of ps) { if (h === 0x10) ws.send(Buffer.from([0x20, 2, 0, 0])); else if (h === 0x82) { me.t = Buffer.from(p.slice(4, 4 + p[2] * 256 + p[3])).toString(); subs.add(me); ws.send(Buffer.from([0x90, 3, 0, 1, 0])); } else if (h === 0x30) { const t = Buffer.from(p.slice(2, 2 + p[0] * 256 + p[1])).toString(); for (const s of subs) if (s.t === t && s.up !== false) s.ws.send(Buffer.from(b)); } else if (h === 0xc0) ws.send(Buffer.from([0xd0, 0])); } }); ws.onClose(() => { subs.delete(me); ws.close(); }); };
  const mk = async () => { const page = await browser.newPage(phone), bad = []; page.on('pageerror', (e) => bad.push(e.stack)); for (const [i, u] of RELAYS.entries()) await page.routeWebSocket(u, relay(i === 1)); await page.goto(`${url}?test&scale=0.1`); await page.waitForFunction(() => window.__game); await page.evaluate(() => { let l = performance.now(); setInterval(() => { const n = performance.now(); __game.tick(Math.min(0.05, (n - l) / 1000)); l = n; }, 50); }); return { page, bad }; };
  const [A, B, C] = await Promise.all([mk(), mk(), mk()]), phase = (q, p, t = 15000) => q.page.waitForFunction((p) => __game.race.phase === p, p, { timeout: t });
  await A.page.evaluate(() => __game.act.race()); await A.page.evaluate(() => __game.act.host()); const code = await A.page.textContent('#race .code');
  await A.page.evaluate(() => { window.__dial = __game.race.link.lines.map((l) => l.dial.bind(l)); __game.race.link.lines.forEach((l) => { l.dial = () => {}; l.drop(); }); }); // the host is off sending the code
  await B.page.evaluate((c) => { __game.race.menu(); __game.race.join(c); }, code); await B.page.waitForSelector('#race .note', { timeout: 12000 }); assert.equal(await B.page.evaluate(() => __game.race.phase), 'joining');
  await A.page.evaluate(() => { __game.race.link.lines.forEach((l) => { delete l.dial; }); document.dispatchEvent(new Event('visibilitychange')); }); await Promise.all([phase(A, 'ready'), phase(B, 'ready')]);
  await C.page.evaluate((c) => { __game.race.menu(); __game.race.join(c); }, code); await C.page.waitForFunction(() => /already racing/.test(document.querySelector('#race .note')?.textContent)); assert.equal(await A.page.evaluate(() => __game.race.phase), 'ready');
  await Promise.all([A, B].map((q) => q.page.evaluate(() => __game.race.press()))); await Promise.all([A, B].map((q) => q.page.waitForFunction(() => __game.game.state === 'fall' && __game.race.rival.s > 30, null, { timeout: 25000 }))); assert.equal(await A.page.evaluate(() => __game.game.seed), await B.page.evaluate(() => __game.game.seed));
  await A.page.evaluate(() => { __game.game.pack.forEach((p) => { p.clock.life = 99; }); /* a muon that decays stops, line or no line */ __game.race.link.lines.slice(0, 3).forEach((l) => l.again()); }); const s = await B.page.evaluate(() => __game.race.rival.s); await B.page.waitForFunction((s) => __game.race.rival.s > s + 60, s, { timeout: 25000 }); // a line can drop mid-race
  await B.page.evaluate(() => { __game.act.home(); }); await A.page.waitForFunction(() => __game.race.gone, null, { timeout: 5000 }); assert.deepEqual([...A.bad, ...B.bad, ...C.bad], []); await Promise.all([A, B, C].map((q) => q.page.close()));
}
const only = process.argv.includes("--only") ? process.argv[process.argv.indexOf("--only") + 1] : "";
const all = [['person, desktop', () => person('desk', wide)], ['person, phone', () => person('phone', phone, true)], ['director, wide', () => director('wide', wide)], ['director, tall', () => director('tall', phone)], ['camera', dolly], ['race', race], ['wire', wire]].filter(([n]) => n.includes(only));
// The people run on the real clock, so they go first: the others would starve
// them of the one software GPU on a small machine.
// So does the wire, which goes last. Never more than three pages at once:
// a machine with no graphics card can't draw more than that in time.
const res = []; for (const f of [(n) => n.startsWith('person'), (n) => n.startsWith('director'), (n) => !/^(person|director|wire)/.test(n), (n) => n === 'wire']) res.push(...(await Promise.allSettled(all.filter(([n]) => f(n)).map(([, g]) => g())))); await browser.close(); let ok = true; res.forEach((r, i) => { console.log(r.status === 'fulfilled' ? 'ok  ' : 'FAIL', all[i][0], r.reason?.stack?.slice(0, 1200) || ''); ok &&= r.status === 'fulfilled'; }); process.exit(ok ? 0 : 1);
