// Parts that several rooms of the whole floor share. Metres, one frame for all rooms: that of the attic room.
import * as THREE from 'three';
import { S, DECO, SHELL } from '../../kit.js';

export const TOP = 2.48, DOOR_H = 2.03, LAMP = 0xffe2b8;
const KNEE = 1.05, RISE = Math.tan(41.6 * Math.PI / 180);
/** Ceiling height under the roof. knee: z of the low wall; side: +1 if the roof comes down towards +z, -1 towards -z. */
export const roof = (knee, side) => (x, z) => Math.min(TOP, KNEE + Math.abs(knee - z) * RISE);

const made = new WeakMap(), once = (kit, key, make) => { if (!made.has(kit)) made.set(kit, {}); return made.get(kit)[key] ||= make(); };

/**
 * Random numbers for a picture, apart from kit.rnd(): that one also places solid things, and a floor drawn differently must not move a bucket.
 * Where a room places solid things by chance, it sets kit.seed first.
 */
export const dice = n => () => (n = n * 16807 % 2147483647) / 2147483647;
/** Soft streaks along x (or along y), tapering at both ends, over the edges of a repeating picture. tones: 'r,g,b' picked by chance; thick: most pixels across. */
export function veins(g, rnd, w, h, n, tones, alpha, long, thick, upright = false, x0 = 0, y0 = 0) {
  for (let i = 0; i < n; i++) {
    const l = long * (.35 + rnd() * .65) / 2, t = (.5 + rnd() ** 2 * thick) / 2, x = x0 + rnd() * w, y = y0 + rnd() * h, tilt = (rnd() - .5) * .03, tone = tones[Math.floor(rnd() * tones.length)], a = alpha * (.35 + rnd() * .65), broad = thick > 12;
    if (broad) { const f = g.createRadialGradient(0, 0, 0, 0, 0, 1); f.addColorStop(0, `rgba(${tone},${a * 1.5})`); f.addColorStop(.45, `rgba(${tone},${a})`); f.addColorStop(1, `rgba(${tone},0)`); g.fillStyle = f; } else g.fillStyle = `rgba(${tone},${a})`;
    for (const o of upright ? [0, -h, h] : [0, -w, w]) { g.save(); g.translate(x + (upright ? 0 : o), y + (upright ? o : 0)); g.rotate(tilt); g.scale(...upright ? [t * (broad ? 1.6 : 1), l] : [l, t * (broad ? 1.6 : 1)]); g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore(); }
  }
}

/** Light oak laminate in two strips, running along x: long strips a shade apart, soft smoky grain, joints one only sees close by. Drawn once per level and tone. */
export const laminate = (kit, tone = [163, 149, 129]) => once(kit, `floor${tone}`, () => {
  const W = 1024, H = 512, rows = 8, q = H / rows, rnd = dice(97), dark = '96,80,62', pale = '246,238,224', map = kit.canvas(W, H, g => {
    for (let r = 0; r < rows; r++) for (let k = 0, x = Math.round(rnd() * 340), y = r * q, end = x + W; k < 3; k++) {
      const w = k < 2 ? Math.round((end - x) / (3 - k) * (.75 + rnd() * .5)) : end - x, v = [-15, -5, 4, 13][Math.floor(rnd() * 4)] + rnd() * 5, seed = 1 + Math.floor(rnd() * 1e6);
      for (const o of [0, -W]) { // what leaves on the right comes in again on the left
        const own = dice(seed); g.save(); g.beginPath(); g.rect(x + o, y, w, q); g.clip(); g.fillStyle = `rgb(${tone.map(c => Math.round(c + v))})`; g.fillRect(x + o, y, w, q);
        veins(g, own, w, q, 12, [dark, pale], .075, w * 1.3, 26, false, x + o, y); veins(g, own, w, q, 26, [dark, dark, pale], .1, w * .8, 4, false, x + o, y); g.fillStyle = 'rgba(70,55,40,.22)'; g.fillRect(x + o, y, 1, q); g.restore();
      }
      x += w;
    }
    for (let r = 0; r < rows; r++) { g.fillStyle = `rgba(70,55,40,${r % 2 ? .07 : .28})`; g.fillRect(0, r * q, W, 1); }
  }, true);
  return kit.tiled(1.54, .7704, .5, map);
});
/** Oak foil, grain upwards: broad soft bands and a few fine lines. The plain tone is that of doors, casings and doorways. */
export const oak = (kit, tone = OAK) => once(kit, `oak${tone}`, () => kit.tiled(.5, 1, .55, kit.canvas(512, 1024, (g, w, h) => {
  const rnd = dice(41), dark = '126,86,46', pale = '255,238,208'; g.fillStyle = tone; g.fillRect(0, 0, w, h);
  veins(g, rnd, w, h, 60, [dark, pale], .06, 1100, 60, true); veins(g, rnd, w, h, 130, [dark, dark, pale], .1, 520, 5, true);
}, true)));

const OAK = '#c7a981', PANE = 0x8f9690;
/**
 * A door leaf, 2.05 m high. x, z: hinge; angle: turn about y in radians, 0 = leaf runs along +x. panes: rows of frosted glass, 4 on room doors, 2 (only at the top) on bathroom doors.
 */
export function doorLeaf(kit, x, z, angle, w = .84, panes = 4, o = {}) {
  const wood = oak(kit), hole = kit.paint(0x6d5238, { rough: .6 }), glass = kit.paint(PANE, { rough: .3 }), metal = kit.paint(0xa0968a, { rough: .35, metal: .5 }), T = .02, D = { solid: false, cast: o.cast }, a = w * .28, b = w * .72, y1 = 1.88, h = .37, gap = .055, low = y1 - panes * h - (panes - 1) * gap;
  kit.place({ x, z, ry: angle }, () => {
    if (o.solid !== false) kit.blocker(0, .012, -T, w, 2.042, T, o.as);
    kit.box(0, .012, -T, a, 2.042, T, wood, D); kit.box(b, .012, -T, w, 2.042, T, wood, D); kit.box(a, .012, -T, b, low, T, wood, D); kit.box(a, y1, -T, b, 2.042, T, wood, D);
    for (let i = 0; i < panes; i++) { const t = y1 - i * (h + gap); kit.box(a, t - h, -.008, b, t, .008, glass, D); if (i) kit.box(a, t, -T, b, t + gap, T, wood, D); }
    if (panes < 4) for (let i = 0; i < 4; i++) for (const s of [-1, 1]) kit.cyl([w * (.26 + i * .16), .12, s * T], [w * (.26 + i * .16), .12, s * (T + .003)], .022, hole, D);
    for (const s of [-1, 1]) { kit.box(w - .082, .9, s > 0 ? T : -T - .006, w - .044, 1.13, s > 0 ? T + .006 : -T, metal, D); kit.cyl([w - .063, 1.06, s * T], [w - .063, 1.06, s * (T + .045)], .009, metal, D, 10); kit.cyl([w - .063, 1.06, s * (T + .045)], [w - .18, 1.06, s * (T + .045)], .009, metal, D, 10); kit.ball(w - .063, .97, s * (T + .006), .008, .008, .003, hole, D); }
    for (const y of [.25, 1.8]) kit.cyl([0, y - .045, T + .004], [0, y + .045, T + .004], .007, metal, D, 8);
  });
}
/** Cable lying about: a smooth line through points in metres. */
export function cable(kit, points, r, mat, o = DECO) {
  const c = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p).multiplyScalar(S))); kit.add(new THREE.TubeGeometry(c, points.length * 8, r * S, 5), mat, o);
}
/** Cream switch or socket plate on a wall. axis: direction the wall runs in; u: middle along it; at: wall face; out: +1 or -1 into the room. */
export function plate(kit, axis, u, y, at, out, socket = false) {
  const m = kit.paint(0xe9dfc6, { rough: .45 }), k = kit.paint(0xf1e9d4, { rough: .4 }), dark = kit.paint(0x3a3530), put = (a, b, c, d, p, q, mat) => { const lo = Math.min(at + p * out, at + q * out), hi = Math.max(at + p * out, at + q * out); axis === 'x' ? kit.box(a, b, lo, c, d, hi, mat, SHELL) : kit.box(lo, b, a, hi, d, c, mat, SHELL); };
  put(u - .041, y - .041, u + .041, y + .041, 0, .01, m); put(u - .029, y - .029, u + .029, y + .029, .01, .014, socket ? m : k); if (socket) for (const s of [-1, 1]) put(u + s * .0095 - .0025, y - .0025, u + s * .0095 + .0025, y + .0025, .014, .0145, dark);
}
/** Oak casing on one face of a wall round a doorway. axis: 'x' or 'z', the direction the opening runs in; at: the wall face; out: which way the room lies, +1 or -1. */
export function casing(kit, axis, a, b, at, out, top = DOOR_H) {
  const m = oak(kit), d = .014 * out, lo = Math.min(at, at + d), hi = Math.max(at, at + d), put = (u0, y0, u1, y1) => axis === 'x' ? kit.box(u0, y0, lo, u1, y1, hi, m, DECO) : kit.box(lo, y0, u0, hi, y1, u1, m, DECO);
  put(a - .065, 0, a, top + .06); put(b, 0, b + .065, top + .06); put(a, top, b, top + .06);
}
/** Grey pleated cloth, a fold every 2.2 cm: the upper side of each catches the light. */
const pleats = kit => once(kit, 'pleats', () => kit.tiled(.5, .088, .95, kit.canvas(8, 128, (g, w, h) => { for (let i = 0; i < 4; i++) { const y = i * h / 4, s = g.createLinearGradient(0, y, 0, y + h / 4); for (const [t, c] of [[0, '#77777a'], [.42, '#69696c'], [.5, '#4d4d50'], [.92, '#575759'], [1, '#77777a']]) s.addColorStop(t, c); g.fillStyle = s; g.fillRect(0, y, w, h / 4); } }, true)));
/** A white window or balcony door with a closed pleated blind, in a wall along z. x: wall face, out: +1 if the room lies towards +x. */
export function blindWindow(kit, x, z0, z1, y0, y1, out) {
  const white = kit.paint(0xe9ebea, { rough: .4 }), X = d => x + d * out, bx = (d0, y, a, d1, t, b, m) => kit.box(Math.min(X(d0), X(d1)), y, a, Math.max(X(d0), X(d1)), t, b, m, DECO), f = .07;
  bx(0, y0, z0, .035, y1, z0 + f, white); bx(0, y0, z1 - f, .035, y1, z1, white); bx(0, y0, z0 + f, .035, y0 + f, z1 - f, white); bx(0, y1 - f, z0 + f, .035, y1, z1 - f, white);
  bx(.004, y0 + f, z0 + f, .015, y1 - f, z1 - f, pleats(kit));
  bx(.03, (y0 + y1) / 2 - .07, z1 - f * .75, .05, (y0 + y1) / 2 + .07, z1 - f * .35, white);
}
/** White sectional radiator standing off a wall. axis: direction it runs in, a..b along it, at: wall face, out: +1 or -1 into the room; valve: -1 or 1 puts a thermostat at the low or high end. */
export function radiator(kit, axis, a, b, at, out, y0 = .12, y1 = .72, valve = 0) {
  const m = kit.paint(0xe6e2d8, { rough: .45 }), slot = kit.paint(0x4c4a45, { rough: .9 }), n = Math.round((b - a) / .08), w = (b - a) / n;
  const box = (u0, ya, d0, u1, yb, d1, o, mat = m) => { const p = at + d0 * out, q = at + d1 * out, lo = Math.min(p, q), hi = Math.max(p, q); axis === 'x' ? kit.box(u0, ya, lo, u1, yb, hi, mat, o) : kit.box(lo, ya, u0, hi, yb, u1, mat, o); }, pt = (u, y, d) => axis === 'x' ? [u, y, at + d * out] : [at + d * out, y, u];
  for (let i = 0; i < n; i++) {
    const u = a + i * w; box(u + .014, y0 + .01, .03, u + w - .014, y1 - .012, .098, undefined); box(u + .003, y0, .096, u + w - .003, y1 - .085, .105, DECO); box(u + .003, y1 - .03, .034, u + w - .003, y1, .1, DECO);
    box(u + .012, y1 - .085, .09, u + w - .012, y1 - .03, .0985, DECO, slot); for (const k of [.055, .072]) box(u + .003, y1 - k, .04, u + w - .003, y1 - k + .005, .102, DECO); box(u + .003, y1 - .085, .036, u + .012, y1 - .03, .1, DECO); box(u + w - .012, y1 - .085, .036, u + w - .003, y1 - .03, .1, DECO);
  }
  box(a, y0 + .03, .045, b, y0 + .07, .085, DECO); box(a, y1 - .1, .045, b, y1 - .06, .085, DECO);
  if (valve) { const e = valve > 0 ? b : a; kit.cyl(pt(e, y1 - .06, .065), pt(e + valve * .05, y1 - .06, .065), .012, kit.paint(0xb9b4a8, { rough: .3, metal: .6 }), DECO, 10); kit.cyl(pt(e + valve * .05, y1 - .07, .065), pt(e + valve * .05, y1 + .05, .065), .021, m, DECO, 14); kit.cyl(pt(e + valve * .05, 0, .065), pt(e + valve * .05, y1 - .07, .065), .007, m, DECO, 8); }
}
/** Glow of a lamp on a flat ceiling at height top, r metres wide. clip: [x0, z0, x1, z1] keeps it inside the walls. */
export function halo(kit, x, z, r = .6, top = TOP, clip = [x - r, z - r, x + r, z + r]) {
  const mat = once(kit, 'halo', () => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending, map: kit.canvas(128, 128, (g, w) => { const f = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); for (const [t, a] of [[0, .62], [.12, .5], [.3, .26], [.55, .1], [.8, .025], [1, 0]]) f.addColorStop(t, `rgba(238,243,255,${a})`); g.fillStyle = f; g.fillRect(0, 0, w, w); }) }));
  const [a, b, c, d] = [Math.max(clip[0], x - r), Math.max(clip[1], z - r), Math.min(clip[2], x + r), Math.min(clip[3], z + r)], y = top - .002, g = new THREE.BufferGeometry(), p = [[a, b], [c, b], [c, d], [a, b], [c, d], [a, d]];
  g.setAttribute('position', new THREE.Float32BufferAttribute(p.flatMap(([u, v]) => [u * S, y * S, v * S]), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(p.flatMap(([u, v]) => [(u - x) / r / 2 + .5, (v - z) / r / 2 + .5]), 2)); g.computeVertexNormals(); kit.add(g, mat, SHELL);
}
/** Round ceiling lamp without a real light; the light itself is the room's `lamps`. */
export const ceilingLamp = (kit, x, z, r = .17, top = TOP) => { halo(kit, x, z, .55, top); kit.cyl([x, top - .09, z], [x, top, z], r, kit.paint(0xfff1d6, { glow: true }), { solid: false, cast: false }); };
