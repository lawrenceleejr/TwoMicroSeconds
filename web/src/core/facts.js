// What the game teaches. One sentence each, said when the thing it explains
// is happening. Real physics only; what the game made up is listed as such.
import { betaDigits, percent, times } from './physics.js';

/** Told in order whenever nothing else is going on: the argument of the game. */
export const CORE = ['born', 'life', 'short', 'earth', 'reach', 'hand'];
export const FACTS = {
  born: 'A cosmic ray hit the air and made you, a muon, which is like an electron but 207 times heavier.',
  life: 'Muons last 2.2 µs on average, though nothing decides in advance when one of them will go.',
  short: ({ beta, gamma }) => `At ${percent(beta, betaDigits(gamma))}% of light speed, the sky is ${times(gamma)} shorter for you than for anyone below.`,
  earth: ({ gamma }) => `Someone on Earth sees all 100 km of the sky, but sees your clock running ${times(gamma)} slow.`,
  reach: 'Even light only gets 660 m in 2.2 µs, so it takes relativity to reach the ground.',
  hand: 'About one muon goes through your hand every second, and you never feel it.',
  calm: 'With this much energy your clock barely ticks, so from here on it’s rock that will stop you.',
  gain: 'This close to light speed, more energy hardly makes you faster but shrinks the sky a lot.',
  slow: 'Matter slows a muon down because the muon keeps knocking electrons off atoms on its way past.',
  shower: 'A single high-energy cosmic ray can make thousands of muons.',
  decay: 'A muon transforms into an electron and two neutrinos, and they carry on without it.',
  aurora: 'Auroras glow green where electrons from space run into oxygen.',
  satellite: 'A cosmic ray going through a satellite can flip bits in its computer.',
  elve: 'When lightning strikes far below, its electric pulse lights up a huge ring in the sky up here, called an elve.',
  radio: 'Cosmic-ray showers give off radio pulses, and there are fields of antennas listening for them.',
  star: 'Most meteors burn up around here, 80 to 100 km above the ground.',
  noctilucent: 'These are the highest clouds on Earth, made of ice about 83 km up.',
  sprite: 'When a big bolt of lightning strikes far below, the sky up here can flash with red sprites.',
  jet: 'Blue jets shoot out of the tops of thunderstorms and climb as high as 50 km.',
  paper: 'An instrument measured you and somebody wrote it up, and papers can get you a better origin.',
  balloon: 'Victor Hess discovered cosmic rays in 1912 by taking his instruments up in a balloon.',
  ozone: 'Ozone is oxygen in threes, and it soaks up ultraviolet light from the Sun.',
  airplane: 'There’s about 100 times more cosmic radiation up here than there is at sea level.',
  lightning: 'A bolt of lightning is about five times hotter than the surface of the Sun.',
  field: 'Physicists used muons to measure 1.3 billion volts across a thundercloud, enough to give a muon 1.3 GeV.',
  rock: 'Every metre of rock costs a muon about half a GeV, so now it’s energy you have to save.',
  lead: 'Lead is so dense that a muon loses more than 1 GeV in every metre of it.',
  tomb: 'In 2017, physicists used muons to find a hidden space in the Great Pyramid.',
  tunnel: 'More muons get through where there’s less rock, which is one way to find a tunnel.',
  cave: 'Empty space costs a muon nothing, so counting muons is a way to map caves.',
  oil: 'Anything made of matter costs a muon energy, and that includes oil.',
  fusion: 'A muon can hold two hydrogen nuclei so close together that they fuse.',
  hawc: 'HAWC is 300 tanks of water in Mexico that flash blue when something fast goes through.',
  icecube: 'IceCube is over 5,000 light sensors frozen into Antarctic ice to catch neutrinos.',
  cms: 'CMS sits 100 m under France, and it used cosmic muons like you to line up its sensors.',
  lz: 'LZ is 10 tonnes of liquid xenon waiting in the dark for dark matter to bump into it.',
};
/** What the game gets wrong on purpose. */
export const WRONG = [
  'Real muons almost never speed up. A thundercloud can give one about a GeV, and every other push here is far bigger than it should be.',
  'Muons come in two charges, and a field that speeds one kind up slows the other kind down.',
  'Muons can’t steer, and they don’t have faces.',
  'Most of them start about 15 km up, not 100.',
  'Satellites fly much higher than this.',
  'HAWC, CMS, IceCube and LZ are in Mexico, France, Antarctica and South Dakota, not under each other.',
  'The fall is slowed down near the ground and in the rock, so there’s time to look around.',
];
/** What you touched, and what it is about. */
export const ABOUT = { satellite: 'satellite', elve: 'elve', cave: 'cave', oil: 'oil', aurora: 'aurora', radio: 'radio', noctilucent: 'noctilucent', 'red sprite': 'sprite', 'blue jet': 'jet', balloon: 'balloon', airplane: 'airplane', lightning: 'lightning', tomb: 'tomb', tunnel: 'tunnel', lead: 'lead' };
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
