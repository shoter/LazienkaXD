// The fight over the whole floor: flags, bases, supplies and AI settings, the toys that serve as ramps and cover, and the mouse holes between neighbouring rooms. Metres.
import { toys } from './toys.js';

const TABLE = .45, BED = .54, BENCH = .445, SOFA = .41;

/** Holes at floor level, besides the doors: living room to gym, orange room to attic (through the open bay of the wardrobe) and orange room to storage (under the bed). */
export const HOLES = [
  { rooms: ['living', 'gym'], x0: -9.22, z0: -2.41, x1: -9.02, z1: -2.27 }, { rooms: ['orange', 'attic'], x0: -.11, z0: -2.41, x1: .11, z1: -2.25 },
  { rooms: ['orange', 'storage'], x0: -2.6, z0: -5.01, x1: -2.45, z1: -4.85 },
].map(h => ({ ...h, top: .14, hole: true }));

export const LAYOUT = {
  tickets: 340, drain: 10, farsight: .35, push: 35, handicap: 4,
  // War factories and airports: whoever holds the flag has the building. turn: quarter turns; the gate and the end of the strip look to +z at 0.
  bases: { buildings: [
    { flag: 'A', type: 'factory', x: -2.15, z: -3.25, turn: 0 }, { flag: 'A', type: 'airport', x: -1.0, z: -3.42, turn: 1 }, { flag: 'B', type: 'factory', x: -1.2, z: 1.35, turn: 1 }, { flag: 'B', type: 'airport', x: .85, z: -1.5, turn: 0 },
    { flag: 'C', type: 'factory', x: -8.0, z: -.74, turn: 1 }, { flag: 'C', type: 'airport', x: -8.05, z: -1.42, turn: 1 }, { flag: 'D', type: 'factory', x: -6.3, z: -3.2, turn: 1 }, { flag: 'D', type: 'airport', x: -5.12, z: -5.5, turn: 0 },
    { flag: 'G', type: 'factory', x: -3.02, z: -5.16, turn: 0 }, { flag: 'H', type: 'airport', x: -4.95, z: .85, turn: 2 },
  ] },
  points: [
    { id: 'A', name: 'Treadmill mat', x: .4, z: -3.68, y: 0, owner: 0 }, { id: 'B', name: 'Game corner', x: -.1, z: 1.3, y: 0, owner: 1 }, { id: 'C', name: 'Gym mat', x: -7.8, z: .3, y: 0, owner: 2 }, { id: 'D', name: 'Television', x: -7.5, z: -3.35, y: 0, owner: 3 },
    { id: 'E', name: 'Stair mat', x: -3.58, z: -1.42, y: 0, owner: -1 }, { id: 'F', name: 'Hall, gym end', x: -5.55, z: -1.75, y: 0, owner: -1 }, { id: 'G', name: 'Storage room', x: -2.95, z: -4.36, y: 0, owner: -1 }, { id: 'H', name: 'Shower', x: -5.72, z: -.4, y: .12, owner: -1 }, { id: 'I', name: 'Hall, attic end', x: -2.2, z: -1.75, y: 0, owner: -1 },
    { id: 'J', name: 'Big bed', x: -1.15, z: -5.5, y: BED, owner: -1 }, { id: 'K', name: 'Attic door', x: .5, z: -1.5, y: 0, owner: -1 }, { id: 'L', name: 'Weight bench', x: -6.98, z: .91, y: BENCH, owner: -1, radius: .17 }, { id: 'M', name: 'Low table', x: -6.3, z: -4.25, y: TABLE, owner: -1 }, { id: 'N', name: 'Balcony door', x: -8.74, z: -3.0, y: 0, owner: -1 },
  ],
  spawns: {
    green: { facing: [-.6, -1], regions: [{ x0: 1.2, x1: 1.8, z0: -3.45, z1: -2.6 }] }, tan: { facing: [1, 0], regions: [{ x0: -.55, x1: .4, z0: 1.16, z1: 1.55 }] },
    blue: { facing: [-1, 0], regions: [{ x0: -7.5, x1: -6.35, z0: 1.12, z1: 1.78 }] }, red: { facing: [1, -.1], regions: [{ x0: -8.4, x1: -7.3, z0: -3.5, z1: -3.05 }] },
  },
  pickups: [
    ['health', 1.55, -2.7], ['ammo', .9, -4.2, .12], ['health', -1.6, -5.9, BED], ['ammo', 1.5, -5.4], ['health', 1.95, -1.2], ['ammo', -.55, 1.85], ['ammo', .5, .45, SOFA], ['health', 1.6, 1.5], ['health', -6.6, 1.4], ['ammo', -9.0, -1.3], ['health', -8.7, -4.6], ['ammo', -6.38, -4.3], ['health', -6.7, -5.1, .46],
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

function orange(kit) { // tidy: everything stands straight
  const t = toys(kit), z = -4.836;
  t.ramp([-.72, .004, -3.98], [-.72, BED + .012, z - .1]); t.ruler([-1.75, .004, -3.72], [-1.75, BED + .012, z - .1], .17); t.ramp([-.1, .016, -4.2], [.27, .134, -4.2], .2);
  t.wall(-1.24, -3.95, 0, 2, ['orange', 'white', 'orange']); t.wall(.6, -3.2, 0, 2, ['white', 'orange', 'white']); t.letters([['A', 1.0, -4.72], ['B', .92, -4.72, 0, 0, '#2c5fa8'], ['C', .96, -4.72, .08, 0, '#3c8d40']]);
  kit.blocker(-2.44, 0, -3.48, -2.37, .3, -3.05); // the slot behind the factory
  t.frame('x', -.11, .11, -2.436, -1, .14); t.frame('z', -5.01, -4.85, -2.45, 1, .14);
}

function attic(kit) { // the ways up are those of the attic level
  const t = toys(kit);
  for (const [s, end, body] of [[1, .775, 0x3f6f9c], [-1, -1.11, 0xb0513a]]) { const x = .29, z = end + s * .1; t.box(x, z, 0, .25, .405, .2, body); kit.block(x, .4085, end - s * .02, .22, .01, .22, kit.paint(0xb08a5a, { rough: .9 }), 0, .002, undefined, 1); t.ramp([-.52, .004, z], [.175, .412, z], .2); }
  kit.block(-.07, SOFA - .003, .5, .24, .008, .2, kit.paint(0xc94f3d, { rough: .5 }), .08, .002, undefined, 1); // magazine across the fold: the way off the back half
  t.ramp([1.44, .004, -1.12], [1.44, .417, -.385]); t.ruler([1.41, .417, -.12], [1.26, .79, .69], .16); t.ramp([.75, .03, 1.73], [-.1, .582, 1.73]);
  t.wall(-.3, -1.48, 1.5, 2, ['yellow', 'red', 'yellow']); t.bags(.55, -1.12, 1.57, 'tan'); t.wall(1.6, -1.52, 1.5, 2, ['blue', 'white']); t.box(1.7, -.93, 0, .2, .12, .14, 0x3f9a4b); t.bags(.12, 1.05, .05, 'tan');
  t.bags(.3, .3, .05, 'tan', 5, SOFA - .003); t.bags(.3, -.58, -.05, 'none', 5, SOFA - .003); t.letters([['L', .55, -.1, SOFA - .003, .3, '#3c8d40'], ['U', .07, -.3, SOFA - .003, -.2]]);
  t.frame('x', -.11, .11, -2.25, 1, .14);
}

function living(kit) {
  const t = toys(kit);
  t.ramp([-5.08, .004, -4.22], [-5.79, TABLE + .004, -4.22], .4, .045); t.ramp([-7.72, .004, -4.1], [-6.97, TABLE + .004, -4.1]); // the east one carries vehicles
  t.ruler([-6.3, TABLE + .012, -4.56], [-6.3, .474, -5.0], .17);
  t.box(-4.98, -3.05, 0, .34, .13, .17, 0x4a4f6e); t.bags(-5.5, -3.72, .2, 'red'); t.bags(-8.72, -3.55, .2, 'red'); t.books(-7.86, -2.62, .2, .19, .15, [[0x35605a, .04], [0x8a5a3a, .045, .2], [0x3d4f7a, .03]]);
  t.wall(-6.62, -4.4, 1.5, 1, ['blue', 'yellow'], TABLE); t.bags(-6.5, -3.95, 0, 'none', 4, TABLE); t.letters([['R', -4.7, -3.62, 0, .3], ['E', -4.68, -3.72, 0, -.1, '#2c5fa8']]);
  t.frame('x', -9.22, -9.02, -2.41, -1, .14);
}

function gym(kit) {
  const t = toys(kit);
  t.ramp([-8.25, .016, .91], [-7.43, BENCH + .004, .91], .2); t.ruler([-7.26, .016, .0], [-7.26, BENCH + .008, .8], .17);
  t.box(-6.95, -1.06, .1, .34, .13, .17, 0x3f6f9c); t.wall(-8.95, -.35, .3, 2, ['blue', 'white', 'blue']); t.bags(-8.2, -.22, 1.2, 'blue'); t.bags(-8.85, -1.2, .3, 'blue');
  t.frame('x', -9.22, -9.02, -2.27, 1, .14);
}

function bath(kit) {
  const t = toys(kit);
  t.ramp([-4.96, .004, -.17], [-5.31, .166, -.17], .32); t.books(-5.42, -.13, 0, .12, .24, [[0x35605a, .02]], .12);
  t.wall(-4.5, .1, 1.5, 2, ['white', 'blue', 'white']); t.bags(-4.62, .42, 1.4); t.box(-4.62, .74, 1.5, .2, .11, .12, 0x7fc9b0);
}

function storage(kit) {
  const t = toys(kit);
  t.bags(-3.0, -2.66, 1.4); kit.blocker(-3.8, 0, -3.79, -3.62, .25, -3.73); // a slot behind the goods
  t.frame('z', -5.01, -4.85, -2.6, -1, .14);
}
