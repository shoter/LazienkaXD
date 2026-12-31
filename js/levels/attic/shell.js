// The empty attic room: floor, walls, roof slope, window side, doorway, hall and light strips. Metres.
import * as THREE from 'three';
import { S, DECO, SHELL } from '../../kit.js';
import { RoomLight } from './light.js';

/** Where the inner faces are. x: sofa side to window side; z: door side to the low wall under the roof. */
export const ROOM = {
  window: 1.85, door: -2.25, knee: 2.25, kneeH: 1.05, sofa: -.75, corner: .47, step: -1.64, stepZ: 1.28, niche: -1.84, top: 2.48, crease: .63,
  frame: 2.05, recess: [-1.64, .11], recessTop: 2.27, parapet: [-.775, .8], sill: .828, doorway: [-2.13, -1.33], doorH: 2.03, hall: -.89, hallLeft: -.95, hallTop: 2.45,
};
const R = ROOM, SLOPE = (R.top - R.kneeH) / (R.knee - R.crease);
/** Height of the ceiling: flat, then falling to the low wall. */
export const roofAt = z => Math.min(R.top, R.kneeH + (R.knee - z) * SLOPE);

const STRIP = .0963, STRIPS = 16, RUN = 2.6; // floor strips: width, how many the texture holds, texture length

/** Light first: furniture adds its own strips and shadows before finishShell() works out what the walls look like. */
export function roomLight() {
  const light = new RoomLight([{ x: 2.07, y: [.09, 2.17], z: [-1.52, -.9] }, { x: 2.07, y: [.965, 2.15], z: [-.65, -.025] }], [
    [-7, -1, R.hallLeft, -.9, 3, .47], [-.9, -1, R.doorway[1], R.sofa, 3, R.corner], [-.9, -1, -3, R.sofa, 3, R.doorway[0]], [-.9, R.doorH, -3, R.sofa, 3, 0], [-3, -1, .4, R.step, 3, R.stepZ],
  ]);
  const c = [[-.67, 1.035, 2.235], [-1.825, 1.035, 2.235], [-1.825, 1.885, 1.28], [-1.625, 1.885, 1.28], [-1.625, 2.45, .63], [-1.625, 2.462, .485], [-.735, 2.462, .485], [-.735, 2.474, -2.238], [1.838, 2.474, -2.238], [1.838, 2.44, .6], [1.835, 1.17, 2.02]];
  light.led(c);
  light.led([[-.2, .03, 2.235], [-1.825, .03, 2.235], [-1.825, .04, 2.03], [-1.54, .035, 2.03], [-1.54, .035, 1.29], [-1.615, .066, .95], [-1.615, .066, .495], [-1.2, .066, .495]], { power: .8 });
  light.led([[-.86, .012, .79], [-.75, .012, .75], [-.67, .012, .69], [-.57, .012, .66]], { power: .8 });
  return light;
}

/**
 * Collision and everything that is made of plain solid pieces. Call before the furniture.
 * hall: false leaves the doorway open for a level that continues behind it. day: brightness of the view, 1 = daylight.
 */
export function buildShell(kit, scene, { hall = true, day = 1, holes = [] } = {}) {
  const M = {
    pvc: kit.std(0xd3d7d4, .4), seal: kit.std(0x2a2c2c, .8), groove: kit.std(0x6f7472, .8), plaster: kit.std(0xd9d6cc, .95), outer: kit.std(0xe3dfc0, .95), sill: kit.std(0xb9b6aa, .6), enamel: kit.std(0xd2d2c8, .4), dark: kit.std(0x34322f, .9),
    metal: kit.std(0xa3a3a0, .35, { metalness: .75 }), skirt: kit.std(0xb3b0a8, .7), plastic: kit.std(0xd6d4cb, .45), hole: kit.std(0x3a3835, .8), frost: kit.std(0xc3d0c8, .6, { transparent: true, opacity: .82 }), wood: oak(kit, '#978a79'), casing: oak(kit, '#bbb0a0'), card: kit.cardboard(), vent: kit.std(0x8b8482, .5),
  };
  M.card.color.set(0xb4c0d2);
  // Solid building around the room. The floor is height 0 everywhere already.
  const wall = (x0, z0, x1, z1, y = 3) => kit.blocker(x0, 0, z0, x1, y, z1, 'ground');
  wall(-2.1, -2.3, R.niche, 2.3); wall(R.niche, -2.3, R.step, R.stepZ); wall(R.step, -2.3, -.9, R.corner); wall(-.9, -2.3, R.sofa, R.doorway[0]); wall(-.9, R.doorway[1], R.sofa, R.corner);
  wall(R.window, -2.3, 2.1, R.recess[0]); wall(R.window, R.recess[1], 2.1, 2.3); wall(R.window, R.parapet[0], 2.1, R.recess[1], R.parapet[1]);
  kit.blocker(-.9, R.doorH, R.doorway[0], R.sofa, 3, R.doorway[1], 'slab'); kit.blocker(R.window, R.recessTop, R.recess[0], 2.1, 3, R.recess[1], 'slab');

  windows(kit, M); radiator(kit, M); door(kit, M, hall);
  // Skirting. Collision is not worth it at 1.5 cm deep.
  const sk = (x0, z0, x1, z1) => kit.box(x0, 0, z0, x1, .06, z1, M.skirt, { solid: false, cast: false }), t = .015, X = R.window, Z = R.knee;
  sk(R.sofa, R.doorway[1] + .066, R.sofa + t, R.corner + t); sk(R.step, R.corner, R.sofa, R.corner + t); sk(R.step, R.corner, R.step + t, R.stepZ + t); sk(R.niche, R.stepZ, R.step, R.stepZ + t); sk(R.niche, R.stepZ, R.niche + t, Z); sk(R.niche, Z - t, X, Z);
  { let a = R.sofa; for (const h of holes) { sk(a, R.door, h.x0, R.door + t); a = h.x1; } sk(a, R.door, X, R.door + t); } sk(X - t, R.door, X, R.recess[0] + t); sk(X, R.recess[0], R.frame - .03, R.recess[0] + t); sk(X - t, R.parapet[0] - t, X, Z); sk(X, R.parapet[0] - t, R.frame - .03, R.parapet[0]);
  // Switch, double socket, vent disc.
  const on = R.sofa; kit.box(on, 1.203, -1.189, on + .011, 1.287, -1.105, M.plastic, SHELL); for (const z of [-1.167, -1.127]) kit.box(on + .01, 1.217, z - .018, on + .015, 1.273, z + .018, M.plastic, SHELL);
  kit.box(on, .27, -1.245, on + .011, .35, -1.095, M.plastic, SHELL); for (const z of [-1.206, -1.134]) { kit.cyl([on + .01, .31, z], [on + .0125, .31, z], .0215, M.skirt, SHELL, 20); for (const d of [-.0095, .0095]) kit.cyl([on + .012, .31, z + d], [on + .0135, .31, z + d], .0026, M.hole, SHELL, 8); }
  kit.cyl([R.step, .468, .9], [R.step + .018, .468, .9], .0325, M.vent, DECO);
  outside(kit, scene, M, day);
}

/** Oak-look foil, grain upwards. */
function oak(kit, base) {
  return kit.tiled(.5, 1, .62, kit.canvas(512, 1024, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 420; i++) { const x = kit.rnd() * w, y = kit.rnd() * h, l = 80 + kit.rnd() * 420; g.fillStyle = kit.rnd() > .45 ? `rgba(80,55,32,${.03 + kit.rnd() * .09})` : `rgba(255,240,215,${.03 + kit.rnd() * .08})`; for (const o of [0, -h]) g.fillRect(x, y + o, .8 + kit.rnd() * 2.2, l); }
  }, true));
}

function windows(kit, M) {
  const o = SHELL, f = R.frame, b = f + .06, B = (y0, z0, y1, z1, m = M.pvc, x0 = f, x1 = b) => kit.box(x0, y0, z0, x1, y1, z1, m, o);
  // Shared outer frame, then a slightly prouder sash round each pane.
  B(0, -1.63, 2.28, -1.585); B(2.225, -1.585, 2.28, .1); B(.828, .045, 2.225, .1); B(0, -.79, 2.225, -.725); B(0, -1.585, .035, -.79); B(.828, -.725, .87, .045);
  const sash = (y0, y1, z0, z1, Z0, Z1, Y0, Y1) => { // glass y, z; outer edge of the sash
    for (const [a, c, d, e] of [[Y0 - .004, Z0 - .004, Y1 + .004, Z0], [Y0 - .004, Z1, Y1 + .004, Z1 + .004], [Y0 - .004, Z0, Y0, Z1], [Y1, Z0, Y1 + .004, Z1]]) B(a, c, d, e, M.groove, f - .001, f + .01);
    B(Y0, Z0, Y1, z0, M.pvc, f - .012); B(Y0, z1, Y1, Z1, M.pvc, f - .012); B(Y0, z0, y0, z1, M.pvc, f - .012); B(y1, z0, Y1, z1, M.pvc, f - .012);
    for (const [a, c, d, e] of [[y0, z0, y1, z0 + .006], [y0, z1 - .006, y1, z1], [y0, z0, y0 + .006, z1], [y1 - .006, z0, y1, z1]]) B(a, c, d, e, M.seal, f + .028, f + .036);
  };
  sash(.09, 2.17, -1.52, -.9, -1.592, -.782, .028, 2.235); B(.88, -1.52, .955, -.9, M.pvc, f - .012); for (const y of [.874, .955]) B(y, -1.52, y + .006, -.9, M.seal, f + .028, f + .036);
  sash(.965, 2.15, -.65, -.025, -.733, .055, .862, 2.235);
  const handle = (y, z) => { kit.block(f - .018, y - .035, z, .012, .07, .026, M.plastic, 0, .004, o); kit.cyl([f - .024, y, z], [f - .05, y, z], .009, M.plastic, o, 12); kit.block(f - .056, y - .11, z, .013, .125, .02, M.plastic, 0, .006, o); };
  handle(1.15, -.837); handle(1.45, -.69);
  const glass = kit.std(0xe8f1f2, .04, { transparent: true, opacity: .07, depthWrite: false }); for (const [y0, y1, z0, z1] of [[.09, .88, -1.52, -.9], [.955, 2.17, -1.52, -.9], [.965, 2.15, -.65, -.025]]) kit.quad([2.087, y0, z0], [2.087, y0, z1], [2.087, y1, z1], [2.087, y1, z0], glass, o);
  // Sill: a thin stone-look board with one free end.
  kit.block(1.9415, R.parapet[1], -.33, .217, .028, .91, M.sill, 0, .008, { as: 'slab', cast: false });
}

function radiator(kit, M) {
  const n = 15, z0 = -.59, p = 1.19 / n, x = 1.745, o = SHELL;
  kit.blocker(x, .178, z0, 1.835, .75, z0 + 1.19, 'slab');
  for (let i = 0; i < n; i++) {
    const z = z0 + (i + .5) * p;
    kit.block(x + .009, .178, z, .018, .447, p - .003, M.enamel, 0, .006, o); // front plate, curling back at its top
    kit.hexa([[x + .012, .636, z + p / 2 - .003], [x + .024, .636, z + p / 2 - .003], [x + .024, .636, z - p / 2 + .003], [x + .012, .636, z - p / 2 + .003]], [[x, .618, z + p / 2 - .003], [x + .018, .612, z + p / 2 - .003], [x + .018, .612, z - p / 2 + .003], [x, .618, z - p / 2 + .003]], M.enamel, o);
    kit.block(x + .058, .2, z, .06, .5, .03, M.enamel, 0, .006, o); // water column
    kit.block(x + .046, .7, z, .088, .05, p - .003, M.enamel, 0, .014, o); // rounded cap
    for (const [d, r] of [[-p / 2 + .005, .0035], [0, .002], [p / 2 - .005, .0035]]) kit.box(x + .008, .632, z + d - r, x + .03, .71, z + d + r, M.enamel, o); // grille: two columns of
    kit.box(x + .012, .664, z - p / 2 + .005, x + .03, .669, z + p / 2 - .005, M.enamel, o); // two slots, dark behind
  }
  kit.box(x + .026, .2, z0 + .01, x + .078, .71, z0 + 1.18, M.dark, o);
  for (const y of [.235, .685]) kit.cyl([x + .055, y, z0], [x + .055, y, z0 + 1.19], .017, M.enamel, o, 14);
  // Valves at the balcony door end.
  kit.cyl([1.8, .715, z0], [1.8, .715, -.66], .012, M.metal, o, 12); kit.cyl([1.8, .715, -.66], [R.window, .715, -.7], .011, M.metal, o, 12); kit.cyl([1.785, .7, -.632], [1.785, .75, -.632], .014, M.metal, o, 14); kit.cyl([1.785, .75, -.632], [1.785, .83, -.632], .021, M.plastic, o, 20, .018);
  kit.cyl([1.8, .23, z0], [1.8, .23, -.66], .012, M.metal, o, 12); kit.cyl([1.8, .23, -.66], [R.window, .23, -.7], .011, M.metal, o, 12); kit.ball(1.8, .23, -.655, .019, .019, .019, M.metal, o);
}

function door(kit, M, closed) {
  const [a, b] = R.doorway, h = R.doorH, x = R.sofa;
  // Lining and casing.
  for (const z of [a - .02, b]) kit.box(R.hall, 0, z, x, h, z + .02, M.casing, { ...DECO, cast: false }); kit.box(R.hall, h, a - .02, x, h + .02, b + .02, M.casing, { ...DECO, cast: false });
  for (const s of [x, R.hall - .015]) { for (const z of [a - .065, b]) kit.box(s, 0, z, s + .015, h, z + .065, M.casing, { ...DECO, cast: false }); kit.box(s, h, a - .065, s + .015, h + .062, b + .065, M.casing, { ...DECO, cast: false }); }
  // The leaf, open into the room. local(u, v): along the leaf from the hinge, and across it (+ = the face towards the room).
  const hx = -.75, hz = -2.115, l = .806, dx = .77 / l, dz = .238 / l, yaw = -Math.atan2(dz, dx), at = (u, v = 0) => [hx + dx * u - dz * v, hz + dz * u + dx * v];
  const piece = (u0, u1, y0, y1, t, m, o, v = 0) => { const [cx, cz] = at((u0 + u1) / 2, v); kit.block(cx, y0, cz, u1 - u0, y1 - y0, t, m, yaw, .002, o); };
  const solid = { as: 'slab' }, T = .04, U = [.205, .56], rows = [[.35, .687], [.73, 1.075], [1.12, 1.48], [1.525, 1.885]], edge = kit.std(0xdcd3c3, .7);
  piece(0, U[0], .008, 2.045, T, M.wood, solid); piece(U[1], l - .002, .008, 2.045, T, M.wood, solid); piece(l - .002, l, .008, 2.045, T, edge, DECO);
  piece(U[0], U[1], .008, .35, T, M.wood, solid); piece(U[0], U[1], 1.885, 2.045, T, M.wood, solid); for (let i = 0; i < 3; i++) piece(U[0], U[1], rows[i][1], rows[i + 1][0], T, M.wood, solid);
  for (const [y0, y1] of rows) { piece(U[0], U[1], y0, y1, .008, M.frost, DECO); for (const v of [-.021, .021]) for (const [u0, u1, p, q] of [[U[0] - .008, U[0], y0, y1], [U[1], U[1] + .008, y0, y1], [U[0], U[1], y0 - .008, y0], [U[0], U[1], y1, y1 + .008]]) piece(u0, u1, p, q, .006, M.casing, DECO, v); }
  kit.collide(boxAt(at((U[0] + U[1]) / 2), U[1] - U[0], .35, 1.885, T, yaw), 'slab');
  for (const [u, y, w, h] of [[.31, 1.385, .02, .036], [.335, 1.35, .017, .02], [.318, 1.225, .024, .04], [.445, 1.37, .024, .04], [.43, 1.33, .014, .02], [.455, 1.215, .021, .044]]) { const [cx, cz] = at(u, .006); kit.place({ x: cx, y, z: cz, ry: yaw }, () => kit.ball(0, 0, 0, w, h, .0025, M.dark, SHELL)); } // small dark stickers, no pictures on them
  for (const s of [-1, 1]) { piece(.7, .74, .935, 1.18, .008, M.metal, DECO, s * .024); const p = at(.72, s * .03), q = at(.72, s * .06), e = at(.6, s * .06); kit.cyl([p[0], 1.095, p[1]], [q[0], 1.095, q[1]], .009, M.metal, DECO, 12); kit.cyl([q[0], 1.095, q[1]], [e[0], 1.095, e[1]], .009, M.metal, DECO, 12); }
  piece(l - .001, l + .001, .98, 1.2, .022, M.metal, DECO); for (const y of [.25, 1.05, 1.85]) kit.cyl([hx - .002, y, hz + .024], [hx - .002, y + .09, hz + .024], .007, M.metal, DECO, 10);
  if (!closed) return;
  // A low oak board across the threshold: this is as far as the war goes.
  kit.box(-.872, 0, a, -.858, .062, b, M.casing, { solid: false });
  kit.blocker(-.95, 0, a - .1, -.86, 3, b + .1, 'ground');
}
function boxAt([x, z], w, y0, y1, t, yaw) { const g = new THREE.BoxGeometry(w * S, (y1 - y0) * S, t * S); g.rotateY(yaw); g.translate(x * S, (y0 + y1) / 2 * S, z * S); return g.toNonIndexed(); }

// ---------------------------------------------------------------- beyond the glass: an invented landscape
function outside(kit, scene, M, day) {
  const o = SHELL, dim = m => { m.color.multiplyScalar(day); return m; }, plank = new THREE.MeshBasicMaterial({ fog: false, toneMapped: false, map: kit.canvas(512, 512, (g, w) => { for (let i = 0; i < 4; i++) { const k = 196 + kit.rnd() * 14 | 0; g.fillStyle = `rgb(${k},${k + 3},${k + 1})`; g.fillRect(0, i * w / 4, w, w / 4); for (let j = 0; j < 60; j++) { g.fillStyle = `rgba(120,125,125,${kit.rnd() * .13})`; g.fillRect(kit.rnd() * w, (i + kit.rnd()) * w / 4, 60 + kit.rnd() * 200, 1.5); } g.fillStyle = '#9a9e9d'; g.fillRect(0, i * w / 4, w, 3); g.fillRect(i % 2 * w / 2, i * w / 4, 3, w / 4); } }, true) });
  plank.userData.uv = [1.2, .8]; dim(plank);
  kit.box(2.11, -.13, -4, 3.49, -.03, 3.2, plank, o); kit.box(2.11, -.03, -1.55, 2.32, -.002, -.7, M.outer, o);
  const lit = new THREE.MeshBasicMaterial({ color: 0xe0dabd, fog: false, toneMapped: false }); // plaster of the outer reveal, in full daylight
  dim(lit);
  kit.box(2.11, -.03, -1.9, 2.32, 2.5, -1.565, lit, o); kit.box(2.11, -.03, .045, 2.32, 2.5, .4, lit, o); kit.box(2.11, 2.24, -1.6, 2.32, 2.5, .1, lit, o); kit.box(2.11, -.03, -.74, 2.32, .9, .1, lit, o);
  // Backdrop: part of a cylinder 45 m away. Heights on the canvas are tangents of the viewing angle.
  const far = 45, eye = 1.35, lo = -.62, hi = 1.15, arc = 2.9, view = kit.canvas(4096, 2048, (g, w, h) => landscape(kit, g, w, h, t => h * (hi - t) / (hi - lo)));
  const geo = new THREE.CylinderGeometry(far * S, far * S, (hi - lo) * far * S, 64, 1, true, Math.PI / 2 - arc / 2, arc), sky = new THREE.Mesh(geo, dim(new THREE.MeshBasicMaterial({ map: view, side: THREE.BackSide, fog: false, toneMapped: false })));
  view.wrapS = THREE.RepeatWrapping; view.repeat.x = -1; view.offset.x = 1; sky.position.y = (eye + far * (hi + lo) / 2) * S; scene.add(sky);
  // A few evergreens below the terrace, near enough to move against the view.
  const shrub = (tint, seed) => { const t = kit.canvas(512, 1024, (g, w, h) => {
    for (let i = 0; i < 11000; i++) { const v = kit.rnd() ** .75, y = h * (.03 + .97 * v), s = w * .47 * (.05 + .95 * v ** .62) * (1 - .25 * (v > .93)), x = w / 2 + (kit.rnd() * 2 - 1) * s * (.75 + .25 * Math.sin(y * .055 + seed)), k = .5 + kit.rnd() * .75 - Math.abs(x - w / 2) / w * .4; g.strokeStyle = `rgb(${tint.map(c => Math.min(255, c * k) | 0)})`; g.lineWidth = 2 + kit.rnd() * 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (x - w / 2) * .12 + kit.rnd() * 8 - 4, y - 8 - kit.rnd() * 16); g.stroke(); }
  }); return dim(new THREE.MeshBasicMaterial({ map: t, alphaTest: .4, fog: false, toneMapped: false, side: THREE.DoubleSide })); };
  const gold = shrub([140, 128, 62], 1), fir = shrub([104, 128, 112], 3);
  for (const [x, z, top, w, m] of [[4.15, -3.25, .62, 1.7, gold], [4.2, -.5, .4, 1.8, gold], [4.9, 2.25, 2.7, 2.3, fir], [5.6, 3.6, 2.2, 2.3, fir], [7.5, -8.5, .3, 2.6, gold]]) for (const r of [.3, 1.85]) { const h = top + 2, p = new THREE.Mesh(new THREE.PlaneGeometry(w * S, h * S), m); p.position.set(x * S, (top - h / 2) * S, z * S); p.rotation.y = r + Math.PI / 2; scene.add(p); }
}
/** Left edge of the canvas is north of the window (-z). y(t): canvas height for the tangent t. */
function landscape(kit, g, w, h, y) {
  const n = (x, a, b, s) => a * Math.sin(x / w * 23 + s) + b * Math.sin(x / w * 61 + s * 2.3) + b * .5 * Math.sin(x / w * 171 + s * 4.1), rnd = () => kit.rnd();
  const sky = g.createLinearGradient(0, 0, 0, y(0)); for (const [p, c] of [[0, '#cfe3ec'], [.5, '#e4f1f4'], [.86, '#f7faf5'], [1, '#fdf6e2']]) sky.addColorStop(p, c); g.fillStyle = sky; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 150; i++) { const t = .06 + rnd() * .9, x = rnd() * w, r = (60 + rnd() * 240) * (.4 + t); const c = g.createRadialGradient(0, 0, 0, 0, 0, r); c.addColorStop(0, `rgba(255,255,255,${.16 + rnd() * .2})`); c.addColorStop(1, 'rgba(255,255,255,0)'); g.save(); g.translate(x, y(t)); g.scale(1, .16 + t * .12); g.fillStyle = c; g.fillRect(-r, -r, 2 * r, 2 * r); g.restore(); }
  const band = (t, a, b, s, top, bottom, to, tilt = () => 0) => { const q = g.createLinearGradient(0, y(t), 0, y(to)); q.addColorStop(0, top); q.addColorStop(1, bottom); g.fillStyle = q; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 8) g.lineTo(x, y(t + tilt(x / w)) - n(x, a, b, s)); g.lineTo(w, h); g.fill(); };
  band(.012, 7, 2, 1, '#aeb9c0', '#a3adb0', -.02); band(-.002, 5, 2, 4, '#8f9ba0', '#8d9590', -.04); band(-.02, 3, 1.5, 7, '#93988f', '#8b8f7c', -.09);
  for (let i = 0; i < 170; i++) { const t = -.026 - rnd() ** 1.6 * .075, x = rnd() * w; g.fillStyle = ['rgba(150,148,122,.4)', 'rgba(118,128,102,.4)', 'rgba(164,156,128,.4)', 'rgba(104,112,98,.4)'][rnd() * 4 | 0]; g.beginPath(); g.ellipse(x, y(t), 60 + rnd() * 260, 2 + -t * 60, 0, 0, 7); g.fill(); } // far meadows
  const trees = (t, count, size, cols, from = 0, to = 1) => { for (let i = 0; i < count; i++) { const x = (from + rnd() * (to - from)) * w, s = size * (.5 + rnd() * .7), b = y(t) + rnd() * size * .35 - n(x, 4, 2, 2); const fir = rnd() > .6, tall = fir ? 1.5 : 1.05, c = parseInt(cols[rnd() * cols.length | 0].slice(1), 16);
    for (let k = 0, m = 6 + s * .9; k < m; k++) { // dabs of foliage, lighter towards the top
      const v = rnd(), half = fir ? .34 * (1 - v) : .5 * Math.sqrt(Math.max(.02, 1 - (v * 2 - 1) ** 2)), q = .74 + v * .3 + rnd() * .22, r = Math.max(1, s * (.07 + rnd() * .07));
      g.fillStyle = `rgb(${[c >> 16, c >> 8 & 255, c & 255].map(e => Math.min(255, e * q) | 0)})`; g.beginPath(); g.ellipse(x + (rnd() * 2 - 1) * half * s, b - v * tall * s, r * 1.2, r, 0, 0, 7); g.fill();
    } } };
  trees(-.05, 700, 12, ['#7d8577', '#767f72', '#868a78']); trees(-.085, 700, 22, ['#626d58', '#6d7360', '#565f4f', '#77755f']);
  trees(-.13, 520, 40, ['#5c6551', '#697058', '#7a765c', '#545e4b'], .3, 1); trees(-.18, 420, 50, ['#535f49', '#666c50', '#7b7450'], .34, 1); trees(-.225, 260, 52, ['#4b5743', '#5d6549', '#807645'], .4, 1);
  const drop = f => -.12 * Math.min(1, Math.max(0, (f - .27) / .22)); // the near field falls away to the right
  band(-.128, 5, 1.5, 3, '#b3a261', '#bfa863', -.3, drop);
  for (let i = 0; i < 9000; i++) { const f = rnd(), t = -.135 + drop(f) - rnd() ** 1.3 * .4, l = 4 + -t * 60; g.fillStyle = rnd() > .5 ? `rgba(225,203,130,${rnd() * .3})` : `rgba(110,92,40,${rnd() * .25})`; g.fillRect(f * w, y(t) + 4, l, 1 + -t * 3); }
  // A copse of bare trees on the left, and an evergreen hedge line on the right.
  for (let i = 0; i < 46; i++) { const x = w * (.195 + rnd() * .075), b = y(-.135) + rnd() * 10, H = 130 + rnd() * 110; branch(x, b, -Math.PI / 2 + (rnd() - .5) * .16, H * .3, 4, 5); }
  function branch(x, b, a, l, lw, d) { const X = x + Math.cos(a) * l, Y = b + Math.sin(a) * l; g.strokeStyle = d > 3 ? '#57534a' : 'rgba(98,92,80,.7)'; g.lineWidth = lw; g.beginPath(); g.moveTo(x, b); g.lineTo(X, Y); g.stroke(); if (d > 0) for (const s of [-1, 1]) branch(X, Y, a + s * (.2 + rnd() * .35), l * (.62 + rnd() * .2), lw * .62, d - 1); }
  trees(-.125, 80, 56, ['#5b5c4c', '#666552', '#50543f'], .195, .275); trees(-.128, 50, 26, ['#5c6549', '#6d6b50'], .02, .19);
}

// ---------------------------------------------------------------- surfaces that carry baked light
/** Call last, when the furniture has registered its strips and shadows with the light. */
export function finishShell(kit, scene, light, { hall = true, holes = [] } = {}) {
  const noise = kit.canvas(256, 256, (g, w) => { g.fillStyle = '#f6f6f6'; g.fillRect(0, 0, w, w); kit.speckle(g, w, w, 9000, .018); }, true);
  const boards = laminate(kit), Y = [0, 1, 0], pX = [1, 0, 0], nX = [-1, 0, 0], pZ = [0, 0, 1], nZ = [0, 0, -1];
  // Darker where two surfaces meet.
  const corners = (p, n) => {
    const [x, y, z] = p, near = (d, on) => on && d > -.01 ? 1 - .3 * Math.exp(-d / .11) - .12 * Math.exp(-d / .5) : 1, flat = Math.abs(n[1]) > .5, alongX = Math.abs(n[0]) > .5, alongZ = Math.abs(n[2]) > .5; let k = 1;
    if (!flat) k *= near(y, 1); if (n[1] > -.5) k *= near(roofAt(z) - y, 1);
    if (!alongX) k *= near(R.window - x, x < R.window) * near(x - (z > R.stepZ ? R.niche : z > R.corner ? R.step : R.sofa), 1);
    if (!alongZ) k *= near(z - (x < R.step ? R.stepZ : x < R.sofa ? R.corner : R.door), 1) * near(R.knee - z, n[1] > -.5);
    return k;
  };
  /** Flat polygon: outline in (u, v) metres from the origin o, facing u x v. */
  const face = (o, u, v, outline, color, { map = noise, tile = [.3, .3], shift = 0, lit = false, ao = corners, ...bake } = {}) => {
    const shape = new THREE.Shape(outline.map(p => new THREE.Vector2(...p))), g = new THREE.ShapeGeometry(shape), q = g.attributes.position, us = outline.map(p => p[0]), vs = outline.map(p => p[1]), u0 = Math.min(...us), v0 = Math.min(...vs), du = Math.max(...us) - u0, dv = Math.max(...vs) - v0;
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], uv = [], uv1 = [], pos = [], nor = [], P = (a, b) => [0, 1, 2].map(k => o[k] + u[k] * a + v[k] * b);
    for (let i = 0; i < q.count; i++) { const a = q.getX(i), b = q.getY(i); pos.push(...P(a, b).map(c => c * S)); nor.push(...n); uv.push(a / tile[0], (b + shift) / tile[1]); uv1.push((a - u0) / du, (b - v0) / dv); }
    for (const [name, d, k] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['uv1', uv1, 2]]) g.setAttribute(name, new THREE.Float32BufferAttribute(d, k));
    const lightMap = light.bake(P(u0, v0), u.map(c => c * du), v.map(c => c * dv), n, { corners: ao, ...bake });
    const m = new THREE.Mesh(g, lit ? new THREE.MeshStandardMaterial({ color, map, lightMap, roughness: .5 }) : new THREE.MeshBasicMaterial({ color, map, lightMap })); m.receiveShadow = lit; m.matrixAutoUpdate = false; scene.add(m);
  };
  const T = R.top, sy = roofAt(R.stepZ), C = { wall: 0xe4dfd5, sofa: 0xe6e3da, door: 0xe4ded6, flat: 0xdfe4e2, slope: 0xd6cacb, knee: 0xe4dedb, niche: 0xddd2d1, hall: 0xa0b9b8 }, [r0, r1] = R.recess, [d0, d1] = R.doorway;
  // Floor of the room, recess and threshold. Strips run along x.
  face([0, 0, 0], pX, nZ, [[R.sofa, 2.25], [R.sofa, -d0], [R.hall, -d0], [R.hall, -d1], [R.sofa, -d1], [R.sofa, -R.corner], [R.step, -R.corner], [R.step, -R.stepZ], [R.niche, -R.stepZ], [R.niche, -R.knee], [R.window, -R.knee], [R.window, -r1], [R.window, -R.parapet[0]], [2.08, -R.parapet[0]], [2.08, -r0], [R.window, -r0], [R.window, 2.25]], 0xb3b4b5, { map: boards, tile: [RUN, STRIP * STRIPS], shift: .04, lit: true, ambient: .22, daylight: 2.6 });
  face([R.window, 0, 0], pZ, Y, [[R.door, 0], [r0, 0], [r0, R.recessTop], [r1, R.recessTop], [r1, R.parapet[1]], [R.parapet[0], R.parapet[1]], [R.parapet[0], 0], [R.knee, 0], [R.knee, R.kneeH], [R.crease, T], [R.door, T]], C.wall, { ambient: .7, red: .6 });
  face([0, 0, R.door], pX, Y, [[R.sofa, 0], ...holes.flatMap(h => [[h.x0, 0], [h.x0, h.top], [h.x1, h.top], [h.x1, 0]]), [R.window, 0], [R.window, T], [R.sofa, T]], C.door, { red: 1.4 });
  face([R.sofa, 0, 0], nZ, Y, [[-R.corner, 0], [-d1, 0], [-d1, R.doorH], [-d0, R.doorH], [-d0, 0], [-R.door, 0], [-R.door, T], [-R.corner, T]], C.sofa);
  face([0, 0, R.corner], pX, Y, [[R.step, 0], [R.sofa, 0], [R.sofa, T], [R.step, T]], C.niche, { ambient: .84, red: 5.5 });
  face([R.step, 0, 0], nZ, Y, [[-R.stepZ, 0], [-R.corner, 0], [-R.corner, T], [-R.crease, T], [-R.stepZ, sy]], C.niche, { ambient: .86, red: 2.6 });
  face([0, 0, R.stepZ], pX, Y, [[R.niche, 0], [R.step, 0], [R.step, sy], [R.niche, sy]], C.niche, { ambient: .9, red: 2.4 });
  face([R.niche, 0, 0], nZ, Y, [[-R.knee, 0], [-R.stepZ, 0], [-R.stepZ, sy], [-R.knee, R.kneeH]], C.niche, { red: 1.3 });
  face([0, 0, R.knee], nX, Y, [[-R.window, 0], [-R.niche, 0], [-R.niche, R.kneeH], [-R.window, R.kneeH]], C.knee, { red: .6 });
  const l = Math.hypot(T - R.kneeH, R.knee - R.crease); face([0, R.kneeH, R.knee], nX, [0, (T - R.kneeH) / l, (R.crease - R.knee) / l], [[-R.window, 0], [-R.niche, 0], [-R.niche, l], [-R.window, l]], C.slope, { ambient: 1.02, red: 1.5 });
  face([0, T, 0], pX, pZ, [[R.step, R.door], [R.window, R.door], [R.window, R.crease], [R.step, R.crease]], C.flat, { ambient: 1.05 });
  // Sides of the window recess.
  const bright = { ao: null, daylight: 7, soft: .2, ambient: .95 }; face([0, 0, r0], pX, Y, [[R.window, 0], [2.06, 0], [2.06, R.recessTop], [R.window, R.recessTop]], C.wall, bright); face([0, 0, r1], nX, Y, [[-2.06, R.parapet[1]], [-R.window, R.parapet[1]], [-R.window, R.recessTop], [-2.06, R.recessTop]], C.wall, bright);
  face([0, R.recessTop, 0], pX, pZ, [[R.window, r0], [2.06, r0], [2.06, r1], [R.window, r1]], C.wall, bright); face([0, 0, R.parapet[0]], nX, Y, [[-2.06, 0], [-R.window, 0], [-R.window, R.parapet[1]], [-2.06, R.parapet[1]]], C.wall, bright);
  if (!hall) { light.draw(kit, scene); return; }
  // The hall: seen through the doorway, never entered.
  const dim = { ambient: 1.05, daylight: 9, ao: null, texel: .06, red: 0 }, end = -6, hl = R.hallLeft, H = R.hallTop, hr = -2.27;
  face([0, 0, 0], pX, nZ, [[end, -hl], [R.hall, -hl], [R.hall, -hr], [end, -hr]], 0xf4f6f8, { map: boards, tile: [RUN, STRIP * STRIPS], shift: .04, ...dim, ambient: .5 });
  face([0, 0, hr], pX, Y, [[end, 0], [R.hall, 0], [R.hall, H], [end, H]], C.hall, dim); face([0, 0, hl], nX, Y, [[-R.hall, 0], [-end, 0], [-end, H], [-R.hall, H]], C.hall, dim); face([0, H, 0], pX, pZ, [[end, hr], [R.hall, hr], [R.hall, hl], [end, hl]], C.flat, dim);
  face([R.hall, 0, 0], pZ, Y, [[hr, 0], [d0, 0], [d0, R.doorH], [d1, R.doorH], [d1, 0], [hl, 0], [hl, H], [hr, H]], C.hall, { ...dim, daylight: 0 });
  hallDoors(kit, scene, hr, end, hl, H);
  light.draw(kit, scene);
}

/** Two oak doors on the right, one ajar with a warm room behind it, and a dark one at the far end. Unlit colours: it is dim back there. */
function hallDoors(kit, scene, z, end, left, H) {
  const flat = c => new THREE.MeshBasicMaterial({ color: c }), casing = flat(0x857a69), leaf = flat(0x6d6253), pane = flat(0x2a3236), warm = flat(0x8a7059), dark = flat(0x17181a), o = SHELL;
  for (const [x0, x1, open] of [[-2.44, -1.53, true], [-3.78, -2.88, false]]) {
    for (const x of [x0, x1 - .065]) kit.box(x, 0, z, x + .065, 2.03, z + .016, casing, o); kit.box(x0, 2.03, z, x1, 2.09, z + .016, casing, o);
    if (open) { kit.box(x0 + .065, 0, z, x1 - .065, 2.03, z + .003, warm, o); kit.box(x0 + .065, 0, z + .003, x0 + .5, 2.02, z + .006, leaf, o); }
    else { kit.box(x0 + .065, 0, z, x1 - .065, 2.03, z + .006, leaf, o); for (const [a, b] of [[.35, .69], [.73, 1.075], [1.12, 1.48], [1.525, 1.885]]) kit.box(x0 + .27, a, z + .006, x1 - .27, b, z + .009, pane, o); }
  }
  kit.box(end - .02, 0, z, end, H, left, dark, o);
}

/** Pale grey laminate printed as narrow strips: pieces 0.28 to 0.7 m long, most of them light, with soft wavy grain and hardly visible joints. */
function laminate(kit) {
  return kit.canvas(4096, 2048, (g, w, h) => {
    const sh = h / STRIPS, px = w / RUN, R = () => kit.rnd(), tones = [[216, 217, 216], [211, 212, 210], [206, 207, 206], [201, 202, 200], [194, 195, 194], [186, 186, 184], [175, 175, 173]];
    g.fillStyle = '#cbccca'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < STRIPS; i++) {
      const start = R() * w, y = i * sh; let x = 0, last = -1;
      while (x < w - 1) {
        let l = (.28 + R() * .42) * px, k = Math.min(6, R() ** 1.3 * 7 | 0); if (w - x - l < .28 * px) l = w - x; if (k === last) k = (k + 2) % 7; last = k;
        const c = tones[k], from = start + x, knot = R() > .45 ? [l * (.15 + R() * .7), sh * (.2 + R() * .6), 60 + R() * 130] : null, tilt = (R() - .5) * 14, seed = R() * 100, n = 30 + l / 26 | 0;
        const wave = (a, b) => { let q = b + tilt * a / l + Math.sin(a * .006 + seed) * 5 + Math.sin(a * .017 + seed * 2) * 1.6; if (knot) { const u = (a - knot[0]) / knot[2], d = b - knot[1]; q += Math.sign(d || 1) * Math.exp(-u * u) * 17 * Math.exp(-Math.abs(d) / 40); } return q; };
        const marks = Array.from({ length: n }, (_, j) => [(j + R()) / n * sh * 1.1 - sh * .05, R() * l * .8 - l * .15, l * (.25 + R() * .9), R(), R() > .42, .8 + R() * 2.6]), clouds = Array.from({ length: 5 }, () => [R() * l, R() * sh, 90 + R() * 260, R(), R() > .5]);
        for (const o of [from, from - w]) {
          if (o > w || o + l < 0) continue; g.save(); g.beginPath(); g.rect(o, y, l, sh); g.clip(); g.translate(o, y); g.fillStyle = `rgb(${c})`; g.fillRect(0, 0, l, sh);
          for (const [a, b, r, s, dark] of clouds) { g.save(); g.translate(a, b); g.scale(1, .16); const q = g.createRadialGradient(0, 0, 0, 0, 0, r); q.addColorStop(0, dark ? `rgba(120,118,114,${.1 + s * .16})` : `rgba(255,255,255,${.12 + s * .16})`); q.addColorStop(1, dark ? 'rgba(120,118,114,0)' : 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(-r, -r, 2 * r, 2 * r); g.restore(); }
          for (const [b, a0, len, s, dark, t] of marks) { g.strokeStyle = dark ? `rgba(104,101,97,${.05 + s * .11})` : `rgba(255,255,255,${.04 + s * .1})`; g.lineWidth = t; g.beginPath(); for (let q = 0; q <= 9; q++) { const a = a0 + len * q / 9; q ? g.lineTo(a, wave(a, b)) : g.moveTo(a, wave(a, b)); } g.stroke(); }
          g.fillStyle = 'rgba(80,78,74,.22)'; g.fillRect(0, 0, 1.4, sh); g.restore();
        }
        x += l;
      }
      g.fillStyle = i % 2 ? 'rgba(78,76,72,.3)' : 'rgba(90,88,84,.12)'; g.fillRect(0, y, w, 1.4);
    }
  }, true);
}
