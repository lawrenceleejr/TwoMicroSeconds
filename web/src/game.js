// The game: one state machine, one clock, and everything that reacts to it.
import * as THREE from 'three';
import { Sky } from './render/sky.js';
import { Post } from './render/post.js';
import { Director, shotList } from './render/cameras.js';
import { U, lin } from './render/glsl.js';
import { FACE_UP, Muon, Trail } from './actors/muon.js';
import { Motes, Particles, SHAPE } from './actors/particles.js';
import { Bolts } from './actors/bolt.js';
import { BIRTH, Shower } from './actors/shower.js';
import { COSMOS, Cosmos } from './world/cosmos.js';
import { World } from './world/world.js';
import { Chain, Clock, Fall, gammaOf, LEARNING, shareOf, siblings, SHOWER_MAX } from './core/physics.js';
import { DETECTORS, LAYERS, S, X_LIMIT, depthM, layerAt, underground, altitudeKm, AMBER, CORAL, CREAM, TEAL } from './core/atmos.js';
import { PAPERS, papers, TIERS, Tasks, ways, wishes } from './core/meta.js';
import { ABOUT, Lessons } from './core/facts.js';
import { STEP } from './audio/song.js';
import { COURSE, ENCOUNTERS, EXPERIMENTS } from './core/experiments.js';
import { clamp, damp, ease, inv, lerp, rng, sat, smooth, Spring } from './core/math.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
// You are gold. Teal and red are spoken for: they mean faster and slower.
const RIMS = ['#ffc06a', '#7fb8ff', '#e6d3ff', '#8d7dff', '#ffdcb8', '#6fc9ff', '#c9b2ff', '#9fd0ff', '#f3e2ff'];
const SLOTS = [[-3.3, 0.5, -2.2], [3.3, 0.3, -2.8], [-5.6, 1.2, -5.2], [5.6, 1.0, -5.8], [0.2, 2.3, -7.5], [-7.9, 2.0, -8.6], [7.9, 1.8, -9.2], [-2.6, 3.4, -10.8]];
const HIT = 0.77; // how hard collisions hit, for what each thing says it weighs
const MOTE = [lin('#cfd6ff'), lin('#ffd9b8'), lin('#9fe4ff'), lin('#ffb47a')];

export class Game {
  constructor({ renderer, ui, audio, input, meta }) {
    Object.assign(this, { renderer, ui, audio, input, meta });
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(50, 1, 0.3, 6000); this.sky = new Sky(); this.post = new Post(renderer); this.world = new World();
    this.earned = []; // badges you have and haven’t been shown yet
    this.fx = new Particles(1100); this.motes = new Motes(420); this.bolts = new Bolts(6); this.shape = new Shower(); this.cosmos = new Cosmos(); this.dir = shotList(new Director(this.cam)); this.dir.calm = meta.d.calm;
    this.scene.add(this.sky.mesh, this.sky.stars, this.world.root, this.fx.mesh, this.motes.mesh, this.bolts.group, this.shape.group, this.cosmos.group);
    this.pool = RIMS.map((rim, i) => { const m = new Muon({ radius: i ? 0.5 : 0.62, rim, seed: i * 1.7 }); const t = new Trail({ width: i ? 0.17 : 0.30, b: rim, n: i ? 40 : 72 }); this.scene.add(m.group, t.mesh); return { m, t, i, z: new Spring(0, 1.1, 0.8), dx: new Spring(0, 2.6, 0.6), dy: new Spring(0, 1.2, 0.6) }; });
    this.foe = { m: new Muon({ radius: 0.58, color: '#ff9ddf', rim: '#ff3fa8', seed: 4.2 }), t: new Trail({ width: 0.26, a: '#ffe3f5', b: '#ff5cb8', c: '#b03fff' }) }; this.foe.m.group.visible = this.foe.t.mesh.visible = false; this.scene.add(this.foe.m.group, this.foe.t.mesh); this.duel = null; this.rival = null;
    this.time = 0; this.aspect = 1; this.graveX = V(); this.rise = 0; this.orbitT = 2.3; this.orbitDir = 1; this.scale = new Spring(1, 2.2, 1); this.thin = new Spring(1, 1.7, 0.42); this.hitstop = 0; this.photos = [];
    this.fusionU = Math.random; this.seedFn = () => (Math.random() * 1e9) | 0; this.toTitle(true);
  }
  get s() { return this.viewS; }
  get playing() { return this.state === 'fall'; }
  /** Held in place to be looked at. */
  get posed() { return !!(this.slow?.then || this.met || this.state === 'discover'); }
  get under() { return underground(this.viewS); }

  // ------------------------------------------------------------- states ----
  #blank() {
    this.world.clear(this); this.surfing = 0; this.chain = new Chain(); this.vx = 0; this.x = 0; this.lasso = null; this.zapCd = 0; this.back = 0; this.glitch = 0; this.danger = 0; this.white = 0; this.tally = []; this.log = []; this.shown = -1; this.run = { us: 0, lab: 0 }; this.dragIn = 0; this.trip = null; this.photos = []; this.marks = new Set(); this.slow = null; this.rideN = 0; this.missT = 0; this.deepest = null; this.ended = null; this.met = null; this.youT = 0; this.phasedOn = false; this.rideT = 0; this.rise = 0; this.after = 0; this.relay = []; this.parked = []; this.halt = null; this.stop = 0;
    this.shape.end(); this.cosmos.end(); this.sky.mesh.visible = true; this.fx.behind = 12; this.world.root.visible = true; this.pool.forEach((p) => { p.m.group.scale.setScalar(1); p.m.group.visible = p.t.mesh.visible = false; p.t.clear(); p.live = false; p.you = 0; p.m.mood = 'calm'; p.m.worry = 0; p.dx.snap(0); p.dy.snap(0); p.z.snap(0); }); this.dir.reset?.();
    this.#wish([]);
  }
  /** What somebody would like to know this time. Doing it gets written up. */
  #wish(list) { this.tasks = new Tasks(list, (t) => { this.publish('todo', 'to-do', t.pays); this.ui.task(t); this.audio.play('task'); if (this.tasks.perfect && list.length > 1) this.ui.say('all of it', 'A++', 'gold'); }); }
  toTitle(first) {
    this.duel = null; this.#blank(); this.state = 'title'; this.viewS = -60; this.fall = new Fall({ tier: 0, immortal: true }); this.fall.rate = 5; this.pack = [this.#join(this.pool[0], new Clock(0.5))]; this.lead = this.pool[0].m; this.lead.pos.set(0, 0, 0);
    this.world.i = 0; this.world.list = [{ k: 'aurora', s: 130, x: -16, seed: 0.3, side: -1, len: 320 }, { k: 'satellite', s: 62, x: 17, y: 8, seed: 0.4, side: 1 }]; this.dir.to('title', first ? 0 : 1.6); this.audio.mode('fall'); this.ui.title(this.meta);
  }
  /** Restart is instant: same hands, new dice. */
  begin(duel = null) {
    this.#walk(); this.audio.start();
    this.duel = duel; this.#blank(); const tier = duel ? 0 : this.meta.d.tier; this.lives = duel && rng(duel.seed ^ 0x5bd1e995); this.prevBest = this.meta.d.best; this.seed = duel?.seed ?? this.seedFn(); this.state = 'birth'; this.t = 0; this.scale.snap(1); this.thin.snap(1); const easy = duel ? null : LEARNING[this.meta.d.lesson]; this.shower = easy?.shower ?? siblings(this.seed, tier); this.fall = new Fall({ tier, bonus: TIERS[tier].gamma, energy: TIERS[tier].muon, immortal: true, push: easy?.push ?? 1, start: easy?.start ?? 0 }); this.pace = clamp(Math.sqrt(this.fall.rate / 61), 1, 1.9); this.world.load(this.seed, this.pace, this, easy?.scene); if (easy) this.world.list = this.world.list.filter((e) => e.k !== 'sibling' && e.k !== 'balloon'); if (!duel && !easy && this.meta.known) this.#wish(wishes(this.seed, tier, this.world.list)); this.fall.s = 0; const deal = rng(this.seed ^ 0x51a7c3d); this.shares = () => shareOf(deal);
    this.pack = []; this.lead = this.pool[0].m; this.lead.pos.set(0, 0, 0); this.beat = 0; this.drift = 0; this.viewS = this.birthS = -(BIRTH.END - BIRTH.TURN) * (this.fall.rate + BIRTH.DRIFT) / 2; this.fx.behind = 200; this.dice = Array.from({ length: this.shower + 1 }, () => this.#clock()); { const wide = this.aspect < 0.85 ? 0.62 : 1; this.shape.begin(this.shower + 1, this.seed, SLOTS.map(([x, y, z]) => [x * wide, y, z]), this.fall.rate); } this.dir.to('birth', 0.6, ease.sine); this.ui.birth(this.meta.view(tier)); this.audio.mode('fall'); this.lift = 0; this.bumps = 0; this.pulse = 0; this.audio.rewind(); this.audio.play('streak', { after: BIRTH.HIT - 1.15 }); this.first = !this.meta.d.seenIntro; this.meta.d.runs++; this.lessons = new Lessons(this.meta.d.facts, this.meta.d.runs, this.first ? 9.5 : 2.5); if (TIERS[tier].muon > 50 && !duel) this.lessons.cue('calm');
  }
  /** In a race the dice are shared: the nth muon lives as long on both phones. */
  #clock() { return this.lives ? new Clock(this.lives()) : new Clock(); }
  #join(p, clock, x = 0, y = 0, z = 0) { p.live = true; p.clock = clock; p.share = p.i && this.shares ? this.shares() : 1; p.m.group.visible = p.t.mesh.visible = true; p.t.clear(); p.m.scale.snap(0.001).kick(9); p.dx.snap(x); p.dy.snap(y); p.z.snap(z); p.m.pos.set(x, y, z); p.m.mood = 'calm'; p.in = 0; return p; }
  /** Four beats: the hit, the muons one by one, the turn, and off you go. */
  #birth(dt) {
    const t = (this.t += dt), B = BIRTH, w = this.shape, tr = B.END - B.TURN, q = sat((t - B.TURN) / tr), at = V(), v0 = B.DRIFT, dv = this.fall.rate - v0; // from their drift to your speed, without a pause
    this.viewS = -tr * (v0 * (1 - q) + dv * (1 - q * q) / 2); this.drift = t > B.HIT ? v0 + dv * q : 0; w.update(t, this.viewS - this.birthS); this.world.root.visible = q > 0.2; // nothing else in the picture until you look down
    if (t < B.HIT) { const h = w.world(at.copy(w.head)); if (t > B.HIT * 0.44) for (let i = 0; i < 2; i++) this.fx.emit({ x: h.x + (Math.random() - 0.5) * 2.4, y: h.y, s: this.viewS - h.z + (Math.random() - 0.5) * 2.4, vx: -5, vs: -9, color: i ? '#fff6df' : '#ffcf8a', size: 0.8, grow: -1, life: 0.6, glow: 2 }); }
    else if (this.beat < 1) {
      this.beat = 1; const h = w.world(at.copy(w.head)), s = this.viewS - h.z; this.audio.play('collide'); this.audio.play('cascade'); this.dir.shake(0.75); this.dir.punch(-34, 0, 0.3); this.flashW = 0.5; this.fx.burst(60, h.x, h.y, s, { speed: 46, fwd: 14, colors: ['#fff6df', AMBER, '#c3b0ff'], shape: SHAPE.STREAK, size: 0.4, life: 0.8, glow: 2.4 }); this.fx.emit({ x: h.x, y: h.y, s, color: '#ffffff', shape: SHAPE.STAR, size: 26, grow: -60, life: 0.35, glow: 3 });
      for (let i = 0; i < 2; i++) this.fx.emit({ x: h.x, y: h.y, s, color: [CREAM, '#c3b0ff'][i], shape: SHAPE.RING, size: 3, grow: 64 - i * 26, life: 0.7, glow: 1.4 });
    }
    w.born.forEach((b, i) => {
      if (b.out || t < b.at) return; b.out = true; const o = w.world(b.p.clone()), p = this.#join(this.pool[i], this.dice[i], o.x, o.y, o.z); p.you = i ? 0 : 1; this.pack.push(p); if (!i) this.lead = p.m; p.m.startle(1); this.beat = 2; this.audio.play('muon', { i: this.pack.length - 1 });
      const s = this.viewS - o.z; this.fx.burst(i ? 10 : 22, o.x, o.y, s, { fwd: v0 * 0.6, speed: i ? 9 : 14, colors: i ? ['#c3b0ff', '#aaa6d8'] : ['#fff6df', AMBER], size: 0.5, life: 0.6 }); this.fx.emit({ x: o.x, y: o.y, s, vs: v0, color: i ? '#aaa6d8' : AMBER, shape: SHAPE.RING, size: 1, grow: i ? 16 : 30, life: 0.5, glow: 1.3 });
      if (!i) this.pack.sort((a, c) => a.i - c.i);
    });
    if (this.beat === 2 && t > B.TURN) { this.beat = 3; this.audio.play('sibling'); }
    if (this.beat === 3 && t > B.TURN + 0.25) { this.beat = 4; this.ui.born(this.pack.length); }
    // Every one of them keeps to its line, at full speed, all the way to its seat:
    // only the camera turns. Far away they are drawn bigger, or you'd never see them.
    const e = ease.inOut(q); this.pack.forEach((p) => {
      const { x, y, z } = p.m.pos; w.muon(p.i, t, p.m.pos); w.follow(p.i, p.m.pos); p.m.group.scale.setScalar(lerp(p.i ? 2.2 : 3, 1, e));
      for (const [s, was, now] of [[p.dx, x, p.m.pos.x], [p.dy, y, p.m.pos.y], [p.z, z, p.m.pos.z]]) { s.snap(now); if (dt > 0 && q) s.v = (now - was) / dt; } // so nothing jolts when the springs take over
    });
    const you = w.tags[3]; you.on = (this.beat === 2 || this.beat === 3) && w.born[0].out; you.p.copy(this.lead.pos).add(V(-2.2, 0, -5));
    if (t >= B.END) { this.dir.to('chase', 0.5); this.#fallNow(); }
  }
  #fallNow() {
    if (this.beat < 4) { this.beat = 4; this.fx.live.forEach((p) => { p.life = 0; }); this.pack = this.shape.born.map((_, i) => { const h = i ? SLOTS[i - 1] : [0, 0, 0], p = this.#join(this.pool[i], this.dice[i], ...h); p.you = i ? 0 : 1; return p; }); this.lead = this.pool[0].m; this.dir.to('chase', 0.35); this.ui.born(this.pack.length); }
    this.shape.end(); this.fx.behind = 12; this.world.root.visible = true; this.pack.forEach((p) => p.m.group.scale.setScalar(1));
    this.state = 'fall'; this.youT = this.meta.d.runs < 6 ? 5 : 3; this.viewS = 0; this.fall.s = 0; this.lead.pos.set(0, 0, 0); this.x = 0; this.ui.play(this); if (this.first) this.ui.intro();
  }
  skip() { if (this.duel) return; if (this.state === 'birth' && this.t > 0.25) this.#fallNow(); else if (this.state === 'discover' && this.t > (this.meta.d.met.flash ? 7 : COSMOS.FROM + COSMOS.S2)) { this.t = this.dur; this.cosmos.finish(); } else if (this.state === 'counted' && this.t > 1.4) this.t = 9; }

  // ----------------------------------------------------- what props call ----
  sfx(n, o) { this.audio.play(n, o); }
  arp(kind, n) { this.rideN++; const f = kind === 'radio' ? [0, 3, 1, 4, 2, 5] : kind === 'tunnel' ? [0, 2, 4, 6, 5, 3, 1] : [0, 2, 4, 5, 7, 5, 4, 2, 1, 3]; this.audio.play('ride', { i: f[this.rideN % f.length] + (Math.floor(n / 16) % 3), pan: Math.sin(this.rideN) * 0.4 }); }
  #pan(x) { return clamp((x - this.lead.pos.x) / 12, -0.8, 0.8); }
  /** Somebody measured you and wrote it up. Nobody publishes a race. */
  publish(k, label = k, n = PAPERS[k]) { if (this.duel) return 0; const q = this.tally.find((t) => t.k === k); if (q) { q.n += n; q.of++; } else this.tally.push({ k, label, n, of: 1 }); this.meta.earn(n); this.ui.papers(this.meta.d.papers, n); this.saw = !q && k !== 'multi' && k !== 'fusion' && k !== 'todo' && ways(this.tally) > 1 ? ways(this.tally) : 0; if (this.saw) { const w = this.saw; this.publish('multi', 'multimessenger'); this.saw = w; } return n; }
  #chain(n) { const was = this.chain.phased; this.chain.add(n); if (!was && this.chain.phased) { this.ui.say('debris can’t touch you', '', 'teal'); this.audio.play('launch'); this.dir.punch(30, 2); this.lead.pop(1); } }
  /** Every change of speed goes through these two, so the display never
   *  misses one. They return the change in energy. */
  #gain(px, why) { const a = this.fall.energy; this.fall.boost(px); const d = this.fall.energy - a; if (px > 12) this.thin.kick(-Math.min(px, 90) * 0.075 * this.thin.x * (this.dir.calm ? 0.35 : 1)); this.ui.sped(d, why); return d; }
  #lose(px, why) { const a = this.fall.energy; this.fall.slow(px); const d = this.fall.energy - a; if (px > 12) this.thin.kick(Math.min(px, 90) * 0.06 * (this.dir.calm ? 0.35 : 1)); this.ui.sped(d, why, true); return d; }
  reward(px, name, t, { glitch = 0, hit = 0, chain = 1 } = {}) {
    this.#touched(name);
    const d = this.#gain(px * this.chain.mult, name); this.lessons.cue(ABOUT[name] ?? 'gain'); this.#chain(chain); this.#rush(t.x, t.y, t.s); if (!hit) this.audio.play('note', { pan: this.#pan(t.x) }); else { this.audio.play('thump'); this.lift++; this.audio.advance(this.lift); } this.hitstop = Math.max(this.hitstop, hit * 0.075); this.dir.punch(-14 - px * 0.3, 3 + hit * 8, (t.x - this.lead.pos.x) * 0.05); this.dir.shake(hit * 0.42);
    this.lead.pop(0.5 + hit); this.lead.mood = 'joy'; this.joy = 0.7; this.glitch = Math.max(this.glitch, glitch); if (glitch) this.audio.play('glitch'); this.ui.word(name, t.x, t.y + 2.2, t.s, 'teal', d); this.heat = 1;
  }
  /** What the numbers are right now, for sentences that quote them. */
  get frameOfMind() { return { beta: this.fall.beta, gamma: this.fall.gamma }; }
  #rush(x, y, s) { const r = this.fall.rate; this.fx.burst(12, x, y, s, { speed: 9, colors: [TEAL, '#d8fff4'], shape: SHAPE.STREAK, size: 0.15, life: 0.55, fwd: r * 1.5, glow: 2 }); this.fx.emit({ x, y, s, vs: r, color: TEAL, shape: SHAPE.RING, size: 1.2, grow: 17, life: 0.4, glow: 1.4, drag: 0 }); }
  collectIon(x, s, i, { tune, at, pick }) {
    this.#gain(5 * this.chain.mult, 'ions'); this.ionN = (this.ionN || 0) + 1; if (this.chain.n) this.chain.t = Math.max(this.chain.t, 0.9); this.audio.play('ion', { i: tune?.[i] ?? i % 5, k: pick ? 0.25 + (0.75 * i) / tune.length : 0, strong: at?.[i] % 4 === 0, pan: this.#pan(x) }); this.lead.sx.kick(1.1); this.heat = Math.max(this.heat || 0, 0.5);
    this.fx.burst(4, x, 0, s, { speed: 9, colors: [TEAL, '#eafff6'], size: 0.2, life: 0.4, fwd: this.fall.rate * 0.95 }); this.fx.emit({ x, y: 0, s, vs: this.fall.rate * 0.97, color: TEAL, shape: SHAPE.RING, size: 0.8, grow: 9, life: 0.28, glow: 1.2 });
  }
  /** Every ion on a string, none missed. */
  threaded(x, s, { pick }) { this.tasks.complete('string'); this.#chain(1); const d = this.#gain(18 * this.chain.mult, 'ions'); if (!pick) this.audio.play('note', { pan: this.#pan(x) }); this.lead.pop(0.5); this.ui.word('ions', x, 1.8, s, 'teal', d); this.dir.punch(18, 1.5); }
  magnet(x, pull) { this.pull = { x, k: pull }; }
  surfStart(kind) { this.rode0 = this.fall.pot; this.lessons.cue(kind); this.audio.play('launch'); this.dir.punch(24, 2); this.#chain(1); }
  ride(dt, gain, name) { this.#gain(gain * dt * this.chain.mult, name); this.rideT += dt; this.riding = 0.15; this.heat = Math.max(this.heat || 0, 0.7); if (this.rideT > 0.8) { this.rideT = 0; this.#chain(1); } if (this.chain.n) this.chain.t = Math.max(this.chain.t, Chain.WINDOW * 0.9); }
  launch(name) { this.audio.play('launch'); this.dir.punch(38, 3); this.lead.pop(0.9); const d = this.fall.pot - this.rode0; this.ui.word(name, this.lead.pos.x, 2.4, this.viewS + 6, d > 0 ? 'teal' : '', d > 0 ? d : null); }
  /** Inside something that slows you. Returns what it took. */
  drag(px, t, dt) {
    if (this.chain.phased) { t.used = true; this.#smash(t.name, this.lead.pos.x, 0, this.viewS + 8); return 0; }
    if (this.dragIn <= 0) { this.bumps++; this.lessons.cue('slow'); this.audio.play('hazard'); this.lead.pop(-0.9); this.lead.startle(1); this.dir.punch(-30, -3); this.grind = 0; }
    this.dragIn = 0.18; this.danger = Math.max(this.danger, 0.62); this.lead.worry = 1; this.dir.shake(dt * 2.2); this.grind = (this.grind || 0) - dt; if (this.grind <= 0) { this.grind = 0.13; this.audio.play('grind'); this.fx.burst(3, this.lead.pos.x, this.lead.pos.y, this.viewS + 0.5, { speed: 11, colors: [CORAL, '#ff2f22'], shape: SHAPE.STREAK, size: 0.13, life: 0.4, glow: 1.8 }); }
    return this.#lose(px, t.name);
  }
  dragged(t) { this.ui.word(t.name, this.lead.pos.x, 2, this.viewS + 8, 'bad', t.lost); }
  #smash(name, x, y, s) { this.audio.play('smash'); this.dir.shake(0.4); this.dir.punch(40, 3); const d = this.#gain(24, name); this.#chain(1); this.hitstop = 0.05; this.ui.word(name, x, y + 2, s, 'teal', d); }
  /** The first time you run into something with a story, that's the run. You get
   *  long enough to see what happened, and then it stops to tell you. */
  #touched(name) { if (!ENCOUNTERS[name] || this.duel || this.meta.d.hits[name] || !this.meta.d.lesson) return; this.meta.d.hits[name] = 1; if (this.playing && !this.halt) this.halt = { name, t: 0.7 }; }
  /** What this run ends with: who you are, then whatever you ran into, then
   *  the next lesson. A lesson that has to wait comes after the next run. */
  #lesson() {
    const d = this.meta.d, hit = d.lesson && Object.keys(ENCOUNTERS).find((k) => d.hits[k] === 1);
    const k = hit || COURSE[d.lesson]; if (hit) d.hits[hit] = 2; else if (k) d.lesson++; if (k) this.earned.push(k); return k;
  }
  hazard(px, name, t, colors) {
    if (!this.chain.phased) { this.bumps++; } this.#touched(name);
    this.fx.burst(24, t.x, t.y, t.s, { speed: 20, colors, shape: SHAPE.CHIP, size: 0.4, life: 1.1, fwd: this.fall.rate, glow: 0.9 });
    if (this.chain.phased) return this.#smash(name, t.x, t.y, t.s);
    const d = this.#lose(px * HIT, name); this.lessons.cue(ABOUT[name] ?? 'slow'); this.chain.break(); this.audio.play('hazard'); this.dir.shake(0.85); this.dir.punch(40, -6, 0.5 * Math.sign(this.lead.pos.x - t.x || 1)); this.glitch = Math.max(this.glitch, 0.5); this.danger = 1; this.hitstop = 0.09; this.lead.pop(-1.4); this.lead.startle(1.3); this.lead.worry = 1; this.ui.word(name, t.x, t.y + 2, t.s, 'bad', d);
  }
  /** You went through a machine, and the machine was also the display. */
  scramble() { this.glitchT = 0.55; this.glitch = 2; this.audio.play('glitch'); this.audio.play('glitch'); this.ui.scramble(!this.dir.calm); }
  graze(t) { this.audio.play('graze'); this.#chain(1); this.ui.word('close', t.x, 1.8, this.viewS + 4, 'gold'); this.dir.shake(0.25); this.lead.startle(0.6); }
  whoosh() { this.dir.shake(0.2); }
  bolt(x, y, s, w = 1) { const o = V((Math.random() - 0.5) * 16, -34, 0); this.bolts.strike(() => V(x, y, (this.viewS - s) * this.thin.x), () => V(x + o.x, y + o.y, (this.viewS - s - 10) * this.thin.x), { life: 0.45, width: 0.4 * w, jag: 2.4 }); }
  dig(name, t, quiet) {
    if (!quiet) this.reward(56, name, t, { hit: 0.7, chain: 2 }); else this.ui.word(name, t.x, 2.4, t.s + 20);
    if (!this.duel && this.fusionU() < 0.14) { this.publish('fusion', 'muon fusion'); this.#gain(120, 'fusion'); this.lessons.cue('fusion'); this.flashW = 0.8; this.audio.play('detect'); this.dir.shake(0.7); this.ui.say('fusion', `+${papers(PAPERS.fusion)}`, 'gold'); }
  }
  photo(caption) { this.wantPhoto = { caption, in: 0.12 }; }
  adopt(x, y) {
    const p = this.pool.find((q) => !q.live && !this.parked.some((o) => o.p === q)); if (!p || this.pack.length >= SHOWER_MAX) { this.reward(40, 'muon', { x, y, s: this.viewS }); return false; }
    this.#join(p, this.#clock(), x, y, 0); this.pack.push(p); p.m.startle(1); p.m.mood = 'joy'; this.audio.play('sibling', { pan: this.#pan(x) }); this.lessons.cue('shower'); this.#chain(2); this.ui.word('+1 muon', x, y + 2, this.viewS); this.ui.pack(this.pack.length); this.dir.punch(22, 2); this.fx.burst(20, x, y, this.viewS, { speed: 12, colors: [TEAL, CREAM], size: 0.26, life: 0.8, fwd: this.fall.rate * 0.95 }); return true;
  }
  zap() {
    if (this.state === 'birth' || this.state === 'discover' || this.state === 'counted') return this.skip(); if (!this.playing || this.zapCd > 0) return; const t = this.world.target(this), m = this.lead; this.zapCd = 0.24; m.pop(0.45);
    if (!t) { this.audio.play('miss'); const o = V((Math.random() - 0.5) * 5, 1.5 + Math.random() * 2, -7); this.bolts.strike(() => m.pos, () => m.pos.clone().add(o), { life: 0.1, width: 0.16, color: '#7f74c9' }); return; }
    this.audio.play('zap', { pan: this.#pan(t.x) }); this.bolts.strike(() => m.pos, () => V(t.x, t.y, (this.viewS - t.s) * this.thin.x), { life: 0.26, width: 0.42 }); m.lookAt((t.x - m.pos.x) / 8, 0.3, 0.5); m.startle(0.4); this.dir.punch(-26, -1.5); this.lasso = { x: clamp(t.x, -X_LIMIT, X_LIMIT), t: 0.55, of: t }; this.fx.burst(12, t.x, t.y, t.s, { speed: 14, colors: ['#cabfff', '#ffffff'], shape: SHAPE.STREAK, size: 0.14, life: 0.35, fwd: this.fall.rate * 0.9, glow: 2.4 }); t.zapped(this);
  }

  // ------------------------------------------------------------ the fall ----
  #fall(dt, raw) {
    const f = this.fall, L = this.lead, s0 = f.s, steer = this.input.read(), lab = f.step(dt); this.dragIn -= dt; this.viewS = f.s; const d = f.s - s0;
    // Lateral: quick to answer, a little heavy to stop.
    const top = 25 + 7 * this.speedF; this.vx = damp(this.vx, steer * top, Math.abs(steer) > 0.05 ? 9 : 6.5, dt); this.x += this.vx * dt;
    if (this.pull) { this.x = damp(this.x, this.pull.x, this.pull.k * (1 - 0.6 * Math.abs(steer)), dt); this.pull = null; }
    if (this.lasso) { const o = this.lasso; o.t -= dt; o.x = clamp(o.of.x, -X_LIMIT, X_LIMIT); this.x = damp(this.x, o.x, 11, dt); if (o.t <= 0 || o.of.used && o.of.s < this.viewS) this.lasso = null; }
    if (Math.abs(this.x) > X_LIMIT) { this.x = clamp(this.x, -X_LIMIT, X_LIMIT); this.vx *= 0.5; }
    this.zapCd -= raw; if (this.back > 0) { this.back -= raw; if (this.back <= 0) this.dir.to('chase', 0.3); } this.chain.step(this.riding > 0 ? 0 : dt); if (f.pot > 2 * f.energy0) this.tasks.complete('fast'); this.riding = Math.max(0, (this.riding || 0) - dt);
    // Layers and instruments.
    const k = layerAt(f.s); if (k !== this.shown) { this.shown = k; if (k !== 4 && k !== 5) this.ui.layer(LAYERS[k], k, this.tasks, this.duel); if (k > 0 && k < 5) { this.dir.punch(24, 2); } if (k === 5) { this.audio.play('splash'); this.dir.shake(0.7); this.ui.layer(LAYERS[k], k, this.tasks, this.duel); this.lessons.cue('rock'); } }
    if (!this.slow?.then && !this.duel) { const say = this.lessons.step(raw, this.frameOfMind); if (say) this.ui.fact(say.text, say.sec); }
    if (s0 < S.CLOUDS && f.s >= S.CLOUDS) { this.audio.play('strata'); this.dir.shake(0.3); }
    for (const q of DETECTORS) { const at = q.s - (q.kind === 'lz' ? 3 : q.kind === 'hawc' ? 60 : q.kind === 'cms' ? 8 : 7); if (s0 < at && f.s >= at) this.#detect(q); }
    if (s0 < S.GROUND && f.s >= S.GROUND) { if (!this.bumps) this.tasks.complete('clean'); if (this.pack.length > 2) this.tasks.complete('together'); }
    if (this.halt && (this.halt.t -= raw) <= 0 && this.state === 'fall') { const { name } = this.halt; this.halt = null; this.meta.d.hits[name] = 2; this.earned.push(name); return this.#counted({ kind: name, label: name }), d; }
    // Clocks. All of them, every frame, no exceptions.
    for (const p of [...this.pack]) { const e = f.energyOf(p.share), c = p.clock, a = c.age, b = c.lab; c.step(lab, gammaOf(e)); if (p.m === L) { this.run.us += c.age - a; this.run.lab += c.lab - b; } if (this.state !== 'fall') break; if (!p.clock.alive) this.#decay(p); else if (e <= 0) this.#decay(p, true); }
    if (this.state === 'fall' && f.s >= S.LZ + 20) this.#discover(); return d;
  }
  #detect(q) {
    if (this.duel) { this.world.meet(q.s, this); this.audio.play('detect'); this.deepest = q; this.#chain(1); this.dir.shake(0.35); if (q.kind === 'lz') return this.#counted(q); return this.ui.say(q.label, '', 'det'); }
    const first = !this.meta.d.met[q.kind]; this.meta.d.met[q.kind] = 1; this.news = first; if (first) this.earned.push(q.kind);
    this.world.meet(q.s, this); this.audio.play('detect'); this.deepest = q; const n = this.publish(q.kind, q.label); this.#chain(2); this.dir.shake(0.35); this.lead.startle(1); this.lead.mood = 'joy'; this.joy = 1.6; this.ui.detected(q, first && q.kind !== 'lz', n, this.saw); this.lessons.mark(q.kind); this.lessons.gap = Math.max(this.lessons.gap, 3.5); if (q.kind === 'lz') return this.#discover(); if (first) return this.#counted(q);
    this.orbitDir = this.x > 0 ? -1 : 1; this.orbitT = 2.35; this.slow = { t: 2.35, k: clamp(15 / (this.fall.rate * 2.35), 0.02, 0.25), then: () => { this.audio.play('launch'); this.back = 1.55; this.slow = { t: 0.85, k: 0.35 }; } }; this.orbitBack = 1.55; this.dir.to('orbit', 0.45, ease.outCubic); this.wantPhoto = { caption: q.label, in: 1.95 };
  }
  /** The first time in each detector is the end of the run, and a lesson. */
  #counted(q) {
    this.#finish(q.kind); this.state = 'counted'; this.met = q; this.after = q.kind === 'cms' ? 6.5 * 4.5 / 0.35 : this.fall.rate; this.orbitDir = this.x > 0 ? -1 : 1; this.orbitT = 3.6; this.orbitBack = 2.2; this.dir.to('orbit', 0.6, ease.inOut); this.flashW = 0.35; this.wantPhoto = { caption: q.label, in: 2.1 }; this.audio.play('counted');
  }
  #counting(dt, raw) { this.t += raw; this.after = damp(this.after, 0, 4.5, raw); this.viewS += this.after * raw * 0.35; if (this.t > 3.7 && this.state === 'counted') { this.state = 'receipt'; this.summary(); if (this.duel) return this.onDuel?.(); this.ui.explain(this.met.kind, this, true, true); } }
  /** Everyone still alive is logged; what they would have lived is unbiased. */
  #finish(how) { this.#leg(); if (this.duel) this.meta.d.runs = Math.max(this.meta.d.runs, 1); const L = this.lead, c = this.pack.find((p) => p.m === L).clock; this.trip = { us: c.age, lab: c.lab }; this.pack.forEach((p) => { this.#log(p); p.m.mood = 'joy'; }); this.t = 0; this.ended = how; this.homeS = this.viewS; this.chain.break(); this.meta.d.seenIntro = true; this.meta.save(); this.audio.mode('home'); this.ui.hush(); }
  /** Out of energy in the rock: it stops, waits, and decays where it sits. */
  #park(p, last) {
    const { x, y } = p.m.pos; this.parked.push({ p, last, t: 0, n: 0, s: this.viewS - p.m.pos.z, wait: last ? 2.6 : 0.9 }); p.m.pop(-1.4); p.m.mood = 'calm'; p.m.joy = 0;
    this.fx.burst(last ? 40 : 14, x, y, this.viewS - p.m.pos.z, { speed: 9, colors: ['#c98a5a', '#8d6a52', CREAM], size: 0.3, life: 0.9, fwd: last ? 12 : 0, drag: 3 });
  }
  #parking(raw) {
    for (const q of [...this.parked]) {
      const { p, last } = q, m = p.m; q.t += raw; if (last) q.s = this.viewS; m.pos.z = this.viewS - q.s; const look = [[0.8, -0.7, 0.2], [1.5, 0.7, 0.1]][q.n]; if (last && look && q.t > look[0]) { q.n++; m.lookAt(look[1], look[2], 0.55); } m.worry = damp(m.worry, 0.5, 2, raw); m.update(raw, this.cam.position, { steer: 0, speed: 0, heat: 0 });
      if (q.t < q.wait && m.pos.z < 9) continue; this.parked = this.parked.filter((o) => o !== q); m.group.visible = false; if (m.pos.z < 9) this.#ghosts(m.pos, m.pos.y, true); if (last) this.#gone(p, true); else if (m.pos.z < 9) this.audio.play('pop', { pan: this.#pan(m.pos.x) });
    }
  }
  /** At rest there's no forward to carry on in: three ways out, in a plane that
   *  could be any plane, and they balance. */
  #burstOut(p, y) {
    const s = this.viewS - p.z, u = V(), v = V(), w = V(); u.randomDirection(); v.randomDirection().cross(u).normalize(); let a = Math.random() * 6.283;
    for (const [c, k, turn] of [['#8fd8ff', 1, 2.0], ['#b9a5ff', 1, 2.2], [AMBER, 1.8, 2.08]]) { w.copy(u).multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a)); a += turn; for (let i = 0; i < 12; i++) this.fx.emit({ x: p.x, y, s, vx: w.x * (30 - i * 1.6), vy: w.y * (30 - i * 1.6), vs: -w.z * (30 - i * 1.6), color: c, shape: SHAPE.STREAK, size: 0.2 * k, life: 1.8 - i * 0.08, drag: 0.5, glow: 2.4 }); }
    this.fx.burst(34, p.x, y, s, { speed: 14, colors: [CREAM, CORAL, AMBER], size: 0.3, life: 1.1, drag: 2.6 }); for (const [g, l, c] of [[24, 0.5, CREAM], [13, 0.85, CORAL]]) this.fx.emit({ x: p.x, y, s, color: c, shape: SHAPE.RING, size: 0.6, grow: g, life: l, glow: 1.6 });
  }
  #ghosts(p, y, still) { // the products: an electron and two neutrinos carry on
    if (still) return this.#burstOut(p, y);
    const s = this.viewS - p.z, r = this.fall.rate; for (const [c, vx, vy, k] of [['#8fd8ff', -16, 11, 1], ['#b9a5ff', 14, 13, 1], [AMBER, 2, -4, 1.8]]) for (let i = 0; i < 9; i++) this.fx.emit({ x: p.x, y, s: s + i * 0.6, vx: vx * (1 + i * 0.05), vy: vy * (1 + i * 0.05), vs: r + 34, color: c, shape: SHAPE.STREAK, size: 0.2 * k, life: 1.8 - i * 0.12, drag: 0.15, glow: 2.4 });
    this.fx.burst(34, p.x, y, s, { speed: 17, colors: [CREAM, CORAL, AMBER], size: 0.3, life: 1.1, fwd: r, drag: 2.6 }); for (const [g, l, c] of [[24, 0.5, CREAM], [13, 0.85, CORAL]]) this.fx.emit({ x: p.x, y, s, vs: r, color: c, shape: SHAPE.RING, size: 0.6, grow: g, life: l, glow: 1.6, drag: 0 });
  }
  #log(p) { const [us, lab] = p.clock.sample(this.fall.gamma); this.meta.record(us, lab); this.log.push({ us, lab }); }
  /** Whose turn it was, and how far they carried it. */
  #leg(stopped) { const p = this.pack.find((q) => q.m === this.lead); if (p) this.relay.push({ s: this.fall.s, us: p.clock.life, stopped: !!stopped }); }
  #decay(p, stopped) {
    if (p.m === this.lead) this.#leg(stopped); this.#log(p); this.lessons.cue('decay'); p.live = false; this.pack = this.pack.filter((q) => q !== p); const was = p.m === this.lead; if (stopped) this.#park(p, was && !this.pack.length); else { this.#ghosts(p.m.pos, p.m.pos.y); p.m.group.visible = false; } this.ui.pack(this.pack.length);
    if (!was) { this.audio.play('pop', { pan: this.#pan(p.m.pos.x) }); this.ui.word(stopped ? 'stopped' : `lived ${p.clock.life.toFixed(1)} µs`, p.m.pos.x, 1.6, this.viewS - p.m.pos.z); this.lead.lookAt(Math.sign(p.m.pos.x - this.lead.pos.x), 0.2, 0.7); this.pack.forEach((q) => { q.m.worry = 0.8; }); return; }
    if (stopped && !this.pack.length) { // you stop here, and there's nobody left to be
      this.state = 'rest'; this.t = 0; this.after = this.fall.rate; this.slow = null; this.stop = this.fall.s; if (!this.duel && this.meta.d.lesson && !this.meta.d.hits.rock) this.meta.d.hits.rock = 1;
      this.chain.break(); this.graveX.copy(p.m.pos); this.audio.play('strata'); this.dir.shake(0.3); this.dir.to('rest', 1.1, ease.outCubic); this.ui.hush(); this.ui.stopped(depthM(this.stop)); return;
    }
    this.audio.play('decay'); this.dir.shake(0.4); this.graveX.copy(p.m.pos); this.flashW = 0.35;
    if (this.pack.length) { // you are the next one
      const n = this.pack.reduce((a, b) => (b.share > a.share ? b : a)); this.fall.share = n.share; this.lead = n.m; this.x = n.m.pos.x; this.vx = 0; this.lasso = null; n.dx.snap(0); n.m.pop(0.8); n.m.startle(1.2); this.slow = { t: 1.5, k: 0.12 }; this.youT = 2.9; { const a = p.m.pos.clone(); this.bolts.strike(() => a, () => n.m.pos, { life: 0.6, width: 0.5, color: RIMS[0] }); this.fx.burst(26, n.m.pos.x, n.m.pos.y, this.viewS - n.m.pos.z, { speed: 12, colors: [RIMS[0], '#fff1c8'], size: 0.26, life: 0.7, fwd: this.fall.rate }); } this.audio.play('handoff'); this.ui.handoff(p.clock.life, this.pack.length, stopped && depthM(this.fall.s)); this.ui.follow = 0.9; this.dir.punch(-20, 2); return;
    }
    this.after = this.fall.rate; this.chain.break(); this.#gone(p);
  }
  #gone(p, rested) {
    if (rested) { const w = p.clock.life - p.clock.age; this.run.us += w; this.run.lab += w; this.after = 0; this.audio.play('decay'); this.dir.shake(0.3); this.flashW = 0.3; } this.state = 'decay'; this.t = 0; this.ui.lived(p.clock.life, rested ? p.clock.life - p.clock.age : 0); this.ended = 'decay'; this.lead = p.m; this.dir.to('decay', 0.9, ease.outCubic); this.ui.hush();
  }
  #decayed(dt) { this.t += dt; this.after = damp(this.after, 0, 5.5, dt); this.viewS += this.after * dt; this.graveX.z = 0; if (this.t > 1.9 && this.state === 'decay') { this.state = 'receipt'; const sum = this.summary(); if (this.duel) return this.onDuel?.(); const k = this.#lesson(); this.meta.d.seenIntro = true; this.meta.save(); if (k) this.ui.explain(k, this, true); else this.ui.receipt(sum); } }
  /** The life worth talking about: your longest, on both clocks. */
  life() { const b = this.log?.length ? this.log.reduce((a, q) => (q.us > a.us ? q : a)) : { us: 2.2, lab: 2.2 * this.fall.gamma }; return { ...b, g: b.lab / b.us, stop: this.stop, gev: this.fall.pot, met: this.meta.d.met }; }
  quit() { this.#walk(); this.toTitle(); }
  /** Walking away still counts. */
  #walk() { if (!this.playing) return; this.pack.forEach((p) => this.#log(p)); this.summary(); }
  #discover() {
    this.#finish('lz'); this.state = 'discover'; this.omg = this.meta.isMax; if (this.omg && !this.meta.d.discovered) { this.meta.d.discovered = true; this.meta.save(); } this.orbitDir = 1; this.orbitT = 3.6; this.orbitBack = 1.7; this.dir.to('orbit', 0.7, ease.inOut); this.flashW = 0.5; this.beat = 0; this.wantPhoto = { caption: 'LZ', in: 2.2 };
    this.dur = COSMOS.FROM + COSMOS.END;
  }
  #epilogue(dt) {
    const t = (this.t += dt); if (t > 5.2 && this.beat < 1) { this.beat = 1; this.dir.to('rise', 2.6, ease.inOut); this.ui.epilogue(this.omg, this.summary()); }
    if (t > 5.2) { this.rise = ease.inOut(sat((t - 5.2) / (COSMOS.FROM - 5))); const q = this.rise; this.viewS = lerp(this.homeS, -120, q < 0.35 ? lerp(0, 0.42, q / 0.35) : lerp(0.42, 1, (q - 0.35) / 0.65)); }
    this.pack.forEach((p) => { if (t < 5.2) return; p.m.pos.z = this.viewS - this.homeS + (p.m === this.lead ? 0 : p.z.x); p.m.group.visible = p.m.pos.z > -400; p.t.mesh.visible = false; });
    if (t > COSMOS.FROM && this.beat === 1) { this.beat = 2; if (!this.cosmos.on) this.cosmos.begin(); this.audio.play('wind'); } if (this.beat === 2 && t > COSMOS.FROM + COSMOS.GALAXY[0]) { this.beat = 3; this.audio.play('galaxy'); }
    for (const [n, at, cue] of [[4, COSMOS.S1, 's1'], [5, COSMOS.S2, 's2']]) if (this.beat === n - 1 && t > COSMOS.FROM + at) { this.beat = n; this.audio.play(cue); }
    if (t > this.dur && this.state === 'discover') { this.state = 'receipt'; for (const k of ['wimp', 'flash']) { if (!this.meta.d.met[k]) this.earned.push(k); this.meta.d.met[k] = 1; } this.summary(); this.ui.explain('flash', this, true, true); }
  }
  summary() {
    const f = this.fall, best = this.log.reduce((a, b) => (b.us > a.us ? b : a), { us: 0, lab: 0 }), prev = this.prevBest, record = f.s > prev;
    if (record) { this.meta.d.best = Math.max(this.meta.d.best, f.s); this.meta.save(); }
    const t = this.tasks, trip = this.trip ?? best; this.album = this.photos;
    this.meta.d.last = { log: this.log.map((q) => ({ ...q })), peak: f.peak, s: f.s, deepest: this.deepest?.label ?? null, done: t.count, of: t.total, relay: this.relay.map((q) => ({ ...q })), stop: this.stop, tally: this.tally.map((q) => ({ ...q })), trip: { ...trip }, run: { ...this.run }, lz: this.ended === 'lz', met: this.met ? EXPERIMENTS[this.met.kind]?.name ?? this.met.label : null, best: record && prev > 0 }; this.meta.save(); return this.recall();
  }
  /** Your last run, whenever you ask, even after closing the page. */
  recall() { const r = this.meta.d.last; return r && { ...r, photos: this.album ?? [], shop: this.meta.open, known: this.meta.known, lives: this.meta.d.lives };
  }

  // ------------------------------------------------------------ one frame ----
  /** Advance by `raw` seconds. No wall clock in here, so tests can drive it. */
  update(raw) {
    this.time += raw; const st = this.state; this.pulse = (this.pulse || 0) + raw / STEP; const ph = this.audio.phase(); // one beat, kept by the game and pulled gently onto the band
    if (ph !== null) { const e = ((((ph - this.pulse + 2) % 4) + 4) % 4) - 2; this.pulse += clamp(e * 0.12, -0.02, 0.02); } this.speedF = clamp(inv(48, 340, this.fall.rate), 0, 1) * (st === 'title' ? 0 : 1); let k = 1; if (this.slow) { this.slow.t -= raw; k = this.slow.k; if (this.slow.t <= 0) { const q = this.slow; this.slow = null; q.then?.(); k = this.slow ? this.slow.k : 1; } }
    if (st === 'decay') k = lerp(0.3, 0.75, sat(this.t / 2)); this.hitstop -= raw; const ts = this.scale.step(raw, k) * (this.hitstop > 0 ? 0.05 : 1), dt = raw * clamp(ts, 0.01, 1); this.dt = dt; U.uTime.value = this.time;
    if (st === 'title') { this.viewS += this.fall.rate * dt * 0.25; if (this.viewS > 60) this.viewS = -60; } else if (st === 'birth') this.#birth(raw); else if (st === 'fall') this.#fall(dt, raw); else if (st === 'rest') { this.t += raw; this.after = damp(this.after, 0, 5, raw); this.viewS += this.after * raw; this.graveX.z = 0; } else if (st === 'decay' || (st === 'receipt' && this.ended === 'decay')) this.#decayed(dt); else if (this.met) this.#counting(dt, raw); else if (st === 'discover') this.#epilogue(raw);
    FACE_UP.copy(this.dir.out.up); this.#actors(dt, raw); this.#parking(raw); if (this.state !== 'discover' || this.t < 5.2) this.world.update(dt, this); else { this.world.live.forEach((t) => t.root.position.setZ(t.z(this))); this.world.land.update(raw, this); this.world.rocks.update(this.viewS); this.world.dets.forEach((d) => d.update(raw, this)); }
    { // Length contraction: all that's ahead sits closer and flatter the more energy
      // you have. A gain crunches it, a loss lets it out, and it stays out while posed.
      const q = this.thin, f = st === 'fall'; q.rest = f ? lerp(1, 0.42, this.speedF ** 0.55) : 1; if (f) q.step(raw, q.rest); else { q.v = 0; q.x = damp(q.x, 1, 3.5, raw); } U.uSquash.value = this.world.root.scale.z = clamp(q.x, 0.3, 1.25);
    } U.uLamp.value = damp(U.uLamp.value, 1 + 0.6 * (this.heat || 0), 8, raw); U.uLampPos.value.copy(this.lead.pos).add(V(0, 0.8, -2.5));
    this.heat = damp(this.heat || 0, 0, 2.4, raw); if ((this.glitchT = (this.glitchT || 0) - raw) < 0) this.glitch = damp(this.glitch, 0, 5, raw); this.danger = damp(this.danger, 0, 2.2, raw); this.flashW = damp(this.flashW || 0, 0, 5, raw);
    this.fx.update(dt, this.viewS); this.dir.update(raw, this, this.aspect); this.bolts.update(raw, this.cam); this.sky.update(this.viewS, this.cam, this.h || 720, raw); this.audio.hush(this.cosmos.dark); if (this.cosmos.on) { this.cosmos.update(raw, this.cam, this.state === 'discover'); if (this.cosmos.full) this.sky.mesh.visible = this.sky.stars.visible = this.world.root.visible = false; }
    const un = this.under, L = layerAt(this.viewS); this.moteC ??= MOTE[0].clone(); this.moteC.lerp(un > 0.5 ? MOTE[this.viewS > S.ICE && this.viewS < S.DEEP ? 2 : 3] : L < 2 ? MOTE[0] : MOTE[1], 1 - Math.exp(-raw * 2)); this.motes.update(this.viewS, st === 'title' || this.state === 'receipt' ? 2 : st === 'discover' ? 10 : st === 'birth' ? 2 + this.drift * (1 + 5 * this.along) : st === 'rest' || st === 'decay' ? this.after : this.fall.rate * (dt / raw), 0.35 + 0.55 * this.speedF, this.moteC, st === 'birth' ? 0 : this.cam.position.x * 0.8, st === 'birth' ? this.side : 0);
    this.#grade(raw); const near = sat(1 - this.pack.length / 3); this.audio.update({ cue: this.playing && !this.slow ? this.world.cue(this) : null, speed: st === 'fall' ? this.speedF : 0, under: un, ride: this.riding > 0 && this.playing ? 0.5 + 0.5 * this.speedF : 0, quiet: this.slow && this.playing ? 0.7 : st === 'decay' || st === 'rest' ? 0.75 : 0, worry: this.playing ? near : 0, layer: L, chain: this.chain.n, still: this.playing || st === 'birth' ? 0 : 1, drag: this.dragIn > 0 ? 1 : 0 });
    this.ui.frame(this, raw); if (this.wantPhoto) { this.wantPhoto.in -= raw; if (this.wantPhoto.in <= 0) this.snap = this.wantPhoto, this.wantPhoto = null; }
  }
  #actors(dt, raw) {
    const L = this.lead, on = this.state === 'fall' || this.state === 'birth' || this.state === 'title' || this.state === 'discover' || !!this.met, steer = this.playing ? clamp(this.vx / 26, -1, 1) : 0; this.joy = (this.joy || 0) - raw; this.youT -= raw; this.ringK = damp(this.ringK || 0, this.playing && !this.posed ? 1 : 0, 5, raw);
    let slot = 0; for (const p of this.pack) {
      const lead = p.m === L, m = p.m; p.you = damp(p.you, lead ? 1 : 0, 7, raw); m.be(p.you, this.ringK); p.t.width = lerp(0.08, 0.34, p.you); p.t.u.b.value.copy(m.u.uRim.value);
      if (this.state === 'fall' || this.met || (this.state === 'discover' && this.t < 5.2)) { p.in += dt; if (lead) { p.z.step(raw, 0); p.dy.step(raw, 0); m.pos.set(this.x, p.dy.x + Math.sin(this.time * 2.1) * 0.10, p.z.x); } else { const q = SLOTS[slot++ % SLOTS.length]; const w = this.time * 0.9 + p.i * 1.9; const wide = this.aspect < 0.85 ? 0.62 : 1, pose = this.posed ? 0.52 : wide; p.dx.step(raw, this.x + q[0] * pose - this.vx * 0.0275 * (1 + slot * 0.25) + Math.sin(w) * 0.5); p.dy.step(raw, q[1] * (pose === 0.52 ? 1.5 : 1) + Math.sin(w * 1.4) * 0.35); p.z.step(raw, (pose === 0.52 ? 0.9 : q[2]) + Math.cos(w * 0.8) * 0.7); m.pos.set(p.dx.x, p.dy.x, p.z.x); } }
      if (this.joy <= 0 && m.mood === 'joy' && this.state === 'fall') m.mood = 'calm'; const age = p.clock.age; m.worry = damp(m.worry, this.playing ? 0.55 * smooth(3, 8, age) + (this.pack.length === 1 ? 0.25 : 0) : 0, 1.2, raw); m.focus = damp(m.focus, this.riding > 0 || this.speedF > 0.7 ? 1 : 0, 3, raw);
      m.update(raw, this.cam.position, { steer: lead ? steer : steer * 0.7, speed: this.state === 'title' ? 0.02 : this.speedF * (this.posed ? 0.12 : 1), heat: (this.heat || 0) * (this.posed ? 0.1 : lead ? 1 : 0.3) + (this.chain.phased ? 0.7 : 0), idle: this.state === 'title' }); if (on && this.state !== 'discover') p.t.update(dt, m.pos.x, m.pos.y, this.viewS - m.pos.z, 1, 0.8 + 0.5 * (this.heat || 0) + (this.chain.phased ? 0.7 : 0)); p.t.u.k.value = damp(p.t.u.k.value, this.state === 'title' ? 0.35 : lerp(0.4, 1, p.you), 3, raw);
    }
    this.#foe(dt, raw);
    for (const p of this.pool) if (!p.live && p.t.mesh.visible) { const k = p.t.u.k; k.value = damp(k.value, 0, 4, raw); if (k.value < 0.02) { p.t.mesh.visible = false; k.value = 1; } }
    if (this.chain.phased && this.playing) for (let i = 0; i < 2; i++) this.fx.emit({ x: L.pos.x + (Math.random() - 0.5) * 1.6, y: L.pos.y + (Math.random() - 0.5) * 1.6, s: this.viewS + 0.5, vs: this.fall.rate * 0.7, color: i ? TEAL : '#d8fff4', shape: SHAPE.STREAK, size: 0.12, life: 0.4 });
  }
  /** The other phone's muon, where it says it is. */
  #foe(dt, raw) {
    const r = this.rival, { m, t } = this.foe, z = r ? (this.viewS - r.at) * this.thin.x : 0, on = !!r && this.playing && !r.e && z > -420 && z < 10; this.foeZ = on ? z : null;
    if (r?.e === 1 && !r.done) { r.done = true; if (this.playing && z > -420 && z < 0) { this.fx.burst(40, r.ax, 0.5, r.at, { speed: 17, colors: ['#ff9ddf', CREAM, '#ff3fa8'], size: 0.4, life: 1.2, drag: 2, fwd: this.fall.rate * 0.6 }); } }
    if (m.group.visible !== on) { m.group.visible = t.mesh.visible = on; t.clear(); } if (!on) return;
    const near = Math.exp(-z * z / 14), dx = r.ax - this.lead.pos.x, side = (this.foeSide = Math.abs(dx) > 0.2 ? Math.sign(dx) : this.foeSide || 1), x = r.ax + side * Math.max(0, 1.7 - Math.abs(dx)) * near; m.pos.set(x, 0.25 + Math.sin(this.time * 1.7 + 2) * 0.14, z);
    m.update(raw, this.cam.position, { steer: clamp((r.x - r.ax) / 3, -1, 1), speed: this.speedF, heat: 0.15, idle: false }); t.update(dt, x, m.pos.y, this.viewS - z, 1, 0.9);
  }
  #grade(dt) {
    const u = this.post.u, d = (k, v, r = 5) => { u[k].value = damp(u[k].value, v, r, dt); }, sp = this.playing ? this.speedF : 0, slow = this.slow ? 0.25 : 1, calm = this.dir.calm ? 0.4 : 1, v = V(0, 0, -900).project(this.cam); u.time.value = this.time;
    if (v.z < 1 && Math.abs(v.x) < 2) { u.vp.value.x = damp(u.vp.value.x, v.x * 0.5 + 0.5, 8, dt); u.vp.value.y = damp(u.vp.value.y, v.y * 0.5 + 0.5, 8, dt); } d('speed', (sp ** 1.5 * 0.62 + (this.riding > 0 ? 0.15 : 0) + (this.chain.phased ? 0.1 : 0)) * slow * calm); d('doppler', this.playing ? 0.12 + 0.75 * sp : 0, 3); u.glitch.value = this.glitch * calm; d('fringe', 0.35 + 0.8 * sp + this.danger); d('bloom', 0.42 + 0.22 * (this.heat || 0)); u.danger.value = this.danger * 0.8;
    const o = this.dir.out; d('dof', o.dof, 6); u.focus.value = o.focus; u.white.value = Math.min(0.85, (this.flashW || 0) * calm); d('bars', this.aspect > 1.3 && (this.state === 'birth' || this.posed) && this.state !== 'receipt' ? 0.11 : 0, 5); d('sat_', this.state === 'receipt' && this.ended === 'decay' ? 0.62 : this.state === 'decay' ? 0.8 : 1, 1.6); d('fade', this.state === 'prologue' ? 1 : this.ui.stack.length ? 0.84 : this.state === 'receipt' ? (this.met ? 0.84 : this.ended === 'lz' && !this.news ? 0.5 : 0.76) : 0, 3.5); d('expo', 1.02, 3);
  }
  /** Draw one of everything before the curtain, so no shader compiles mid-fall. */
  warm() { this.world.warm(this, () => this.render()); }
  resize(w, h, scale) { this.w = w; this.h = h * scale; this.cssH = h; this.aspect = w / h; U.uPx.value = Math.max(1, (h * scale) / 760); U.uH.value = h * scale; this.post.size(w, h, scale); }
  render() { this.post.render(this.scene, this.cam); if (this.snap) { this.photos.push(this.ui.polaroid(this.renderer.domElement, this.snap.caption, this)); this.snap = null; if (this.playing) this.lessons.gap = Math.max(this.lessons.gap, 3.3); this.audio.play('snap'); this.flashW = Math.max(this.flashW, 0.3); } }
}
