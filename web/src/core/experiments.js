// Everything explained at length: five lessons, then four detectors.
//
// The lessons come one at a time, at the end of the first five runs, and quote
// the life just lived. Two short lines each: the drawing does the rest.
export const LESSONS = {
  muon: { name: 'muon', text: [
    'Take an electron and make it 207 times heavier. That’s you.',
    'Muons last about 2.2 µs. You just turned into an electron and two neutrinos.'] },
  cosmic: { name: 'cosmic ray', text: [
    'A proton from space hit the top of the air. You came out of the wreckage.',
    'It happens constantly. A muon goes through your hand about once a second.'] },
  time: { name: 'time dilation', text: [
    ({ us, lab }) => `Fast clocks run slow. Your ${us.toFixed(2)} µs took ${lab.toFixed(2)} µs on Earth.`,
    'Without that, the average muon would only get 660 m.'] },
  length: { name: 'length contraction', text: [
    ({ g }) => `Fast things get shorter. To you, the planet is the fast thing, so 100 km of sky was ${Math.round(100 / g)} km deep.`,
    'This is time dilation again, from your seat.'] },
  tomography: { name: 'muon tomography', text: [
    'Rock stops some muons. Count the ones that make it and you can see inside a pyramid.',
    'In 2017 they found a 30 m void in the Great Pyramid this way.'] },
};
export const COURSE = Object.keys(LESSONS);

// The detectors. Real numbers; what the game bends, the physics page admits.
export const EXPERIMENTS = {
  hawc: { name: 'HAWC', where: 'Sierra Negra, Mexico, 4,100 m up', text: [
    '300 tanks of water on a volcano, looking for gamma rays.',
    'You outran light in the water and left a cone of blue. Muons mean an ordinary cosmic ray, so HAWC ignored you.'] },
  icecube: { name: 'IceCube', where: 'South Pole, 1.5 to 2.5 km down', text: [
    '5,160 light sensors frozen into a cubic kilometre of ice, looking for neutrinos.',
    'It gets a neutrino every few minutes and 3,000 of you a second. You’re the noise.'] },
  cms: { name: 'CMS', where: 'Large Hadron Collider, France, 100 m down', text: [
    'The M is for muon. Almost nothing else gets out through this much steel.',
    'The magnet bent your path. The harder you are to bend, the more momentum you have.'] },
  lz: { name: 'LZ', where: 'Sanford Lab, South Dakota, 1,480 m down', text: [
    '10 tonnes of liquid xenon, waiting for dark matter to bump an atom. No discovery yet.',
    'The rock is there to keep you out. One muon in three million gets this far.'] },
};
