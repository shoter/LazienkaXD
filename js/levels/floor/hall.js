// The hall every way leads through, and the stairwell beside it, which can be seen but not entered.
import * as THREE from 'three';
import { S, DECO, SHELL } from '../../kit.js';
import { TOP, LAMP, roof, laminate, oak, casing, doorLeaf, radiator, cable, plate, halo } from './common.js';

const H = 2.46, EDGE = -.92, X = [-3.87, -1.98], NORTH = -2.27, POST = -2.86; // EDGE: here the stairs begin, as an unseen wall; POST: end of the railing
const LIGHT = { x: -3.56, y: 2.12, z: -1.7, color: LAMP, power: 1, reach: 2.3 };
const LIGHTS = [LIGHT, { x: -1.3, y: 2.2, z: -1.65, color: LAMP, power: .3, reach: 1.6 }, { x: -5.4, y: 2.2, z: -1.65, color: LAMP, power: .3, reach: 1.6 }];
const YELLOW = 0xeccf94, SAGE = 0xb4b8aa;

export const hall = {
  id: 'hall', name: 'Hall', bounds: [[-6.1, NORTH, -.89, -1.09], [X[0], -1.09, X[1], EDGE], [X[1], -1.09, -.89, -1.07]], ceiling: H, ambient: .5, lamps: LIGHTS,
  build(kit) {
    const wall = kit.std(SAGE, .95), skirt = kit.std(0xcdb591, .6), ceiling = kit.std(0xdedace, .95), closed = { x0: -1.52, z0: -1.08, x1: -.92, z1: -.93, top: 2.03 };
    kit.shell({ floor: laminate(kit), wall, skirt, holes: [closed] });
    // Ceiling in small pieces, so that the glow round the lamp comes out.
    for (const [a, b, c, d] of hall.bounds) { const n = Math.ceil((c - a) / .2), m = Math.ceil((d - b) / .2), P = (i, j) => [a + (c - a) * i / n, H, b + (d - b) * j / m]; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) kit.quad(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), ceiling, SHELL); }
    for (const [a, b] of [[-2.37, -1.47], [-3.6, -2.8], [-5.55, -4.8]]) casing(kit, 'x', a, b, NORTH, 1);
    casing(kit, 'x', -5.16, -4.44, -1.09, -1); casing(kit, 'x', closed.x0, closed.x1, -1.07, -1); casing(kit, 'z', -2.1, -1.3, -6.1, 1);
    for (const [y0, z0, y1, z1] of [[0, -2.197, 2.095, -2.13], [0, -1.33, 2.095, -1.263], [2.03, -2.13, 2.095, -1.33]]) kit.box(-.908, y0, z0, -.89, y1, z1, oak(kit), DECO); // the attic brings a casing of its own, in its grey daylight tone
    // The room nobody filmed stays shut.
    const wood = oak(kit), { x0, x1, top } = closed; doorLeaf(kit, x1 - .004, -1.03, Math.PI, .592, 2, DECO);
    kit.quad([x0, 0, -.94], [x0, 0, -1.07], [x0, top, -1.07], [x0, top, -.94], wood, SHELL); kit.quad([x1, 0, -1.07], [x1, 0, -.94], [x1, top, -.94], [x1, top, -1.07], wood, SHELL); kit.quad([x0, top, -1.07], [x1, top, -1.07], [x1, top, -.94], [x0, top, -.94], wood, SHELL); kit.quad([x0, 0, -.94], [x1, 0, -.94], [x1, 0, -1.07], [x0, 0, -1.07], laminate(kit), SHELL);
    doorLeaf(kit, -5.14, -1.11, .7, .72, 2); // bathroom, half open into the hall

    halo(kit, LIGHT.x, LIGHT.z, 1.15, H, [-6.1, NORTH, -.89, EDGE + .08]); landing(kit, wall, ceiling); railing(kit); lamp(kit);
    const mat = kit.tiled(.4, .4, 1, kit.canvas(256, 256, (g, w) => { g.fillStyle = '#8d8071'; g.fillRect(0, 0, w, w); for (let i = 0; i < 60; i++) { g.fillStyle = kit.rnd() < .5 ? 'rgba(60,50,40,.06)' : 'rgba(220,205,185,.06)'; g.beginPath(); g.ellipse(kit.rnd() * w, kit.rnd() * w, 20 + kit.rnd() * 40, 10 + kit.rnd() * 30, kit.rnd() * 3, 0, 7); g.fill(); } kit.speckle(g, w, w, 9000, .16); }, true));
    const rug = kit.ring(-3.43, -1.225, .012, .94, .62, .05); kit.cap(rug, mat, { cast: false }); kit.connect(rug.map(([x, , z]) => [x, 0, z]), rug, mat, SHELL);

    radiator(kit, 'x', -5.93, -5.45, -1.09, -1, .15, .74, -1);
    for (const [u, y, at, out] of [[-3.7, 1.2, NORTH, 1], [-1.2, 1.2, NORTH, 1]]) plate(kit, 'x', u, y, at, out); plate(kit, 'z', -1, 1.2, X[0], 1); plate(kit, 'z', -1.2, 1.14, -6.1, 1); plate(kit, 'x', -6.02, .3, -1.09, -1, true); plate(kit, 'x', -4.3, .3, NORTH, 1, true);
    hatch(kit); network(kit);
  },
};

/** Floor edge, first strip of wall and ceiling up to the stairwell. */
function landing(kit, wall, ceiling) {
  const [a, b] = X, e = EDGE + .08, yellow = kit.std(YELLOW, .95), wood = oak(kit), o = SHELL;
  kit.quad([a, 0, e - .03], [b, 0, e - .03], [b, 0, EDGE], [a, 0, EDGE], laminate(kit), o); kit.box(a, -.03, e - .035, b, .004, e, wood, o); kit.quad([a, -.4, e], [b, -.4, e], [b, 0, e], [a, 0, e], wall, o);
  kit.quad([a + .001, 0, e], [a + .001, 0, -1.09], [a + .001, H, -1.09], [a + .001, H, e], yellow, o); kit.quad([b, 0, EDGE], [b, 0, e], [b, H, e], [b, H, EDGE], yellow, o); kit.quad([a, H, EDGE], [b, H, EDGE], [b, H, e], [a, H, e], ceiling, o); kit.quad([a, H, e], [b, H, e], [b, TOP, e], [a, TOP, e], ceiling, o);
  kit.box(a, 0, -1.09, a + .014, .06, e, kit.paint(0xcdb591), o);
}

const IRON = [0x2c2723, { rough: .42, metal: .2 }];
/** Black iron: along the hall, then down beside the steps. */
function railing(kit) {
  const m = kit.paint(...IRON), z = EDGE, end = X[1], o = DECO, bar = (x, y0, y1, zz) => kit.box(x - .007, y0, zz - .007, x + .007, y1, zz + .007, m, o);
  const collar = (x, y, zz) => { for (const [d, r] of [[-.035, .011], [0, .017], [.035, .011]]) kit.block(x, y + d - .012, zz, r * 2, .024, r * 2, m, Math.PI / 4, .006, o, 1); };
  const post = (zz, y0, y1) => { kit.box(POST - .0225, y0, zz - .0225, POST + .0225, y1, zz + .0225, m, o); kit.block(POST, y0, zz, .1, .012, .1, m, 0, .003, o, 1); };
  post(z, 0, .96); kit.block((POST + end) / 2, .93, z, end - POST + .045, .03, .045, m, 0, .006, o, 2); kit.box(POST, .075, z - .01, end, .095, z + .01, m, o);
  for (let i = 1, n = 7; i <= n; i++) { const x = POST + (end - POST) * i / (n + .6); bar(x, .09, .935, z); if (i % 2) collar(x, .52, z); }
  // Down the flight: level for a hand's breadth, then with the steps.
  const start = -.74, last = 1.62, fall = z => -Math.max(0, z - start) * RISE / TREAD, slant = (y, w, h) => { const l = last - start, a = Math.atan(RISE / TREAD); kit.box(POST - w / 2, y - h, z, POST + w / 2, y, start, m, o); kit.place({ x: POST, y, z: start, rx: a }, () => kit.box(-w / 2, -h, 0, w / 2, 0, l / Math.cos(a), m, o)); };
  slant(.96, .045, .03); slant(.1, .02, .02); for (let i = 1, zz = z + .13; zz < last - .05; i++, zz += .13) { bar(POST, .08 + fall(zz), .94 + fall(zz), zz); if (i % 2) collar(POST, .52 + fall(zz), zz); } post(last, fall(last) - .12, .96 + fall(last));
}

const RISE = .18, TREAD = .27;
/** Seen over the railing. Its floor lies lower than any soldier gets. */
export const stairs = {
  id: 'stairs', name: '', bounds: [X[0], EDGE + .08, X[1], 2.25], ceiling: TOP, ceilingAt: roof(2.25, 1), ambient: .5, lamps: LIGHTS,
  build(kit) {
    const [a, b] = X, z0 = EDGE + .08, z1 = 2.25, low = -2.74, o = SHELL, yellow = kit.std(YELLOW, .95), pale = kit.std(0xc3c6b8, .95), cream = kit.std(0xe8dcc0, .95, { side: THREE.DoubleSide }), floor = laminate(kit), dark = kit.std(0x8d8a7c, .95), shade = kit.paint(0x5d5245), nose = kit.paint(0xa8977d), wood = oak(kit), up = roof(2.25, 1), crease = .64;
    kit.quad([a, low, z1], [b, low, z1], [b, low, z0], [a, low, z0], floor, o);
    kit.faces([[a, low, z1], [a, low, z0], [a, TOP, z0], [a, low, z1], [a, TOP, z0], [a, TOP, crease], [a, low, z1], [a, TOP, crease], [a, 1.05, z1]].flat().map(v => v * S), yellow, o);
    kit.faces([[b, low, z0], [b, low, z1], [b, 1.05, z1], [b, low, z0], [b, 1.05, z1], [b, TOP, crease], [b, low, z0], [b, TOP, crease], [b, TOP, z0]].flat().map(v => v * S), yellow, o);
    kit.quad([b, low, z1], [a, low, z1], [a, 1.08, z1], [b, 1.08, z1], pale, o); kit.quad([a, TOP, z0], [b, TOP, z0], [b, TOP, crease], [a, TOP, crease], cream, o);
    // Slope with the roof window in it: P(x, how far down the slope, how far out).
    const A = 41.6 * Math.PI / 180, L = (z1 - crease) / Math.cos(A), P = (x, s, d = 0) => [x, TOP - s * Math.sin(A) + d * Math.cos(A), crease + s * Math.cos(A) + d * Math.sin(A)], [wx, wX, ws, wS] = [-2.9, -2.2, .42, 1.3], q = (x0, s0, x1, s1) => kit.quad(P(x0, s0), P(x1, s0), P(x1, s1), P(x0, s1), cream, o);
    q(a, 0, b, ws); q(a, wS, b, L); q(a, ws, wx, wS); q(wX, ws, b, wS); const D = .24, ring = [[wx, ws], [wX, ws], [wX, wS], [wx, wS]];
    for (let i = 0; i < 4; i++) { const [p, r] = ring[i], [t, u] = ring[(i + 1) % 4]; kit.quad(P(p, r, D), P(t, u, D), P(t, u), P(p, r), cream, o); }
    kit.place({ x: 0, y: TOP, z: crease, rx: A }, () => { const f = .06, y = D - .05; kit.box(wx, y, ws, wX, D, ws + f, wood, o); kit.box(wx, y, wS - f, wX, D, wS, wood, o); kit.box(wx, y, ws + f, wx + f, D, wS - f, wood, o); kit.box(wX - f, y, ws + f, wX, D, wS - f, wood, o); kit.box(wx + f, y + .02, ws + f, wX - f, D, wS - f, kit.paint(0x15171c, { rough: .15 }), o); });
    // The flight: solid down to the floor below, with a skirting stepping down the yellow wall.
    for (let i = 0; i < 10; i++) { const z = z0 + i * TREAD, y = -(i + 1) * RISE; kit.box(a, low, z, POST - .02, y - .03, z + TREAD, dark, o); kit.box(a, y - .03, z - .02, POST, y, z + TREAD, floor, o); kit.box(a, y, z + TREAD - .028, POST, y + .004, z + TREAD, nose, o); kit.box(a, y, z, POST, y + .001, z + .035, shade, o); kit.box(a, y, z, a + .015, y + .07, z + TREAD, wood, o); kit.box(a, y, z, a + .015, y + RISE + .07, z + .05, wood, o); }
    const y = -11 * RISE; kit.box(a, low, z0 + 10 * TREAD, b, y, z1, floor, o);
  },
};
export const STAIR_GAP = { rooms: ['hall', 'stairs'], x0: X[0], z0: EDGE, x1: X[1], z1: EDGE + .08, top: H, y0: 0, window: true };

/** Satin bars in a slack S across the hall, with two frosted glass cubes. */
function lamp(kit) {
  const { x, z } = LIGHT, steel = kit.paint(0xc4beb0, { rough: .35, metal: .3 }), lit = kit.paint(0xfff3dc, { glow: true }), o = SHELL; kit.block(x, H - .035, z, .09, .035, .16, steel, 0, .006, o);
  for (const s of [-1, 1]) cable(kit, [-.32, -.2, -.07, .07, .2, .32].map((d, i) => [x + s * .012 + [.03, .035, .012, -.012, -.035, -.03][i], H - .075 + [.004, -.006, .004, .004, -.006, .004][i], z + d]), .006, steel, o);
  for (const s of [-1, 1]) { const X = x - s * .034, Z = z + s * .19; kit.cyl([x, H - .035, z + s * .045], [x, H - .075, z + s * .045], .007, steel, o, 8); kit.cyl([X, H - .13, Z], [X, H - .07, Z], .02, steel, o, 14); const top = kit.ring(X, Z, H - .125, .062, .062, .014), mid = kit.ring(X, Z, H - .155, .11, .11, .02), low = kit.ring(X, Z, H - .255, .094, .094, .02); kit.connect(low, mid, lit, o); kit.connect(mid, top, lit, o); kit.cap(low.slice().reverse(), lit, o); }
}
/** Low white service hatch between two doors. */
function hatch(kit) {
  const m = kit.paint(0xe9e6df, { rough: .5 }), edge = kit.paint(0xbdb9ae), metal = kit.paint(0x8b8378, { rough: .35, metal: .8 }), x0 = -4.05, x1 = -3.67, z = NORTH;
  kit.box(x0 - .006, .065, z, x1 + .006, .576, z + .006, edge, SHELL); kit.box(x0, .07, z, x1, .57, z + .016, m, SHELL); kit.cyl([x0 + .05, .5, z + .016], [x0 + .05, .5, z + .02], .012, metal, SHELL, 14); kit.box(x0 + .046, .455, z + .02, x0 + .054, .505, z + .026, metal, SHELL);
}
/** The router by the radiator and the cables that lead to it. */
function network(kit) {
  const blue = kit.paint(0x50707c), black = kit.paint(0x1c1c1d), grey = kit.paint(0xa9a69c), white = kit.paint(0xeeeeea, { rough: .4 }), o = SHELL, y = .004;
  kit.place({ x: -5.72, z: -1.33, ry: .35 }, () => { kit.block(0, 0, 0, .2, .03, .13, white, 0, .008, {}, 2); for (const s of [-1, 1]) { kit.cyl([s * .085, .015, -.07], [s * .1, .17, -.085], .006, white, DECO, 8); } for (let i = 0; i < 4; i++) kit.box(-.05 + i * .025, .008, .063, -.032 + i * .025, .022, .0655, black, o); });
  cable(kit, [[-5.68, .012, -1.26], [-5.5, y, -1.42], [-5.35, y, -1.74], [-4.95, y, -1.98], [-4.45, y, -1.86], [-3.95, y, -1.98], [-3.6, y, -2.14], [-2.9, y, -2.12], [-2.3, y, -2.16], [-1.5, y, -2.1], [-.95, y, -2.02]], .0035, blue, o);
  cable(kit, [[-5.7, .012, -1.26], [-5.56, y, -1.5], [-5.5, y, -1.85], [-5.2, y, -2.08], [-4.98, y, -2.2], [-4.95, y, -2.27]], .0035, blue, o);
  cable(kit, [[-6.02, .3, -1.1], [-6.0, .16, -1.14], [-5.98, .02, -1.2], [-5.9, y, -1.32], [-5.82, .012, -1.36]], .003, black, o); cable(kit, [[-5.66, .012, -1.27], [-5.6, y, -1.5], [-5.78, y, -1.72], [-5.95, y, -1.6], [-5.86, y, -1.45], [-5.7, y, -1.55], [-5.55, y, -1.72]], .003, black, o);
  cable(kit, Array.from({ length: 13 }, (_, i) => [-5.45 + Math.cos(i * .95) * (.09 + i * .002), y, -1.3 + Math.sin(i * .95) * (.085 + i * .002)]), .0025, grey, o); kit.block(-6.02, .262, -1.128, .045, .07, .05, black, 0, .006, o, 1);
}
