// The gym room: the blue army starts here.
import * as THREE from 'three';
import { S, DECO, SHELL } from '../../kit.js';
import { TOP, LAMP, roof, laminate, oak, casing, doorLeaf, radiator, blindWindow, cable, plate, ceilingLamp } from './common.js';

// Inner walls, the pier beside the door, the recess with window and balcony door.
const W = -9.32, E = -6.24, PIER = [-6.47, -.78, .49], DOOR = -2.27, KNEE = 2.25, CREASE = .64, OUT = -9.5, RECESS = [-1.74, .49], HEAD = 2.19, BLACK = 0x26272a;
const up = roof(KNEE, 1);

export default {
  id: 'gym', name: 'Gym room', bounds: [[W, DOOR, PIER[0], KNEE], [PIER[0], DOOR, E, PIER[1]], [PIER[0], PIER[2], E, KNEE], [OUT, RECESS[0], W, RECESS[1]]], ceiling: TOP, ceilingAt: (x, z) => x < W - 1e-6 ? HEAD : up(x, z), ambient: .52, lamps: [{ x: -7.1, y: 2.25, z: -.3, color: LAMP, power: .95, reach: 2.6 }],
  build(kit) {
    room(kit); wardrobe(kit); weights(kit); bench(kit); bike(kit); corner(kit); computer(kit); sill(kit); stool(kit);
  },
};

function room(kit) {
  const wall = kit.std(0xc9cec6, .95), blue = kit.std(0x627aa6, .9), navy = kit.std(0x5f667f, .95), cream = kit.std(0xded6c4, .95), o = SHELL, [p, a, b] = PIER, q = .001;
  kit.shell({ floor: laminate(kit), wall, skirt: kit.std(0xd8c4a2, .6) });
  kit.quad([W, TOP, DOOR], [E, TOP, DOOR], [E, TOP, CREASE], [W, TOP, CREASE], cream, o); kit.quad([W, TOP, CREASE], [E, TOP, CREASE], [E, 1.05, KNEE], [W, 1.05, KNEE], navy, o);
  kit.quad([E, 0, KNEE - q], [W, 0, KNEE - q], [W, 1.05, KNEE - q], [E, 1.05, KNEE - q], blue, o);
  kit.quad([p - q, 0, a], [p - q, 0, b], [p - q, TOP, b], [p - q, TOP, a], blue, o); kit.quad([E, 0, a - q], [p, 0, a - q], [p, TOP, a - q], [E, TOP, a - q], blue, o); kit.quad([p, 0, b + q], [E, 0, b + q], [E, TOP, b + q], [p, TOP, b + q], blue, o);
  for (const [x0, z0, x1, z1] of [[p - .014, a - .014, p, b + .014], [p, a - .014, E, a], [p, b, E, b + .014]]) kit.box(x0, 0, z0, x1, .06, z1, kit.paint(0xd8c4a2), o);
  // Recess: lintel, parapet with the sill board, window and balcony door behind closed blinds.
  const [r0, r1] = RECESS, mid = -.735, white = kit.paint(0xe9ebea, { rough: .4 }); kit.quad([W, HEAD, r1], [W, HEAD, r0], [W, TOP, r0], [W, TOP, r1], wall, o); kit.quad([OUT, HEAD, r0], [W, HEAD, r0], [W, HEAD, r1], [OUT, HEAD, r1], wall, o);
  kit.box(OUT, 0, mid, W, .72, r1, wall, { cast: false }); kit.box(OUT, .72, mid - .01, W + .1, .75, r1 + .02, kit.std(0xcdbda3, .35), {});
  blindWindow(kit, OUT, r0, mid - .045, .02, HEAD, 1); blindWindow(kit, OUT, mid - .045, r1, .75, HEAD, 1); kit.box(OUT, 0, r0, OUT + .03, .02, mid, white, o); radiator(kit, 'z', -.6, .45, W, 1, .1, .62, -1);
  casing(kit, 'z', -2.1, -1.3, E, -1); doorLeaf(kit, E - .02, -2.1, Math.PI + .16, .8, 4); plate(kit, 'z', -1.17, 1.14, E, -1); plate(kit, 'x', -9.05, .32, DOOR, 1, true); plate(kit, 'z', .9, .35, E, -1, true); plate(kit, 'x', -8.35, .4, KNEE, -1, true); ceilingLamp(kit, -7.1, -.3);
  // Rubber mat with the toothed edge of a jigsaw tile at the low wall.
  const mat = kit.tiled(.5, .5, .9, kit.canvas(256, 256, (g, w) => { g.fillStyle = '#292a2d'; g.fillRect(0, 0, w, w); kit.speckle(g, w, w, 5000, .06); }, true)), t = { cast: false };
  kit.box(-9.25, 0, -.7, -6.82, .012, 2.17, mat, t); kit.box(-6.82, 0, .5, -6.27, .012, 2.17, mat, t); for (let i = 0; i < 37; i++) kit.box(-9.22 + i * .08, 0, 2.17, -9.18 + i * .08, .012, 2.2, mat, SHELL);
}

function wardrobe(kit) {
  const m = oak(kit, '#b5a083'), gap = kit.paint(0x4d4336), metal = kit.paint(0x8d857a, { rough: .35, metal: .6 }), mirror = kit.paint(0x7d8a92, { rough: .06, metal: .85 }), x0 = -8.45, x1 = -7.3, z = -1.65, w = (x1 - x0) / 3, D = DECO;
  kit.box(x0, 0, -2.25, x1, 1.83, z - .02, m); kit.box(x0 - .01, 1.83, -2.25, x1 + .01, 1.85, z + .005, m); kit.box(x0 + .002, .05, z - .02, x1 - .002, 1.825, z - .019, gap, D);
  for (const i of [0, 2]) { kit.box(x0 + i * w + .003, .055, z - .02, x0 + (i + 1) * w - .003, 1.822, z, m, D); const h = x0 + (i ? 2 * w + .03 : w - .03); kit.block(h, .86, z + .012, .012, .16, .016, metal, 0, .005, D, 1); }
  const a = x0 + w + .003, b = x0 + 2 * w - .003; kit.box(a, .47, z - .02, b, 1.822, z - .004, m, D); kit.box(a + .004, .475, z - .004, b - .004, 1.818, z - .001, mirror, D);
  for (const y of [.055, .262]) { kit.box(a, y, z - .02, b, y + .2, z, m, D); kit.block((a + b) / 2, y + .125, z + .01, .1, .014, .014, metal, 0, .005, D, 1); }
  // On top: two flat cartons and something red.
  const c = kit.cardboard(), y = 1.85; c.color.set(0xb4bfd6); kit.block(-8.25, y, -1.85, .3, .1, .2, c, .1, .003); kit.block(-7.52, y, -1.82, .2, .1, .16, kit.paint(0x4b5058), -.1, .004); kit.block(-7.9, y, -1.8, .24, .03, .14, kit.paint(0xb5202a), .2, .006);
  // Vacuum cleaner in its carton with the hose standing up, three bottles in front; closed inside, nobody falls in.
  kit.box(-8.98, 0, -2.2, -8.55, .4, -1.78, c); for (const [p, q, r, s] of [[-8.98, -2.2, -8.55, -2.192], [-8.98, -1.788, -8.55, -1.78], [-8.98, -2.192, -8.972, -1.788], [-8.558, -2.192, -8.55, -1.788]]) kit.box(p, .4, q, r, .45, s, c, D);
  kit.block(-8.8, .4, -2.02, .28, .07, .22, kit.paint(BLACK), .2, .03); cable(kit, [[-8.86, .44, -1.98], [-8.9, .6, -2.02], [-8.82, .78, -2.06], [-8.66, .83, -2.06], [-8.57, .7, -2.03], [-8.62, .55, -2.0], [-8.74, .48, -1.98]], .02, kit.paint(BLACK));
  for (const [x, zz, h, col] of [[-8.86, -1.72, .26, 0x7fb0a8], [-8.74, -1.71, .22, 0x6c9a86], [-8.64, -1.7, .24, 0x3f78a8]]) { const g = kit.paint(col, { rough: .15 }); kit.cyl([x, 0, zz], [x, h * .62, zz], .033, g, {}, 14); kit.cyl([x, h * .62, zz], [x, h * .8, zz], .033, g, D, 14, .013); kit.cyl([x, h * .8, zz], [x, h, zz], .013, g, D, 10); }
  // Floor pump and cable reel in the gap beside the door.
  const k = kit.paint(BLACK), chrome = kit.paint(0xb9bbbd, { rough: .25, metal: .7 }), px = -7.19, pz = -2.16; kit.block(px, 0, pz, .16, .02, .09, k, 0, .008); kit.cyl([px, .02, pz], [px, .4, pz], .017, k, D, 12); kit.cyl([px, .4, pz], [px, .6, pz], .006, chrome, D, 8); kit.cyl([px - .02, .615, pz - .075], [px + .02, .615, pz + .075], .015, k, D, 10); kit.cyl([px + .02, .05, pz + .02], [px + .02, .05, pz + .04], .028, chrome, D, 14);
  kit.cyl([-7.02, .11, -2.24], [-7.02, .11, -2.19], .11, k, {}, 22); kit.cyl([-7.02, .11, -2.19], [-7.02, .11, -2.185], .05, chrome, D, 14); cable(kit, [[-7.02, .02, -2.17], [-7.12, .004, -2.12], [-7.22, .004, -2.08], [-7.1, .004, -2.06], [-7.04, .06, -2.18]], .005, k);
}

/** Dumbbell on the floor. r: radius of the heads. */
function dumbbell(kit, x, z, turn, len, r, mat, y = .012, seg = 6) {
  kit.place({ x, y, z, ry: turn }, () => { const h = len * .27, l = len / 2, c = r * (seg === 6 ? .87 : 1); for (const s of [-1, 1]) { const a = s * (l - h), b = s * l, e = s * .012; kit.cyl([a, c, 0], [b - e, c, 0], r, mat, {}, seg); kit.cyl([b - e, c, 0], [b, c, 0], r, mat, DECO, seg, r * .75); } kit.cyl([-l + h, c, 0], [l - h, c, 0], r * .36, mat, DECO, 10); });
}
function weights(kit) {
  const chrome = kit.paint(0xc6c8ca, { rough: .2, metal: .75 }), k = kit.paint(BLACK, { rough: .5 }), dark = kit.paint(0x3a3b3f, { rough: .5 }), x = -6.94;
  kit.cyl([x, .172, -.47], [x, .172, .63], .014, chrome, {}, 14); for (const s of [-1, 1]) for (const [d, r, m] of [[.0, .13, k], [.045, .16, k], [.09, .16, k]]) { const z = .075 + s * (.405 + d - .02); kit.cyl([x, .172, z - .02], [x, .172, z + .02], r, m, {}, 28); kit.cyl([x, .172, z - .0205], [x, .172, z + .0205], r * .62, dark, DECO, 24); } for (const z of [-.46, .61]) kit.cyl([x, .172, z - .012], [x, .172, z + .012], .026, chrome, DECO, 12);
  const [red, green, pink] = [0xc92f3c, 0x17614a, 0xc79aa6].map(c => kit.paint(c, { rough: .45 })); for (const [dx, dz, a, m, l] of [[-6.8, .02, .06, red, .19], [-6.71, .04, -.04, red, .19], [-6.79, .27, -.1, green, .18], [-6.7, .25, .16, green, .18], [-6.6, .12, .12, pink, .15], [-6.53, .15, -.03, pink, .15]]) dumbbell(kit, dx, dz, a + Math.PI / 2, l, m === pink ? .026 : .036, m, 0);
}

function bench(kit) {
  const k = kit.paint(BLACK, { rough: .5 }), pad = kit.paint(0x1f2023, { rough: .55 }), red = kit.paint(0xc22638, { rough: .5 }), D = DECO, z = .91;
  kit.block(-6.98, .39, z, .95, .055, .28, pad, 0, .02); kit.box(-7.44, .378, z - .143, -6.52, .4, z - .138, red, D); kit.box(-7.44, .378, z + .138, -6.52, .4, z + .143, red, D); kit.box(-7.458, .378, z - .13, -7.45, .4, z + .13, red, D); kit.box(-7.44, .372, z - .139, -6.52, .392, z + .139, red, D);
  kit.box(-7.35, .33, z - .02, -6.58, .375, z + .02, k); for (const x of [-7.3, -6.68]) { kit.box(x - .02, .012, z - .02, x + .02, .33, z + .02, k); kit.box(x - .02, .012, z - .17, x + .02, .045, z + .17, k); }
  // Two posts with forks for the bar.
  for (const s of [.77, 1.23]) { kit.box(-6.56, .012, s - .02, -6.52, .72, s + .02, k); kit.box(-6.553, .72, s - .013, -6.527, .93, s + .013, kit.paint(0x47484c, { rough: .4 }), D); kit.box(-6.7, .012, s - .02, -6.4, .04, s + .02, k); kit.place({ x: -6.54, y: .93, z: s }, () => { kit.box(-.05, 0, -.018, .03, .02, .018, k, D); kit.box(-.065, 0, -.018, -.045, .06, .018, k, D); kit.box(.01, 0, -.018, .035, .1, .018, k, D); }); for (let i = 0; i < 5; i++) kit.cyl([-6.562, .3 + i * .07, s], [-6.518, .3 + i * .07, s], .006, kit.paint(0x9a9a9a), D, 8); }
  kit.box(-6.555, .2, .79, -6.525, .23, 1.21, k);
  for (const x of [-7.17, -6.98]) dumbbell(kit, x, .84, Math.PI / 2, .26, .08, k, .012, 14); // under the edge of the bench
}

/** A ring in the plane x = const, for wheels. */
function wheel(kit, y, z, r, tube, mat, sides = 8, seg = 44) { const g = new THREE.TorusGeometry(r * S, tube * S, sides, seg); g.rotateY(Math.PI / 2); g.translate(0, y * S, z * S); kit.add(g, mat, DECO); }
function bike(kit) {
  const k = kit.paint(0x202124, { rough: .4 }), tyre = kit.paint(0x2b2b2c, { rough: .9 }), steel = kit.paint(0xa9abad, { rough: .3, metal: .7 }), pink = kit.paint(0xc65663), white = kit.paint(0xe8e8e4, { rough: .4 }), grey = kit.paint(0x5a5d60), D = DECO, tube = (a, b, r = .015, m = k, o) => kit.cyl(a, b, r, m, o, 10);
  kit.place({ x: -8.73, y: .012, z: .69, ry: -.07 }, () => {
    const F = [0, .36, -.69], R = [0, .36, .71], B = [0, .29, .29], T = [0, .8, .45], H = [0, .84, -.47], h = [0, .7, -.52];
    for (const [w, stripe] of [[F, null], [R, pink]]) {
      wheel(kit, w[1], w[2], .325, .017, tyre); wheel(kit, w[1], w[2], .302, .008, stripe || k, 6); for (let i = 0; i < 20; i++) { const a = i * Math.PI / 10; kit.cyl([(i % 2 ? 1 : -1) * .02, w[1], w[2]], [0, w[1] + Math.sin(a) * .3, w[2] + Math.cos(a) * .3], .0012, steel, SHELL, 3); }
      tube([-.05, w[1], w[2]], [.05, w[1], w[2]], .016, steel, D); for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12, y = w[1] + Math.sin(a) * .325, z = w[2] + Math.cos(a) * .325; kit.blocker(-.02, Math.max(0, y - .045), z - .045, .02, y + .045, z + .045); }
    }
    tube(T, H, .017, k, {}); tube(B, T, .016, k, {}); tube(B, h, .02, k, {}); tube([0, .87, -.455], h, .019); tube([0, .84, .463], [0, .99, .5], .013); for (const s of [-1, 1]) { tube([s * .012, .29, .3], [s * .055, .36, .71], .009); tube([s * .012, .78, .455], [s * .055, .36, .71], .008); tube([s * .05, .7, -.53], [s * .05, .36, -.69], .012); } tube([-.055, .7, -.53], [.055, .7, -.53], .016);
    kit.block(0, .985, .53, .13, .045, .15, k, 0, .02, D); kit.block(0, .985, .41, .05, .035, .16, k, 0, .015, D);
    // Bar with grips, levers and a small bag.
    tube([0, .87, -.455], [0, .98, -.5], .016); tube([-.29, .985, -.5], [.29, .985, -.5], .011); for (const s of [-1, 1]) { tube([s * .29, .985, -.5], [s * .19, .985, -.5], .017, tyre); tube([s * .17, .975, -.52], [s * .25, .945, -.56], .006, k); cable(kit, [[s * .16, .98, -.52], [s * .1, .95, -.62], [s * .02, .85, -.6], [0, .74, -.55]], .003, k); } kit.block(-.09, .86, -.57, .12, .1, .09, k, 0, .025, D);
    // Cranks and chain.
    kit.cyl([.045, .29, .29], [.05, .29, .29], .09, grey, D, 26); kit.cyl([.044, .36, .71], [.05, .36, .71], .045, grey, D, 18); for (const s of [.029, -.02]) tube([.047, .29 + s * 3, .29], [.047, .36 + s * 2.1, .71], .003, k); tube([.06, .29, .29], [.06, .14, .22], .009, steel); tube([-.06, .29, .29], [-.06, .44, .36], .009, steel); kit.block(.1, .125, .22, .07, .02, .07, k, 0, .004, D, 1); kit.block(-.1, .43, .36, .07, .02, .07, k, 0, .004, D, 1);
    // Trainer under the back wheel, block under the front one.
    tube([-.2, .015, .52], [.2, .015, .52], .015, k, {}); tube([-.24, .015, .96], [.24, .015, .96], .015, k, {}); for (const s of [-1, 1]) { tube([s * .2, .015, .52], [s * .08, .36, .71], .013); tube([s * .24, .015, .96], [s * .08, .36, .71], .013); } tube([.09, .36, .71], [.26, .06, .6], .022, white); kit.block(0, .03, 1.02, .16, .11, .09, grey, 0, .02);
    kit.block(0, 0, -.69, .13, .03, .4, grey, 0, .012); for (const s of [-1, 1]) kit.block(s * .045, .02, -.69, .035, .05, .32, grey, 0, .012, D);
    // Towel over the bar.
    const cloth = kit.std(0x8edb66, .95, { side: THREE.DoubleSide }), n = 8, P = (i, j) => { const u = i / n - .5, d = Math.abs(j) / 7, s = j < 0 ? -1 : 1, fold = Math.sin(i * 1.9) * .011 * d + Math.sin(i * .8 + 1) * .008 * d; return [.17 + u * (.19 - .03 * d), 1.001 - d * (s > 0 ? .44 : .36) - (j ? 0 : -.002), -.5 + s * (j ? .017 + .012 * d : 0) + fold]; };
    for (let j = -7; j < 7; j++) for (let i = 0; i < n; i++) kit.quad(P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j), cloth, D);
  });
}

/** Under the slope: tower fan, box fan, exercise frame, rolled mats, foam roller and curl bar. */
function corner(kit) {
  const k = kit.paint(BLACK, { rough: .45 }), white = kit.paint(0xe6e6e0, { rough: .45 }), D = DECO, chrome = kit.paint(0xc6c8ca, { rough: .2, metal: .75 });
  kit.cyl([-8.65, .012, 2.02], [-8.65, .04, 2.02], .14, k, {}, 26); kit.block(-8.65, .04, 2.02, .16, .98, .15, k, -.5, .05); kit.place({ x: -8.65, y: 0, z: 2.02, ry: Math.PI - .5 }, () => { kit.box(-.026, .93, .0745, .026, .948, .077, kit.paint(0xff3524, { glow: true }), SHELL); for (let i = 0; i < 9; i++) kit.box(-.045 + i * .011, .14, .074, -.041 + i * .011, .84, .0765, kit.paint(0x4a4b50), SHELL); });
  kit.place({ x: -8.4, y: .012, z: 1.8, ry: Math.PI - .8 }, () => { kit.block(0, 0, 0, .34, .36, .2, white, 0, .02); kit.cyl([0, .18, .1], [0, .18, .103], .14, k, D, 30); for (const r of [.05, .085, .12]) { const g = new THREE.TorusGeometry(r * S, .003 * S, 5, 30); g.translate(0, .18 * S, .105 * S); kit.add(g, kit.paint(0x77797c), D); } });
  // Curved tube frame, open underneath.
  for (const s of [-1, 1]) cable(kit, [[s * .24, .026, -.24], [s * .25, .026, .02], [s * .25, .05, .18], [s * .24, .25, .2], [s * .235, .48, .12], [s * .2, .545, .03], [s * .1, .55, 0], [0, .55, 0]].map(([x, y, z]) => [-7.8 + x, y, 1.9 + z]), .014, k); kit.cyl([-8.04, .026, 1.66], [-7.56, .026, 1.66], .014, k, D, 10); kit.block(-7.8, .012, 1.74, .24, .05, .1, k, 0, .02);
  // Pads against the low wall.
  kit.block(-6.98, .012, 1.98, .82, .1, .34, kit.paint(0xc9bfa8), 0, .02); kit.place({ x: -6.98, y: .112, z: 1.98 }, () => kit.block(0, 0, .01, .8, .11, .3, kit.paint(0x2f78b4, { rough: .45 }), 0, .035));
  kit.cyl([-6.35, 0, 2.13], [-6.35, .42, 2.13], .07, kit.paint(0x55705f, { rough: .8 }), {}, 20); cable(kit, [[-6.46, .02, 1.98], [-6.43, .3, 2.03], [-6.39, .42, 2.06], [-6.4, .55, 2.08], [-6.35, .68, 2.11], [-6.34, .85, 2.14], [-6.3, 1.08, 2.18]], .012, chrome);
  for (const d of [0, .05]) cable(kit, [[-6.46 + d, .016, 1.5], [-6.4 + d, .016, 1.62], [-6.42 + d, .016, 1.76], [-6.48 + d, .016, 1.86]], .005, kit.paint(0xc4a878));
}

function computer(kit) {
  const grey = kit.paint(0xd2d2cc, { rough: .45 }), k = kit.paint(BLACK, { rough: .4 }), pane = kit.paint(0x34363b, { rough: .12 }), D = DECO, x = -6.615, z = -.555, w = .135, l = .275, y0 = .025, y1 = .53;
  for (const s of [-1, 1]) kit.box(x + s * .09 - .02, 0, z - l + .02, x + s * .09 + .02, y0, z + l - .02, k); kit.box(x - w, y0, z - l, x + w, y1, z + l, grey);
  kit.box(x - w - .003, y0 + .05, z - l + .05, x - w, y1 - .04, z + l - .05, pane, D); // side window
  kit.box(x - .1, y0 + .02, z + l, x + .1, .42, z + l + .004, k, D); kit.block(x, .425, z + l, .24, .1, .05, grey, 0, .015, D); for (let i = 0; i < 7; i++) kit.box(x - .09, .07 + i * .05, z + l + .004, x + .09, .074 + i * .05, z + l + .008, kit.paint(0x55575c), D); kit.cyl([x, .475, z + l], [x, .475, z + l + .032], .02, kit.paint(0xa3262e), D, 16);
  kit.cyl([x + .02, .4, z - l - .003], [x + .02, .4, z - l], .06, k, D, 24); kit.box(x - .1, .07, z - l - .003, x + .06, .2, z - l, kit.paint(0x7a7b7c), D); for (let i = 0; i < 6; i++) kit.box(x - .1, .235 + i * .014, z - l - .003, x - .06, .243 + i * .014, z - l, k, D);
  kit.block(x, y1, z, .27, .03, .55, grey, 0, .012); for (let i = 0; i < 12; i++) for (const s of [-1, 1]) kit.box(x + s * .075 - .04, y1 + .0295, z - .23 + i * .026, x + s * .075 + .04, y1 + .031, z - .218 + i * .026, k, D);
  // Parts tray on top.
  kit.place({ x: x + .01, y: y1 + .03, z: z + .1, ry: .2 }, () => { kit.block(0, 0, 0, .2, .045, .33, grey, 0, .008); for (const [a, b, c] of [[-.05, -.09, k], [-.05, .05, k], [.045, -.02, k], [.045, .11, kit.paint(0xc4242e)]]) kit.box(a - .035, .045, b - .05, a + .035, .0465, b + .05, c, D); });
  kit.block(-6.445, 0, -1.03, .35, .31, .13, k, -.26, .01); kit.place({ x: -6.445, y: .31, z: -1.03, ry: -.26 }, () => { for (let i = 0; i < 14; i++) kit.box(-.155 + i * .023, 0, -.05, -.145 + i * .023, .003, .05, kit.paint(0x4a4b50), D); });
  // Small box with lights, cables on the floor behind it all.
  kit.block(-6.6, 0, -.2, .16, .13, .04, k, .15, .006, {}, 1); for (let i = 0; i < 4; i++) kit.box(-6.63 + i * .014, .03, -.177, -6.625 + i * .014, .035, -.176, kit.paint(0x7fd0ff, { glow: true }), SHELL);
  cable(kit, [[-6.6, .3, -.84], [-6.62, .12, -.88], [-6.5, .01, -.92], [-6.36, .006, -.88], [-6.3, .006, -1.0], [-6.27, .006, -1.15]], .005, k); cable(kit, [[-6.55, .25, -.84], [-6.5, .05, -.9], [-6.4, .006, -.95], [-6.32, .006, -.86], [-6.42, .008, -.83], [-6.3, .008, -.93]], .004, k); cable(kit, [[-6.6, .03, -.22], [-6.52, .004, -.27], [-6.5, .004, -.4]], .003, k);
}

function sill(kit) {
  const white = kit.paint(0xeceae4, { rough: .35 }), k = kit.paint(BLACK, { rough: .35 }), D = {}, tub = (x, z, r, h, m, lid = m, neck = 0) => { kit.cyl([x, .75, z], [x, .75 + h, z], r, m, D, 18); if (neck) kit.cyl([x, .75 + h, z], [x, .75 + h + neck, z], r * .55, lid, DECO, 12); else kit.cyl([x, .75 + h, z], [x, .775 + h, z], r * 1.03, lid, DECO, 18); };
  tub(-9.36, .38, .062, .15, kit.paint(0xd8d5cc, { rough: .3 }), kit.paint(0xb5b2aa)); tub(-9.36, .23, .06, .19, white, kit.paint(0x3c2b2b)); tub(-9.27, .15, .032, .09, white, white, .03); tub(-9.37, .09, .055, .12, kit.paint(0x7cc832, { rough: .35 }), white, .07); tub(-9.36, -.02, .036, .11, white, white, .06); tub(-9.36, -.12, .038, .12, white, white, .06);
  tub(-9.38, -.21, .017, .07, k, k, .02); tub(-9.38, -.26, .017, .07, k, k, .02); tub(-9.36, -.4, .05, .12, k); kit.cyl([-9.36, .895, -.4], [-9.36, 1.02, -.4], .046, k, DECO, 18); kit.box(-9.36, .935, -.447, -9.313, .975, -.353, kit.paint(0xa8b832), DECO); tub(-9.3, -.5, .035, .08, k); tub(-9.4, -.53, .045, .13, kit.paint(0x8e2430), k);
}

function stool(kit) {
  const m = oak(kit, '#6c4a39'), x = -8.46, z = -.64, D = DECO; kit.cyl([x, .765, z], [x, .8, z], .17, m, {}, 30);
  for (const s of [-1, 1]) for (const t of [-1, 1]) kit.cyl([x + s * .16, 0, z + t * .16], [x + s * .1, .77, z + t * .1], .017, m, {}, 12);
  const at = y => .16 - .06 * y / .77; for (const [y, s] of [[.22, 0], [.3, 1], [.48, 0], [.55, 1]]) { const a = at(y); for (const t of [-1, 1]) kit.cyl(s ? [x + t * a, y, z - a] : [x - a, y, z + t * a], s ? [x + t * a, y, z + a] : [x + a, y, z + t * a], .011, m, D, 10); }
  kit.block(x - .01, .8, z, .32, .022, .23, kit.paint(BLACK, { rough: .5 }), .1, .006);
}
