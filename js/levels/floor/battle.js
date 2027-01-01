// The fight over the whole floor: flags, bases, supplies and AI settings, the toys that serve as ramps and cover, and the mouse holes between neighbouring rooms. Metres.
import { toys } from './toys.js';

const TABLE = .45, BED = .54, BENCH = .445, SOFA = .41, DECK = { bed: .564, sofabed: .424, bench: .457, sofa: .474 }; // DECK: tops of the boards under the airstrips

/** Holes at floor level, besides the doors: living room to gym, orange room to attic (through the open bay of the wardrobe) and orange room to storage (under the bed). */
export const HOLES = [
  { rooms: ['living', 'gym'], x0: -9.22, z0: -2.41, x1: -9.02, z1: -2.27 }, { rooms: ['orange', 'attic'], x0: -.11, z0: -2.41, x1: .11, z1: -2.25 },
  { rooms: ['orange', 'storage'], x0: -2.6, z0: -5.01, x1: -2.45, z1: -4.85 },
].map(h => ({ ...h, top: .14, hole: true }));

export const LAYOUT = {
  tickets: 1600, drain: 4, farsight: .35, push: 35, handicap: 0, grudge: 40, envy: 60, thrift: 6, edges: [.02, -.03, 0, .08], wave: 12, raid: 90, covet: 30, // raid, covet: how much transports and soldiers prefer foreign buildings; wave: the fallen of an army come back together every 12 s; envy: how much the others go for the army with the most tickets; thrift: seconds by which an army short of them holds its men back; edges: what is made up that way for the worse corners
  // War factories and airports: each has a flag of its own, and whoever holds that has the building. Nobody starts with one. turn: quarter turns; the gate and the end of the strip look to +z at 0.
  bases: { buildings: [
    { flag: 'M', type: 'factory', x: -1.15, z: -3.45, turn: 1 }, { flag: 'O', type: 'factory', x: .9, z: -1.72, turn: 0 }, { flag: 'Q', type: 'factory', x: -7.75, z: -1.42, turn: 1 }, { flag: 'S', type: 'factory', x: -5.02, z: -5.4, turn: 0 },
    // The airports of the start rooms lie on the furniture: big bed, sofa bed, weight bench and the long end of the sofa.
    { flag: 'N', type: 'airport', x: -1.2, z: -5.5, y: DECK.bed, turn: 0 }, { flag: 'P', type: 'airport', x: .42, z: -.15, y: DECK.sofabed, turn: 2 }, { flag: 'R', type: 'airport', x: -7.0, z: .91, y: DECK.bench, turn: 3 }, { flag: 'T', type: 'airport', x: -7.47, z: -5.06, y: DECK.sofa, turn: 0 },
    { flag: 'G', type: 'factory', x: -3.02, z: -5.16, turn: 0 }, { flag: 'H', type: 'airport', x: -4.95, z: .85, turn: 2 },
  ] },
  points: [
    { id: 'A', name: 'Treadmill mat', x: .4, z: -3.68, y: 0, owner: 0 }, { id: 'B', name: 'Game corner', x: -.1, z: 1.3, y: 0, owner: 1 }, { id: 'C', name: 'Gym mat', x: -7.8, z: .3, y: 0, owner: 2 }, { id: 'D', name: 'Television', x: -7.5, z: -3.35, y: 0, owner: 3 },
    { id: 'E', name: 'Stair mat', x: -3.85, z: -1.42, y: 0, owner: -1 }, { id: 'F', name: 'Hall, gym end', x: -5.55, z: -1.75, y: 0, owner: -1 }, { id: 'G', name: 'Storage room', x: -2.95, z: -4.36, y: 0, owner: -1 }, { id: 'H', name: 'Shower', x: -5.72, z: -.4, y: .12, owner: -1 }, { id: 'I', name: 'Hall, attic end', x: -2.2, z: -1.75, y: 0, owner: -1 },
    { id: 'J', name: 'Attic door', x: .5, z: -1.5, y: 0, owner: -1 }, { id: 'K', name: 'Low table', x: -6.3, z: -4.25, y: TABLE, owner: -1 }, { id: 'L', name: 'Balcony door', x: -8.74, z: -3.0, y: 0, owner: -1 },
    // Beside the buildings of the start rooms; those of the airports are up on the furniture with them.
    { id: 'M', name: 'Orange factory', x: -1.1, z: -3.87, y: 0, owner: -1, radius: .18 }, { id: 'N', name: 'Orange airport', x: -.75, z: -5.55, y: BED, owner: -1, radius: .2 }, { id: 'O', name: 'Attic factory', x: 1.27, z: -1.42, y: 0, owner: -1, radius: .17 }, { id: 'P', name: 'Attic airport', x: .05, z: -.2, y: SOFA, owner: -1, radius: .17 },
    { id: 'Q', name: 'Gym factory', x: -7.6, z: -.95, y: 0, owner: -1, radius: .19 }, { id: 'R', name: 'Gym airport', x: -7.05, z: 1.28, y: DECK.bench, owner: -1, radius: .19 }, { id: 'S', name: 'Living factory', x: -4.66, z: -4.95, y: 0, owner: -1, radius: .18 }, { id: 'T', name: 'Living airport', x: -6.72, z: -5.17, y: .46, owner: -1, radius: .19 },
  ],
  spawns: {
    green: { facing: [-.6, -1], regions: [{ x0: 1.2, x1: 1.85, z0: -3.6, z1: -2.36 }, { x0: .8, x1: 1.2, z0: -3.7, z1: -3.2 }] }, tan: { facing: [1, 0], regions: [{ x0: -.5, x1: .64, z0: 1.12, z1: 1.55 }, { x0: .5, x1: .95, z0: .7, z1: 1.12 }] },
    blue: { facing: [-1, 0], regions: [{ x0: -8.3, x1: -6.35, z0: 1.5, z1: 1.72 }, { x0: -8.3, x1: -7.5, z0: .5, z1: 1.05 }] }, red: { facing: [1, -.1], regions: [{ x0: -7.95, x1: -7.35, z0: -4.55, z1: -3.5 }, { x0: -8.5, x1: -7.7, z0: -3.5, z1: -3.1 }] },
  },
  pickups: [
    ['health', 1.55, -2.7], ['ammo', .9, -4.2, .12], ['health', -1.6, -5.9, BED], ['ammo', 1.5, -5.4], ['health', 1.95, -1.2], ['ammo', -.55, 1.85], ['ammo', .08, .42, SOFA], ['health', 1.6, 1.5], ['health', -6.6, 1.4], ['ammo', -9.0, -1.3], ['health', -8.7, -4.6], ['ammo', -6.38, -4.3], ['health', -5.8, -5.1, .46],
    ['health', -4.6, -2.1], ['ammo', -2.6, -1.3], ['health', -3.3, -3.4], ['ammo', -5.55, .62], ['health', -4.8, 1.6],
  ].map(([type, x, z, y = 0]) => ({ type, x, z, y })),
};

/** Ramps and cover of one room, called at the end of that room's build. */
export const TOYS = { hall, orange, attic, living, gym, bath, storage };

function hall(kit) {
  const t = toys(kit);
  // The stairs are closed: a toy roadblock from the wall to the railing.
  t.barrier(-3.66, -1.0, .04, .38, .2); t.barrier(-3.08, -1.0, -.03, .38, .2); t.wall(-3.37, -.975, 0, 2, ['blue', 'yellow', 'red', 'blue', 'white', 'green']); t.letters([['S', -2.9, -.965, .08, .15], ['T', -2.9, -.965, 0, -.1, '#2c5fa8'], ['O', -3.82, -.965, .08, .1, '#3c8d40'], ['P', -3.82, -.965, 0, -.1]]);
  kit.blocker(-3.87, 0, -1.0, -2.86, .2, -.92); // nobody drops in behind it
  // From the gym end to the attic end, left and right in turn: no line of fire down the whole hall, a way past on either side.
  t.wall(-5.08, -1.62, 1.35, 2, ['blue', 'white', 'red']); t.bags(-5.75, -2.1, .3, 'blue'); t.box(-4.4, -2.1, .05, .3, .13, .19, 0x3f6f9c); t.books(-4.18, -1.24, .3, .24, .17, [[0x7a3b46, .035], [0x35605a, .04, .1], [0xc9a24a, .03, -.12]]);
  t.bags(-3.86, -2.06, 1.2); t.bags(-2.92, -1.24, 1.75); t.box(-2.62, -2.12, -.04, .28, .13, .19, 0xb0513a); t.tube(-2.5, -1.14, .1, .4, .042); t.wall(-1.75, -1.72, 1.5, 2, ['yellow', 'green', 'yellow']);
  t.letters([['A', -1.42, -2.1, 0, .2], ['C', -1.33, -2.12, 0, -.1, '#2c5fa8'], ['B', -1.38, -2.11, .08, .4, '#3c8d40']]); t.bags(-1.5, -1.12, .1, 'tan', 5);
}

// A brick on a ramp keeps vehicles off it: only the low table and the shower are for them.
function orange(kit) { // tidy: everything stands straight
  const t = toys(kit), z = -4.836;
  t.ramp([-.75, .004, -3.9], [-.75, BED + .012, z - .1], .32, 0, 'orange'); t.ruler([-1.75, .004, -3.72], [-1.75, BED + .012, z - .1], .18);
  t.deck(-1.2, -5.5, .33, .96, DECK.bed, .03); t.wall(-.5, -5.2, 1.5708, 1, ['white', 'orange'], BED); t.wall(-1.5, -5.6, 1.5708, 2, ['orange', 'white'], BED); t.ramp([-.1, .016, -4.2], [.27, .134, -4.2], .2);
  t.wall(-2.1, -3.3, .1, 2, ['orange', 'white', 'orange']); t.wall(.6, -3.2, 0, 2, ['white', 'orange', 'white']); t.letters([['A', 1.0, -4.72], ['B', .92, -4.72, 0, 0, '#2c5fa8'], ['C', .96, -4.72, .08, 0, '#3c8d40']]);
  t.frame('x', -.11, .11, -2.436, -1, .14); t.frame('z', -5.01, -4.85, -2.45, 1, .14);
}

function attic(kit) { // the ways up are those of the attic level
  const t = toys(kit);
  for (const [s, end, body] of [[1, .775, 0x3f6f9c], [-1, -1.11, 0xb0513a]]) { const x = .29, z = end + s * .13; t.box(x, z, 0, .25, .405, .28, body); kit.block(x, .4085, end + s * .01, .22, .01, .28, kit.paint(0xb08a5a, { rough: .9 }), 0, .002, undefined, 1); t.ramp([-.52, .004, z], [.175, .412, z], .28, 0, 'yellow'); }
  kit.block(-.07, SOFA - .003, .5, .24, .008, .2, kit.paint(0xc94f3d, { rough: .5 }), .08, .002, undefined, 1); // magazine across the fold: the way off the back half
  t.ramp([1.44, .004, -1.12], [1.44, .417, -.385]); t.ruler([1.41, .417, -.12], [1.26, .79, .69], .16); t.ramp([.75, .03, 1.73], [-.1, .582, 1.73]);
  t.wall(-.3, -1.48, 1.5, 2, ['yellow', 'red', 'yellow']); t.bags(.55, -1.12, 1.57, 'tan'); t.wall(1.6, -1.52, 1.5, 2, ['blue', 'white']); t.box(1.7, -.93, 0, .2, .12, .14, 0x3f9a4b); t.bags(.12, 1.05, .05, 'tan'); t.bags(.78, -.72, 1.5, 'tan'); t.bags(-.95, 1.3, 1.4, 'tan');
  t.deck(.42, -.15, .31, .96, DECK.sofabed, .03); t.bags(.04, .16, .05, 'tan', 5, SOFA - .003); t.bags(.06, -.62, -.05, 'none', 5, SOFA - .003);
  t.frame('x', -.11, .11, -2.25, 1, .14);
}

function living(kit) {
  const t = toys(kit);
  t.ramp([-5.08, .004, -4.22], [-5.79, TABLE + .004, -4.22], .4, .045); t.ramp([-7.15, .004, -3.74], [-7.15, .462, -4.68], .28, 0, 'red'); // the first one carries vehicles
  t.ruler([-6.72, TABLE + .012, -4.56], [-6.72, .474, -4.97], .18); t.ruler([-6.05, TABLE + .012, -4.56], [-6.05, .474, -4.97], .18);
  t.deck(-7.47, -5.06, .31, .94, DECK.sofa, .03); for (const [x, c] of [[-6.985, 0x8a5a3a], [-6.28, 0x3d4f7a]]) t.deck(x, -5.14, .16, .36, .474, .016, c); // magazines over the gaps between the cushions t.bags(-6.42, -5.12, 1.5, 'red', 4, .455);
  t.box(-6.35, -3.2, .05, .34, .13, .17, 0x8a5a3a); t.box(-4.98, -3.05, 0, .34, .13, .17, 0x4a4f6e); t.bags(-5.5, -3.72, .2, 'red'); t.bags(-8.72, -3.55, .2, 'red'); t.books(-7.86, -2.62, .2, .19, .15, [[0x35605a, .04], [0x8a5a3a, .045, .2], [0x3d4f7a, .03]]);
  t.wall(-6.62, -4.4, 1.5, 1, ['blue', 'yellow'], TABLE); t.bags(-6.5, -3.95, 0, 'none', 4, TABLE); t.letters([['R', -4.7, -3.62, 0, .3], ['E', -4.68, -3.72, 0, -.1, '#2c5fa8']]);
  t.frame('x', -9.22, -9.02, -2.41, -1, .14);
}

function gym(kit) {
  const t = toys(kit);
  t.ruler([-7.26, .016, .0], [-7.26, DECK.bench + .003, .8], .18); t.ramp([-8.2, .016, 1.28], [-7.34, DECK.bench + .003, 1.28], .36, 0, 'blue');
  // The bench is just wide enough for the strip, so the flag stands on a second board beside it, on four towers of bricks.
  t.deck(-7.0, .91, .96, .3, DECK.bench, .016); t.deck(-7.05, 1.285, .62, .44, DECK.bench, .016); for (const x of [-7.27, -6.85]) for (const z of [1.1, 1.47]) t.wall(x, z, 0, 1, ['blue', 'white', 'blue', 'yellow', 'blue', 'white', 'blue', 'yellow', 'blue', 'white', 'blue'], .012); t.bags(-6.8, 1.28, 1.57, 'blue', 5, DECK.bench);
  t.box(-6.95, -1.06, .1, .34, .13, .17, 0x3f6f9c); t.wall(-8.95, -.35, .3, 2, ['blue', 'white', 'blue']); t.bags(-8.2, -.22, 1.2, 'blue'); t.bags(-8.85, -1.2, .3, 'blue'); t.bags(-8.0, -.72, .2, 'blue');
  t.frame('x', -9.22, -9.02, -2.27, 1, .14);
}

function bath(kit) {
  const t = toys(kit);
  t.ramp([-4.86, .004, -.17], [-5.31, .166, -.17], .36); t.books(-5.42, -.13, 0, .12, .24, [[0x35605a, .02]], .12);
  t.wall(-4.5, .1, 1.5, 2, ['white', 'blue', 'white']); t.bags(-4.62, .42, 1.4); t.box(-4.62, .74, 1.5, .2, .11, .12, 0x7fc9b0);
}

function storage(kit) {
  const t = toys(kit);
  t.bags(-3.0, -2.66, 1.4); kit.blocker(-3.8, 0, -3.79, -3.62, .25, -3.73); // a slot behind the goods
  t.frame('z', -5.01, -4.85, -2.6, -1, .14);
}
