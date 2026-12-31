// The living room's chest of drawers, writing desk, cartons and what stands on them. Everything plain: no labels, prints or displays.
import { DECO } from '../../kit.js';
import { TINY } from '../attic/craft.js';
import { block } from './living-seats.js';
import { dice, veins } from './common.js';

const { PI } = Math;

/** Oak-look chest with 2 x 3 drawers, 1.41 m long, against the wall opposite the window; front to -x. */
export function dresser({ kit, c, P }) {
  const oak = kit.tiled(1.1, .29, .6, kit.canvas(1024, 256, (g, w, h) => { // each drawer front shows a different board
    const rnd = dice(29), deep = '112,76,44'; g.fillStyle = '#b8987a'; g.fillRect(0, 0, w, h); veins(g, rnd, w, h, 40, [deep, '244,218,178'], .09, 900, 46); veins(g, rnd, w, h, 150, [deep, deep, '244,218,178'], .13, 420, 4);
    for (let i = 0; i < 5; i++) { const x = rnd() * w, y = rnd() * h; for (let k = 1; k < 6; k++) for (const o of [0, -w, w]) { g.strokeStyle = `rgba(104,66,34,${.13 - k * .02})`; g.lineWidth = 2; g.beginPath(); g.ellipse(x + o, y, k * 26, k * 4, 0, 0, 7); g.stroke(); } }
  }, true)), black = P(0x141415, .5), dark = P(0x3a2a1a, .9), x0 = -4.45, x1 = -4.05, z0 = -5.34, z1 = -3.93, y0 = .115, y1 = .87;
  kit.box(x0 + .012, y0, z0, x1, y1 - .018, z1, oak); kit.box(x0 - .004, y1 - .018, z0 - .004, x1, y1, z1 + .004, oak); kit.box(x0 - .0025, y0 + .005, z0 + .008, x0 + .013, y1 - .02, z1 - .008, dark, DECO);
  const w = (z1 - z0 - .02) / 2, h = (y1 - y0 - .034) / 3; for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) { const a = z0 + .01 + i * w + .002, b = y0 + .008 + j * h; kit.box(x0 - .004, b, a, x0 + .012, b + h - .005, a + w - .004, oak, DECO); const m = a + w * .5 - .002; kit.box(x0 - .02, b + h * .62, m - .045, x0 - .004, b + h * .62 + .022, m + .045, black, DECO); }
  kit.box(x0 + .02, y0 - .028, z0 + .03, x1 - .01, y0, z1 - .03, black); for (const [z, s] of [[z0 + .07, -1], [z1 - .07, 1]]) for (const x of [x0 + .05, x1 - .05]) kit.cyl([x + (x < -4.25 ? -.015 : .012), 0, z + s * .02], [x, y0, z], .009, black, undefined, 12, .016);
}
/** From the slope side: jug kettle, coffee machine, microwave with a plate, soda maker, tins and jars, paper roll, storage boxes. */
export function kitchen({ kit, c, P }) {
  const Y = .87, black = P(0x111113, .3), matt = P(0x1b1b1d, .75), chrome = P(0xb9b9b8, .25, .85), cream = P(0xe3dfcf, .45), yellow = P(0xd9cd8c, .45), glass = P(0x8b8c88, .3);
  // glass kettle with a black handle
  c.lathe([[0, 0], [.075, 0], [.078, .03], [.07, .04], [.072, .12], [.06, .215], [.052, .225], [0, .235]], -4.22, Y, -5.235, matt, undefined, 20); c.lathe([[.0735, .045], [.0745, .12], [.064, .205]], -4.22, Y, -5.235, P(0x5b6165, .15), TINY, 20); c.tube([[-4.28, Y + .21, -5.25], [-4.35, Y + .215, -5.26], [-4.37, Y + .13, -5.265], [-4.3, Y + .035, -5.25]], .011, black, undefined);
  // coffee machine: body, brew group, tray
  kit.place({ x: -4.235, y: Y, z: -5.02 }, () => { block(kit, .01, .02, 0, .3, .33, .25, black, 0, .012); block(kit, .012, .35, 0, .3, .014, .255, P(0x54565a, .4), 0, .005); for (const s of [-1, 1]) kit.box(-.146, .02, s * .125 - .004, -.136, .345, s * .125 + .004, chrome, DECO);
    block(kit, -.17, .19, 0, .06, .13, .085, P(0x3a3b3e, .3), 0, .012); kit.box(-.203, .3, -.045, -.14, .318, .045, chrome, DECO); block(kit, -.17, .14, 0, .03, .05, .05, chrome, 0, .006); block(kit, -.13, 0, 0, .27, .05, .25, matt, 0, .006); kit.box(-.268, .008, -.122, -.26, .05, .122, chrome, DECO); for (let i = 0; i < 6; i++) kit.box(-.25 + i * .017, .05, -.1, -.243 + i * .017, .053, .1, chrome, DECO); kit.box(-.147, .24, -.105, -.141, .32, -.06, matt, DECO); kit.box(-.147, .24, .06, -.141, .32, .105, matt, DECO); });
  // microwave, 0.45 m wide, black plate on top
  kit.place({ x: -4.225, y: Y, z: -4.615 }, () => { block(kit, 0, .012, 0, .33, .26, .45, cream, 0, .008); kit.box(-.172, .02, -.218, -.16, .264, .11, yellow, DECO); kit.box(-.1745, .065, -.17, -.171, .215, .06, glass, DECO); kit.box(-.172, .02, .116, -.16, .264, .218, cream, DECO); kit.box(-.1745, .215, .128, -.171, .245, .206, P(0x0d1412, .3), DECO); for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) kit.box(-.1735, .085 + i * .023, .134 + j * .024, -.171, .099 + i * .023, .152 + j * .024, P(0xc4c0b2, .6), DECO); kit.box(-.1735, .032, .134, -.171, .062, .2, yellow, DECO);
    for (const x of [-.12, .12]) for (const z of [-.18, .18]) kit.cyl([x, 0, z], [x, .014, z], .012, matt, TINY, 8); c.lathe([[0, .0], [.09, 0], [.165, .022], [.166, .026], [.09, .008], [0, .007]], .005, .272, -.05, black, { solid: false }, 32); kit.blocker(-.12, .27, -.17, .12, .29, .07); c.lathe([[0, 0], [.028, 0], [.03, .01], [.028, .09], [.03, .12], [.018, .15], [.018, .17], [0, .172]], .07, .272, .165, P(0xc9b3a2, .5), undefined, 16); });
  // soda maker
  block(kit, -4.19, Y, -4.27, .15, .025, .11, black, 0, .01); block(kit, -4.165, Y, -4.27, .09, .41, .105, black, 0, .03); block(kit, -4.2, Y + .25, -4.27, .16, .17, .1, black, 0, .03); kit.cyl([-4.225, Y + .06, -4.27], [-4.225, Y + .26, -4.27], .026, P(0x8e9496, .15), undefined, 14);
  // tins, jars, roll, clear boxes with grey lids
  block(kit, -4.17, Y, -4.165, .06, .15, .055, P(0x38307a, .5), .1, .012); block(kit, -4.205, Y, -4.105, .075, .15, .075, P(0x7c1c2c, .4), .2, .006); block(kit, -4.205, Y + .15, -4.105, .065, .012, .065, P(0x8f2636, .35), .2, .004); for (const [z, h, t] of [[-4.045, .055, 0x4a3420], [-3.995, .085, 0xb98526]]) { kit.cyl([-4.2, Y, z], [-4.2, Y + h, z], .024, P(t, .4), undefined, 16); kit.cyl([-4.2, Y + h, z], [-4.2, Y + h + .015, z], .025, black, TINY, 16); }
  kit.blocker(-4.14, .87, -4.33, -4.05, 1.02, -3.94); // nobody gets stuck behind the tins
  const paper = P(0xe9e7e2, .95); kit.cyl([-4.24, Y, -3.935], [-4.24, Y + .2, -3.935], .045, paper, undefined, 22); kit.cyl([-4.24, Y + .2, -3.935], [-4.24, Y + .201, -3.935], .014, matt, TINY, 12);
}
function clearBoxes({ kit, P }) { // two side by side, one on top
  const wall = kit.paint(0xc7cbca, { rough: .15, opacity: .28 }), lid = P(0x8b9197, .5); for (const [x, y, z] of [[-4.12, .87, -4.01], [-4.12, .87, -3.955]]) { kit.box(x - .055, y, z - .03, x + .055, y + .15, z + .024, wall, { cast: false }); kit.box(x - .06, y + .15, z - .033, x + .06, y + .172, z + .027, lid); }
  kit.box(-4.165, 1.042, -4.02, -4.075, 1.18, -3.95, wall, { cast: false }); kit.box(-4.17, 1.18, -4.025, -4.07, 1.2, -3.945, lid);
}

/** Small writing desk in the corner under the slope: cupboard on the left, keyboard drawer and low shelf on the right. */
export function desk({ kit, c, P }) {
  const oak = c.wood(0xbca384, false, .6), long = c.wood(0xbca384, true, .6), dark = P(0x8d7252, .8), chrome = P(0xc9c4b8, .3, .8), x0 = -5.15, x1 = -4.28, xs = -4.85, z0 = -6.42, z1 = -5.95;
  kit.box(x0, .7, z0, x1, .72, -5.92, long); for (const [a, b] of [[x0 + .02, x0 + .038], [xs - .009, xs + .009], [x1 - .05, x1 - .032]]) kit.box(a, 0, z0 + .02, b, .7, z1, oak);
  kit.box(xs, .25, z0 + .03, x1 - .04, .7, z0 + .045, c.wood(0xcaa270, true, .6), DECO); kit.box(xs, 0, z0, x1 - .04, .7, z0 + .03, dark);
  kit.box(x0 + .038, .03, z0 + .03, xs - .009, .7, z1 - .02, oak); kit.box(x0 + .024, .03, z1 - .02, xs - .006, .545, z1, oak); kit.box(x0 + .024, .55, z1 - .02, xs - .006, .69, z1, long);
  c.tube([[x0 + .11, .62, z1], [x0 + .125, .625, z1 + .016], [x0 + .175, .625, z1 + .016], [x0 + .19, .62, z1]], .005, chrome); c.tube([[xs - .045, .42, z1], [xs - .042, .435, z1 + .016], [xs - .042, .485, z1 + .016], [xs - .045, .5, z1]], .005, chrome);
  kit.box(xs + .012, .62, z0 + .12, x1 - .055, .635, z1 + .02, long); for (const x of [xs + .01, x1 - .056]) kit.box(x, .625, z0 + .1, x + .008, .648, z1 + .02, P(0xd8d6d0, .4), DECO);
  kit.box(xs + .009, .24, z0 + .04, -4.555, .258, z1 - .03, long); kit.hexa([[-4.573, .25, z1 - .06], [-4.555, .25, z1 - .06], [-4.555, .25, z0 + .04], [-4.573, .25, z0 + .04]], [[-4.573, 0, z1 - .01], [-4.555, 0, z1 - .01], [-4.555, 0, z0 + .04], [-4.573, 0, z0 + .04]], oak);
  kit.box(-4.93, .72, -6.37, -4.3, .726, -5.94, P(0x17171a, .95)); // black cloth
  // printer, two packs of paper, ice maker
  kit.place({ x: -4.985, y: .72, z: -6.17, ry: .06 }, () => { const body = P(0x4b4e54, .55), lid = P(0x232427, .6); block(kit, 0, 0, 0, .33, .15, .34, body, 0, .012); block(kit, 0, .15, -.005, .335, .028, .345, lid, 0, .012); kit.box(-.1, .178, -.12, .1, .181, .06, P(0x101113, .7), DECO); kit.box(-.155, .068, .168, .155, .071, .172, lid, DECO); kit.box(-.05, .0, .166, .05, .02, .173, lid, DECO); });
  block(kit, -4.66, .726, -6.2, .19, .095, .27, P(0xcfc4b8, .85), .05, .004); for (let i = 0; i < 2; i++) kit.box(-4.75, .752 + i * .035, -6.063, -4.57, .762 + i * .035, -6.06, P(0x9a5148, .85), DECO); block(kit, -4.655, .821, -6.2, .2, .1, .27, P(0xd7dade, .6), .05, .004); kit.box(-4.62, .822, -6.33, -4.553, .9215, -6.062, P(0x2f7fae, .6), DECO);
  block(kit, -4.42, .726, -6.19, .235, .24, .32, P(0x0f0f11, .35), 0, .035, undefined, 3); block(kit, -4.42, .955, -6.19, .238, .007, .323, P(0xc3c6c8, .25, .7), 0, .0034, DECO); block(kit, -4.42, .962, -6.19, .232, .035, .315, P(0x0f0f11, .3), 0, .016, undefined, 3);
}

/** Packing left over from the television and other things: behind the sofa, and between the chest and the door. */
export function cartons({ kit, c, P }) {
  const card = kit.tiled(.25, .25, .95, kit.canvas(256, 256, (g, w) => { g.fillStyle = '#a58a6c'; g.fillRect(0, 0, w, w); for (let i = 0; i < w; i += 4) { g.fillStyle = 'rgba(70,45,20,.06)'; g.fillRect(i, 0, 1.5, w); } kit.speckle(g, w, w, 1400, .07); }, true)), inner = P(0x8f7657, .95), black = P(0x131315, .75), white = P(0xc9cbd0, .7), blue = P(0x24386e, .7), tape = P(0xc7a676, .5), foam = P(0xd9d9d6, .9);
  // the television's own carton against the low wall
  kit.box(-7.92, .012, -6.435, -6.17, 1.045, -6.2, card); kit.box(-7.5, .012, -6.436, -7.44, 1.046, -6.199, tape, DECO); kit.box(-6.75, .012, -6.436, -6.69, 1.046, -6.199, tape, DECO); for (const x of [-7.75, -6.4]) kit.box(x, .9, -6.2, x + .1, .93, -6.1985, black, DECO); kit.box(-6.171, .86, -6.35, -6.169, .89, -6.27, black, DECO); kit.box(-7.92, 1.045, -6.39, -7.75, 1.05, -6.24, black, DECO); kit.blocker(-7.92, 0, -6.45, -6.17, 1.05, -6.2);
  // open white box, one end resting higher than the other, foam and film inside
  kit.place({ x: -5.7, z: -6.3, rz: -.09 }, () => { kit.box(-.43, -.03, -.12, .43, .86, .11, white); kit.box(-.43, .62, .11, .43, .7, .1125, blue, DECO); kit.box(-.43, .745, .11, .43, .755, .1125, blue, DECO); kit.box(-.43, .86, .098, .43, .93, .11, white); kit.box(-.43, .86, -.12, .43, .98, -.105, card, { cast: false }); kit.box(-.43, .9, -.104, .43, .98, -.1, white, DECO); for (let i = 0; i < 6; i++) { kit.box(-.36 + i * .135, .89, .1, -.32 + i * .135, .931, .1115, black, DECO); kit.box(-.36 + i * .135, .945, -.106, -.32 + i * .135, .981, -.098, black, DECO); } block(kit, 0, .84, 0, .82, .075, .19, foam, 0, .02); });
  kit.box(-6.42, 0, -6.2, -6.16, .42, -6.155, P(0x1f7391, .6)); kit.blocker(-6.14, 0, -6.45, -5.26, .8, -6.19);
  // carton with cables between desk and chest
  block(kit, -4.15, 0, -5.68, .2, .31, .3, card, .06, .003, undefined, 1); for (let i = 0; i < 3; i++) c.tube([[-4.21, .315, -5.78 + i * .05], [-4.17, .345, -5.72], [-4.12, .33, -5.62 - i * .04], [-4.1, .315, -5.57]], .004, P(i === 1 ? 0xd8d6d0 : 0x1a1a1c, .6));
  // two shoe boxes beside the chest
  block(kit, -4.22, 0, -3.75, .32, .39, .27, P(0xbfc6cf, .8), .05, .003, undefined, 1); block(kit, -4.22, .13, -3.75, .323, .004, .273, P(0x8f98a3, .8), .05, .001, DECO, 1); block(kit, -4.225, .39, -3.75, .335, .13, .285, P(0x1c2740, .6), .05, .004, undefined, 1);
  // black carton, its flaps folded in on brown card; a flat one leans on the wall behind it
  const [x0, x1, z0, z1, h] = [-4.65, -4.17, -3.52, -2.95, .7]; kit.box(x0, 0, z0, x1, h - .03, z1, black); kit.box(x0 + .01, 0, z0 - .002, x1, h - .03, z0, card, DECO); for (const [a, b, d, e, m] of [[x0, z0, x0 + .012, z1, black], [x1 - .012, z0, x1, z1, card], [x0, z0, x1, z0 + .012, card], [x0, z1 - .012, x1, z1, black]]) kit.box(a, h - .03, b, d, h, e, m); kit.blocker(x0, 0, z0, x1, h - .012, z1);
  kit.quad([x0 + .012, h - .028, z1 - .012], [x1 - .012, h - .028, z1 - .012], [x1 - .012, h - .028, z0 + .012], [x0 + .012, h - .028, z0 + .012], inner, DECO); for (const [z, s] of [[z0 + .012, 1], [z1 - .012, -1]]) kit.hexa(...[[.002, 0], [-.004, 0]].map(([y]) => { const a = z, b = z + s * .2, lo = Math.min(a, b), hi = Math.max(a, b), Y = q => q === a ? h - .008 + y : h - .022 + y; return [[x0 + .02, Y(hi), hi], [x1 - .02, Y(hi), hi], [x1 - .02, Y(lo), lo], [x0 + .02, Y(lo), lo]]; }), card, DECO);
  kit.box(-4.12, 0, -3.56, -4.035, 1.02, -3.08, card); kit.box(-4.1215, .88, -3.52, -4.119, .94, -3.485, black, DECO);
  // stack in the corner behind the door: dark box, black box, small white one, film, two brown ones
  const X = -4.235, Z = -2.63; block(kit, X, 0, Z, .37, .46, .4, P(0x1d1d20, .8), 0, .004, undefined, 1); kit.box(X - .187, .4, Z - .2, X - .184, .425, Z + .2, white, DECO); block(kit, X, .46, Z, .34, .4, .36, P(0x151417, .6), .06, .004, undefined, 1); kit.box(X - .178, .52, Z - .12, X - .1755, .7, Z + .12, P(0x3b3b40, .6), DECO); block(kit, X - .01, .86, Z, .27, .1, .3, white, .03, .004, undefined, 1); kit.box(X - .147, .875, Z - .15, X - .1445, .94, Z - .03, blue, DECO);
  c.sheet(8, 8, (u, v) => { const a = u - .5, b = .5 - v; return [X + a * .42, .967 + .016 * Math.sin(u * 17 + v * 5) - .16 * Math.max(0, Math.hypot(a, b) - .36), Z + b * .44]; }, kit.paint(0xdfe3e3, { rough: .2, opacity: .35 }), TINY);
  block(kit, X, .97, Z, .26, .17, .3, card, .05, .003, undefined, 1); block(kit, X + .005, 1.142, Z, .26, .19, .3, card, -.05, .003, undefined, 1); kit.box(X - .14, 1.2, Z - .06, X - .1255, 1.3, Z + .05, P(0xd9d6ce, .7), DECO); kit.box(X - .14, 1.02, Z + .02, X - .1295, 1.09, Z + .1, P(0xd9d6ce, .7), DECO);
}

/** Glass bathroom scale by the balcony door. */
export function scale({ kit, P }) { block(kit, -8.36, .006, -2.7, .3, .018, .3, P(0xb9cbc4, .15), .12, .009); for (const x of [-.09, .09]) for (const z of [-.09, .09]) kit.cyl([-8.36 + x, .024, -2.7 + z], [-8.36 + x, .0255, -2.7 + z], .03, P(0x9aa3a1, .3, .5), TINY, 16); }
export function small(T) { clearBoxes(T); scale(T); }
