// The four detectors, explained. Real numbers; where the game bends them (the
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
