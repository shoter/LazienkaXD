// The living room's big pieces: sofa with chaise, bed, low table, rug, television and its bench.
import * as THREE from 'three';
import { DECO } from '../../kit.js';
import { TINY } from '../attic/craft.js';
import { dice } from './common.js';
import { mergeVertices } from '../../../vendor/addons/BufferGeometryUtils.js';

const { PI } = Math;

/** kit.block with fewer corners, for the many small things. */
export const block = (kit, x, y, z, w, h, l, mat, r, rad, o, seg = 1) => kit.block(x, y, z, w, h, l, mat, r, rad, o, seg);

/** Upholstered block between two corners: edges rounded by r, faces bulging by puff [x, y, z]. */
export function padded(c, x0, y0, z0, x1, y1, z1, mat, { r = .035, puff = [.004, .012, .006], o } = {}) {
  const h = [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2], N = 8, q = Math.min(r, ...h.map(v => v * .98)), marks = v => [-v, -v + q * .3, -v + q, -v * .45, 0, v * .45, v - q, v - q * .3, v].sort((a, b) => a - b), M = h.map(marks);
  let g = new THREE.BoxGeometry(1, 1, 1, N, N, N); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g, 1e-4); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = [p.getX(i), p.getY(i), p.getZ(i)].map((v, k) => M[k][Math.round((v + .5) * N)]), b = a.map((v, k) => Math.max(-h[k] + q, Math.min(h[k] - q, v))), d = a.map((v, k) => v - b[k]), l = Math.hypot(...d) || 1, u = a.map((v, k) => v / h[k]), f = [1, 2, 0].map((j, k) => (1 - u[j] ** 4) * (1 - u[(k + 2) % 3] ** 4));
    p.setXYZ(i, ...b.map((v, k) => v + d[k] / l * q + (Math.abs(a[k]) >= h[k] - 1e-6 ? Math.sign(a[k]) * puff[k] * f[k] : 0)));
  }
  g.computeVertexNormals(); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); c.put(g, mat, o);
}

/** Charcoal corner sofa, 2.67 x 1.10 m, back to the slope; the chaise at the window end reaches to z -4.60. */
export function sofa({ kit, c, P }) {
  const cloth = kit.tiled(.05, .05, 1, kit.canvas(128, 128, (g, w) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, w); for (let i = 0; i < w; i += 4) for (let j = 0; j < w; j += 4) { const v = 165 + kit.rnd() * 90 | 0; g.fillStyle = `rgb(${v},${v},${v})`; (i + j) / 4 % 2 ? g.fillRect(i, j, 4, 3) : g.fillRect(i, j, 3, 4); } }, true), { color: 0x34343a });
  const X = [-7.8, -6.985, -6.28, -5.575], dark = P(0x121214, .95);
  kit.box(-8.0, .035, -5.96, -5.37, .1, -4.95, dark); kit.box(-7.78, .035, -5, -7, .1, -4.64, dark); kit.blocker(-8.0, 0, -5.97, -5.37, .2, -4.93); kit.blocker(-7.79, 0, -5, -6.99, .2, -4.61);
  padded(c, -8.0, .07, -5.99, -5.37, .6, -5.7, cloth, { r: .03 }); padded(c, -6.99, .07, -5.8, -5.56, .28, -4.915, cloth, { r: .02, puff: [0, 0, .006] }); padded(c, -7.8, .055, -5.8, -6.985, .28, -4.61, cloth, { r: .02, puff: [0, 0, .008] });
  for (const [a, b] of [[-8.02, -7.8], [-5.57, -5.35]]) { padded(c, a, .055, -5.95, b, .61, -4.93, cloth, { r: .055, puff: [.006, .01, .008] }); }
  padded(c, X[0], .27, -5.76, X[1], .452, -4.6, cloth, { r: .05, puff: [0, .012, .014] }); for (const i of [1, 2]) padded(c, X[i], .27, -5.76, X[i + 1], .452, -4.89, cloth, { r: .05, puff: [0, .014, .014] });
  for (let i = 0; i < 3; i++) { // low cushion, and above it the headrest that leans back
    padded(c, X[i] + .004, .44, -5.86, X[i + 1] - .004, .7, -5.6, cloth, { r: .06, puff: [0, .008, .02] });
    kit.place({ x: (X[i] + X[i + 1]) / 2, y: .66, z: -5.79, rx: -.12 }, () => padded(c, X[i] / 2 - X[i + 1] / 2 + .005, 0, -.09, X[i + 1] / 2 - X[i] / 2 - .005, .275, .085, cloth, { r: .055, puff: [0, .01, .016] }));
  }
  for (const [x, t] of [[-7.24, .12], [-6.52, -.1]]) kit.place({ x, y: .575, z: -5.47, ry: t, rx: .62 }, () => { c.cushion(.5, .34, .15, cloth, cloth, undefined, { n: 12, plump: .55 }); kit.blocker(-.2, -.062, -.13, .2, .062, .13); }); // the blocker fills it: a cushion is two sheets
  const tray = c.wood(0xd9b582, false, .5), arch = [], th = .009; for (let s = 0; s < 2; s++) { const w = .122 - (s ? th : 0), h = .632 - (s ? th : 0), r = .05 - (s ? th : 0), p = [[-w, .5]]; for (let i = 0; i <= 5; i++) { const a = PI - i * PI / 10; p.push([-w + r + r * Math.cos(a), h - r + r * Math.sin(a)]); } for (let i = 0; i <= 5; i++) { const a = PI / 2 - i * PI / 10; p.push([w - r + r * Math.cos(a), h - r + r * Math.sin(a)]); } p.push([w, .5]); arch.push(...s ? p.reverse() : p); }
  kit.place({ x: -7.91, z: -5.16 }, () => { for (let i = 0; i < 6; i++) kit.place({ z: (i - 2.5) * .066 }, () => c.extrude(arch.slice().reverse(), .064, tray)); });
}

/** Pine bed under the window, head at the low wall; the duvet hangs over its foot and side. */
export function bed({ kit, c, P }) {
  const pine = c.wood(0xe29a5c, false, .5), across = c.wood(0xe29a5c, true, .5), teal = P(0x1f5355, .95);
  kit.place({ x: -9.1, z: -6.38 }, () => { // from here on: x 0..1.05 away from the window wall, z 0..2.66 towards the foot
    for (const x of [0, .98]) { block(kit, x + .035, 0, 2.625, .07, .5, .07, pine, 0, .012); block(kit, x + .035, 0, .035, .07, .5, .07, pine, 0, .012); }
    for (const x of [.018, .997]) kit.box(x, .27, .06, x + .035, .39, 2.6, pine); kit.box(.06, .27, 2.6, .99, .42, 2.635, across); kit.box(.06, .27, .02, .99, .39, .05, across);
    kit.box(.05, .33, .05, 1, .37, 2.6, P(0x8a5a34, .8)); padded(c, .03, .365, .05, 1.02, .5, 2.59, teal, { r: .03, puff: [0, .004, 0] });
    kit.box(.2, .3, .022, .86, .96, .045, c.wood(0xcfa583, true, .6)); for (const [a, b, d, e] of [[.2, .945, .86, .96], [.2, .3, .212, .945], [.848, .3, .86, .945]]) kit.box(a, b, .018, d, e, .049, P(0xa87450), DECO);
    kit.place({ x: .53, y: .555, z: .38, ry: .08 }, () => { c.cushion(.72, .46, .15, linen(kit, 'pillow'), P(0xcfc5bb, .95), undefined, { plump: .55, n: 14 }); kit.blocker(-.32, -.06, -.19, .32, .062, .19); });
    // Duvet: a creased cloth laid over the mattress; what is longer than the bed bends over the edge, so its corner hangs lowest
    const W = 1.085, L = 2.7, top = .555, r = .05, bend = d => d <= 0 ? [0, 0] : d < r * PI / 2 ? [r * Math.sin(d / r), r * (1 - Math.cos(d / r))] : [r, r + d - r * PI / 2], ridge = (x, z) => 1 - Math.abs(Math.sin(x));
    const crease = (x, z) => { const u = x + .05 * Math.sin(z * 9 + 1) + .025 * Math.sin(z * 23), v = z + .06 * Math.sin(x * 8) + .03 * Math.sin(x * 19 + 2); return .02 * ridge(u * 9 + v * 6) ** 2 + .017 * ridge(v * 11 - u * 6 + 1) ** 2 + .01 * ridge(u * 21 - v * 13 + 2) ** 2 + .006 * ridge(v * 25 + u * 11) ** 2 + .012 * Math.sin(u * 5 + v * 4); };
    c.sheet(44, 88, (u, v) => {
      const z0 = .98 - .3 * u + .05 * Math.sin(u * 9), t = z0 + (1 - v) * (L + .2 - z0), side = .1 + .05 * Math.sin(t * 6.1) + .14 * Math.max(0, t - 1.7), s = -.03 + u * (W + .03 + side), k = crease(s, t);
      const a = Math.max(0, s - W + r), b = Math.max(0, t - L + r), d = Math.hypot(a, b) || 1e-9, [out, fall] = bend(d), hang = Math.min(1, fall / .1), fan = out + fall * (.06 + .5 * a * b / (d * d)) + hang * (.016 * Math.sin(t * 19 + s * 21) + k); // round the corner the cloth fans out
      return [Math.min(s, W - r) + a / d * fan, top - fall + k * (1 - hang), Math.min(t, L - r) + b / d * fan];
    }, linen(kit, 'duvet'));
    for (const [x, z, w, h, l, t] of [[.32, .34, .42, .2, .5, 0xa07850], [.76, .3, .3, .16, .44, 0x6b3a30]]) block(kit, x, 0, z, w, h, l, P(t, .9), .06, .004);
  });
}
/** Cotton: pale mint, with the white side and its black umbels showing towards the head. */
function linen(kit, kind) {
  const W = kind === 'duvet' ? 1024 : 384, H = kind === 'duvet' ? 1024 : 256, scale = 520, rnd = () => kit.rnd();
  const umbel = (g, x, y, a, s) => { const k = scale * s; g.strokeStyle = g.fillStyle = '#23252b'; g.lineWidth = Math.max(1, .0055 * scale); g.beginPath(); g.moveTo(x, y); const ex = x + Math.cos(a) * k, ey = y + Math.sin(a) * k; g.quadraticCurveTo(x + Math.cos(a + .3) * k * .5, y + Math.sin(a + .3) * k * .5, ex, ey); g.stroke(); g.lineWidth = Math.max(.8, .003 * scale); for (let i = -4; i <= 4; i++) { const b = a + i * .3, l = k * (.42 - Math.abs(i) * .035), px = ex + Math.cos(b) * l, py = ey + Math.sin(b) * l; g.beginPath(); g.moveTo(ex, ey); g.lineTo(px, py); g.stroke(); for (let q = 0; q < 4; q++) { g.beginPath(); g.arc(px + (rnd() - .5) * k * .12, py + (rnd() - .5) * k * .12, .006 * scale, 0, 7); g.fill(); } } };
  const map = kit.canvas(W, H, (g) => {
    if (kind === 'pillow') { g.fillStyle = '#cdc0b8'; g.fillRect(0, 0, W, H); g.globalAlpha = .6; for (let i = 0; i < 9; i++) umbel(g, rnd() * W, rnd() * H, rnd() * 6.3, .07); return; }
    // u runs across the bed, v from its foot up to the head end
    const at = (x, z) => [x / 1.2 * W, (z - .8) / 2 * H]; g.fillStyle = '#c0c4ba'; g.fillRect(0, 0, W, H); g.fillStyle = '#cbc7c4'; g.beginPath(); for (const [x, z] of [[-.2, .3], [1.6, .3], [1.6, 1.62], [1.15, 1.5], [.8, 1.55], [.45, 1.28], [.1, 1.42], [-.2, 1.36]]) g.lineTo(...at(x, z)); g.fill();
    for (let i = 0; i < 80; i++) { const x = rnd() * 1.35 - .1, z = .75 + rnd() * .7 + (x > .7 ? .1 : 0); umbel(g, ...at(x, z), -2.4 + rnd() * 3.4, .12 + rnd() * .1); }
    g.lineCap = 'round'; g.filter = 'blur(5px)'; for (let i = 0; i < 90; i++) { // soft creases, a dark side and a light side, mostly across the bed
      const x = rnd() * W, y = rnd() * H, a = (rnd() - .5) * 1.6, l = 90 + rnd() * 230, w = 7 + rnd() * 12, ex = x + Math.cos(a) * l, ey = y + Math.sin(a) * l, q = rnd() * 70 - 35; for (const [o, t] of [[0, `rgba(62,72,62,${.1 + rnd() * .16})`], [w, `rgba(255,255,246,${.1 + rnd() * .16})`]]) { g.strokeStyle = t; g.lineWidth = w; g.beginPath(); g.moveTo(x, y + o); g.quadraticCurveTo((x + ex) / 2 + q, (y + ey) / 2 + q + o, ex, ey + o); g.stroke(); } }
    g.filter = 'blur(1.5px)'; const dry = dice(53); for (let i = 0; i < 420; i++) { // and narrow ones, side by side in the same direction, as in cotton that was slept in
      const x = dry() * W, y = dry() * H, a = .55 * Math.sin(x / 170 + y / 310) + .6 * Math.sin(y / 230 + 1) + (dry() - .5) * .5, l = 50 + dry() * 170, q = dry() * 24 - 12, ex = x + Math.cos(a) * l, ey = y + Math.sin(a) * l; for (const [o, t] of [[0, `rgba(70,78,70,${.1 + dry() * .2})`], [5, `rgba(255,255,250,${.12 + dry() * .25})`]]) { g.strokeStyle = t; g.lineWidth = 3 + dry() * 3; g.beginPath(); g.moveTo(x, y + o); g.quadraticCurveTo((x + ex) / 2 + q, (y + ey) / 2 + q + o, ex, ey + o); g.stroke(); } }
  }, true);
  return kit.std(0xffffff, .95, { map, side: THREE.DoubleSide, ...kind === 'duvet' && { bumpMap: map, bumpScale: 1.6 } });
}

/** Low oak-look table and the grey cube rug it stands on. */
export function table({ kit, c }) {
  const oak = kit.tiled(1.3, .75, .5, kit.canvas(512, 512, (g, w) => { for (let i = 0, y = 0; y < w; i++) { const h = 40 + kit.rnd() * 60, v = kit.rnd() * 16 - 8; g.fillStyle = `rgb(${[205, 173, 143].map(q => q + v | 0)})`; g.fillRect(0, y, w, h); y += h; } for (let i = 0; i < 700; i++) { g.fillStyle = kit.rnd() < .5 ? 'rgba(130,90,50,.09)' : 'rgba(255,240,215,.1)'; g.fillRect(kit.rnd() * w - 100, kit.rnd() * w, 60 + kit.rnd() * 300, 1 + kit.rnd() * 1.5); } }, true));
  const [x0, z0, x1, z1] = [-6.98, -4.62, -5.78, -3.88], l = .065; block(kit, (x0 + x1) / 2, .4, (z0 + z1) / 2, x1 - x0, .05, z1 - z0, oak, 0, .002, undefined, 1);
  for (const x of [x0, x1 - l]) for (const z of [z0, z1 - l]) kit.box(x + .001, 0, z + .001, x + l - .001, .4, z + l - .001, kit.paint(0xc6a486, { rough: .6 }));
  const [a, b, d, e] = [-7.05, -4.95, -5.28, -3.65], pile = kit.std(0xffffff, .98, { map: kit.canvas(1024, 752, (g, W, H) => {
    const s = W / 1.77, w = .26 * s, r = w / Math.sqrt(3), tones = ['#131316', '#1d1d21', '#333337', '#4c4c4e', '#6f6d6c', '#979390'], pick = (lo, hi) => tones[Math.min(5, lo + Math.floor(kit.rnd() * (hi - lo + 1)))];
    const face = (x, y, p, t) => { g.fillStyle = t; g.beginPath(); for (const [u, v] of p) g.lineTo(x + u, y + v); g.closePath(); g.fill(); };
    g.fillStyle = '#28282b'; g.fillRect(0, 0, W, H); for (let i = -1; i < W / (r * 1.5) + 1; i++) for (let j = -1; j < H / w + 1; j++) { // the cubes stand on the long side's axis
      const x = i * r * 1.5, y = (j + (i % 2 ? .5 : 0)) * w, h = w / 2; face(x, y, [[0, 0], [r / 2, -h], [r * 1.5, -h], [r, 0]], pick(0, 3)); face(x, y, [[0, 0], [r, 0], [r * 1.5, h], [r / 2, h]], pick(1, 5)); face(x, y, [[0, 0], [r / 2, h], [0, w], [-r / 2, h]], pick(2, 5)); }
    kit.speckle(g, W, H, 22000, .06); g.strokeStyle = '#2b2c30'; g.lineWidth = .06 * s; g.strokeRect(0, 0, W, H);
  }) });
  c.sheet(1, 1, (u, v) => [a + (d - a) * u, .009, e + (b - e) * v], pile, { cast: false, solid: false }); kit.box(a, 0, b, d, .0085, e, kit.paint(0x2b2c30, { rough: .98 }), { cast: false });
}

/** White bench 1.79 x 0.56 m along the door wall with a television 1.70 m wide on it; heights and the place of the set measured in the video. */
export function television({ kit, c, P }) {
  const white = P(0xe4e4e4, .4), birch = P(0xdccdb0, .6), black = P(0x0d0d0f, .35), dull = P(0x17171a, .8), X = [-7.72, -7.14, -6.51, -5.93], zf = -2.97, zb = -2.415, H = .575, zi = zf + .035;
  kit.box(X[0], H - .02, zf + .01, X[3], H, zb, white); kit.box(X[0], .035, zi, X[3], .06, zb, white); kit.box(X[1], 0, zi + .04, X[2], .035, zb, white); kit.box(X[0], .06, zb - .02, X[3], H - .02, zb, P(0xb9b7b2, .8));
  for (const x of [X[0], X[3] - .018]) kit.box(x, 0, zi, x + .018, H - .02, zb, birch); for (const x of [X[1] - .02, X[2]]) kit.box(x, 0, zi, x + .02, H - .02, zb, white);
  for (const [a, b] of [[X[0], X[1] - .002], [X[2] + .002, X[3]]]) { kit.box(a, .03, zf, b, .5, zf + .024, white); kit.box(a + .02, .06, zi, b - .02, .49, zb - .02, birch); }
  kit.box(X[1], .29, zi + .06, X[2], .306, zb - .02, white); kit.box(X[1], .5, zi, X[2], H - .02, zi + .016, white); for (let i = 0; i < 5; i++) block(kit, X[1] + .08 + i * .117, .518, zi - .001, .05, .014, .003, dull, 0, .001, DECO, 1);
  block(kit, -6.98, .306, -2.62, .24, .11, .2, dull, .2, .03); block(kit, -6.66, .306, -2.6, .22, .06, .2, P(0x6d7178, .7), -.08, .006); block(kit, -6.8, .06, -2.58, .4, .07, .24, P(0x8d9298, .6), .04, .006); // plain devices at the back of the shelves
  // Set: a sheet of glass, thicker housing low down behind it, foot plate
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x050506, roughness: .08, specularIntensity: .6 }), z = -2.795, a = -7.63, b = -5.93; kit.box(a, .64, z - .022, b, 1.58, z - .016, glass, DECO); kit.box(a - .003, .63, z - .02, b + .003, 1.585, z + .01, black); kit.box(a + .3, .68, z + .01, b - .3, 1.15, z + .05, dull); block(kit, -6.78, H, -2.76, .5, .01, .22, black, 0, .004); block(kit, -6.78, H, z + .025, .34, .14, .045, black);
  for (let i = 0; i < 4; i++) kit.box(b - .306, .75 + i * .08, z + .018, b - .298, .79 + i * .08, z + .042, P([0xb98a3a, 0x3a3a40][i % 2], .5), DECO);
  block(kit, -6.9, H, -2.875, .46, .04, .115, dull, 0, .006); block(kit, -7.5, H, -2.53, .24, .3, .18, P(0x4c514d, .8), 0, .01);
  const cord = P(0x141416, .7); for (const [k, q] of [[0, .3], [.05, .16], [.1, .22]]) c.tube([[b - .12 - k, .8 - k, z + .04], [b - .02 + k * .4, .68, -2.55], [b + .04 + k * .3, .4 + q * .3, -2.47], [b + .05 + k * .5, .02, -2.46 - k]], .003, cord);
  block(kit, -5.8, 0, -2.5, .05, .035, .15, P(0xd9d9d6, .5), .1, .008); block(kit, -6.08, H, -2.88, .15, .014, .04, dull, .35, .006, DECO); block(kit, -7.5, H, -2.89, .11, .014, .04, dull, -.3, .006, DECO); c.torus(-7.58, H + .007, -2.9, .035, .005, cord, TINY, { rx: PI / 2 });
}
