// The orange room: the green army starts here. Tidy: made bed, clear desk, nothing left on the floor.
// Sizes from the owner's drawing. This file: walls, windows and door; furniture in orange-shelves.js and orange-desk.js.
import { DECO, SHELL } from '../../kit.js';
import { TOP, DOOR_H, roof, laminate, casing, doorLeaf, blindWindow } from './common.js';
import { finishes } from './orange-parts.js';
import { bed, chest, bin, lowUnit, shelves, wardrobe } from './orange-shelves.js';
import { desk, chair, treadmill, heater, cooler, spots } from './orange-desk.js';

const X0 = -2.45, X1 = 1.85, KNEE = -6.4, DOOR = -2.41, BACK = X1 + .12, HEAD = 2.12, SILL = .78; // BACK: how deep window and balcony door sit
const WIN = [-4.36, -3.42], EXIT = [-3.42, -2.49], under = roof(KNEE, -1), CREASE = KNEE + (TOP - under(0, KNEE)) / (under(0, KNEE + 1) - under(0, KNEE));

/** Matt paint with a little light of its own: what the pale floor throws back, which the lamp alone would not give. */
const lit = (kit, c, k) => kit.std(c, .95, { emissive: c, emissiveIntensity: k });

function walls(kit, f) {
  const orange = lit(kit, 0xec6a32, .26), red = lit(kit, 0xbf5836, .12), grey = lit(kit, 0xc9cace, .12), o = SHELL;
  kit.shell({ floor: laminate(kit, [164, 157, 146]), ceiling: lit(kit, 0xb0b3b8, .24), skirt: f.dull(0xcdb591), holes: [{ x0: 1.9, x1: 2, z0: WIN[0], z1: EXIT[1], top: HEAD }] });
  /** Piece of a wall along z, up to the roof unless y1 says otherwise. s: +1 if it looks towards +x. */
  const along = (x, s, a, b, m, y0 = 0, y1) => { for (const [p, q] of a < CREASE && b > CREASE ? [[a, CREASE], [CREASE, b]] : [[a, b]]) { const P = [x, y0, p], Q = [x, y0, q], R = [x, y1 ?? under(0, q), q], T = [x, y1 ?? under(0, p), p]; if (s > 0) kit.quad(Q, P, T, R, m, o); else kit.quad(P, Q, R, T, m, o); } };
  along(X0, 1, KNEE, -5.01, grey); along(X0, 1, -5.01, -4.85, grey, .14); along(X0, 1, -4.85, DOOR, grey); // hole under the bed
  kit.quad([X0, 0, KNEE], [X1, 0, KNEE], [X1, under(0, KNEE), KNEE], [X0, under(0, KNEE), KNEE], grey, o);
  const door = (a, b, y0) => kit.quad([b, y0, DOOR], [a, y0, DOOR], [a, TOP, DOOR], [b, TOP, DOOR], red, o); door(X0, -2.37, 0); door(-2.37, -1.47, DOOR_H); door(-1.47, -.11, 0); door(-.11, .11, .14); door(.11, X1, 0);
  along(X1, -1, KNEE, WIN[0], orange); along(X1, -1, WIN[0], EXIT[1], orange, HEAD); along(X1, -1, ...WIN, orange, 0, SILL - .03); along(X1, -1, EXIT[1], DOOR, orange);
  // Reveals: the recess that window and balcony door share, and the wall under the sill
  const across = (z, s, y0, y1) => kit.quad(...s > 0 ? [[X1, y0, z], [BACK, y0, z], [BACK, y1, z], [X1, y1, z]] : [[BACK, y0, z], [X1, y0, z], [X1, y1, z], [BACK, y1, z]], orange, o);
  across(WIN[0], 1, SILL, HEAD); across(EXIT[1], -1, 0, HEAD); across(WIN[1], 1, 0, SILL - .03); kit.quad([X1, HEAD, WIN[0]], [BACK, HEAD, WIN[0]], [BACK, HEAD, EXIT[1]], [X1, HEAD, EXIT[1]], orange, o);
  kit.box(X1 - .012, 0, WIN[0], X1, .06, WIN[1], f.dull(0xcdb591), DECO); kit.blocker(X1, 0, WIN[0], BACK, SILL - .03, WIN[1]); kit.blocker(X1, HEAD, WIN[0], BACK, TOP, EXIT[1]);
  kit.box(X1 - .1, SILL - .035, WIN[0] - .04, BACK, SILL, WIN[1] + .03, f.dull(0xc9b99c)); // stone sill
  blindWindow(kit, BACK, WIN[0], WIN[1] + .02, SILL, HEAD, -1); blindWindow(kit, BACK, EXIT[0] + .02, EXIT[1], .02, HEAD, -1); kit.box(BACK - .05, 0, ...[EXIT[0]], BACK, .02, EXIT[1], f.dull(0xd9dad8), DECO);
}

export default {
  id: 'orange', name: 'Orange room', bounds: [[X0, KNEE, X1, DOOR], [X1, WIN[0], BACK, WIN[1]], [X1, EXIT[0], BACK, EXIT[1]]], ceiling: TOP, ceilingAt: under, ambient: .62, lamps: [{ x: 0, y: 2.3, z: -3.9, color: 0xfff1de, power: .85, reach: 2.5 }],
  build(kit) {
    const f = finishes(kit); walls(kit, f); kit.seed = 1693977051; casing(kit, 'x', -2.37, -1.47, DOOR, -1);
    doorLeaf(kit, -2.392, DOOR - .004, Math.PI / 2, .9); kit.blocker(X0, 0, DOOR - .91, -2.372, 2.05, DOOR); // open, the slot behind it filled
    for (const part of [bed, shelves, chest, bin, lowUnit, wardrobe, desk, chair, treadmill, heater, cooler]) part(kit, f);
    spots(kit, f, 0, -3.9, TOP);
  },
};
