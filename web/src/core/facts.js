// What the game teaches. One sentence each, said when the thing it explains
// is happening. Real physics only; what the game made up is listed as such.
import { percent } from './physics.js';
const n = (v, d = 1) => v.toFixed(d), speed = (b) => percent(b, b > 0.99 ? 4 : 2);

/** Told in order whenever nothing else is going on: the argument of the game. */
export const CORE = ['born', 'life', 'short', 'earth', 'reach', 'hand'];
export const FACTS = {
  born: 'A cosmic ray hit the air and made you: a muon, like an electron but 207 times heavier.',
  life: 'Muons live 2.2 µs on average. Exactly when one decays is random.',
  short: ({ beta, gamma }) => `At ${speed(beta)}% of light speed, the sky is ${n(gamma)}× shorter for you.`,
  earth: ({ gamma }) => `From Earth, the sky is full height but your clock runs ${n(gamma)}× slow.`,
  reach: 'Even at light speed, 2.2 µs only covers 660 m. You need relativity to reach the ground.',
  hand: 'About one muon passes through your hand every second.',
  gain: 'Near light speed, extra energy adds little speed but shrinks the sky a lot.',
  slow: 'Matter slows a muon: it loses energy knocking electrons off atoms.',
  shower: 'One high-energy cosmic ray can make thousands of muons.',
  decay: 'A muon decays into an electron and two neutrinos.',
  aurora: 'Auroras glow green where electrons from space hit oxygen.',
  satellite: 'Cosmic rays can flip bits in a satellite’s computer.',
  wind: 'The solar wind is charged particles streaming off the Sun at about 400 km a second.',
  radio: 'Cosmic-ray showers give off radio pulses. Antenna arrays listen for them.',
  star: 'Most meteors burn up around here, 80 to 100 km up.',
  noctilucent: 'These are the highest clouds on Earth: ice, about 83 km up.',
  jet: 'Gigantic jets are lightning that climbs from a storm to the edge of space.',
  paper: 'An instrument measured you, so someone published it. Papers buy a better origin.',
  balloon: 'Victor Hess discovered cosmic rays from a balloon in 1912.',
  ozone: 'Ozone is three oxygen atoms. It absorbs the Sun’s ultraviolet.',
  airplane: 'Cosmic radiation is far stronger at cruising altitude than on the ground.',
  storm: 'Muons have measured over a billion volts inside a thundercloud.',
  rock: 'Rock costs a muon about half a GeV per metre.',
  lead: 'Lead is denser than rock: over 1 GeV lost per metre.',
  tomb: 'In 2017, muons revealed a hidden void in the Great Pyramid.',
  tunnel: 'More muons get through where there is less rock. People find tunnels this way.',
  cave: 'Empty space costs a muon nothing, so muons can map caves.',
  oil: 'Any matter costs a muon energy, even oil.',
  fusion: 'A muon can squeeze two hydrogen nuclei until they fuse.',
  hawc: '300 water tanks in Mexico. Fast particles flash blue in the water.',
  icecube: 'Over 5,000 light sensors in Antarctic ice, watching for neutrinos.',
  cms: '100 m under France. Cosmic muons like you lined up its sensors.',
  lz: '10 tonnes of liquid xenon, waiting for dark matter.',
};
export const INVENTED = 'Made up: the boosts, the distances, and starting at 100 km. Most real muons start near 15 km.';
/** What you touched, and what it is about. */
export const ABOUT = { satellite: 'satellite', 'solar wind': 'wind', cave: 'cave', oil: 'oil', aurora: 'aurora', radio: 'radio', 'shooting star': 'star', noctilucent: 'noctilucent', 'gigantic jet': 'jet', balloon: 'balloon', ozone: 'ozone', airplane: 'airplane', lightning: 'storm', tomb: 'tomb', tunnel: 'tunnel', lead: 'lead' };
export const tell = (id, ctx) => (typeof FACTS[id] === 'function' ? FACTS[id](ctx) : FACTS[id]);
/** Seconds needed to read it while steering. */
export const readTime = (t) => 1.8 + t.split(' ').length * 0.27;

/** Decides what to say next. New things first, never two at once, and nothing
 *  is repeated until a few runs have gone by. */
export class Lessons {
  constructor(seen = {}, run = 0, wait = 3) { this.seen = seen; this.run = run; this.gap = wait; this.q = null; }
  fresh(id) { return id in FACTS && !(this.run - (this.seen[id] ?? -99) < 5); }
  /** Something happened. Worth saying only while it is still in view. */
  cue(id) { if (this.fresh(id) && (!this.q || this.seen[this.q.id] !== undefined || this.seen[id] === undefined)) this.q = { id, ttl: 5 }; }
  mark(id) { this.seen[id] = this.run; if (this.q?.id === id) this.q = null; }
  step(dt, ctx) {
    this.gap -= dt; if (this.q && (this.q.ttl -= dt) <= 0 && this.gap > 0) this.q = null; if (this.gap > 0) return null;
    const id = this.q?.id ?? (this.gap < -1.2 ? CORE.find((k) => this.fresh(k)) : null); if (!id) return null;
    this.mark(id); const text = tell(id, ctx), sec = readTime(text); this.gap = sec + 1.6; return { id, text, sec };
  }
}
