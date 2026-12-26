// Everything explained at length: five lessons, then four detectors.
//
// The lessons come one at a time, at the end of the first five runs, and quote
// the life just lived.
const x = (v) => v.toFixed(1);
export const LESSONS = {
  muon: { name: 'muon', text: [
    'You are a muon: like an electron, with the same charge, but 207 times heavier.',
    'Muons don’t last. After 2.2 µs, on average, one turns into an electron and two neutrinos. That is what just happened.',
    'Exactly when is chance. A muon doesn’t wear out: an old one is no more likely to decay than a new one.'] },
  cosmic: { name: 'cosmic ray', text: [
    'Space is full of fast particles, mostly protons. Some come from the Sun. The fastest come from far outside our galaxy.',
    'When one hits the air it breaks up a nucleus and makes pions. Pions quickly decay into muons. That is how you were made.',
    'One cosmic ray can make thousands. About one muon goes through your hand every second.'] },
  time: { name: 'time dilation', text: [
    'Moving clocks run slow. You were moving at nearly the speed of light.',
    ({ us, lab, g }) => `Your longest life was ${us.toFixed(2)} µs by your own clock. Clocks on Earth counted ${lab.toFixed(2)} µs. To Earth, you lived ${x(g)}× longer.`,
    'Even at light speed, 2.2 µs is only enough for 660 m. Muons reach the ground because, seen from Earth, their time is stretched.'] },
  length: { name: 'length contraction', text: [
    'To you, your own clock is normal. It’s Earth that is rushing at you, and moving things get shorter in the direction they move.',
    ({ g }) => `At your speed, Earth and its air are squashed ${x(g)}×. A 100 km sky is only ${Math.round(100 / g)} km deep.`,
    'Earth says you lived longer. You say the trip was shorter. Both are right, and both agree on how far down you get.'] },
  tomography: { name: 'muon tomography', text: [
    'Muons get through rock, but not all of them. The more rock in the way, the fewer come out.',
    'So put a detector under something big and count muons from every direction. Where more arrive, there is less rock. It is an X-ray, lit by the sky.',
    'In 2017 this found a hidden space at least 30 m long in the Great Pyramid. It has also looked inside volcanoes and the melted reactors at Fukushima.'] },
};
export const COURSE = Object.keys(LESSONS);

// The detectors. Real numbers; where the game bends them (the
// depths, mostly) the physics page says so.
export const EXPERIMENTS = {
  hawc: { name: 'HAWC', where: 'Sierra Negra, Mexico, 4,100 m up', text: [
    '300 tanks of water, watching for gamma rays from exploded stars and black holes.',
    'You crossed one faster than light travels in water. That makes a cone of blue light, and the sensors at the bottom saw it.',
    'Gamma-ray showers carry few muons. Seeing you tells HAWC that this shower was an ordinary cosmic ray.'] },
  icecube: { name: 'IceCube', where: 'South Pole, 1.5 to 2.5 km down', text: [
    '5,160 light sensors frozen into a cubic kilometre of ice, watching for neutrinos.',
    'You left a trail of blue light. The sensors timed its arrival and worked out your path.',
    'Around 3,000 muons like you cross it every second. A neutrino turns up every few minutes. In 2013 some of them turned out to come from far beyond the solar system.'] },
  cms: { name: 'CMS', where: 'Large Hadron Collider, France, 100 m down', text: [
    'Protons collide in the middle. The layers around them work out what came out.',
    'A 3.8 tesla magnet bent your path. The straighter the path, the more momentum you have.',
    'Almost nothing else gets through this much steel, so the outer layers are for muons: the M in CMS. Cosmic muons lined up its sensors before the first collisions.'] },
  lz: { name: 'LZ', where: 'Sanford Lab, South Dakota, 1,480 m down', text: [
    '10 tonnes of liquid xenon, waiting for a particle of dark matter to bump into one atom.',
    'It is this deep to get away from you. About one muon in three million makes it down here.',
    'You light up everything, so you are easy to rule out. No dark matter so far. In 2026 LZ reported one event it can’t yet explain, and isn’t calling it a discovery.'] },
};
