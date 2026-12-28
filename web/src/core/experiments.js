// Everything explained at length: five lessons, then whatever you run into.
//
// The lessons come one at a time, at the end of the first five runs, and quote
// the life just lived. Two short paragraphs each: the drawing does the rest.
// Some ask before they tell, because a guess makes an answer worth reading.
import { depthM } from './atmos.js';
import { micro, times } from './physics.js';
const miles = (km) => (km < 1 ? `${Math.round(km * 1000)} m` : `${km < 10 ? km.toFixed(1) : Math.round(km)} km`);

export const LESSONS = {
  muon: { name: 'muon', text: [
    'You’re a muon, which is what you’d get if an electron were 207 times heavier.',
    'Muons last about 2.2 µs, and then they fall apart into an electron and two neutrinos, which is what just happened to you.'] },
  cosmic: { name: 'cosmic ray', ask: { q: 'How often do you think a muon goes through your hand?', a: ['about once a second', 'about once a day', 'about once in a lifetime'], right: 0, miss: 'but it’s a lot more often than that' }, text: [
    'You came out of the wreckage when a proton from space hit the top of the air.',
    'That’s happening all the time, all over the world, so about one muon goes through your hand every second.'] },
  time: { name: 'time dilation', ask: { q: ({ us }) => `You lived ${micro(us)} µs by your own clock. How long was that on Earth?`, a: ['shorter', 'the same', 'longer'], right: 2, miss: 'but it was much longer' }, text: [
    ({ us, lab }) => `Moving clocks run slow, so your ${micro(us)} µs lasted ${micro(lab)} µs on Earth.`,
    'That’s the only reason muons reach the ground, because without it the average one would only get 660 m.'] },
  length: { name: 'length contraction', ask: { q: 'You didn’t feel your clock slow down. So how did you get so far in so little time?', a: ['I went faster than light', 'the sky was shorter for me', 'I just got lucky'], right: 1, miss: 'but it was the sky that got shorter' }, text: [
    ({ g }) => `Moving things get shorter, and from where you sit it’s the planet that’s moving, so 100 km of sky was only ${miles(100 / g)} deep.`,
    'It’s the same fact as time dilation, seen from the other side.'] },
  tomography: { name: 'muon tomography', text: [
    'Rock stops some muons and lets others through, so if you count the ones coming out of a pyramid you can see where it’s hollow.',
    'That’s how physicists found a hidden space at least 30 m long in the Great Pyramid in 2017.'] },
};
export const COURSE = Object.keys(LESSONS);

const FLASH = ['Read LZ’s paper about the flash', 'https://arxiv.org/abs/2609.02823'];
// Where the game ends, and it doesn't end with an answer.
export const ENDING = {
  flash: { name: 'was it you?', text: [
    'On 16 June 2023, LZ saw one little flash. They went through everything they could think of that might have caused it, and none of it was a likely explanation.',
    'It could turn out to be nothing, or it could be the first dark matter anyone has ever seen, and right now nobody knows which.'], paper: FLASH },
  wimp: { name: 'dark matter wind', text: [
    'Dark matter might be made of particles that hardly touch anything, in which case millions of them could be going through your hand every second.',
    'If one of them hit an atom in LZ it would make a little flash, like the one LZ saw that nobody has explained yet.'], paper: FLASH },
};

// The first time you run into one of these, that's the end of the run, and the
// page says what it has to do with you. Keyed by the name the game calls it.
export const ENCOUNTERS = {
  satellite: { name: 'bit flips', text: [
    'You just went through a satellite, and on the way you may have turned a 0 into a 1 in its memory.',
    'Cosmic rays do that often enough that satellites carry toughened chips, and memory that checks itself for mistakes.'] },
  lightning: { name: 'lightning', text: [
    'The electric field in a storm looks too weak to make a spark by itself, so something has to help it start.',
    'It might be cosmic rays, which knock electrons loose for the storm to drive into an avalanche, although nobody has proved that yet.'] },
  airplane: { name: 'flying', ask: { q: 'How much more cosmic radiation is there up here than on the ground?', a: ['about the same', '10 times as much', '100 times as much'], right: 2, miss: 'but it’s 100 times as much' }, text: [
    'There’s less air above a plane to stop cosmic rays, so an hour up there gives you about as much of them as 100 hours at sea level.',
    'That’s why pilots and flight attendants count as radiation workers, and why airlines in Europe have to keep track of their dose.'] },
  rock: { name: 'out of energy', text: [
    ({ stop }) => `You still had time on your clock, but you ran out of energy ${stop ? `${Math.max(1, Math.round(depthM(stop)))} m down` : 'in the rock'}. Every metre takes about half a GeV, and more than that if you have a lot.`,
    'To get deeper you need a more violent beginning, which is what a better origin gives you.'] },
};

// The detectors. Real numbers; what the game bends, the physics page admits.
export const EXPERIMENTS = {
  hawc: { name: 'HAWC', where: 'Sierra Negra, Mexico, 4,100 m up', text: [
    'HAWC is 300 tanks of water on the side of a volcano, and it’s looking for gamma rays.',
    'You went through the water faster than light does, which left a cone of blue behind you. To HAWC that’s the mark of an ordinary cosmic ray, so it threw you out.'] },
  icecube: { name: 'IceCube', where: 'South Pole, 1.5 to 2.5 km down', ask: { q: 'IceCube was built to catch neutrinos. What do you think it mostly sees?', a: ['neutrinos', 'muons like you', 'nothing at all'], right: 1, miss: 'but it’s nearly all muons' }, text: [
    'IceCube is 5,160 light sensors frozen into a cubic kilometre of ice, built to catch neutrinos.',
    'It finds one every few minutes, and in between it sees about 2,500 muons a second, so as far as IceCube is concerned you’re the noise.'] },
  cms: { name: 'CMS', where: 'Large Hadron Collider, France, 100 m down', text: [
    'The M in CMS stands for muon, because hardly anything else can get out through this much steel.',
    'Its magnet bent your path on the way through, and the less you bend, the more momentum you must have.'] },
  lz: { name: 'LZ', where: 'Sanford Lab, South Dakota, 1,480 m down', text: [
    'LZ is 10 tonnes of liquid xenon, waiting for dark matter to bump into an atom. So far it has one little flash from 2023 that nobody can explain.',
    'It’s buried this deep to keep muons away from it, and only about one in three million gets this far.'], paper: FLASH },
};
