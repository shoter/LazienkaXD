// Furniture on the door and window side: scarf, plant, bookshelf, glass cabinet, window sill, wire table, printer, desk corner, chair, rug.
// Boards, tables and seats are slabs, so the space beneath them stays open. Metres; see shell.js for the room.
import * as THREE from 'three';
import { DECO, SHELL } from '../../kit.js';
import { TINY } from './craft.js';
import { plush } from './toys.js';
import * as art from './prints.js';

const PI = Math.PI, deg = PI / 180;

export function buildWindowSide(kit, room) {
  const { craft: c, light } = room, rnd = () => kit.rnd(), P = (color, rough = .6, more) => kit.paint(color, { rough, ...more });
  const oak = c.wood(0xb0a18e), oakAlong = c.wood(0xb0a18e, true), top = c.wood(0xbeb09b), T = { c, kit, light, rnd, P, oak, oakAlong, top };
  scarfOnDoor(T); plant(T); bookshelf(T); glassCabinet(T); sill(T); wireTable(T); nightstand(T); desk(T); computer(T); deskTop(T); chair(T); rug(T); cables(T);
}

function scarfOnDoor({ kit, c, rnd }) {
  const blue = c.print('cloth', 150, 512, art.scarf(rnd, '#1766cf', [[0, .06, '#1a50b4'], [.94, 1, '#1a50b4']], '#2f7ce0')), white = c.print('cloth', 150, 512, art.scarf(rnd, '#dcdce0', [[.2, .34, '#2459b0'], [.66, .8, '#2459b0']], '#e8e8ea'));
  kit.place({ x: -.75, z: -2.115, ry: -Math.atan2(.238, .77) }, () => {
    const hang = (print, low, wide, off, seed) => c.sheet(10, 22, (u, v) => { const t = 1 - v, w = .06 + (wide - .06) * Math.min(1, t * 2.6) ** .7; return [.725 + .045 * Math.min(1, t * 2) + (u - .5) * w, 1.125 - (1.125 - low) * t, -.066 - off * Math.min(1, t * 4) - .007 * Math.sin(u * 8 + seed + t * 2) * Math.min(1, t * 3)]; }, print, DECO);
    hang(blue, .25, .18, .004, 0); hang(white, .32, .14, .034, 0); c.sheet(4, 6, (u, v) => { const a = v * PI; return [.693 + u * .045, 1.12 + Math.sin(a) * .02, -.058 - .02 * Math.cos(a)]; }, blue, TINY);
  });
}

function plant({ kit, c, rnd, P, light }) {
  const x = .265, z = -2.075, pot = P(0xa08a70, .8), band = P(0xc4b59c, .8), leaf = c.print('cloth', 96, 512, art.blade(rnd));
  c.lathe([[0, 0], [.072, 0], [.076, .008], [.082, .05], [.0815, .054], [.0895, .1], [.0885, .104], [.098, .152], [.0975, .156], [.105, .183], [.105, .19], [.096, .19], [.093, .17], [0, .17]], x, 0, z, pot, undefined, 36);
  for (const [y0, r0, y1, r1] of [[.018, .0785, .044, .083], [.066, .085, .096, .0905], [.118, .0935, .146, .0985]]) c.lathe([[r0, y0], [r1, y1]], x, 0, z, band, TINY, 36);
  c.lathe([[.093, .172], [.05, .178], [0, .18]], x, 0, z, P(0x241c17, 1), TINY, 20); light.shade(x - .09, 0, z - .09, x + .09, .19, z + .09); c.ground(x - .08, z - .08, x + .08, z + .08, .05);
  // [angle, start radius, length, outward lean at the tip, width, twist]
  for (const [a, r, l, lean, w, tw] of [[-1.9, .025, .47, .05, .058, .2], [-.9, .03, .43, .09, .055, -.3], [2.75, .03, .5, .22, .06, .5], [-2.6, .04, .3, .1, .05, .1], [.3, .04, .27, .1, .05, .4], [-.3, .035, .33, .12, .05, -.2], [2.1, .04, .25, .12, .05, .2], [.9, .055, .2, .16, .052, 0], [1.6, .055, .19, .17, .05, .3], [2.4, .05, .2, .19, .05, -.3], [0, .06, .2, .17, .048, .1], [3.3, .05, .21, .18, .05, 0], [-1.3, .05, .24, .1, .046, .3]]) {
    const ca = Math.cos(a), sa = Math.sin(a); c.sheet(4, 12, (u, v) => { const s = u * 2 - 1, half = w / 2 * Math.min(1, .5 + v * 1.3) * Math.sqrt(Math.max(0, 1 - Math.max(0, v - .45) ** 2 / .3025)), t = tw * v, out = r + .68 * lean * v ** 1.8 + Math.abs(s) * .006 * Math.cos(t), side = s * half; return [x + ca * out - sa * side * Math.cos(t), .165 + l * (v - .28 * (lean / l) ** 2 * v * v), z + sa * out + ca * side * Math.cos(t) + side * Math.sin(t) * .5]; }, leaf, DECO);
  }
}

function bookshelf({ kit, c, rnd, P, light }) {
  const m = c.wood(0x2a2627, false, .42), l = c.wood(0x2a2627, true, .42), x0 = .43, x1 = 1.24, z0 = -2.25, z1 = -1.95, i0 = x0 + .018, i1 = x1 - .018;
  for (const [a, b] of [[x0, i0], [i1, x1]]) { kit.box(a, 0, z0, b, 1.785, z1, m); kit.blocker(a - .004, 0, z0, b + .004, 1.785, z1); }
  kit.box(x0, 1.785, z0, x1, 1.805, z1, l); kit.box(i0, 0, -1.98, i1, .077, -1.962, l); for (const y of [.095, .41, .765, 1.115, 1.46]) kit.box(i0, y - .018, z0, i1, y, z1 - .002, l); kit.box(i0, .075, z0, i1, 1.785, z0 + .007, P(0xb4b5ac, .9), DECO);
  kit.blocker(i0, 0, z0, i1, .08, -1.962); light.shade(x0, 0, z0, x1, 1.8, z1); c.ground(x0, z0, x1, z1 + .01, .05);
  // Packing the shelves. Everything has its front towards the room (+z).
  const K = art.card, pr = (w, h, f) => c.print('print', w, h, f), box = (x, y, z, w, h, d, col, pics, ry = 0) => c.carton(x, y, z, w, h, d, ry, P(col, .55), pics);
  let y = 1.46; box(.658, y, -2.188, .413, .227, .105, 0xe4e4e2, { front: pr(410, 226, K.machine) }); box(.938, y, -2.195, .075, .18, .09, 0x9a9a96, { front: pr(90, 216, K.halves) }); box(1.093, y, -2.2, .2, .195, .08, 0x3b3e40, { front: pr(200, 195, K.round) }); c.ball(.505, y + .012, -2.0, .045, .016, .028, P(0x141414, .4), DECO);
  blocky(kit, P, 1.165, y, -2.05); y = 1.115;
  box(.575, y, -2.21, .25, .215, .06, 0x16242c, { front: pr(250, 215, K.shards) }); box(.925, y, -2.21, .35, .205, .06, 0x141416, { front: pr(350, 205, K.chevron) }); box(.685, y, -2.08, .094, .053, .06, 0x123c28, {}); kit.cyl([1.172, y, -2.2], [1.172, y + .215, -2.2], .036, P(0x101010, .5)); kit.cyl([1.172, y + .2, -2.2], [1.172, y + .206, -2.2], .037, P(0x3a3a3c, .5), TINY);
  plush(kit, c, { x: .525, y, z: -2.09, ry: .15, h: .19, body: 0xd8cb52, belly: 0xe2d873, limb: 0xd2c248, ear: 0x9a7a2c }); // round-eared yellow toy
  smiley(kit, c, P, 1.144, y, -2.1); y = .765;
  kit.block(1.01, y, -2.11, .4, .066, .26, P(0xb4bbc0, .35, { metal: .7 }), 0, .006, undefined, 1); for (let k = 0; k < 9; k++) kit.box(.813, y + .008 + k * .0065, -1.9815, 1.207, y + .0105 + k * .0065, -1.978, P(0x8c9297, .4, { metal: .7 }), TINY); for (const x of [.87, 1.15]) kit.block(x, y + .022, -1.977, .03, .034, .008, P(0xd8dcdf, .25, { metal: .8 }), 0, .002, TINY, 1); c.tube([[.965, y + .03, -1.978], [.97, y + .03, -1.955], [1.05, y + .03, -1.955], [1.055, y + .03, -1.978]], .005, P(0x2a2c2e, .5));
  const folded = (x, y, z, w, h, d, cols, ry = 0) => kit.place({ x, y, z, ry }, () => cols.forEach((col, i) => { const t = h / cols.length; kit.block((i % 2 - .5) * .008, i * t, (i % 3 - 1) * .005, w - i % 2 * .012, t, d - i % 3 * .012, P(col, .95), 0, t * .45, undefined, 2); }));
  const cloth = (w, h, ...a) => c.print('cloth', w, h, art.scarf(rnd, ...a)), drop = (print, x, y, z, w, l, up = .1, turn = 0) => kit.place({ x, z, ry: turn }, () => c.sheet(8, 16, (u, v) => { const s = (1 - v) * (l + up), over = s - up, px = (u - .5) * w * (1 + .05 * Math.max(0, over) / l); if (over <= 0) return [px, y + .004 + .003 * Math.sin(u * 9), over]; const b = Math.min(1, over / .02); return [px, y + .004 - Math.max(0, over - .012) - .006 * b, .012 * b + .006 * Math.sin(u * 10 + over * 12) * b]; }, print, DECO));
  folded(.915, y + .066, -2.1, .23, .1, .2, [0xd9dbdf, 0x3f62b8, 0xe3e4e8, 0xc9ccd4]); drop(cloth(120, 200, '#d9dbdf', [[.2, .32, '#3f62b8'], [.68, .8, '#3f62b8']], '#ececee'), .9, y + .16, -1.998, .14, .12, .1, .1);
  for (const [dy, r, h, col] of [[0, .078, .03, 0xc08a48], [.026, .083, .012, 0x4c7a34], [.036, .08, .014, 0x6a3a22], [.048, .08, .008, 0xd9b23c], [.053, .079, .036, 0xc9954e]]) c.lathe([[0, 0], [r * .92, 0], [r, h * .4], [r * .9, h * .8], [r * .5, h], [0, h]], 1.14, y + .066 + dy, -2.085, P(col, .9), DECO, 20);
  folded(1.135, y + .155, -2.1, .17, .05, .19, [0x3f62b8, 0x4a70c8]); drop(cloth(140, 120, '#3f62b8', [[0, 1, '#3f62b8']], '#5a80d8'), 1.135, y + .2, -2.0, .17, .055, .05);
  folded(.575, y, -2.095, .2, .1, .2, [0x20211f, 0x272826, 0x1c1d1b, 0xe2e4e0]); drop(cloth(130, 130, '#e2e4e0', [[.35, .5, '#2f8a4a'], [.6, .66, '#b3322c']], '#f0f0ee'), .555, y + .098, -1.998, .15, .07, .09, -.1);
  drop(cloth(150, 220, '#a6281e', [[.75, .2, '#c08a26', true]], '#ece4dc'), .715, y + .06, -1.952, .15, .24, .13); y = .41;
  for (const [x, dy, w, h, z] of [[.713, 0, .315, .135, -2.145], [.71, .137, .32, .09, -2.145], [1.044, 0, .328, .11, -2.155], [1.045, .112, .33, .11, -2.155]]) { box(x, y + dy, z, w - .006, h - .034, .184, 0xb3201f, {}); kit.block(x, y + dy + h - .036, z, w, .036, .19, P(0xbf2a26, .5), 0, .002, undefined, 1); kit.box(x - w * .4, y + dy + h * .16, z + .0915, x - w * .12, y + dy + h * .46, z + .0925, P(0xe8dcd8, .6), TINY); for (const q of [.24, .36]) kit.box(x - w * .37, y + dy + h * q, z + .092, x - w * .16, y + dy + h * (q + .035), z + .0929, P(0x8c8480, .6), TINY); }
  kit.cyl([.498, y, -2.045], [.498, y + .215, -2.045], .0425, P(0x23282c, .8)); for (const dy of [.012, .2]) kit.cyl([.498, y + dy, -2.045], [.498, y + dy + .006, -2.045], .0432, P(0x4a5055, .5), TINY); y = .095;
  let h = y; for (const [w, t, d, col, r] of [[.23, .022, .18, 0x2f5a8c, .05], [.215, .018, .17, 0xd8d6d0, -.06], [.22, .026, .175, 0x6a4a34, .02], [.2, .02, .16, 0x1f3f5c, .1]]) { kit.block(.575, h, -2.09, w, t, d, P(col, .6), r, .002, undefined, 1); kit.block(.575, h + .003, -2.087, w - .008, t - .006, d, P(0xe8e4d8, .9), r, .001, TINY, 1); h += t; }
  kit.block(.565, h, -2.1, .16, .125, .12, P(0x7b2f4c, .5), .1, .006, undefined, 1); kit.block(.655, h, -2.08, .05, .09, .1, P(0x8c2f8a, .5), -.2, .004, undefined, 1);
  [[.86, 0x8b8f90], [.905, 0xd8d8d4], [.945, 0x2b2d30], [.99, 0x6f7478], [1.035, 0xe0e0dc], [1.075, 0x3d4246], [1.115, 0xa8a49c], [1.16, 0x24282e]].forEach(([x, col], i) => { const t = .03 + i % 3 * .005, H = .2 + (i * 7 % 5) * .008; kit.block(x, y, -2.125, t, H, .15, P(col, .55), 0, .002, undefined, 1); kit.box(x - t * .32, y + H * .72, -2.0495, x + t * .32, y + H * .78, -2.049, P(0xc8b070, .5), TINY); });
  drop(cloth(150, 280, '#1f6a3a', [[.44, .56, '#e4e6e0']], '#ecece6'), .795, y + .19, -1.953, .15, .25, .12); drop(cloth(170, 260, '#1b2b5c', [[0, .07, '#c48a2c'], [.93, 1, '#c48a2c']], '#c48a2c', '#d8d2be'), 1.075, y + .19, -1.953, .17, .24, .12);
  // On top: coloured glass and a clover.
  y = 1.805; const glass = col => P(col, .08, { opacity: .82 }), blue = glass(0x1a2ca0), lime = glass(0x7fa02c), red = glass(0xb0301f);
  c.lathe([[0, 0], [.05, 0], [.055, .01], [.046, .055], [.052, .12], [.068, .2], [.09, .3], [.086, .3], [.064, .2], [.047, .12], [.04, .06], [0, .04]], .576, y, -2.05, blue, undefined, 32);
  c.lathe([[0, 0], [.052, 0], [.058, .012], [.058, .06], [.05, .14], [.045, .2], [.05, .26], [.054, .33], [.05, .375], [.03, .4], [.019, .418], [.018, .45], [.022, .455], [.022, .462], [0, .462]], .865, y, -2.06, lime, undefined, 32); c.lathe([[0, 0], [.015, 0], [.021, .008], [.017, .03], [0, .034]], .865, y + .462, -2.06, P(0x4b6a1c, .3), DECO, 16);
  c.lathe([[0, 0], [.04, 0], [.045, .008], [.042, .05], [.05, .09], [.057, .115], [.05, .135], [.031, .165], [.021, .22], [.02, .26], [.026, .3], [.033, .325], [.03, .325], [.018, .26], [0, .2]], 1.112, y, -2.07, red, undefined, 28);
  const clover = r => { const s = new THREE.Shape(), n = 64; for (let i = 0; i <= n; i++) { const a = i / n * PI * 2, q = r * (.72 + .3 * Math.abs(Math.sin(a * 2)) ** .7 - .1 * Math.abs(Math.sin(a * 2)) ** 14); i ? s.lineTo(Math.cos(a) * q, Math.sin(a) * q) : s.moveTo(Math.cos(a) * q, Math.sin(a) * q); } return s; };
  kit.place({ x: .855, y: y + .083, z: -1.985, rx: -.12 }, () => { c.extrude(clover(.076), .02, P(0x17171a, .5), undefined, { bevel: .004 }); kit.place({ z: .011 }, () => c.extrude(clover(.056), .008, P(0xc6a546, .35, { metal: .5 }), TINY, { bevel: .003 })); }); kit.block(.855, y, -1.99, .06, .014, .05, P(0x17171a, .5), 0, .003, DECO, 1);
  // Strap and tag in the gap beside the cabinet.
  kit.box(1.246, 1.2, -1.97, 1.258, 1.74, -1.955, P(0x18181a, .8), DECO); kit.box(1.244, 1.42, -1.954, 1.26, 1.5, -1.952, P(0xdedcd6, .8), TINY);
}
/** Invented tin robot made of cubes, with a wooden stick in its hand. */
function blocky(kit, P, x, y, z) {
  const b = (dx, dy, dz, w, h, d, col, o) => kit.block(x + dx, y + dy, z + dz, w, h, d, P(col, .7), -.25, .001, o, 1), body = 0x55707c, pale = 0xb9c4c2;
  for (const s of [-1, 1]) b(s * .012, 0, 0, .021, .055, .022, 0x3a4650); b(0, .055, 0, .048, .052, .024, body); b(0, .107, 0, .056, .054, .054, pale); b(0, .15, 0, .06, .015, .058, 0xd9822e); for (const s of [-1, 1]) { b(s * .035, .058, .002, .02, .048, .022, pale); b(s * .013 + .008, .13, .027, .01, .008, .004, 0x1b1512, TINY); }
  for (let i = 0; i < 8; i++) for (const k of [0, 1]) b(-.04 - i * .0135, .036 + i * .0085 + k * .0085 - (i % 2) * .002, .036, .0135, .0105, .008, (i + k) % 3 ? 0xb8863a : 0xd9ac58, TINY); b(-.03, .025, .036, .03, .009, .008, 0x5a3a24, TINY);
}
function smiley(kit, c, P, x, y, z) {
  const o = TINY, yel = P(0xccc92f, .9), green = P(0x80be44, .9), dark = P(0x1c1a14, .7);
  kit.place({ x, y, z, ry: -.12 }, () => { c.ball(0, .066, 0, .055, .053, .042, yel, { cast: false }, 20); for (const s of [-1, 1]) { c.ball(s * .032, .014, .026, .025, .014, .032, green, o); c.ball(s * .064, .05, .016, .017, .02, .014, green, o); c.ball(s * .018, .082, .038, .0055, .0115, .004, dark, o, 10); } c.tube([[-.03, .058, .037], [-.017, .044, .0415], [0, .039, .043], [.017, .044, .0415], [.03, .058, .037]], .0032, dark); });
}

function glassCabinet({ kit, c, rnd, P, light }) {
  const m = c.wood(0x4d423f, false, .45), l = c.wood(0x4d423f, true, .45), x0 = 1.264, x1 = 1.831, z0 = -2.25, z1 = -1.805, B = (a, b, d, e, f, g, w = m) => kit.box(a, b, d, e, f, g, w, { solid: false });
  kit.blocker(x0, 0, z0, x1, 1.99, z1); light.shade(x0, 0, z0, x1, 1.99, z1); c.ground(x0, z0, x1, z1, .05);
  B(x0, 0, z0, x0 + .02, 1.93, z1 - .02); B(x1 - .02, 0, z0, x1, 1.93, z1 - .02); B(x0, 0, z1 - .025, x0 + .055, 1.93, z1); B(x1 - .055, 0, z1 - .025, x1, 1.93, z1); B(x0 - .004, 1.93, z0, x1 + .004, 1.99, z1 + .006, l); B(x0 + .055, 0, z1 - .03, x1 - .055, .037, z1 - .01, l); B(x0 + .02, .04, z0, x1 - .02, 1.93, z0 + .008);
  // Doors, a hair behind the frame, with dark gaps around them.
  const f = z1 - .003, b = f - .02; B(1.325, .667, b, 1.375, 1.925, f); B(1.7155, .667, b, 1.77, 1.925, f); for (const [a, e] of [[1.85, 1.925], [1.46, 1.508], [1.085, 1.127], [.667, .74]]) B(1.375, a, b, 1.7155, e, f - .001, l); B(1.325, .041, b, 1.77, .662, f); for (const y of [1.475, 1.1, .67]) B(x0 + .02, y - .01, z0 + .01, x1 - .02, y + .01, b - .012, l);
  const pane = P(0x46504e, .03, { opacity: .3 }); for (const [a, e] of [[1.508, 1.85], [1.127, 1.46], [.74, 1.085]]) kit.quad([1.375, a, b + .008], [1.7155, a, b + .008], [1.7155, e, b + .008], [1.375, e, b + .008], pane, SHELL);
  kit.block(1.35, 1.272, f + .012, .036, .036, .014, P(0x4a4a46, .5, { metal: .6 }), 0, .003, TINY, 1); kit.cyl([1.35, 1.29, f], [1.35, 1.29, f + .014], .007, P(0x33332f, .5, { metal: .5 }), TINY, 10); kit.cyl([1.38, .435, f], [1.38, .435, f + .012], .006, P(0x1c1a19, .5), TINY, 10); c.ball(1.38, .435, f + .017, .015, .015, .008, P(0x1c1a19, .45), TINY);
  // Cups and medals, all blank.
  const o = TINY, gold = P(0xc9a94a, .3, { metal: .75 }), silver = P(0xc2c4c6, .3, { metal: .75 }), white = P(0xe6e4de, .5), green = P(0x57a05a, .4), clear = P(0xcdd6da, .05, { opacity: .4 }); let y = 1.485;
  c.carton(1.532, y, -2.2, .3, .2, .014, 0, P(0xc4c7cb, .35), { front: c.print('print', 220, 146, (g, w, h) => { g.fillStyle = '#dfe1e4'; g.fillRect(-8, -8, w + 16, h + 16); const q = g.createLinearGradient(0, 30, 0, h - 30); q.addColorStop(0, '#a9c4d6'); q.addColorStop(.55, '#d8e0dc'); q.addColorStop(1, '#6f9a68'); g.fillStyle = q; g.fillRect(34, 30, w - 68, h - 60); }) }, o);
  const cup = (x, z, h, bowl, base) => { kit.block(x, y, z, .05, .032, .045, base, 0, .003, o, 1); c.lathe([[0, 0], [.016, 0], [.014, .012], [.006, .022], [.005, .034], [.009, .042], [.016, .05]], x, y + .032, z, silver, o, 14); bowl(x, y + .032 + .045, z, h - .077); }, shield = m => (x, y, z, h) => kit.place({ x, y, z }, () => { c.extrude([[0, 0], [.024, h * .45], [.034, h], [.0, h * .92], [-.03, h * .97], [-.022, h * .45]], .01, m, o, { bevel: .002 }); c.ball(.002, h * .62, .006, .012, .012, .003, white, o, 10); });
  kit.block(1.385, y, -1.9, .07, .04, .05, white, 0, .003, o, 1); kit.place({ x: 1.385, y: y + .04, z: -1.9 }, () => c.extrude([[-.024, 0], [.02, 0], [.034, .06], [.028, .1], [.004, .118], [-.026, .1], [-.034, .06]], .012, clear, o, { bevel: .003 }));
  cup(1.455, -1.92, .12, shield(green), gold); cup(1.6, -1.9, .18, shield(P(0x7ac07c, .4)), white); cup(1.7, -1.89, .18, (x, y, z, h) => c.lathe([[.006, 0], [.02, h * .3], [.03, h * .75], [.033, h], [.03, h], [.018, h * .35], [0, h * .1]], x, y, z, gold, o, 18), white);
  c.lathe([[0, 0], [.045, 0], [.045, .2], [.036, .24], [.03, .29], [.034, .315], [0, .315]], 1.7, y, -2.09, P(0x5b6b4a, .1, { opacity: .7 }), o, 18); kit.place({ x: 1.752, y: y + .02, z: -1.97, ry: -1.1, rx: -.15 }, () => c.sheet(2, 4, (u, v) => [(u - .5) * .1 * v, v * .2, 0], c.print('cloth', 96, 190, art.shirt('#dfe8ee', '#8fc0de', 4)), o));
  const ribbon = (x, y, z, l, cols, turn) => kit.place({ x, y, z, ry: turn }, () => cols.forEach((col, i) => c.sheet(1, 6, (u, v) => { const s = v * l; return [(i + u - cols.length / 2) * .007 + Math.sin(s * 30 + turn * 9) * .006, .006 + Math.sin(v * PI) * .028 + i * 1e-4, .02 - s]; }, P(col, .7), o))), sets = [[0xe8e6e2, 0xb32a30], [0x2f8a4a], [0xc9a030], [0x2a4c9c, 0xe8e6e2], [0xb32a30, 0xe8e6e2, 0x2f8a4a]];
  for (let i = 0; i < 9; i++) { const x = 1.345 + i * .05, r = .024 + i % 3 * .002, lying = [gold, silver, gold, white][i % 4]; kit.cyl([x, y, -1.862 + i % 2 * .008], [x, y + .005, -1.862 + i % 2 * .008], r, lying, o, 20); kit.cyl([x, y + .005, -1.862 + i % 2 * .008], [x, y + .006, -1.862 + i % 2 * .008], r * .7, i % 4 === 3 ? P(0x3f6fae, .5) : lying, o, 16); ribbon(x, y, -1.89, .11, sets[i % 5], (rnd() - .5) * .8); }
  // A heap of ribbons on the middle shelf, discs along its edge.
  y = 1.11; for (let i = 0; i < 100; i++) { const x = 1.375 + rnd() * .34, h = .11 + rnd() * .095, w = .008 + rnd() * .005, z = -2.06 + rnd() * .1, end = -1.875 - rnd() * .03, sway = (rnd() - .5) * .2, ph = rnd() * 6, col = [0x2a4c9c, 0x2f7a42, 0xb32a30, 0xe4e2de, 0x35589c, 0x2f8a4a][rnd() * 6 | 0]; c.sheet(1, 7, (u, v) => { const t = 1 - v; return [x + sway * t + (u - .5) * w + Math.sin(t * 6 + ph) * .012, y + .012 + h * Math.cos(t * PI / 2) ** .8 + Math.sin(t * 9 + ph) * .006, z + (end - z) * t]; }, P(col, .7, {}), o); }
  for (let i = 0; i < 11; i++) kit.cyl([1.375 + i * .034, y, -1.862 + i % 2 * .01], [1.375 + i * .034, y + .006, -1.862 + i % 2 * .01], .02, i % 4 === 2 ? silver : gold, o, 18); c.ball(1.545, y + .05, -2.06, .17, .1, .1, P(0x2c3a5c, .9), o);
  // Keepsakes: a cream vase, blank frames and papers, a casket, candlesticks.
  y = .68; c.lathe([[0, 0], [.045, 0], [.05, .02], [.034, .05], [.05, .12], [.066, .2], [.056, .27], [.026, .32], [.024, .345], [.036, .375], [.03, .375], [0, .33]], 1.53, y, -2.1, P(0xd8cbb8, .7), o, 26); for (const s of [-1, 1]) c.tube([[1.53 + s * .05, y + .26, -2.1], [1.53 + s * .085, y + .25, -2.1], [1.53 + s * .08, y + .17, -2.1], [1.53 + s * .06, y + .15, -2.1]], .006, P(0xd8cbb8, .7), o);
  c.carton(1.6, y, -2.215, .2, .28, .015, 0, P(0xa08a6a, .6), { front: c.print('print', 120, 160, art.paper(rnd, '#b5a78c', 0)) }, o); c.carton(1.52, y, -1.94, .28, .012, .18, 0, P(0xd9d6cc, .3), { top: c.print('print', 200, 128, art.paper(rnd, '#a8a294', 1)) }, o); kit.block(1.575, y + .012, -1.93, .07, .005, .09, P(0x1d3f30, .6), .1, .001, o, 1);
  kit.block(1.72, y, -2.05, .11, .075, .09, P(0x6d4630, .6), -.2, .004, o, 1); kit.block(1.72, y + .075, -2.05, .114, .022, .094, P(0x7a5138, .6), -.2, .01, o, 1); c.lathe([[0, 0], [.016, 0], [.01, .014], [.03, .035], [.042, .05], [.028, .036], [0, .02]], 1.72, y + .097, -2.05, silver, o, 20);
  for (const [x, z] of [[1.44, -2.07], [1.63, -2.06]]) c.lathe([[0, 0], [.022, 0], [.02, .008], [.007, .016], [.006, .045], [.011, .05], [.006, .056], [.007, .085], [.014, .092], [.014, .1], [0, .098]], x, y, z, P(0x8f8f8c, .4, { metal: .7 }), o, 14); kit.block(1.735, y, -1.95, .05, .05, .045, P(0xdedad0, .8), .2, .003, o, 1); c.ball(1.7, y + .014, -1.89, .026, .015, .018, P(0xcfc0a8, .7), o); c.ball(1.75, y + .012, -1.89, .02, .013, .016, P(0x8c8a84, .9), o);
}

function sill({ kit, c, rnd, P }) {
  // Papers and folders in three piles; each pile is a list of [width x, thickness, depth z, colour, turn].
  const pile = (x, z, y, list) => { for (const [w, t, d, col, r, sheet] of list) { c.carton(x, y, z, w, t, d, r * deg, P(col, .6), sheet ? { top: sheet } : {}); if (t > .012) kit.block(x - .001, y + .003, z, w, t - .006, d - .006, P(0xe2e0d8, .9), r * deg, .001, TINY, 1); y += t; } return y; }, y0 = .828;
  let y = pile(1.95, -.64, y0, [[.21, .018, .25, 0x8d9196, 4], [.2, .008, .25, 0xd8d6d0, 7], [.205, .02, .24, 0x4c5056, 2], [.16, .014, .21, 0x1d1f22, 9], [.15, .013, .2, 0x222428, 3]]); kit.block(1.965, y, -.66, .07, .012, .14, P(0x2b2f30, .5), 20 * deg, .003, undefined, 1);
  kit.place({ x: 1.965, y: y + .012, z: -.66, ry: 20 * deg }, () => { kit.block(0, 0, -.045, .056, .0015, .024, P(0x8d9c8c, .3), 0, .0005, TINY, 1); for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) kit.block(-.021 + i * .014, 0, -.018 + j * .016, .01, .003, .01, P(0x9a9fa0, .5), 0, .001, TINY, 1); });
  y = pile(1.95, -.31, y0, [[.22, .02, .35, 0x7a5a42, -3], [.215, .014, .34, 0xa9d3c6, -1], [.22, .012, .345, 0xdfe2e4, -5], [.21, .022, .33, 0x9cc8ba, -3], [.205, .01, .33, 0xe2e4e6, -7]]); kit.place({ x: 1.94, y: y + .006, z: -.3, ry: -12 * deg, rz: .05 }, () => { c.carton(0, 0, 0, .2, .008, .3, 0, P(0xd6dade, .8), { top: c.print('print', 200, 300, art.paper(rnd)) }); });
  y = pile(1.93, -.02, y0, [[.2, .016, .265, 0xe0e0dc, 2], [.195, .014, .26, 0x3a78a8, -2], [.2, .012, .265, 0xe4e4e0, 4], [.2, .018, .27, 0x0f6fae, 3]]); kit.block(1.95, y, 0, .15, .012, .19, P(0xa8242f, .5), -8 * deg, .002, undefined, 1); for (let i = 0; i < 17; i++) c.torus(1.878 + .0014 * i, y + .007, -.082 + i * .0102, .006, .001, P(0xb8b8b8, .4, { metal: .6 }), TINY, { ry: .14, seg: 8, sides: 4 });
  const g = c.print('print', 120, 140, art.card.gift); c.carton(1.965, y + .012, .005, .1, .115, .1, -PI / 2 + 10 * deg, P(0x4a7f9c, .5), { front: g, side: g });
}

function wireTable({ kit, c, P, light }) {
  kit.cast = false; // its shadow is baked: the jug would draw a figure on the floor
  const x = 1.44, z = -.222, wire = P(0xdcdcd4, .4), o = { solid: false }, at = (r, a, y) => [x + r * Math.cos(a), y, z + r * Math.sin(a)], step = PI / 4;
  c.lathe([[0, .385], [.2, .385], [.205, .389], [.205, .408]], x, 0, z, P(0xc9b698, .55), undefined, 48); kit.cyl([x, .4, z], [x, .4085, z], .203, c.wood(0xc9b492, true), undefined, 48);
  for (const [r, y] of [[.195, .38], [.168, .19], [.142, .004]]) c.torus(x, y, z, r, .003, wire, o, { rx: PI / 2, seg: 48, sides: 6 }); c.torus(x, .19, z, .03, .0025, wire, o, { rx: PI / 2, seg: 16, sides: 5 });
  for (let i = 0; i < 8; i++) { const a = i * step + .2; const w = (p, q) => kit.cyl(p, q, .0021, wire, o, 6); w(at(.03, a, .19), at(.168, a, .19)); for (const s of [-1, 1]) { w(at(.142, a, .004), at(.168, a + s * step / 2, .19)); w(at(.168, a + s * step / 2, .19), at(.195, a + s * step, .38)); w(at(.142, a, .004), at(.182, a + s * step * .25, .285)); w(at(.182, a + s * step * .25, .285), at(.195, a, .38)); } w(at(.142, a, .004), at(.195, a, .38)); const [px, , pz] = at(.146, a, 0); kit.blocker(px - .013, 0, pz - .013, px + .013, .1, pz + .013); } // soldiers squeeze through between the feet
  light.shade(x - .15, .385, z - .15, x + .15, .408, z + .15); c.ground(x - .12, z - .12, x + .12, z + .12, .08);
  const y = .408, jx = 1.365, jz = -.235, glass = P(0xe4ecea, .04, { opacity: .42 }); // jug with a little amber drink
  c.lathe([[0, .004], [.043, 0], [.05, .02], [.051, .06], [.043, .1], [.033, .135], [.034, .155], [.044, .19]], jx, y, jz, glass, undefined, 32); c.lathe([[0, .006], [.043, .006], [.0485, .02], [.049, .034], [0, .034]], jx, y, jz, P(0xb98a3e, .1, { opacity: .7 }), TINY, 28); c.torus(jx, y + .19, jz, .044, .0018, P(0xe8efed, .1, { opacity: .7 }), TINY, { rx: PI / 2 }); c.tube([[jx - .036, y + .165, jz - .012], [jx - .075, y + .15, jz - .025], [jx - .082, y + .09, jz - .027], [jx - .046, y + .055, jz - .015]], .0065, P(0xe4ecea, .05, { opacity: .6 })); c.ball(jx + .012, y + .036, jz + .01, .02, .008, .015, P(0xe4d23c, .5), TINY); kit.blocker(jx - .045, y, jz - .045, jx + .045, y + .15, jz + .045);
  c.tube([[1.42, .412, -.33], [1.5, .412, -.3], [1.49, .412, -.22], [1.42, .412, -.2], [1.36, .412, -.12]], .003, P(0x1a1a1a, .6)); for (const [a, b, r] of [[1.415, -.335, .4], [1.355, -.112, .9]]) kit.block(a, y, b, .012, .007, .026, P(0x222224, .5), r, .002, TINY, 1);
  kit.cast = true;
}

/** Drawer front facing -x with a bow handle. */
function drawer({ kit }, oak, x, y0, y1, z0, z1) { kit.box(x, y0, z0, x + .017, y1, z1, oak); }

function nightstand(t) {
  const { kit, c, P, oak, oakAlong, light } = t, x0 = 1.43, x1 = 1.735, z0 = .24, z1 = .645;
  for (const z of [z0, z1 - .018]) { kit.box(x0, .008, z, x1, .437, z + .018, oak); kit.blocker(x0, 0, z - .004, x1, .437, z + .022); } kit.box(x0 - .005, .437, z0 - .005, x1, .455, z1, oak); drawer(t, oakAlong, x0, .26, .433, z0 + .02, z1 - .02);
  kit.box(x0 + .018, .262, z0 + .018, x1, .436, z1 - .018, oak); kit.box(x0, .007, z0 + .018, x1, .025, z1 - .018, oakAlong); kit.box(x1 - .01, .025, z0 + .018, x1, .262, z1 - .018, P(0xa58d70, .7)); // niche floor low enough to step onto
  const bar = P(0xb9b9b6, .3, { metal: .8 }); kit.box(x0 - .024, .378, .36, x0 - .018, .391, .505, bar, TINY); for (const z of [.372, .492]) kit.box(x0 - .02, .38, z - .005, x0, .389, z + .005, bar, TINY);
  for (const [x, z, h, col, lid] of [[1.6, .36, .055, 0xe0dcd0, 0x2a2623], [1.63, .43, .06, 0xb07a34, 0x2a2623], [1.59, .5, .05, 0xd8d4c8, 0x7a2a26], [1.66, .53, .07, 0x3a3a38, 0xc8c4b8]]) { kit.cyl([x, .025, z], [x, .025 + h, z], .02, P(col, .3), undefined, 16); kit.cyl([x, .025 + h, z], [x, .037 + h, z], .0205, P(lid, .5), DECO, 16); }
  light.shade(x0, 0, z0, x1, .69, z1); c.ground(x0, z0, x1, z1, .05);
  // Printer.
  const body = P(0x1b1b1f, .5), lid = P(0x212126, .4), x = 1.572, z = .435, y = .455;
  kit.block(x, y + .01, z, .335, .2, .357, body, 0, .018); for (const [a, b] of [[-.14, -.15], [.14, -.15], [-.14, .15], [.14, .15]]) kit.cyl([x + a, y, z + b], [x + a, y + .012, z + b], .012, P(0x0d0d0e, .8), DECO, 10); kit.block(x, .665, z, .345, .025, .37, lid, 0, .01); kit.box(x - .1715, .6625, z - .178, x + .17, .6645, z + .178, P(0x050506, .8), TINY);
  kit.block(1.4025, .618, z, .02, .036, .33, P(0x26262b, .35), 0, .006, TINY, 1); for (let i = 0; i < 6; i++) kit.block(1.392, .632, .33 + i * .024, .004, .01, .014, P(0x6d7076, .5), 0, .002, TINY, 1); kit.block(1.392, .632, .545, .004, .012, .05, P(0x9fb0a4, .3), 0, .001, TINY, 1); kit.cyl([1.3915, .637, .585], [1.3935, .637, .585], .0025, P(0xffffff, .5, { glow: true }), TINY, 8);
  kit.box(1.4025, .565, .3, 1.41, .605, .57, P(0x050506, .9), TINY); kit.block(1.398, .556, z, .03, .008, .25, body, 0, .002, TINY, 1); kit.block(1.403, .47, z, .008, .07, .3, P(0x202024, .45), 0, .003, TINY, 1); kit.box(1.55, .53, .2555, 1.61, .56, .2562, P(0xd8d8d4, .8), TINY);
  c.glow([1.4, .691, .62], [.34, 0, 0], [0, 0, -.2], 1, true);
}

const TOP = [[1.85, .645], [1.62, .597], [1.468, .586], [1.339, .595], [1.262, .638], [1.2, .728], [1.165, .85], [1.16, .965], [1.18, 1.05], [1.215, 1.11], [1.262, 1.14], [1.325, 1.2], [1.355, 1.29], [1.362, 1.38], [1.36, 1.47], [1.323, 1.596], [1.238, 1.7], [1.107, 1.775], [.96, 1.79], [.895, 1.83], [.872, 1.9], [.875, 2.08], [.885, 2.215], [.9, 2.24], [1.85, 2.24]];

function desk(t) {
  const { kit, c, P, oak, oakAlong, top, light } = t, steel = P(0xb8bcbf, .3, { metal: .8 });
  const curve = new THREE.CatmullRomCurve3(TOP.slice(0, 24).map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal').getPoints(90).map(p => [p.x, p.z]), outline = [...curve, [1.85, 2.24]];
  c.prism(outline, .743, .768, top); const edge = P(0xcfc0a8, .5), n = curve.length; // light edging tape, slightly proud
  for (let i = 0; i < n - 1; i++) { const [ax, az] = curve[i], [bx, bz] = curve[i + 1], l = Math.hypot(bx - ax, bz - az) || 1, ox = (bz - az) / l * -.0008, oz = (bx - ax) / l * .0008; kit.quad([bx - ox, .744, bz - oz], [ax - ox, .744, az - oz], [ax - ox, .767, az - oz], [bx - ox, .767, bz - oz], edge, TINY); kit.quad([ax + ox, .744, az + oz], [bx + ox, .744, bz + oz], [bx + ox, .767, bz + oz], [ax + ox, .767, az + oz], edge, TINY); }
  // Drawers on the left, posts carrying the top above an open shelf.
  kit.box(1.301, .03, .686, 1.8, .55, 1.078, oak); kit.box(1.284, .55, .68, 1.8, .567, 1.083, oakAlong); kit.box(1.33, 0, .72, 1.77, .03, 1.05, P(0x1a1614, .8)); kit.box(1.299, .06, .69, 1.3015, .545, 1.074, P(0x3a2f26, .9), TINY);
  for (const [a, b, h] of [[.42, .548, .47], [.2705, .4155, .32], [.0305, .266, .131]]) { drawer(t, oakAlong, 1.284, a, b, .69, 1.074); c.tube([[1.284, h + .004, .8], [1.268, h + .003, .806], [1.262, h - .002, .88], [1.268, h + .003, .954], [1.284, h + .004, .96]], .0048, steel, TINY, { seg: 20 }); }
  for (const [x, z] of [[1.312, .768], [1.305, 1.05]]) { kit.cyl([x, .567, z], [x, .743, z], .02, steel, undefined, 20); kit.cyl([x, .567, z], [x, .572, z], .027, steel, TINY, 20); }
  // Open corner unit on the right.
  kit.box(.895, 0, 1.93, .913, .743, 2.24, oak); kit.box(1.25, 0, 1.86, 1.268, .743, 2.24, oak); for (const x of [.904, 1.259]) kit.blocker(x - .0125, 0, 1.9, x + .0125, .743, 2.24);
  c.prism(c.smooth([[.913, 2.24], [.913, 1.95], [.915, 1.89], [.94, 1.84], [1.02, 1.81], [1.2, 1.8], [1.25, 1.8], [1.25, 2.24]], 60, 1), .632, .65, oakAlong); c.prism(c.smooth([[.913, 2.24], [.913, 1.9], [.93, 1.84], [.97, 1.815], [1.1, 1.805], [1.25, 1.8], [1.25, 2.24]], 60, 1), .008, .026, oakAlong);
  kit.box(1.836, .4, 1.09, 1.85, .743, 2.24, oak); c.lathe([[0, 0], [.066, 0], [.072, .02], [.072, .16], [.06, .22], [.03, .27], [.022, .3], [.022, .34], [.026, .345], [.026, .37], [0, .37]], 1.05, .026, 1.99, P(0x141014, .25), undefined, 26); c.lathe([[.0728, .06], [.0728, .14]], 1.05, .026, 1.99, P(0x3f7a44, .5), TINY, 26);
  // Red strips under the front edge and behind the screens, and their light on what is near.
  light.led([[1.84, .738, .652], [1.62, .738, .606], [1.52, .738, .598]], { power: .9 }); light.led([[1.843, .779, .98], [1.843, .779, 2.12]], { power: 1.1 });
  c.glow([1.29, .5685, .66], [.5, 0, 0], [0, 0, .44], 4); c.glow([1.283, .742, .63], [.55, 0, 0], [0, 0, .42], 3); c.glow([1.85, .7695, .92], [0, 0, 1.3], [-.17, 0, 0], 3, true); c.glow([1.282, .7, .66], [0, 0, .44], [0, -.3, 0], 1, true); c.glow([1.8485, .775, .93], [0, 0, 1.25], [0, .16, 0], 3, true); c.glow([1.1, .003, .56], [.62, 0, 0], [0, 0, .62], 1);
  light.shade(1.17, .743, .6, 1.85, .768, 1.75); light.shade(1.3, 0, .69, 1.8, .55, 1.08); light.shade(.88, .743, 1.8, 1.85, .768, 2.24); c.ground(1.3, .69, 1.82, 1.08, .05); c.ground(.95, 1.25, 1.84, 2.23, .2); c.ground(.9, 1.82, 1.26, 2.24, .04);
}

function computer({ kit, c, P }) {
  const white = P(0xdedede, .4), dark = P(0x17171a, .6), red = P(0xff3b45, .5, { glow: true }), hot = P(0xffb0a8, .5, { glow: true });
  kit.place({ x: 1.56, y: .768, z: .865, ry: 6.5 * deg }, () => { // the front is -x, the window -z
    const o = { solid: false }; kit.blocker(-.2, .004, -.1, .2, .475, .1);
    kit.block(0, .445, 0, .4, .03, .2, white, 0, .012, o); kit.block(0, .017, 0, .4, .075, .2, white, 0, .008, o); kit.block(.19, .02, 0, .02, .44, .2, white, 0, .006, o); kit.block(0, .02, .094, .4, .44, .012, white, 0, .004, o); kit.block(-.19, .02, 0, .02, .44, .2, P(0xd2c2c6, .35), 0, .008, o);
    for (const x of [-.139, .139]) kit.block(x, 0, 0, .09, .018, .19, white, 0, .004, o, 1);
    for (const [a, b, d, e] of [[-.185, .09, -.165, .45], [.165, .09, .185, .45], [-.165, .09, .165, .1325], [-.165, .4375, .165, .45]]) kit.box(a, b, -.1, d, e, -.092, white, o); for (const x of [-.172, .172]) for (const y of [.12, .438]) kit.cyl([x, y, -.1], [x, y, -.104], .006, P(0x3a3a3c, .4, { metal: .6 }), TINY, 12);
    kit.quad([.165, .1325, -.096], [-.165, .1325, -.096], [-.165, .4375, -.096], [.165, .4375, -.096], P(0x554a50, .04, { opacity: .16 }), SHELL);
    // Inside.
    kit.box(-.178, .092, .08, .178, .445, .088, P(0x2c2a2e, .7), TINY); kit.box(-.05, .15, .072, .16, .42, .08, P(0x1a2a26, .6), TINY); kit.box(-.17, .092, -.08, .17, .098, .08, P(0xc9b6c4, .6), TINY); for (let i = 0; i < 15; i++) for (let j = 0; j < 6; j++) kit.box(-.155 + i * .021, .098, -.07 + j * .024, -.143 + i * .021, .0985, -.058 + j * .024, P(0x4a4048, .8), TINY);
    kit.block(.035, .285, -.012, .1, .12, .1, dark, 0, .004, TINY, 1); for (let i = 0; i < 9; i++) kit.box(-.012 + i * .0105, .29, -.0635, -.007 + i * .0105, .4, -.0625, P(0x35353a, .4), TINY); kit.cyl([-.02, .345, -.014], [-.045, .345, -.014], .055, P(0x222226, .5), TINY, 24);
    kit.block(0, .205, -.01, .27, .045, .12, dark, 0, .006, TINY, 1); for (const x of [-.085, 0, .085]) { kit.cyl([x, .204, -.01], [x, .2, -.01], .036, P(0x2c2c30, .5), TINY, 20); } kit.box(-.13, .222, -.0712, .05, .227, -.0705, P(0x8f7cff, .5, { glow: true }), TINY); kit.block(-.12, .098, .02, .09, .06, .1, dark, 0, .003, TINY, 1);
    c.torus(.176, .372, -.02, .038, .004, red, TINY, { ry: PI / 2 }); c.torus(.174, .372, -.02, .028, .002, hot, TINY, { ry: PI / 2 }); c.glow([.17, .29, -.09], [0, .16, 0], [0, 0, .16], 1); c.glow([.02, .28, .079], [.16, 0, 0], [0, .17, 0], 1);
    for (const y of [.368, .252, .137]) { c.torus(-.2006, y, .0, .031, .0048, red, TINY, { ry: PI / 2 }); c.torus(-.2024, y, 0, .031, .0022, hot, TINY, { ry: PI / 2 }); c.torus(-.2004, y, 0, .017, .0012, P(0xc88a90, .5), TINY, { ry: PI / 2, sides: 5 }); c.glow([-.2012, y - .085, -.085], [0, 0, .17], [0, .17, 0], 1); } // three lit fans behind the milky front
    kit.cyl([-.155, .475, .007], [-.155, .494, .007], .02, P(0xe4e4e2, .4), DECO, 20);
  });
}

function deskTop({ kit, c, rnd, P }) {
  const y = .768, black = P(0x0f0f12, .4), glow = (w, h, f) => c.print('glow', w, h, f);
  // Monitor: leans back and is turned a little away from the wall's line.
  kit.place({ x: 1.762, y: 1.03, z: 1.433, ry: -PI / 2 + 5 * deg, rx: -8 * deg }, () => { kit.block(0, -.176, 0, .635, .352, .018, black, 0, .005); kit.block(0, -.12, -.018, .36, .22, .03, black, 0, .012, DECO); c.pic(glow(1000, 536, art.strategy(rnd)), 0, .003, .0095, .617, .331); }); kit.box(1.795, .78, 1.41, 1.82, 1.02, 1.45, black); kit.block(1.765, y, 1.43, .15, .012, .19, black, 0, .004, undefined, 1);
  kit.block(1.525, y, 1.36, .33, .004, .8, P(0x17161a, .95), 0, .0015, DECO, 1);
  kit.place({ x: 1.46, y: y + .004, z: 1.5, ry: -PI / 2 + 11 * deg }, () => { kit.block(0, 0, 0, .33, .018, .14, P(0x141518, .5), 0, .004, undefined, 1); c.glow([-.17, .0195, .075], [.34, 0, 0], [0, 0, -.15], 1); for (let j = 0; j < 5; j++) { const n = 14; for (let i = 0; i < n; i++) { if (j === 4 && i > 3 && i < 9 && i !== 6) continue; kit.block(-.152 + i * .0234, .016, -.05 + j * .025, j === 4 && i === 6 ? .1 : .019, .0085, .0195, P(0x23242a, .6), 0, .002, TINY, 1); } } });
  const mouse = (x, z, w, l, ry, col) => kit.place({ x, y, z, ry }, () => { c.ball(0, .008, 0, w / 2, .02, l / 2, P(col, .35), { cast: false }, 18); kit.box(-.001, .02, l * .05, .001, .0288, l * .42, P(0x6a6a6c, .6), TINY); }); mouse(1.6, .7, .055, .09, 80 * deg, 0xe6e4e0); mouse(1.55, 1.75, .065, .11, PI / 2, 0x141416); // both with a dark seam
  kit.block(1.335, y, .655, .15, .009, .072, P(0x15161a, .25), .06, .004, undefined, 2); kit.block(1.335, y + .0085, .655, .144, .001, .067, P(0x08090c, .08), .06, .0003, TINY, 1);
  // Laptop in the corner.
  kit.place({ x: 1.632, y, z: 2.0, ry: PI + 32 * deg }, () => { kit.block(0, 0, 0, .35, .017, .235, P(0x4a4744, .4, { metal: .4 }), 0, .005, undefined, 1); kit.box(-.155, .017, -.1, .155, .0175, .01, P(0x17171a, .6), TINY); for (let j = 0; j < 5; j++) for (let i = 0; i < 14; i++) kit.box(-.151 + i * .0218, .0175, -.096 + j * .021, -.133 + i * .0218, .019, -.079 + j * .021, P(0x2a2a2e, .6), TINY); kit.box(-.05, .017, .03, .05, .0176, .095, P(0x3b3936, .4), TINY); kit.place({ y: .016, z: -.114, rx: -13 * deg }, () => { kit.block(0, 0, 0, .35, .232, .009, P(0x232326, .4), 0, .003, undefined, 1); c.pic(glow(400, 250, art.menu), 0, .118, .0053, .33, .206); }); });
  // Along the low wall: carton, bottle, paper bag, a glass, somebody's lunch.
  kit.place({ x: 1.17, y, z: 2.172, ry: PI, rx: -.1 }, () => c.carton(0, 0, 0, .35, .245, .062, 0, P(0x17181b, .5), { front: c.print('print', 350, 245, art.card.halo) })); for (const [x, r] of [[1.16, 0], [1.2, .5]]) kit.cyl([x, y + .243, 2.19 + r * .01], [x, y + .255, 2.19 + r * .01], .014, P(0xb01f22, .4), TINY, 14);
  const bx = 1.245, bz = 2.05; c.lathe([[0, 0], [.03, .001], [.046, .008], [.05, .03], [.048, .07], [.05, .1], [.05, .16], [.0475, .2], [.03, .262], [.0145, .3], [.0135, .315]], bx, y, bz, P(0x8a7c76, .05, { opacity: .35 }), undefined, 28); c.lathe([[0, .002], [.044, .009], [.0485, .03], [.0465, .07], [.0485, .1], [.0485, .165], [0, .165]], bx, y, bz, P(0x23100b, .15), TINY, 28); c.lathe([[.0508, .1], [.0512, .185]], bx, y, bz, P(0xb01f22, .4), TINY, 28); c.lathe([[.0514, .135], [.0514, .148]], bx, y, bz, P(0xe8e0dc, .5), TINY, 28); kit.cyl([bx, y + .312, bz], [bx, y + .332, bz], .0155, P(0xb01f22, .4), DECO, 18);
  kit.place({ x: 1.37, y, z: 2.1, ry: PI + 25 * deg }, () => { const f = c.print('print', 160, 250, art.card.bag); c.carton(0, 0, 0, .16, .225, .095, 0, P(0xb08a60, .9), { front: f, side: f }); kit.place({ y: .222, rx: .1 }, () => kit.block(0, 0, .0, .158, .035, .05, P(0xa9835a, .9), 0, .003, DECO, 1)); });
  c.lathe([[0, .006], [.031, .006], [.034, 0], [.036, .03], [.0405, .092], [.0385, .092], [.034, .03], [0, .012]], 1.375, y, 1.93, P(0xd9dedd, .05, { opacity: .35 }), undefined, 24); c.lathe([[0, .012], [.033, .012], [.035, .034], [0, .034]], 1.375, y, 1.93, P(0x2a0f0c, .1), TINY, 22);
  kit.place({ x: 1.02, y, z: 1.97, ry: .17 }, () => { c.sheet(14, 14, (u, v) => { const a = u - .5, b = .5 - v, e = Math.max(Math.abs(a), Math.abs(b)) * 2; return [a * .25 * (1 + .06 * Math.sin(b * 17)), .003 + .007 * Math.abs(Math.sin(a * 21 + b * 9)) * e + e ** 6 * .016 * (1 + Math.sin(a * 13 - b * 19)), b * .28 * (1 + .05 * Math.sin(a * 23))]; }, P(0xdccbc4, .9), TINY); for (const [h, r, t, col] of [[.006, .043, .018, 0xb9742c], [.022, .045, .006, 0x5f8a3a], [.027, .043, .012, 0x5a2f1c], [.037, .042, .02, 0xc07f36]]) kit.place({ x: -.02, y: h, z: -.02, rz: .12 }, () => { const g = new THREE.SphereGeometry(1, 20, 8, 0, PI); g.scale(r, t * .55, r * 1.05); g.translate(0, t / 2, 0); c.put(g, P(col, .85), TINY); }); });
  // Lamp-style arm with a cap on it, held below the slope.
  const metal = P(0x141416, .45), arm = (a, b) => { const d = b.map((v, i) => v - a[i]); for (const s of [-.009, .009]) kit.cyl([a[0], a[1], a[2] + s], [b[0], b[1], b[2] + s], .0045, metal, DECO, 8); for (let i = 1; i < 4; i++) { const p = a.map((v, k) => v + d[k] * i / 4); kit.cyl([p[0], p[1], p[2] - .01], [p[0], p[1], p[2] + .01], .0035, metal, TINY, 6); } };
  kit.block(1.826, .735, 1.874, .04, .05, .04, metal, 0, .004, DECO, 1); arm([1.826, .785, 1.874], [1.832, 1.12, 1.975]); arm([1.832, 1.12, 1.975], [1.83, 1.283, 1.646]); kit.cyl([1.815, 1.12, 1.975], [1.848, 1.12, 1.975], .014, metal, TINY, 14); kit.place({ x: 1.79, y: 1.205, z: 1.6, rz: .25 }, () => { c.lathe([[.068, 0], [.071, .012], [.066, .045], [.048, .073], [.02, .086], [0, .088]], 0, 0, 0, P(0x16244a, .6), DECO, 24); c.lathe([[.0685, .003], [.0718, .012]], 0, 0, 0, P(0xa02a30, .6), TINY, 24); c.extrude(Array.from({ length: 13 }, (_, i) => [Math.cos(i / 12 * PI) * .055, Math.sin(i / 12 * PI) * .06]), .006, P(0x182548, .6), TINY, { bend: (a, b, h) => [-.045 - b, h + .004 - b * b * 3, a] }); });
  // Socket block, and leads down the wall side.
  kit.block(1.81, y, .72, .05, .05, .12, P(0xd8d4cf, .5), 0, .006, undefined, 1); for (const z of [.69, .745]) kit.block(1.785, y + .01, z, .03, .03, .026, P(0x141414, .5), 0, .006, TINY, 1); c.tube([[1.77, .79, .69], [1.745, .775, .66], [1.8, .772, .635], [1.835, .74, .625], [1.835, .6, .62]], .0035, P(0x121212, .5)); c.tube([[1.77, .79, .745], [1.74, .772, .76], [1.8, .772, .98], [1.83, .775, 1.2], [1.8, .8, 1.42]], .0035, P(0x121212, .5));
}

/** The office chair, empty, turned to the desk (+x). */
function chair({ kit, c, P, light }) {
  kit.cast = false; // its sun shadow would draw a head and shoulders on the floor; light.shade() below leaves a soft one
  const x = 1.14, z = 1.45, mesh = P(0x1b1c1f, .9), frame = P(0x2a2c2f, .55), hard = P(0x202225, .5), hw = y => y < .2 ? .06 + .14 * Math.sin(y / .2 * PI / 2) : y < .4 ? .2 + (y - .2) * .13 : .226 - Math.max(0, y - .46) ** 2 * 12;
  // Back plate: outline with rows of slits, curved round the sitter and leaning back. Local x is world -z here.
  const right = Array.from({ length: 15 }, (_, i) => { const y = i / 14 * .52; return [hw(y), y]; }), outline = c.smooth([...right, ...right.slice().reverse().map(([a, b]) => [-a, b])], 72, 1), holes = [];
  for (let r = 0; r < 7; r++) for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { const y = .16 + r * .044, a = s * (.05 + k * .047), w = .017; if (Math.abs(a) + w > hw(y) - .028) continue; holes.push([[a - w, y - .007], [a + w, y - .004], [a + w, y + .009], [a - w, y + .006]]); }
  kit.place({ x: .955, y: .36, z: 1.44, ry: -PI / 2, rx: 0 }, () => kit.place({ rx: 10 * deg }, () => {
    const curve = (a, b, h) => [a, b, h + a * a * -1.1]; c.extrude(outline, .024, frame, undefined, { bevel: .005, holes, bend: curve }); c.extrude(c.inset(outline, .02), .008, mesh, DECO, { bend: (a, b, h) => [a, b, h - .016 - a * a * 1.1] });
    kit.block(0, .1, .014, .06, .4, .02, hard, 0, .006, DECO, 1); kit.block(.01, .035, .024, .09, .205, .003, P(0xa8a8a6, .7), 0, .001, TINY, 1);
    kit.block(0, .49, .006, .05, .13, .016, hard, 0, .005, DECO, 1); kit.place({ y: .59, z: .012, rx: -.1 }, () => { const s = c.smooth([[-.135, .02], [-.12, 0], [.12, 0], [.135, .02], [.135, .12], [.11, .15], [-.11, .15], [-.135, .12]], 40, 2); c.extrude(s, .05, mesh, undefined, { bevel: .016, bend: (a, b, h) => [a, b, h - a * a * 1.6] }); });
  }));
  // Seat, armrests, gas lift, five-armed base.
  c.prism(c.smooth([[.93, 1.24], [1.0, 1.215], [1.33, 1.2], [1.4, 1.25], [1.405, 1.45], [1.4, 1.65], [1.33, 1.7], [1.0, 1.685], [.93, 1.66]], 48, 2), .45, .52, mesh, undefined, .02); kit.block(1.14, .43, z, .3, .03, .26, hard, 0, .008, undefined, 1); c.tube([[1.08, .445, z], [1.02, .43, z], [.985, .438, z], [.968, .465, z]], .016, hard, DECO, { seg: 18, sides: 8 });
  for (const s of [-1, 1]) { const az = z + s * .275; kit.block(1.14, .65, az, .25, .03, .08, mesh, 0, .013, undefined, 2); c.tube([[1.12, .44, z + s * .14], [1.13, .442, z + s * .24], [1.14, .49, az], [1.14, .655, az]], .014, frame, undefined, { seg: 20, sides: 8 }); }
  kit.cyl([x, .1, z], [x, .3, z], .027, hard, undefined, 18); kit.cyl([x, .3, z], [x, .44, z], .016, P(0x9a9c9e, .25, { metal: .8 }), undefined, 14); kit.cyl([x, .07, z], [x, .115, z], .045, hard, undefined, 22, .034);
  for (let i = 0; i < 5; i++) { const a = -1.95 + i * PI * .4, ca = Math.cos(a), sa = Math.sin(a), R = .29, ex = x + ca * R, ez = z + sa * R; kit.cyl([x + ca * .03, .092, z + sa * .03], [ex, .066, ez], .021, hard, undefined, 10, .014); for (const s of [-1, 1]) { const wx = ex - sa * s * .013, wz = ez + ca * s * .013; kit.cyl([wx, .026, wz], [wx - sa * s * .013, .026, wz + ca * s * .013], .026, P(0x141516, .5), undefined, 16); } kit.cyl([ex, .03, ez], [ex, .07, ez], .008, hard, DECO, 8); kit.block(ex, .036, ez, .03, .022, .02, hard, -a, .008, DECO, 1); }
  light.shade(.94, .45, 1.22, 1.4, .52, 1.68); light.shade(.91, .4, 1.24, .95, .88, 1.64); kit.cast = true; c.ground(.93, 1.24, 1.36, 1.66, .16);
}

function rug({ kit, c, rnd, P }) {
  const x0 = .64, x1 = 1.45, z0 = 1.08, z1 = 1.825, m = P(0x131215, 1), tuft = [P(0x1b1a1e, 1), P(0x100f12, 1), P(0x26242a, 1)], q = tuft.map(() => []);
  kit.block((x0 + x1) / 2, 0, (z0 + z1) / 2, x1 - x0 - .02, .018, z1 - z0 - .02, m, 0, .008, undefined, 1);
  // Long pile: thousands of single blades, leaning any way, hanging over the edge.
  for (let i = 0; i < 15000; i++) { const edge = i < 2600, side = rnd() * 4 | 0, x = edge && side < 2 ? (side ? x1 - .012 : x0 + .012) : x0 + .01 + rnd() * (x1 - x0 - .02), z = edge && side > 1 ? (side - 2 ? z1 - .012 : z0 + .012) : z0 + .01 + rnd() * (z1 - z0 - .02), out = edge ? .009 : 0, a = rnd() * 6.3, w = .0035, l = .012 + rnd() * .012; const dx = Math.cos(a) * l + (side === 0 ? -out : side === 1 ? out : 0), dz = Math.sin(a) * l + (side === 2 ? -out : side === 3 ? out : 0), y = edge ? .012 : .016; q[i % 3].push(x - Math.sin(a) * w, y, z + Math.cos(a) * w, x + Math.sin(a) * w, y, z - Math.cos(a) * w, x + dx, edge ? .004 + rnd() * .014 : y + .009 + rnd() * .006, z + dz); }
  q.forEach((pos, i) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); const n = new Float32Array(pos.length); for (let k = 0; k < n.length; k += 3) { n[k] = (rnd() - .5) * .8; n[k + 1] = .9; n[k + 2] = (rnd() - .5) * .8; } g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); c.fur ||= {}; const mat = tuft[i]; mat.mat.side = THREE.DoubleSide; c.put(g, mat, TINY); });
}

function cables({ c, P }) {
  const m = P(0x4aa3bd, .5), y = .0035;
  c.tube([[-.12, -2.2], [.1, -2.235], [.3, -2.22], [.378, -2.161], [.398, -2.039], [.445, -1.96], [.54, -1.922], [.63, -1.928], [.75, -1.935], [.97, -1.93], [1.075, -1.905], [1.17, -1.865], [1.25, -1.82], [1.334, -1.79], [1.441, -1.78], [1.506, -1.727], [1.501, -1.56], [1.513, -1.422], [1.581, -1.308], [1.673, -1.241], [1.756, -1.237], [1.838, -1.279], [1.868, -1.364], [1.841, -1.407], [1.77, -1.405], [1.724, -1.332], [1.738, -1.233], [1.787, -1.135], [1.834, -1.031], [1.84, -.902], [1.845, -.815]].map(([a, b], i) => [a, y + (i === 26 ? .005 : 0), b]), .003, m, TINY, { seg: 220 });
  c.tube([[1.845, .004, -.815], [1.838, .1, -.79], [1.836, .22, -.77], [1.838, .4, -.745], [1.838, .56, -.765], [1.83, .66, -.735], [1.826, .73, -.67], [1.843, .74, -.6], [1.846, .68, -.5], [1.846, .66, 0], [1.846, .68, .5], [1.844, .77, .61], [1.83, .83, .71]], .003, m, TINY, { seg: 90 });
}
