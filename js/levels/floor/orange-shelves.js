// The orange room along the shelf wall and the door wall: bed, both bookshelves, chest, bin and the sliding wardrobe.
import { DECO } from '../../kit.js';
import { crate, cushion, orb, panel } from './orange-parts.js';

const X = -2.45, KNEE = -6.4, FOOT = -.325; // shelf wall, low wall, foot of the bed

export function bed(kit, f) {
  const z1 = -4.836, side = f.soft(0x8d98a5), linen = f.soft(0xe4e1db);
  kit.box(X, 0, KNEE, X + .05, 1.05, -5.01, f.wood); kit.box(X, .14, -5.01, X + .05, 1.05, z1, f.wood);                                                                     // headboard
  kit.box(X + .05, .18, z1 - .03, FOOT, .37, z1, f.wood); kit.box(FOOT - .03, .18, KNEE, FOOT, .37, z1 - .03, f.wood); // rails
  kit.box(X + .05, .345, z1 - .034, FOOT, .372, z1 + .006, f.wood, DECO);
  for (const z of [z1 - .06, KNEE + .01]) kit.box(FOOT - .06, 0, z, FOOT, .2, z + .055, f.wood);
  kit.box(X + .05, .18, KNEE, FOOT - .03, .21, z1 - .03, f.dull(0x9c7a52));                                            // slats
  kit.blocker(X + .05, .2, KNEE, FOOT, .47, z1); kit.blocker(X + .05, .47, KNEE, -1.94, .555, z1 - .04);                        // no gaps to fall into round the mattress and between the pillows
  crate(kit, -1.38, .21, -5.625, 2.02, .29, 1.48, side, 0, .035); kit.box(-2.37, .455, z1 - .0475, -.39, .47, z1 - .044, f.soft(0xb4bcc5), DECO);
  cushion(kit, -1.15, .455, -5.62, 1.53, .09, 1.53, f.leaves, { p: 16, n: 22, low: .4 });                               // duvet, smoothed out to the foot end
  cushion(kit, -1.8, .505, -5.62, .3, .055, 1.5, linen, { p: 12, n: 14, low: .3 });                                   // its upper edge, folded back
  for (const z of [-5.995, -5.225]) cushion(kit, -2.16, .495, z, .46, .15, .7, linen, { p: 5, low: .3 });
}

export function chest(kit, f) {
  const x1 = .155, z0 = -5.615, z1 = -4.812, line = f.dull(0x9a9894);
  kit.box(FOOT, 0, z0, x1 - .018, .982, z1, f.white); kit.box(FOOT, .982, z0 - .004, x1 + .004, 1, z1 + .004, f.white);
  kit.box(FOOT - .003, .02, z0 + .015, FOOT + .002, .97, z1 - .015, f.dull(0xb59c78), DECO);
  for (const z of [z0 + .14, z1 - .24]) kit.box(FOOT - .005, .87, z, FOOT, .905, z + .1, f.black, DECO);
  kit.box(x1 - .018, .05, z0 + .004, x1 - .012, .982, z1 - .004, line, DECO);
  for (let i = 0; i < 4; i++) { const y = .055 + i * .232; kit.box(x1 - .014, y, z0 + .003, x1, y + .205, z1 - .003, f.white, DECO); kit.box(x1 - .014, y + .205, z0 + .003, x1 - .008, y + .222, z1 - .003, f.white, DECO); }
}

/** Tapered bin with its lid shut. */
export function bin(kit, f) {
  const x = -.19, z = -4.615, m = f.dull(0xe6e4e2); kit.connect(kit.ring(x, z, .57, .36, .36, .04), kit.ring(x, z, .012, .27, .27, .03), m); kit.cap(kit.ring(x, z, .57, .36, .36, .04), m);
  crate(kit, x, .565, z, .385, .035, .385, f.white, 0, .014); crate(kit, x, .59, z, .3, .014, .3, m, 0, .006, DECO); kit.box(x + .18, .5, z - .05, x + .188, .53, z + .05, f.dull(0xc9c7c5), DECO);
}

/** Low dark unit and the white cube on it, between bed, chest and desk. */
export function lowUnit(kit, f) {
  const x1 = .25, z0 = KNEE, z1 = -5.615, grey = f.dull(0xb9b7b2);
  kit.box(FOOT, 0, z0, x1, .43, z1, f.brown); kit.box(FOOT, .43, z0, x1 + .008, .45, z1 + .002, f.dull(0x4a3428));
  for (let i = 0; i < 3; i++) { kit.box(x1, .035 + i * .132, z0 + .03, x1 + .006, .155 + i * .132, z1 - .012, f.dull(0x4a3428), DECO); kit.box(x1 + .006, .09 + i * .132, -6.05, x1 + .014, .1 + i * .132, -5.95, f.steel, DECO); }
  kit.box(-.32, .45, -6.385, .05, .85, -6.03, f.white); kit.box(-.305, .465, -6.03, .035, .835, -6.026, grey, DECO); kit.box(-.3, .47, -6.028, .03, .83, -6.022, f.white, DECO); // cube, shut
  const ox = -.26, oz = -6.02, y0 = .85; kit.box(ox, y0, oz - .15, ox + .25, y0 + .345, oz - .02, f.black);               // small parts, five rows of two drawers
  const parts = [0x8f9499, 0x6f5a44, 0xc8a23a, 0x9aa7b0, 0x9b3d35, 0x5c6a73];
  for (let r = 0; r < 5; r++) for (let c = 0; c < 2; c++) { const a = ox + .008 + c * .12, y = y0 + .012 + r * .066; kit.box(a, y, oz - .022, a + .114, y + .055, oz - .012, f.dull(0x3d4146), DECO); kit.box(a + .008, y + .006, oz - .012, a + .106, y + .024, oz - .009, f.dull(parts[(r * 2 + c * 3) % 6]), DECO); kit.box(a + .035, y + .04, oz - .012, a + .08, y + .047, oz + .002, f.black, DECO); }
}

/** Row of books from z0 (left, seen from the room) towards -z. list: [colour, thickness, height]. Returns where it ends. */
function books(kit, f, y, z0, list, { back = X + .03, deep = .19 } = {}) {
  let z = z0, top = 0;
  for (const [c, t, h, tag] of list) {
    const d = deep - kit.rnd() * .02, x1 = back + d; kit.box(back, y, z - t + .0008, x1, y + h, z - .0008, f.dull(c), DECO); top = Math.max(top, h);
    if (tag) for (const [u, v] of [[.12, .17], [.62, .84]]) kit.box(x1, y + h * u, z - t + .003, x1 + .0008, y + h * v, z - .003, f.dull(tag), DECO); // plain bands where a title would be
    z -= t;
  }
  kit.blocker(back, y, z, back + deep, y + top, z0); return z;
}
const mix = (kit, colours, t = .024, h = .2) => colours.map((c, i) => [c, t * (.75 + kit.rnd() * .6), h * (.86 + kit.rnd() * .16), i % 3 === 1 ? 0xd8d2c2 : i % 3 === 2 ? 0x57524c : 0]);
const same = (n, c, t, h, tag) => Array.from({ length: n }, () => [c, t, h, tag]);

/** A plain little figure on a round foot, 7 to 11 cm. */
function figure(kit, f, x, y, z, h, coat, hair) {
  kit.cyl([x, y, z], [x, y + .006, z], h * .24, f.black, DECO, 14); for (const s of [-1, 1]) kit.cyl([x, y + .005, z + s * h * .07], [x, y + h * .42, z + s * h * .06], h * .05, f.dull(0x3a3d46), DECO, 7);
  kit.cyl([x, y + h * .38, z], [x, y + h * .74, z], h * .12, f.dull(coat), DECO, 9, h * .09); kit.cyl([x + h * .03, y + h * .7, z - h * .1], [x + h * .1, y + h * .45, z - h * .17], h * .035, f.dull(coat), DECO, 6); kit.cyl([x + h * .02, y + h * .7, z + h * .1], [x + h * .12, y + h * .82, z + h * .17], h * .035, f.dull(coat), DECO, 6);
  crate(kit, x, y + h * .75, z, h * .16, h * .17, h * .16, f.dull(0xd9b494), 0, h * .06, DECO, 1); crate(kit, x - h * .015, y + h * .84, z, h * .19, h * .12, h * .19, f.dull(hair), 0, h * .05, DECO, 1);
}
function mug(kit, f, x, y, z, c) { kit.cyl([x, y, z], [x, y + .095, z], .04, f.dull(c), undefined, 18); kit.cyl([x, y + .094, z], [x, y + .0955, z], .034, f.black, DECO, 18); kit.place({ x, y: y + .05, z: z - .042, rz: Math.PI / 2 }, () => kit.hoop(0, 0, 0, .026, .006, f.dull(c), DECO, 12, 6)); }

/** White open shelf unit against the shelf wall. levels: undersides of the compartments; the last number is the top. */
function unit(kit, f, z0, z1, levels, h) {
  const x0 = X, x1 = X + .3, t = .02; for (const z of [z0, z1 - t]) kit.box(x0, 0, z, x1, h, z + t, f.white); kit.box(x0, 0, z0 + t, x0 + .02, h - t, z1 - t, f.dull(0xdad8d3));
  kit.box(x0, 0, z0 + t, x1 - .01, levels[0], z1 - t, f.white); for (const y of levels.slice(1)) kit.box(x0, y - t, z0 + t, x1, y, z1 - t, f.white);
}

export function shelves(kit, f) {
  // Tall one, next to the bed
  { const L = [.07, .46, .79, 1.1, 1.39, 1.69, 2.02], a = -4.06, b = -4.812; unit(kit, f, -4.836, -4.036, L, 2.02);
    crate(kit, -2.29, L[0], a - .15, .22, .2, .26, f.white, 0, .006); kit.box(-2.179, L[0] + .12, a - .19, -2.176, L[0] + .14, a - .11, f.steel, DECO); crate(kit, -2.29, L[0], a - .45, .22, .2, .26, f.white, 0, .006); kit.box(-2.179, L[0] + .12, a - .49, -2.176, L[0] + .14, a - .41, f.steel, DECO);
    { const y = L[1], z = a - .17, m = f.soft(0xd7a92f), n = f.soft(0xe9cf86); orb(kit, -2.29, y + .075, z, .065, .078, .072, m, undefined); orb(kit, -2.275, y + .185, z, .055, .052, .056, m, DECO); orb(kit, -2.222, y + .176, z, .02, .018, .024, n, DECO); orb(kit, -2.204, y + .183, z, .006, .006, .008, f.black, DECO); for (const s of [-1, 1]) { orb(kit, -2.285, y + .228, z + s * .042, .015, .021, .021, m, DECO); orb(kit, -2.227, y + .2, z + s * .02, .005, .006, .006, f.black, DECO); orb(kit, -2.225, y + .024, z + s * .05, .05, .024, .027, m, DECO); orb(kit, -2.25, y + .105, z + s * .075, .036, .02, .02, m, DECO); } } // plain teddy
    books(kit, f, L[1], a - .38, mix(kit, [0x2f3440, 0x5a4a7a, 0x4b7a52, 0x7d8a96, 0x2b2c30, 0xa9a295, 0x36506e], .028, .22));
    { const y = L[2], z = a - .03; kit.box(-2.42, y, z - .5, -2.24, y + .25, z, f.black); for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) { const q = z - .012 - c * .097, k = y + .012 + r * .06; kit.box(-2.24, k, q - .09, -2.232, k + .051, q, f.dull(0x45494f), DECO); kit.box(-2.232, k + .018, q - .06, -2.226, k + .033, q - .03, f.dull(0x8d9298), DECO); } crate(kit, -2.3, y, a - .65, .2, .12, .17, f.dull(0xb98d5a), 0, .003); }
    books(kit, f, L[3], a - .03, [...same(30, 0xe9e7e0, .0165, .17, 0x9b9a96), [0x2a2624, .03, .2], [0x4d3a2c, .028, .21, 0xb7a06a], [0x1f2226, .032, .205], [0x33291f, .03, .2]], { deep: .13 }); for (const [z, h, c, k] of [[.09, .06, 0xe8e6e2, 0x55514d], [.16, .055, 0xb9c6c9, 0x8a5a3c], [.24, .062, 0xd8d4cd, 0x2d2b2b], [.42, .056, 0xc9b79c, 0x6a4a35]]) figure(kit, f, -2.215, L[3], a - z, h, c, k); mug(kit, f, -2.21, L[3], a - .52, 0xf0eeea);
    books(kit, f, L[4], a - .02, mix(kit, [0x1d1f24, 0xd7cf3f, 0x1c1d20, 0x26406e, 0x2f62a8, 0xe5e5e0, 0x202226, 0xdadcd8, 0x3b6fb5, 0x1e2024, 0x2b2e33, 0xe8e8e4, 0x27406a, 0x202a22, 0x2f4a30, 0xd9dbd6, 0x35522f, 0x3e5e33, 0x8d9a4a, 0xe0cf3d, 0xe3d650, 0xe6d23a, 0x3bb2cf, 0x45bcd6], .029, .225));
    [0xb5563a, 0x6f8fae, 0xc9b28d, 0x4f6b4a, 0x8a4a5e, 0xd0a23f, 0x44566e, 0xcc6a35, 0x7a5a48].forEach((c, i) => figure(kit, f, -2.3 + (i % 2) * .08, L[5], a - .06 - i * .078, .1 + (i * 7 % 5) * .016, c, [0x3a2a22, 0x7a4a2c, 0x23252a, 0xb98a45][i % 4])); kit.blocker(-2.36, L[5], b, -2.2, L[5] + .13, a);
    crate(kit, -2.3, 2.02, a - .1, .24, .25, .17, f.dull(0x8fa3c4), 0, .003); crate(kit, -2.3, 2.02, a - .49, .27, .14, .46, f.black, 0, .004); crate(kit, -2.3, 2.16, a - .57, .25, .16, .3, f.dark, 0, .004); crate(kit, -2.29, 2.16, a - .3, .2, .13, .17, f.dull(0xdcdfe0), 0, .003); } // boxes on top
  // Lower one, next to the door
  { const L = [.1, .42, .76, 1.1, 1.45, 1.8], a = -3.46; unit(kit, f, -4.036, -3.436, L, 1.8);
    crate(kit, -2.3, L[0], a - .12, .2, .055, .21, f.dull(0xd8733f), 0, .002); crate(kit, -2.3, L[0] + .055, a - .12, .2, .05, .21, f.dull(0x9ac2a4), 0, .002); crate(kit, -2.3, L[0] + .105, a - .12, .19, .05, .2, f.white, 0, .002);
    books(kit, f, L[0], a - .26, mix(kit, [0x37393d, 0x8a9096, 0x2b3a2b, 0xb7bcc0, 0x3c3f45, 0x5b7a55, 0x24262a, 0xa8a39a, 0x3a4454, 0x7d8b80, 0x2a2c30, 0xc3bfb6, 0x41504a, 0x25272b, 0x8d9297], .017, .185), { deep: .14 });
    crate(kit, -2.3, L[1], a - .1, .17, .2, .15, f.dull(0x1f3a2c), 0, .003); books(kit, f, L[1], a - .19, mix(kit, [0x2b2a2c, 0x35402c, 0xd97b3a, 0xc9c3b4, 0x5f8a3c, 0xd8c84a, 0x3a3026, 0xb9b3a4, 0xd8563c, 0x26282c, 0xd95a40, 0xc94a35, 0x2f2f33, 0x4a3a30], .026, .23));
    books(kit, f, L[2], a - .015, [[0xe9e8e4, .06, .23], ...mix(kit, [0xd8428c, 0x26282c, 0x1f2024, 0xc7b93c, 0x5a2c30, 0xe3e1da, 0xd9d6cd, 0x232428, 0x1d1e22, 0x2a2b2e, 0x7a3438, 0x24262b, 0x9dc84e, 0x2c5aa0, 0xe2e0d8, 0x2b2c30, 0xe6e4de], .0265, .23)]);
    books(kit, f, L[3], a - .02, [...same(13, 0xe6e3dc, .018, .18, 0xb0aca6), ...mix(kit, [0x1e1f23, 0x5a1f2a, 0x202126, 0x26272c, 0x8a3a70, 0x222329, 0xcfae35, 0x1f2024, 0x7a2e35, 0x2f3035, 0x6aa04a], .026, .24)], { deep: .15 }); crate(kit, -2.33, L[3] + .185, a - .12, .14, .1, .17, f.dull(0xd6408c), 0, .003);
    books(kit, f, L[4], a - .04, [...same(16, 0xdcd9d1, .016, .175, 0x8d8a85), ...mix(kit, [0xc9b08a, 0xe4e1d8, 0x8d9aa5, 0xd9cfa8, 0xe8e6df, 0xb7a68c], .026, .235)]);
    mug(kit, f, -2.3, 1.8, a - .13, 0x24262a); mug(kit, f, -2.3, 1.8, a - .3, 0x4a3a32); crate(kit, -2.3, 1.8, a - .47, .08, .07, .12, f.black, 0, .008, undefined, 2); kit.cyl([-2.26, 1.835, a - .47], [-2.215, 1.835, a - .47], .028, f.black, DECO, 16); }
}

/** Folded cloth, one layer per colour. Drawn only. */
function folded(kit, f, x, y, z, w, l, colours, h = .032) { colours.forEach((c, i) => crate(kit, x, y + i * h, z, w - i % 2 * .012, h * 1.06, l - i % 2 * .015, f.soft(c), 0, h * .48, DECO, 2)); }

const mirror = (kit, map) => kit.std(0xffffff, .12, { metalness: .1, map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: .15 });

export function wardrobe(kit, f) {
  const x0 = -1.4245, x1 = 1.0905, F = -3.12, B = -2.411, top = 1.92, c = f.cream, inner = f.dull(0xcfc6b4);
  for (const [a, b] of [[x0, x0 + .025], [-1.025, -1], [-.165, -.14], [.23, .255], [x1 - .025, x1]]) kit.box(a, 0, F + .05, b, top, B, c);
  for (const [a, b] of [[x0, -.14], [.23, x1]]) kit.box(a, 0, F + .045, b, .07, B, c); kit.box(x0 - .012, top, F - .02, x1 + .012, 2, B, c); for (const [a, b, y] of [[x0, -1.01, .07], [-.15, .24, .14], [-.15, -.11, 0], [.11, .24, 0]]) kit.box(a, y, B - .025, b, top, B, inner);
  // Shut door on the window side, mirror door in front of its neighbour. What lies behind them is solid.
  kit.box(.225, .045, F + .012, x1, top, F + .04, kit.std(0xded9ce, .5, { emissive: 0xded9ce, emissiveIntensity: .2 })); for (const x of [.225, x1 - .022]) kit.box(x, .045, F + .005, x + .022, top, F + .012, c, DECO); kit.box(.232, .95, F, .24, 1.1, F + .006, f.steel, DECO); kit.blocker(.24, 0, F + .03, x1, top, B);
  const m0 = -1.02, m1 = -.145; kit.box(m0, .045, F - .012, m1, top, F + .01, c); kit.blocker(m0, 0, F, m1, top, B);
  const glass = mirror(kit, kit.canvas(256, 640, (g, w, h) => { // a blurred nothing: grey roof above, pale floor below
    const s = g.createLinearGradient(0, 0, w * .25, h); for (const [t, k] of [[0, '#8d8e8f'], [.3, '#717274'], [.5, '#66666a'], [.6, '#706e6c'], [.72, '#958d82'], [1, '#b3aa9c']]) s.addColorStop(t, k); g.fillStyle = s; g.fillRect(0, 0, w, h);
    for (const [x, a, k] of [[.1, .10, 40], [.42, .07, 70]]) { g.save(); g.globalAlpha = a; g.fillStyle = '#fff'; g.transform(1, 0, -.35, 1, 0, 0); g.fillRect(w * x + h * .2, 0, k, h); g.restore(); }
    // etched ornament: curved diamonds, the large one across the top, the small ones on top of three lines
    g.fillStyle = 'rgba(240,242,243,.8)'; const star = (x, y, a, b) => { g.beginPath(); g.moveTo(x - a, y); g.quadraticCurveTo(x - a * .3, y - b * .15, x, y - b); g.quadraticCurveTo(x + a * .3, y - b * .15, x + a, y); g.quadraticCurveTo(x + a * .3, y + b * .6, x, y + b); g.quadraticCurveTo(x - a * .3, y + b * .6, x - a, y); g.fill(); };
    star(w * .56, h * .1, w * .3, h * .032); for (const [x, y] of [[.16, .22], [.24, .19], [.32, .25]]) { star(w * x, h * y, w * .045, h * .008); g.fillRect(w * x, h * y, 1.5, h); }
  })); panel(kit, (m0 + m1) / 2, (.07 + top - .025) / 2, F - .0135, m1 - m0 - .05, top - .095, Math.PI, glass);
  // Open bay
  kit.blocker(-.15, .25, -3.01, .24, top, B); // below the first shelf one can walk through, to a hole in the wall
  const ys = [.27, .47, .71, .95, 1.19, 1.44, 1.68], mid = .045, z = -2.8; for (const y of ys) kit.box(-.14, y - .02, F + .07, .23, y, B - .02, f.wood);
  folded(kit, f, mid, ys[0], z, .3, .42, [0x6d6b69, 0x807e7b, 0x5f5e5d]); folded(kit, f, mid, ys[1], z, .31, .42, [0x26272b, 0x303136, 0x222327, 0x2d2e32]);
  crate(kit, mid - .01, ys[2], z, .3, .075, .4, f.dull(0xb0885a), 0, .003); crate(kit, -.045, ys[3], z - .08, .13, .13, .2, f.white, 0, .003); crate(kit, .145, ys[3], z - .08, .09, .09, .13, f.dull(0x7f9f6a), 0, .003);
  folded(kit, f, mid, ys[4], z, .32, .44, [0x27304a, 0x2f3a56, 0x222a40, 0x303b58]); for (const [i, k] of [0x8a2333, 0x1f2024, 0x7d1f2e, 0x2a2b30, 0x1f2024].entries()) kit.box(.18 - i * .052, ys[6], z - .2, .225 - i * .052, ys[6] + .2, z + .1, f.dull(k)); folded(kit, f, mid, ys[5], z, .3, .4, [0x3a3b40, 0x4a4b52, 0x34353a]);
  // Hanging space beside the door
  kit.box(x0 + .025, 1.58, F + .07, -1.025, 1.6, B - .02, c); crate(kit, -1.14, 1.6, z, .17, .2, .3, f.dull(0x2f55a8), 0, .003); crate(kit, -1.31, 1.6, z, .14, .13, .3, f.dull(0x9fb0a8), 0, .003);
  kit.cyl([x0 + .02, 1.51, z], [-1.03, 1.51, z], .012, f.steel, DECO, 12);
  for (const [x, k, h] of [[-1.35, 0x1f2940, 1.02], [-1.285, 0x232427, .8], [-1.22, 0x3b4450, .78], [-1.155, 0x54504c, .74], [-1.09, 0x24262b, .72]]) { const t = .02, y = 1.42, w = .22; kit.cyl([x, 1.51, z], [x, y, z], .003, f.steel, DECO, 6); kit.hexa([[x - t, y, z + .05], [x + t, y, z + .05], [x + t, y, z - .05], [x - t, y, z - .05]], [[x - t, y - .06, z + w], [x + t, y - .06, z + w], [x + t, y - .06, z - w], [x - t, y - .06, z - w]], f.soft(k), DECO); crate(kit, x, y - h, z, t * 2.1, h - .055, w * 2, f.soft(k), 0, .012); }
  // Plain boxes on top
  for (const [x, w, h, l, k, r] of [[.78, .3, .16, .34, 0x2a3350, .05], [.42, .36, .15, .36, 0xe2e0db, -.06], [.12, .14, .22, .3, 0xb98d5a, .03], [-.36, .62, .17, .4, 0x1d1e21, 0], [-1.0, .36, .2, .38, 0x22253a, -.04]]) crate(kit, x, 2, -2.78, w, h, l, f.dull(k), r, .004);
  kit.place({ x: -.42, y: 2.271, z: -2.8, ry: .3 }, () => { kit.cyl([0, 0, 0], [0, .13, 0], .2, f.soft(0xc29a5c), { solid: false, cast: false }, 30, .006); for (const r of [.195, .135, .075]) kit.hoop(0, .002 + (.2 - r) * .65, 0, r, .003, f.soft(0x8a6a3a), DECO, 30, 4); }); // pointed straw hat
  crate(kit, .42, 2.15, -2.78, .33, .035, .33, f.white, -.06, .004); crate(kit, -.42, 2.17, -2.78, .3, .1, .3, f.dark, .08, .004);
}
