// The orange room along the window wall: corner desk with what belongs on it, chair, treadmill, radiator, air conditioner; and the lamp.
import { DECO, SHELL } from '../../kit.js';
import { crate, cushion, orb, panel, plate, tube } from './orange-parts.js';

const W = 1.85, DIAG = -40 * Math.PI / 180;

export function desk(kit, f) {
  const top = .73, white = f.dull(0xefeeea), grey = f.steel;
  plate(kit, [[.343, -6.365], [.343, -5.8], [.768, -5.8], [.9, -5.69], [1.1, -5.475], [1.198, -5.337], [1.198, -4.865], [1.743, -4.865], [1.743, -6.365]], .7, top, white);
  // Sled legs: a foot on the floor, a bent post, a bar under the top
  for (const [z, x0, x1] of [[-4.95, 1.24, 1.7], [-6.0, 1.3, 1.7]]) { kit.box(x0, 0, z - .025, x1, .028, z + .025, grey); tube(kit, [[x1 - .1, .02, z], [x1 - .15, .2, z], [x1 - .15, .5, z], [x1 - .22, .69, z]], .026, grey, undefined, 12); kit.box(x0 + .03, .675, z - .02, x1, .7, z + .02, grey, DECO); }
  kit.box(1.5, .6, -5.98, 1.54, .66, -4.97, grey, DECO);
  // Drawers under the left end
  kit.box(.36, .025, -6.3, .76, .62, -5.86, f.white); kit.blocker(.36, 0, -6.3, .76, .1, -5.86); kit.box(.366, 0, -6.29, .754, .025, -5.88, f.dark, DECO);
  for (let i = 0; i < 4; i++) { const y = .035 + i * .146; kit.box(.363, y, -5.86, .757, y + .138, -5.845, f.white, DECO); kit.box(.51, y + .085, -5.845, .61, y + .095, -5.832, grey, DECO); }
  // Monitor across the corner
  kit.place({ x: 1.325, z: -5.99, ry: DIAG }, () => {
    crate(kit, 0, top, -.02, .24, .012, .17, f.black, 0, .004); kit.box(-.025, top + .01, -.05, .025, .9, -.03, f.black, DECO); crate(kit, 0, .83, 0, .55, .35, .035, f.black, 0, .006); panel(kit, 0, 1.007, .0183, .525, .315, 0, screen(kit));
  });
  kit.place({ x: 1.1, z: -5.785, ry: DIAG }, () => { crate(kit, 0, top, 0, .44, .02, .15, f.black, 0, .006, undefined, 1); for (let r = 0; r < 5; r++) for (let c = 0; c < 15; c++) if (r || c < 4 || c > 9) kit.box(-.21 + c * .028, top + .02, .058 - r * .026 - .022, -.186 + c * .028, top + .024, .058 - r * .026, f.dark, DECO); kit.box(-.094, top + .02, .036, .068, top + .0245, .058, f.dark, DECO); });
  const mouse = (x, z) => { cushion(kit, x, top + .003, z, .065, .036, .11, f.gloss, { p: 3, n: 10, low: .2 }); }; crate(kit, 1.335, top, -5.53, .2, .004, .22, f.rubber, DIAG, .002, DECO, 1); mouse(1.335, -5.53);
  // Laptop, open towards the chair
  kit.place({ x: 1.45, z: -5.2, ry: -Math.PI / 2 }, () => {
    crate(kit, 0, top, 0, .33, .018, .23, f.black, 0, .004, undefined, 1); kit.box(-.05, top + .018, .035, .05, top + .0188, .1, f.dull(0x33353a), DECO); for (let r = 0; r < 5; r++) for (let c = 0; c < 13; c++) kit.box(-.148 + c * .023, top + .018, -.085 + r * .021, -.129 + c * .023, top + .0195, -.068 + r * .021, f.dark, DECO);
    kit.place({ y: top + .016, z: -.112, rx: -.3 }, () => { kit.box(-.165, 0, -.008, .165, .22, 0, f.black, DECO); kit.box(-.155, .012, 0, .155, .21, .001, f.glow(0x1d2740), DECO); }); kit.blocker(-.165, top, -.19, .165, top + .2, -.11);
  });
  // Lamp with a jointed arm
  { const x = 1.655, z = -5.62; kit.cyl([x, top, z], [x, top + .02, z], .075, f.black, undefined, 24); tube(kit, [[x, top + .02, z], [x + .03, top + .22, z - .05], [x - .05, top + .41, z + .02]], .008, f.black, DECO, 8); kit.cyl([x - .045, top + .41, z + .02], [x - .115, top + .33, z + .05], .03, f.black, DECO, 20, .078); orb(kit, x - .044, top + .412, z + .02, .034, .034, .034, f.black, DECO); kit.cyl([x - .115, top + .331, z + .05], [x - .116, top + .3295, z + .0505], .07, f.dull(0xd8d5cc), DECO, 20); kit.blocker(x - .02, top, z - .06, x + .04, top + .41, z + .03); }
  // Computer on the floor, lit from inside
  { const x0 = 1.4, x1 = 1.62, z0 = -6.05, z1 = -5.6; kit.box(x0, .02, z0, x1, .48, z1, f.black); kit.blocker(x0, 0, z0, x1, .1, z1); kit.box(x0 - .003, .05, z0 + .03, x0, .45, z1 - .03, f.gloss, DECO); const g = f.glow; kit.box(x0 - .005, .3, z0 + .08, x0 - .003, .312, z1 - .12, g(0xa34dff), DECO); kit.box(x0 - .005, .12, z1 - .1, x0 - .003, .4, z1 - .088, g(0xd24be8), DECO); for (const y of [.13, .26, .39]) kit.place({ x: (x0 + x1) / 2, y: y - .005, z: z1 + .001, rx: Math.PI / 2 }, () => kit.hoop(0, 0, 0, .05, .004, g(0x7a4dff), DECO, 28, 5)); }
}
/** Plain blue wallpaper: soft hills of colour, nothing to read. */
function screen(kit) {
  const map = kit.canvas(256, 154, (g, w, h) => { const s = g.createLinearGradient(0, 0, w, h); s.addColorStop(0, '#1c2f86'); s.addColorStop(.5, '#3457c9'); s.addColorStop(1, '#27327e'); g.fillStyle = s; g.fillRect(0, 0, w, h); for (const [y, a] of [[.62, .2], [.78, .3]]) { g.fillStyle = `rgba(12,16,60,${a})`; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 8) g.lineTo(x, h * (y + .07 * Math.sin(x / 34 + y * 20))); g.lineTo(w, h); g.fill(); } });
  const m = kit.std(0x000000, .3, { emissive: 0xffffff, emissiveMap: map, emissiveIntensity: .9 }); return m;
}

export function chair(kit, f) {
  const x = .7, z = -5.12, grey = f.dull(0x6f7276);
  plate(kit, [[.3, -5.6], [.3, -4.82], [1.1, -4.82], [1.1, -5.6]], .001, .004, f.clear, SHELL); // clear mat
  kit.place({ x, z, ry: .1 }, () => { // front of the chair looks along +z here
    for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 + .3, c = Math.cos(a), s = Math.sin(a); kit.cyl([c * .03, .115, s * .03], [c * .27, .078, s * .27], .022, grey, undefined, 8, .015); kit.cyl([c * .28 - s * .022, .03, s * .28 + c * .022], [c * .28 + s * .022, .03, s * .28 - c * .022], .03, f.black, undefined, 14); }
    kit.cyl([0, .08, 0], [0, .25, 0], .03, grey, undefined, 14); kit.cyl([0, .24, 0], [0, .42, 0], .02, f.black, undefined, 12); crate(kit, 0, .4, 0, .22, .03, .24, f.black, 0, .01, DECO, 1);
    cushion(kit, 0, .425, .02, .5, .085, .48, f.rubber, { p: 5, low: .5 });
    kit.box(-.03, .42, -.27, .03, .62, -.25, f.black, DECO);
    for (let i = 0; i < 6; i++) { const y = .56 + i * .08, b = u => -.262 + .045 * u * u - .01 * i; for (let k = 0; k < 6; k++) { const u = k / 3 - 1, v = u + 1 / 3; kit.quad([u * .22, y, b(u)], [v * .22, y, b(v)], [v * .22, y + .08, b(v) - .01], [u * .22, y + .08, b(u) - .01], f.rubber, DECO); kit.quad([v * .22, y, b(v) - .004], [u * .22, y, b(u) - .004], [u * .22, y + .08, b(u) - .014], [v * .22, y + .08, b(v) - .014], f.rubber, DECO); } }
    tube(kit, [[-.225, .56, -.22], [-.225, 1.035, -.28], [0, 1.045, -.325], [.225, 1.035, -.28], [.225, .56, -.22], [0, .555, -.265], [-.225, .56, -.22]], .013, f.black, DECO, 8); kit.blocker(-.2, .52, -.32, .2, 1.05, -.24);
    for (const s of [-1, 1]) { tube(kit, [[s * .2, .43, -.02], [s * .275, .46, -.02], [s * .275, .64, -.02]], .012, f.black, DECO, 8); crate(kit, s * .275, .64, 0, .06, .025, .24, f.black, 0, .01, undefined, 2); }
  });
}

export function treadmill(kit, f) {
  const x0 = .24, x1 = 1.56, z0 = -4.505, z1 = -3.925, zc = (z0 + z1) / 2, teal = f.dull(0x35a3b5), yellow = f.dull(0xe3c91f), m0 = .06, m1 = 1.62, a = -4.65, b = -3.52, j = -4.15;
  kit.box(m0, 0, a, m1, .012, j - .004, f.rubber); kit.box(m0, 0, j - .004, m1, .012, b, f.rubber); // two mats, their teeth meeting in a pale line
  for (let i = 0, x = m0 + .01; x < m1 - .03; i++, x += .036) kit.box(x, .012, j - (i % 2 ? .02 : -.002), x + .034, .0128, j + (i % 2 ? .002 : .02), f.soft(0xd9d6cc), DECO);
  kit.box(x0, .032, z0, x1, .1, z1, f.black); kit.blocker(x0, 0, z0, x1, .1, z1); kit.box(x0 + .03, .1, z0 + .07, x1 - .22, .122, z1 - .07, f.rubber); for (const [p, q] of [[z0, z0 + .065], [z1 - .065, z1]]) kit.box(x0, .1, p, x1 - .2, .128, q, f.black);
  kit.cyl([x0 + .02, .085, z0 + .06], [x0 + .02, .085, z1 - .06], .036, f.dark, DECO, 16); kit.ramp(x1 - .24, x1, [[z0, .1], [z1, .1], [z1 - .02, .165], [z0 + .02, .165]], f.black);
  for (const z of [z0 + .06, z1 - .066]) kit.box(x0 + .03, .128, z, x1 - .24, .1288, z + .006, teal, DECO);
  for (const s of [x0 + .13, x1 - .52]) for (let i = 0; i < 7; i++) kit.box(s + i * .034, .122, zc - .035, s + .008 + i * .034 + i * .0018, .1228, zc + .035, teal, DECO);
  for (const z of [z0 - .004, z1 - .076]) { kit.box(x0 - .012, .025, z, x0 + .055, .134, z + .08, yellow, DECO); }
  // Two posts and the bar across, rounded at the corners
  const y = .95, k = .07, p0 = zc - .325, p1 = zc + .325; tube(kit, [[1.41, .06, p0], [1.5, y - k, p0], [1.505, y - .02, p0 + .02], [1.51, y, p0 + k], [1.51, y, p1 - k], [1.505, y - .02, p1 - .02], [1.5, y - k, p1], [1.41, .06, p1]], .018, f.rubber, undefined, 12);
  for (const z of [p0, p1]) { crate(kit, 1.41, .02, z, .14, .13, .05, f.black, 0, .015, undefined, 2); kit.box(1.33, 0, z - .025, 1.62, .03, z + .025, f.black); }
  kit.place({ x: 1.5, y: .955, z: zc, rz: .5 }, () => { crate(kit, 0, 0, 0, .1, .02, .24, f.black, 0, .008, undefined, 2); kit.box(-.04, .02, -.1, .04, .021, .1, f.gloss, DECO); });
}

/** Aluminium radiator, 15 sections with open tops, below the sill. */
export function heater(kit, f) {
  const z0 = -4.99, z1 = -3.45, n = 15, w = (z1 - z0) / n, m = f.dull(0xf0eee7), shade = f.dull(0xb5b0a3), y0 = .12, y1 = .7, a = W - .11;
  kit.box(W - .09, y0 + .02, z0 + .01, W - .035, y1 - .05, z1 - .01, shade, DECO);
  for (let i = 0; i < n; i++) { const z = z0 + i * w; crate(kit, a + .008, y0, z + w / 2, .016, y1 - y0 - .035, w - .006, m, 0, .006, DECO, 1); kit.box(a + .01, y1 - .02, z + .004, W - .03, y1, z + w - .004, m, DECO); kit.box(a + .02, y1 - .05, z + w / 2 - .004, W - .04, y1 - .02, z + w / 2 + .004, m, DECO); }
  for (const y of [y0 + .03, y1 - .07]) kit.cyl([W - .06, y, z0 - .03], [W - .06, y, z1 + .02], .018, m, DECO, 10); kit.blocker(a, y0, z0, W, y1, z1);
  kit.cyl([W - .06, y1 - .07, z1], [W - .06, y1 - .07, z1 + .07], .022, f.white, DECO, 14);
}
export function cooler(kit, f) {
  const z = -4.75, x = 1.745; crate(kit, x, 1.82, z, .21, .28, .7, f.white, 0, .03, undefined, 4); kit.box(x - .1062, 1.875, z - .345, x - .104, 1.878, z + .345, f.dull(0x9da0a2), DECO); crate(kit, x - .035, 1.812, z, .13, .02, .62, f.dull(0xb9bec1), 0, .006, DECO, 1); kit.box(x - .107, 1.9, z + .26, x - .104, 1.904, z + .29, f.dull(0x9fb7a0), DECO);
}
/** Bent satin bar with four small frosted spots. The light itself is the room's lamp. */
export function spots(kit, f, x, z, top) {
  const bar = t => [x + t * .42, top - .075 - .02 * Math.cos(t * 3), z + .09 * Math.sin(t * 2.6)], o = { solid: false, cast: false }; kit.cyl([x, top - .025, z], [x, top, z], .06, f.steel, o, 24); kit.cyl([x, top - .09, z], [x, top - .02, z], .01, f.steel, o, 10);
  tube(kit, Array.from({ length: 13 }, (_, i) => bar(i / 6 - 1)), .009, f.steel, o, 8);
  [-.95, -.35, .35, .95].forEach((t, i) => { const [a, b, c] = bar(t), dx = [-.04, .02, -.02, .04][i], dz = [.03, -.045, .045, -.03][i]; kit.cyl([a, b, c], [a + dx * .5, b - .04, c + dz * .5], .014, f.steel, o, 12, .02); kit.cyl([a + dx * .5, b - .04, c + dz * .5], [a + dx, b - .1, c + dz], .024, f.glow(0xfffaf0), o, 18, .038); });
}
