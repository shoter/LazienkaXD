// The storage room: goods piled up at the far end and along both walls, with a way in between. No print on anything.
import * as THREE from 'three';
import { S, DECO, SHELL } from '../../kit.js';
import { TOP, roof, laminate, casing } from './common.js';

const L0 = -3.89, L1 = -3.49, R = -2.59, STEP = -3.79, DOOR = -2.41, END = -6.4, FRONT = -5.46, GROUND = { as: 'ground' }, slope = roof(END, -1), MATT = { rough: .85 }, PLASTIC = { rough: .4 };

export default {
  id: 'storage', name: 'Storage', bounds: [[L0, STEP, R, DOOR], [L1, END, R, STEP]], ceiling: TOP, ceilingAt: slope, ambient: .5, lamps: [{ x: -2.95, y: 2.28, z: -4.45, color: 0xf1f4f2, power: .85, reach: 2.2 }, { x: -3.2, y: 2.2, z: -2.7, color: 0xffe2b8, power: .5, reach: 2 }],
  build(kit) {
    const wall = kit.std(0xc9d2d3, .95), upper = kit.std(0xa9adaf, .95), CREASE = END + (TOP - slope(0, END)) / (slope(0, END + 1) - slope(0, END)); kit.shell({ floor: laminate(kit, [150, 142, 131]), wall, skirt: kit.std(0xcdb591, .6) });
    kit.quad([L0, TOP, STEP], [R, TOP, STEP], [R, TOP, DOOR], [L0, TOP, DOOR], upper, SHELL); kit.quad([L1, TOP, CREASE], [R, TOP, CREASE], [R, TOP, STEP], [L1, TOP, STEP], upper, SHELL); kit.quad([L1, slope(0, END), END], [R, slope(0, END), END], [R, TOP, CREASE], [L1, TOP, CREASE], upper, SHELL);
    for (const [x, d] of [[L1 + .002, 1], [R - .002, -1]]) for (const [a, b] of [[CREASE - .3, CREASE], [CREASE, CREASE + .3]]) { const q = [[x, 2, a], [x, 2, b], [x, slope(x, b), b], [x, slope(x, a), a]]; kit.quad(...d < 0 ? q : q.reverse(), wall, SHELL); } // where wall, ceiling and roof meet
    casing(kit, 'x', -3.6, -2.8, DOOR, -1); kit.ball(-2.95, TOP, -4.45, .15, .085, .15, kit.paint(0xfbf8ee, { glow: true }), SHELL);
    const p = (c, f = MATT) => kit.paint(c, f), black = p(0x17181a, PLASTIC), dark = p(0x43464a), white = p(0xe2e3e0, PLASTIC), grey = p(0xa3a7aa, { rough: .35, metal: .2 }), carton = kit.cardboard(); carton.color.set(0xb0bcd4);
    const planks = kit.tiled(.4, 1.1, .6, kit.canvas(256, 512, (g, w, h) => { g.fillStyle = '#a5a39f'; g.fillRect(0, 0, w, h); for (let i = 0; i < 230; i++) { const l = h * (.1 + kit.rnd() * .5), x = kit.rnd() * w, y = kit.rnd() * h; g.fillStyle = `rgba(${kit.rnd() < .5 ? '96,92,88' : '208,207,203'},${.06 + kit.rnd() * .16})`; for (const d of [0, -h]) g.fillRect(x, y + d, 1 + kit.rnd() * 6, l); } }, true));
    kit.seed = 626322996; const tube = (pts, r, mat, seg = 40) => kit.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(q => new THREE.Vector3(...q).multiplyScalar(S))), seg, r * S, 6), mat, DECO);

    // ---- loft hatch and a conduit
    const line = p(0x3a3a3a), y = TOP - .003; for (const x of [-3.28, -2.72]) kit.box(x, y, -4.28, x + .006, TOP, -3.12, line, SHELL); for (const z of [-4.28, -3.12]) kit.box(-3.28, y, z, -2.714, TOP, z + .006, line, SHELL); kit.box(-2.9, TOP - .012, -4.3, -2.78, TOP, -4.27, line, SHELL);
    kit.cyl([L1 + .02, .9, -4.93], [L1 + .02, 2.2, -4.93], .01, p(0xb9bdbf), DECO, 10);

    // ---- buckets
    const TINT = [0xd98a72, 0x8fb7c4, 0xe3c66a, 0x9cb48a, 0xc79bb0];
    /** Paint buckets on top of each other; kinds: w white, k black, y with a yellow band. */
    const stack = (x, z, r, h, kinds, y0 = 0) => {
      [...kinds].forEach((k, i) => {
        const y = y0 + i * h, a = kit.rnd() * 6, dx = (kit.rnd() - .5) * .012, dz = (kit.rnd() - .5) * .012, X = x + dx, Z = z + dz, body = k === 'k' ? black : white; kit.cyl([X, y, Z], [X, y + h - .022, Z], r * .9, body, undefined, 22, r * .97); kit.cyl([X, y + h - .024, Z], [X, y + h, Z], r, k === 'k' ? dark : p(0xd2d3cf, PLASTIC), undefined, 22);
        const band = (u, v, m) => kit.cyl([X, y + h * u, Z], [X, y + h * v, Z], r * (.905 + .07 * u) + .0015, m, DECO, 22, r * (.905 + .07 * v) + .0015); band(.18, .5, k === 'y' ? p(0xd8b23a) : p(k === 'k' ? 0x3f7f45 : 0xb9bcba)); band(.74, .8, p(TINT[(i + Math.round(a)) % 5]));
        const n = 9, e = r + .003; tube(Array.from({ length: n }, (_, q) => { const t = q / (n - 1) * Math.PI; return [X + Math.cos(a + t) * e, y + h * .82 - Math.sin(t) * h * .34, Z + Math.sin(a + t) * e]; }), .0025, p(0xbfc1c0, PLASTIC), 16);
      });
    };
    stack(-3.765, -2.54, .12, .2, 'wwwk'); stack(-3.765, -2.785, .12, .21, 'www'); stack(-3.77, -3.665, .118, .2, 'wwww'); stack(-3.62, -3.7, .085, .16, 'ww');
    stack(L1 + .125, -4.76, .115, .2, 'wwww'); stack(L1 + .125, -5.02, .12, .21, 'wywwyw'); stack(L1 + .125, -5.27, .115, .2, 'wwyw');
    // what stands on them: flat box, open carton, kettle, tin, extinguisher, canister
    kit.block(-3.755, .8, -2.54, .2, .085, .25, p(0x8fb2bd), .06, .003); kit.block(-3.77, .885, -2.53, .09, .17, .12, carton, .15, .002); kit.place({ x: -3.725, y: 1.055, z: -2.53, rz: -.9 }, () => kit.box(0, 0, -.055, .07, .003, .055, carton, DECO));
    const red = p(0xc11d1f, { rough: .25 }); { const x = -3.765, z = -2.785, b = .63; kit.cyl([x, b, z], [x, b + .02, z], .078, black, undefined, 22); kit.cyl([x, b + .02, z], [x, b + .2, z], .076, red, undefined, 22, .058); kit.cyl([x, b + .2, z], [x, b + .215, z], .058, red, undefined, 22, .04); tube([[x + .058, b + .19, z + .02], [x + .11, b + .18, z + .04], [x + .118, b + .1, z + .045], [x + .078, b + .045, z + .03]], .011, red, 18); }
    { const x = -3.77, z = -3.665, b = .8; kit.cyl([x - .03, b, z - .04], [x - .03, b + .25, z - .04], .048, red, undefined, 20); kit.cyl([x - .03, b + .25, z - .04], [x - .03, b + .29, z - .04], .048, red, undefined, 20, .02); kit.cyl([x - .03, b + .29, z - .04], [x - .03, b + .33, z - .04], .018, black, DECO, 12); kit.box(x - .04, b + .32, z - .06, x + .06, b + .332, z - .02, black, DECO); kit.box(x - .04, b + .345, z - .055, x + .05, b + .355, z - .025, red, DECO); kit.block(x + .065, b, z + .045, .1, .2, .13, p(0xddd9c6, PLASTIC), .1, .02); kit.cyl([x + .065, b + .2, z + .02], [x + .065, b + .225, z + .02], .02, p(0xb8993c, PLASTIC), DECO, 14); }
    kit.cyl([-3.62, .32, -3.7], [-3.62, .49, -3.7], .035, black, undefined, 18); kit.cyl([-3.62, .49, -3.7], [-3.62, .54, -3.7], .034, grey, undefined, 18, .018); kit.box(-3.584, .37, -3.72, -3.581, .42, -3.68, p(0x8d2326), DECO);

    // ---- white bin, flat boxes with shoes on top
    const BIN = p(0xc9cac6, PLASTIC); kit.hexa([[-3.86, .5, -2.915], [-3.56, .5, -2.915], [-3.56, .5, -3.215], [-3.86, .5, -3.215]], [[-3.845, 0, -2.93], [-3.575, 0, -2.93], [-3.575, 0, -3.2], [-3.845, 0, -3.2]], BIN, GROUND); kit.block(-3.71, .5, -3.065, .325, .045, .32, p(0xd6d7d3, PLASTIC), 0, .012); kit.box(-3.62, .515, -3.13, -3.545, .53, -3.0, BIN, DECO);
    stack(-3.715, -3.385, .135, .2, 'w'); [0x2f3a35, 0x3b3330, 0x25303c, 0x42413c, 0x2b2b30, 0x36423a].forEach((c, i) => { const r = (kit.rnd() - .5) * .16; kit.block(-3.71, .2 + i * .075, -3.385, .3, .072, .3, p(c, PLASTIC), r, .003); kit.block(-3.71, .222 + i * .075, -3.385, .302, .005, .302, p(0x8b8a80), r, .001, DECO, 1); });
    for (const [z, a] of [[-3.32, .12], [-3.44, -.08]]) kit.place({ x: -3.715, y: .65, z, ry: a }, () => { // a pair of plain shoes: sole, upper drawn in towards the ankle, opening
      const e = (y, w, l, x) => kit.ellipse(x, 0, [y, l, w]), sole = p(0xd9d6cc), cloth = p(0x767b80), rows = [[.02, .042, .13, 0], [.045, .04, .126, -.002], [.062, .034, .095, -.028], [.085, .03, .068, -.05]]; kit.connect(e(.022, .044, .134, 0), e(0, .042, .13, 0), sole, DECO); for (let i = 0; i < 3; i++) kit.connect(e(...rows[i + 1]), e(...rows[i]), cloth, DECO); kit.cap(e(.084, .029, .066, -.05), p(0x2b2f3a), DECO); for (let i = 0; i < 3; i++) kit.box(.005 + i * .02, .06 - i * .006, -.022, .012 + i * .02, .068 - i * .006, .022, sole, DECO);
    }); kit.blocker(-3.82, .65, -3.52, -3.59, .7, -3.24);

    // ---- boards leaning on the left wall, a spare door in film behind them
    const lean = (z0, z1, foot, h, t, mat, top = .012) => kit.hexa([[L1 + top, h, z1], [L1 + top + t, h, z1], [L1 + top + t, h, z0], [L1 + top, h, z0]], [[L1 + foot, 0, z1], [L1 + foot + t, 0, z1], [L1 + foot + t, 0, z0], [L1 + foot, 0, z0]], mat, GROUND);
    lean(-4.62, -3.98, .055, 1.95, .035, p(0xb3a693, { rough: .4 }), .005); for (const [a, b] of [[-4.63, -4.59], [-4.01, -3.97]]) lean(a, b, .058, 1.955, .04, p(0xdfe1e0, { rough: .25 }), .008); kit.place({ x: L1 + .09, z: -4.3, rz: .0256 }, () => { const pane = p(0x8f999b, { rough: .2 }); for (let i = 0; i < 4; i++) kit.box(0, .36 + i * .37, -.17, .003, .67 + i * .37, .17, pane, DECO); kit.box(.006, 1.6, .29, .0085, 1.72, .33, p(0xb0232b), DECO); }); // frosted panes and a strip of tape
    lean(-4.42, -3.84, .11, 1.05, .018, dark, .06); lean(-4.4, -3.9, .135, .82, .013, p(0x6b8f68), .09); lean(-4.32, -3.86, .155, .66, .016, p(0x8c918f, { rough: .3 }), .115); lean(-4.2, -3.94, .172, .5, .014, p(0xa9aeab, { rough: .3 }), .14);

    // ---- laminate: a film-wrapped roll, two opened packs and loose boards
    kit.place({ x: -2.87, z: -3.36, ry: 0 }, () => {
      const film = p(0x6f6156, { rough: .3 }), up = .118, teal = p(0x6f9c9c), blue = p(0x4a9fc6, { rough: .35 }); kit.cyl([-.03, up + .062, -.52], [-.03, up + .062, .5], .062, film, undefined, 20); kit.cyl([-.03, up + .062, .5], [-.03, up + .062, .502], .028, p(0x3a2f27), DECO, 14); // the roll lies on the packs, so that vehicles get past
      kit.box(-.1, 0, -.56, .1, .1, .62, teal); kit.box(-.096, .1, -.555, .096, .112, .615, planks); kit.box(.103, 0, -.6, .27, .06, .7, teal); kit.box(.105, .06, -.595, .268, .072, .695, planks); kit.box(-.098, .1125, -.55, .06, .114, -.25, blue, DECO); kit.box(-.07, .1142, -.5, .03, .1147, -.42, white, DECO);
      kit.block(.02, .112, .06, .075, .01, .95, planks, .03, .002, DECO); kit.block(.14, .118, .1, .15, .01, 1.1, planks, .1, .002, DECO); kit.block(.17, .13, -.12, .15, .01, .8, planks, -.12, .002, DECO); kit.block(.2, .142, .2, .09, .009, .62, planks, .24, .002, DECO);
      kit.blocker(-.1, 0, -.56, .27, .14, .62);
    });
    kit.cyl([-2.93, .055, -2.75], [-2.8, .055, -2.79], .055, p(0x776453, { rough: .25 }), undefined, 20); kit.cyl([-2.935, .055, -2.7485], [-2.93, .055, -2.75], .02, p(0x3a2f27), DECO, 12);

    // ---- loose radiator and the poles in the corner by the door
    const cream = p(0xe0ddd0, { rough: .4 }); kit.place({ x: -2.68, z: -2.8, ry: -Math.PI / 2 + .22, rx: -.1 }, () => {
      for (let i = 0; i < 4; i++) { const x = -.16 + i * .08; kit.block(x + .04, .03, .045, .075, .47, .014, cream, 0, .005, undefined, 2); kit.box(x + .03, .03, -.045, x + .05, .55, .04, cream); kit.block(x + .04, .545, 0, .076, .03, .1, cream, 0, .008, undefined, 2); for (const y of [.12, .24, .36, .47]) kit.box(x + .004, y, -.035, x + .076, y + .006, .035, cream, DECO); }
      kit.cyl([-.165, .52, 0], [.165, .52, 0], .02, cream, DECO, 14); kit.cyl([-.165, .06, 0], [.165, .06, 0], .02, cream, DECO, 14); kit.cyl([.165, .52, 0], [.2, .52, 0], .012, grey, DECO, 12); kit.cyl([.2, .5, 0], [.2, .58, 0], .02, white, DECO, 14);
    }); kit.blocker(-2.77, 0, -2.99, R, .56, -2.64);
    kit.cyl([-2.7, 0, -2.56], [-2.615, 1.38, -2.6], .016, grey, DECO, 12); kit.cyl([-2.66, .9, -2.578], [-2.615, 1.42, -2.601], .022, p(0xc9cccd, { rough: .3, metal: .2 }), DECO, 12); kit.cyl([-2.614, 1.4, -2.6], [-2.604, 1.56, -2.605], .025, black, DECO, 12); kit.cyl([-2.73, 0, -2.52], [-2.61, 1.25, -2.54], .013, p(0x9db4c4, PLASTIC), DECO, 12);
    kit.place({ x: -2.74, z: -2.47, rz: -.07 }, () => { kit.box(0, 0, -.045, .02, 1.32, .035, p(0xa88f70)); kit.box(.03, 0, -.04, .045, 1.15, .04, dark); }); kit.blocker(-2.75, 0, -2.64, R, 1.2, DOOR);

    // ---- drying rack over the packs: wires only
    { const w = (a, b, r = .0055) => kit.cyl(a, b, r, black, DECO, 8), x0 = -2.99, x1 = -2.62, z0 = -3.9, z1 = -3.26, t = .84;
      for (const x of [x0, x1]) { w([x, 0, z0 + .1], [x, 1.1, z0]); w([x, t, z0 + .04], [x, t - .03, z1]); w([x, t - .02, z1 - .2], [x, .02, z1 + .02]); } w([x0, 1.1, z0], [x1, 1.1, z0]); w([x0, t - .03, z1], [x1, t - .03, z1], .007); w([x0, t, z0 + .04], [x1, t, z0 + .04]); w([x0, .06, z1 + .015], [x1, .06, z1 + .015]); w([x0, .06, z0 + .09], [x1, .06, z0 + .09]);
      for (let i = 1; i < 8; i++) { const x = x0 + (x1 - x0) * i / 8; w([x, t, z0 + .04], [x, t - .03, z1], .003); } }

    // ---- the wall of goods. Everything behind its front is closed up to the roof
    /** A crumpled plastic bag. */
    const sack = (x, y, z, rx, ry, rz, m) => { const g = new THREE.IcosahedronGeometry(1, 3), q = g.attributes.position, a = kit.rnd() * 9; for (let i = 0; i < q.count; i++) { const X = q.getX(i), Y = q.getY(i), Z = q.getZ(i), k = 1 + .13 * Math.sin(X * 6 + a) * Math.sin(Y * 5 + a) + .1 * Math.sin(Z * 11 + X * 7 + a) + .06 * Math.sin(Y * 17 - Z * 9); q.setXYZ(i, X * k * rx * S, Math.max(Y, -.75) * k * ry * S, Z * k * rz * S); } g.computeVertexNormals(); g.translate(x * S, y * S, z * S); kit.add(g, m, DECO); };
    const box = (x, y, z, w, h, l, m, r = 0) => kit.block(x, y, z, w, h, l, m, r, .003, undefined, 1), brown = p(0x4a3f38);
    kit.box(-3.24, 0, FRONT - .5, -2.94, .6, FRONT - .02, brown); kit.hexa([[-3.22, .62, FRONT], [-3.05, .62, FRONT], [-3.05, .62, FRONT - .02], [-3.22, .62, FRONT - .02]], [[-3.22, 0, FRONT + .05], [-3.05, 0, FRONT + .05], [-3.05, 0, FRONT], [-3.22, 0, FRONT]], p(0x54483f), GROUND);
    kit.hexa([[-3.03, .6, FRONT + .02], [-2.68, .6, FRONT + .02], [-2.68, .6, FRONT], [-3.03, .6, FRONT]], [[-3.03, .1, FRONT + .1], [-2.68, .1, FRONT + .1], [-2.68, .1, FRONT + .08], [-3.03, .1, FRONT + .08]], p(0xcdc0a3), GROUND); kit.box(-3.0, 0, FRONT + .06, -2.71, .1, FRONT + .1, brown); kit.box(-2.92, .53, FRONT + .032, -2.79, .555, FRONT + .042, p(0x7a6f5a), DECO);
    box(-3.1, .6, FRONT - .24, .4, .02, .46, carton); // open carton with folders
    { const x0 = -3.27, x1 = -2.93, z0 = FRONT - .34, z1 = FRONT - .02, b = .62, h = .24; kit.box(x0, b, z0, x1, b + h, z0 + .01, carton); kit.box(x0, b, z1 - .01, x1, b + h, z1, carton); kit.box(x0, b, z0, x0 + .01, b + h, z1, carton); kit.box(x1 - .01, b, z0, x1, b + h, z1, carton); kit.box(x0 + .01, b, z0 + .01, x1 - .01, b + .16, z1 - .01, brown); const F = [0xe8e8e4, 0x3f6f8d, 0xd9d8d2, 0x5d7f62, 0xe8e8e4, 0xb9b3a4]; F.forEach((c, i) => kit.box(x0 + .03 + i * .046, b + .16, z0 + .05, x0 + .065 + i * .046, b + .25 + (i % 3) * .012, z1 - .04, p(c), DECO)); kit.place({ x: (x0 + x1) / 2, y: b + h, z: z1, rx: 1.1 }, () => kit.box(-.165, 0, 0, .165, .003, .12, carton, DECO)); }
    kit.place({ x: -3.1, y: .9, z: FRONT - .24, rz: .1, rx: -.14 }, () => { const shell = p(0xa89c89, { rough: .35 }), rib = p(0xb6aa97, { rough: .35 }); kit.block(0, 0, 0, .56, .46, .22, shell, 0, .035); for (let i = 0; i < 7; i++) kit.block(0, .04 + i * .057, .1, .5, .032, .03, rib, 0, .012, DECO, 2); kit.block(.285, .15, 0, .03, .16, .07, black, 0, .01, DECO, 2); });
    kit.place({ x: -3.2, y: 1.4, z: FRONT - .25, rz: .06, ry: .1 }, () => { box(0, 0, 0, .3, .13, .22, p(0xd8d8d4)); kit.box(-.151, .045, .06, .151, .075, .1115, p(0xb28a5c), DECO); }); const bag = p(0x34383e, { rough: .22 }); sack(-2.99, 1.49, FRONT - .18, .15, .12, .1, bag); sack(-2.92, 1.49, FRONT - .12, .08, .08, .07, bag);
    for (let i = 0; i < 4; i++) { const y = i * .272, d = (kit.rnd() - .5) * .014; box(-2.755 + d, y, FRONT - .19, .32, .268, .36, p(i % 2 ? 0xd9d9d5 : 0xcfd0cc)); kit.box(-2.9 + d, y + .2, FRONT - .009, -2.61 + d, y + .204, FRONT - .0085, p(0x9b9d9b), DECO); }
    box(-2.76, 1.088, FRONT - .19, .3, .14, .34, carton); box(-2.755, 1.228, FRONT - .2, .31, .13, .3, carton, .05); kit.box(-2.8, 1.273, FRONT - .05, -2.72, 1.293, FRONT - .04, p(0x574330), DECO); sack(-2.77, 1.418, FRONT - .2, .17, .075, .14, p(0x1d1f23, { rough: .25 })); sack(-2.88, 1.39, FRONT - .16, .07, .05, .08, p(0x6b6350));
    box(-3.12, 0, -5.8, .7, 1.0, .3, carton); box(-2.78, 0, -5.9, .34, 1.0, .3, p(0xcfd0cc)); box(-3.05, 0, -6.12, .85, 1.0, .45, carton);
    kit.blocker(L1, 0, END, R, 2.4, FRONT - .36); kit.blocker(-3.3, 0, FRONT - .4, R, 1.4, FRONT - .03); kit.blocker(L1, 0, -5.6, -3.27, 1.3, -5.0); kit.blocker(L1, 0, -5.9, -3.2, 1.6, -5.55); kit.blocker(L1, 0, -5.1, -3.42, .8, -4.65);

    kit.blocker(-2.78, 0, -3.9, R, .14, -2.8); kit.blocker(L0, 0, STEP, -3.78, .6, DOOR); kit.blocker(L0, 0, STEP, -3.84, 2.4, DOOR); // no slots between the goods and the walls

    // ---- cable on the floor, sockets by the door
    tube([[-2.86, .006, -2.72], [-3.0, .006, -2.62], [-2.95, .006, -2.5], [-3.12, .012, -2.47], [-3.28, .006, -2.56], [-3.45, .006, -2.5], [-3.56, .006, -2.43]], .005, p(0x2f6673, PLASTIC), 60); tube([[-2.78, .006, -2.62], [-2.9, .006, -2.55], [-3.2, .006, -2.49], [-3.4, .006, -2.44], [-3.5, .006, -2.415]], .005, p(0x2f6673, PLASTIC), 50);
    kit.block(-3.72, 1.02, DOOR - .006, .15, .08, .012, p(0xdcd6bf, PLASTIC), 0, .004, DECO);
  },
};
