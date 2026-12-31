// War factory, airport and the wrecks.
import { box, rod, ball, slab, arch, lathe } from './modelkit.js';
import * as THREE from 'three';

/** Slanted warning stripes on a face that looks to +z, from x0 to x1 and y0 to y1. */
function stripes(m, x0, x1, y0, y1, z, w = .36) {
  m.add('black', box((x0 + x1) / 2, y0, z, x1 - x0, y1 - y0, .05, 0)); const h = y1 - y0, n = Math.round((x1 - x0) / (2 * w)), s = (x1 - x0) / n;
  for (let i = 0; i < n; i++) { const a = x0 + i * s, k = Math.min(h * .7, s / 2); m.add('yellow', arch([[a, y0], [a + s / 2, y0], [a + s / 2 + k, y1], [a + k, y1]], z + .01, z + .045, 0)); }
}

export function factory(m) {
  const X = 4.1, top = 3.45, door = 2.45; // half width of the hall, underside of the roof, half width of the gate
  m.add('dark', box(0, 0, -.1, 8.8, .05, 7.9, 0)); m.both(s => m.add('yellow', box(s * 1.9, .03, 0, .14, .035, 7.6, 0)));
  // hall: open inside, so that vehicles can drive out
  m.both(s => { m.add('pale', box(s * (X - .2), 0, -.4, .4, top, 7.0, .05)); for (const z of [2.3, .6, -1.1, -2.8]) m.add('grey', slab([[z - .22, 0], [z + .22, 0], [z + .22, top], [z - .22, top]], s * X, s * (X + .24), .04)); for (const z of [1.45, -.25, -1.95]) m.add('glass', box(s * X, 2.1, z, .06, .75, 1.05, .02)); m.add('deep', box(s * (X + .06), .0, -.4, .18, .5, 7.0, .04)); });
  m.add('pale', box(0, 0, -3.8, 8.2, top, .4, .05)); m.both(s => m.add('grey', box(s * 3.8, 0, -3.98, .5, top, .12, .03), box(s * 1.75, 0, -3.98, .3, top, .1, .03))); m.symbol(0, 2.25, -4.0, .72, 'back'); m.add('deep', box(0, 0, -3.98, 8.4, .5, .12, .03)); m.add('dark', box(2.75, .06, -4.02, .95, 1.95, .08, .02)); for (let i = 0; i < 4; i++) m.add('dark', box(-2.75, 1.5 + i * .3, -4.0, 1.2, .14, .06, 0)); m.add('dark', box(0, 0, -3.57, 7.0, top, .06, 0));
  // saw-tooth roof
  const teeth = 3, z1 = 3.08, d = 7.05 / teeth; for (let i = 0; i < teeth; i++) { const a = z1 - i * d; m.add('main', slab([[a, top], [a, top + 1.15], [a - .12, top + 1.2], [a - d, top + .22], [a - d, top]], -X - .12, X + .12, .05)); m.add('glass', box(0, top + .28, a, 7.4, .66, .08, 0)); for (let k = -3; k <= 3; k++) m.add('main', box(k * 1.05, top + .24, a + .03, .09, .74, .08, 0)); }
  m.symbol(0, top + .74, z1 - d * 2.525, .8, 'up', { lean: .41, deep: .1 });
  // gate: two pylons and a deep lintel that hides the raised door
  m.both(s => { m.add('main', slab([[3.1, 0], [4.0, 0], [4.0, 3.9], [3.85, 5.0], [3.1, 5.0]], s * door, s * 4.35, .08)); m.add('deep', box(s * 3.42, .0, 3.98, 1.55, .5, .1, .03), box(s * 3.42, 2.3, 3.98, 1.0, 1.1, .08, .03)); m.add('cream', ball(s * 3.42, 4.35, 3.95, .24, 1, 1, .5, 10)); m.add('dark', box(s * 3.42, 2.45, 4.0, .75, .12, .08, 0), box(s * 3.42, 2.75, 4.0, .75, .12, .08, 0), box(s * 3.42, 3.05, 4.0, .75, .12, .08, 0)); });
  m.both(s => { for (let i = 0; i < 4; i++) m.add(i % 2 ? 'black' : 'yellow', box(s * (door + .1), i * .7, 3.97, .26, .7, .12, 0)); });
  m.add('main', box(0, 2.95, 3.78, 5.0, 2.72, .44, .06), box(0, 5.6, 3.75, 3.4, .2, .5, .05)); stripes(m, -2.4, 2.4, 2.98, 3.42, 4.0); m.symbol(0, 4.4, 4.0, .68, 'front', { deep: .03 }); m.both(s => m.add('deep', box(s * 1.75, 3.75, 3.99, .7, 1.2, .06, .02)));
  // chimneys on the left, fan house on the right
  for (const z of [-2.2, -3.2]) { m.add('grey', rod([3.35, 3.5, z], [3.35, 5.6, z], .36, 14, .28)); m.add('cream', rod([3.35, 5.0, z], [3.35, 5.25, z], .325, 14, .31)); m.add('black', rod([3.35, 5.58, z], [3.35, 5.63, z], .22, 12)); }
  m.add('grey', box(-3.1, 3.4, -2.7, 1.9, 1.35, 1.9, .06)); m.add('dark', lathe([[.76, 0], [.82, 0], [.82, .3], [.7, .3], [.7, .06], [0, .06]], 18).translate(-3.1, 4.74, -2.7));
  m.mark('exit', 0, 0, 7.4).mark('inside', 0, .05, -.4);
  // gantry crane that reaches over the yard
  m.part('crane', [3.4, 5, 3.5]); m.add('yellow', rod([3.4, 4.95, 3.5], [3.4, 5.15, 3.5], .4, 12), box(3.4, 5.1, 3.5, .5, .7, .5, .04), box(3.4, 5.55, 3.75, .26, .26, 2.6, .03)); m.add('grey', box(3.4, 5.4, 2.45, .55, .5, .55, .04)); m.add('dark', rod([3.4, 5.55, 4.85], [3.4, 4.35, 4.85], .03, 4), box(3.4, 5.4, 4.85, .36, .16, .36, .02)); m.add('steel', box(3.4, 4.15, 4.85, .3, .26, .3, .04), new THREE.TorusGeometry(.13, .04, 5, 10, 4.4).translate(3.4, 4.02, 4.85));
  m.part('door', [0, 0, 0]); m.add('steel', box(0, .02, 3.32, door * 2 + .1, 2.98, .12, 0)); for (let i = 1; i < 8; i++) m.add(i % 2 ? 'grey' : 'pale', box(0, .1 + i * .36, 3.4, door * 2, .27, .08, .03)); stripes(m, -door, door, .03, .4, 3.4, .3);
  const f = [-3.1, 4.95, -2.7]; m.part('spin', f); m.add('steel', rod([f[0], 4.82, f[2]], [f[0], 5.05, f[2]], .16, 8)); for (let i = 0; i < 4; i++) m.add('cream', box(.36, -.02, 0, .56, .05, .26, 0).rotateX(.3).rotateY(i * Math.PI / 2).translate(...f));
  return m.done([9, 5.8, 8], { lift: 2.75, boxes: [[-4.35, 0, -4, -3.7, 3.45, 3.1], [3.7, 0, -4, 4.35, 3.45, 3.1], [-3.7, 0, -4, 3.7, 3.45, -3.55], [-4.35, 0, 3.1, -door, 5, 4], [door, 0, 3.1, 4.35, 5, 4], [-door, 2.95, 3.5, door, 5.8, 4], [-4.2, 3.45, -4, 4.2, 4.6, 3.1]] });
}

export function airport(m) {
  m.add('asphalt', box(0, 0, 0, 4.8, .07, 18, 0)); m.both(s => { m.add('main', box(s * 2.4, 0, 0, .2, .13, 18, .03)); m.add('cream', box(s * 1.95, .05, 1.2, .1, .035, 15.4, 0)); for (let i = 0; i < 8; i++) m.add('yellow', ball(s * 2.4, .14, -6 + i * 2.1, .11, 1, .9, 1, 6)); });
  for (let i = 0; i < 6; i++) m.add('cream', box(0, .05, .6 + i * 1.3, .22, .035, .75, 0)); for (let i = -3; i <= 3; i++) m.add('cream', box(i * .5, .05, 8.35, .28, .035, 1.0, 0)); for (const z of [-.4, 5.6]) m.both(s => m.add('cream', arch([[-.12, -.6], [.12, -.6], [.12, .6], [-.12, .6]], 0, .035, 0).rotateZ(s * .7).translate(s * .42, 0, 0).rotateX(-Math.PI / 2).translate(0, .05, z)));
  m.symbol(0, .07, -2.8, 1.15); m.mark('start', 0, .07, -2.8).mark('exit', 0, .07, -2.8);
  // round hangar across the end of the strip
  const half = Array.from({ length: 13 }, (_, i) => { const a = i / 12 * Math.PI; return [Math.cos(a) * 1.55 + .85, .35 + Math.sin(a) * 1.5]; }); m.add('main', arch([[2.4, 0], ...half, [-.7, 0]], -8.95, -6.95, .06)); m.add('deep', ...[-8.6, -7.95, -7.3].map(z => arch([[2.45, 0], ...half.map(([x, y]) => [.85 + (x - .85) * 1.035, .35 + (y - .35) * 1.04]), [-.75, 0]], z - .07, z + .07, 0)));
  m.add('steel', box(.85, .05, -6.93, 2.3, 1.2, .08, .02)); for (let i = -2; i <= 2; i++) m.add('grey', box(.85 + i * .44, .08, -6.88, .34, 1.1, .05, .02)); m.symbol(.85, 1.55, -6.95, .24, 'front');
  // tower
  const x = -1.55, z = -8.05; m.add('pale', slab([[z - .7, 0], [z + .7, 0], [z + .52, 3.3], [z - .52, 3.3]], x - .62, x + .62, .05)); m.both(s => m.add('main', box(x + s * .56, 0, z, .16, 3.2, .7, .03))); for (const y of [.9, 1.7, 2.5]) m.add('glass', box(x, y, z + .62 - y * .05, .42, .3, .12, .02)); m.add('grey', box(x, 3.25, z, 1.7, .16, 1.7, .04));
  const cab = (w0, w1, y0, y1, c) => new THREE.CylinderGeometry(w1, w0, y1 - y0, 8).rotateY(Math.PI / 8).translate(x, (y0 + y1) / 2, z); m.add('glass', cab(.66, .84, 3.4, 4.1)); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + Math.PI / 8; m.add('main', rod([x + Math.sin(a) * .67, 3.4, z + Math.cos(a) * .67], [x + Math.sin(a) * .86, 4.12, z + Math.cos(a) * .86], .05, 5)); } m.add('main', cab(.98, .82, 4.08, 4.34)); m.symbol(x, 4.34, z - .02, .42);
  m.add('dark', rod([x + .6, 4.3, z - .5], [x + .6, 5.1, z - .5], .025, 5)); m.add('steel', rod([2.2, 0, -6.5], [2.2, 2.6, -6.5], .045, 6)); for (let i = 0; i < 4; i++) m.add(i % 2 ? 'cream' : 'flag', rod([2.2 + i * .28, 2.45 - i * .05, -6.5], [2.48 + i * .28, 2.4 - i * .05, -6.5], .2 - i * .03, 8, .17 - i * .03)); for (const [a, b] of [[-.55, -6.7], [-.95, -6.65], [-.72, -6.3]]) m.add(a < -.9 ? 'yellow' : 'deep', rod([a, .06, b], [a, .6, b], .18, 10));
  m.part('spin', [x, 4.6, z]); m.add('steel', rod([x, 4.3, z], [x, 4.75, z], .06, 6)); m.add('cream', new THREE.SphereGeometry(.62, 12, 4, 0, Math.PI * 2, 0, .85).scale(1, .8, .75).rotateX(-Math.PI / 2 + .25).translate(x, 4.95, z + .55), box(x, 4.72, z, .5, .3, .12, .02));
  return m.done([5, 5.2, 18], { boxes: [[-.75, 0, -9, 2.45, 1.85, -6.9], [-2.4, 0, -8.9, -.8, 3.4, -7.2], [-2.45, 3.25, -8.95, -.65, 4.35, -7.15]] });
}

/** A puddle of dark plastic with what is left of the vehicle sticking out. */
export function wreck(m, kind) {
  const air = kind === 'fighter' || kind === 'bomber' || kind === 'transport', big = { jeep: .8, tank: 1.05, apc: 1, fighter: .85, bomber: 1.1, transport: 1.1 }[kind] ?? 1;
  const lump = (x, z, rx, h, rz, seed, colour) => { const g = new THREE.SphereGeometry(1, 20, 9, 0, Math.PI * 2, 0, Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), y = p.getY(i), k = (1 + (1 - y) * (.16 * Math.sin(a * 3 + seed) + .1 * Math.sin(a * 5 + seed * 2.3))) * (y < .3 ? 1.12 : 1 - .16 * y); p.setXYZ(i, p.getX(i) * k * rx, Math.max(0, Math.min(1, y * 1.25) ** .85 * (.8 + .2 * y) * h * (1 + .22 * Math.sin(a * 2 + seed * 3))), p.getZ(i) * k * rz); } g.computeVertexNormals(); m.add(colour, g.translate(x, 0, z)); };
  const c = m.c, char = c.black.clone().lerp(c.grey, .12), ash = c.black.clone().lerp(c.grey, .3), r = big;
  lump(0, 0, 1.75 * r, .16, 2.6 * r, 1, 'black'); lump(.1, -.3, 1.15 * r, .95 * r, 1.8 * r, 2.4, char); lump(-.3 * r, .9 * r, .8 * r, .6 * r, .9 * r, 4, char);
  const wheel = (x, y, z, tilt, a = .4) => m.add('black', new THREE.CylinderGeometry(.48 * r, .5 * r, .3, 12).rotateX(tilt).rotateY(a).translate(x * r, y * r, z * r));
  if (air) { m.add(ash, box(0, 0, 0, 2.6 * r, .12, .95 * r, .04).rotateZ(.42).translate(1.35 * r, .3 * r, .3 * r), box(0, 0, 0, 1.9 * r, .12, .85 * r, .04).rotateZ(-.15).rotateY(.3).translate(-1.6 * r, .22 * r, .1 * r), box(0, 0, 0, .12, 1.3 * r, .9 * r, .04).rotateZ(-.3).rotateX(-.25).translate(0, .45 * r, -1.9 * r)); for (const a of [.5, 2.5]) m.add('black', box(0, 0, 0, .16, .9 * r, .05, 0).rotateZ(a).rotateX(-.4).translate(0, .75 * r, 1.75 * r)); }
  else { wheel(1.15, .32, 1.1, .5); wheel(-1.2, .25, -1.2, -.35, -.5); wheel(.9, .4, -1.5, 1.2, .9); }
  if (kind === 'tank') m.add(ash, rod([.2, .75, .4], [.5, .95, 1.7], .17, 10), rod([.5, .95, 1.7], [.75, .35, 2.7], .16, 10, .2)); else if (kind === 'apc') m.add(ash, box(0, 0, 0, 1.6, .12, 1.2, .04).rotateX(.5).translate(-.1, .7, -1.9)); else if (kind === 'jeep') m.add(ash, rod([-.6, .3, .5], [-.5, 1.15, .3], .06, 6), rod([.5, .3, .5], [.35, 1.0, .25], .06, 6), rod([-.5, 1.15, .3], [.35, 1.0, .25], .06, 6));
  return m.done([(air ? 5 : 4) * r, 1.1 * r, 5.4 * r].map(v => +v.toFixed(2)));
}
