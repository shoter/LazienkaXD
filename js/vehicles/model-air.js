// Fighter, bomber, transport and the parachute. The planes stand level on their wheels; `gear` can be shrunk to nothing in flight (gear.scale).
import { box, rod, ball, wing, hull, lathe } from './modelkit.js';
import * as THREE from 'three';

const pair = (m, colour, sections) => m.both(s => m.add(colour, wing(sections.map(([x, ...q]) => [s * x, ...q]))));
/** Propeller with n blades round x, y, z, looking forwards. */
function prop(m, x, y, z, r, n = 3, spinner = 'cream') {
  m.part('props', [x, y, z]); const k = r / .95; m.add(spinner, lathe([[.2 * k, -.08], [.19 * k, .06], [.12 * k, .22 * k], [0, .32 * k]], 10).rotateX(Math.PI / 2).translate(x, y, z));
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, put = g => g.rotateZ(a).translate(x, y, z); m.add('dark', put(box(0, .1, 0, .2 * k, r * .72, .05, 0).rotateY(.35))); m.add('yellow', put(box(0, .1 + r * .72, 0, .2 * k, r * .28 - .1, .05, 0).rotateY(.35))); }
  m.on();
}
/** Undercarriage: legs [x, z, top y, wheel radius]. */
function gear(m, legs) { m.part('gear', [0, 1.2, 0]); for (const [x, z, top, r] of legs) { const w = r * .55; m.add('steel', rod([x, r, z], [x, top, z], .055, 6)); m.add('dark', rod([x - w / 2, r, z], [x + w / 2, r, z], r, 12)); m.add('light', rod([x - w / 2 - .02, r, z], [x + w / 2 + .02, r, z], r * .5, 8)); } m.on(); }
const engine = (m, x, y, z0, z1, r) => { m.add('main', hull([[z1, y, r * .82, r * .82], [z1 - .1, y, r, r], [z1 - .7, y, r, r], [z0, y, r * .3, r * .45]], 12, 2, x)); m.add('dark', rod([x, y, z1 - .02], [x, y, z1 + .02], r * .74, 12)); };

export function fighter(m) {
  const y = 1.25;
  m.add('main', hull([[2.2, y, .44, .44], [2.08, y, .52, .52], [1.2, y, .54, .57], [.3, y + .02, .5, .6], [-.9, y + .08, .36, .48], [-2.0, y + .2, .17, .29], [-2.5, y + .25, .05, .17]], 16)); m.add('dark', rod([0, y, 2.18], [0, y, 2.23], .38, 14));
  m.add('cream', hull([[-1.02, y + .09, .355, .47], [-1.05, y + .092, .365, .48], [-1.38, y + .125, .315, .425], [-1.41, y + .127, .3, .41]], 16));
  m.add('glass', ball(0, 1.76, -.02, .32, 1, 1, 2.1, 12)); for (const [z, r] of [[.24, .315], [-.22, .32]]) m.add('main', new THREE.TorusGeometry(r, .035, 5, 14, Math.PI).translate(0, 1.76, z)); m.add('main', hull([[-.4, 1.72, .26, .28], [-1.2, 1.62, .1, .16]], 10));
  pair(m, 'main', [[0, 1.0, 1.15, 1.7, .26], [1.5, 1.08, .98, 1.3, .2], [2.7, 1.2, .72, .85, .13], [3.08, 1.25, .48, .38, .06]]); pair(m, 'main', [[0, 1.5, -1.68, .85, .12], [1.05, 1.52, -1.86, .55, .08], [1.25, 1.52, -2.0, .28, .04]]);
  m.add('main', wing([[0, 1.45, -1.3, 1.25, .14], [0, 2.15, -1.8, .8, .1], [0, 2.4, -2.05, .42, .05]], true)); m.add('light', wing([[0, 1.5, -2.36, .24, .1], [0, 2.2, -2.42, .22, .08]], true)); m.add('deep', box(0, .55, .1, .42, .3, 1.0, .08)); pair(m, 'deep', [[1.5, 1.08, -.18, .28, .1], [2.6, 1.19, -.02, .25, .08]]);
  m.both(s => { for (const x of [1.15, 1.4]) m.add('dark', rod([s * x, 1.05, .6], [s * x, 1.05, 1.42], .055, 6)); m.mark('muzzles', s * 1.27, 1.05, 1.5);
    m.symbol(s * 1.98, 1.2, .36, .31, 'up', { deep: .05 }); m.symbol(s * 1.98, 1.07, .36, .31, 'down', { deep: .05 }); for (let i = 0; i < 4; i++) m.add('dark', box(s * .52, 1.38, 1.75 - i * .2, .1, .08, .12, 0)); });
  prop(m, 0, y, 2.28, .95); gear(m, [[-.95, .75, 1.0, .33], [.95, .75, 1.0, .33], [0, 1.7, .9, .24]]); m.mark('seat', 0, 2.0, 0); return m.done([6.2, 2.45, 5.2]);
}

export function bomber(m) {
  m.add('main', hull([[2.75, 1.42, .44, .46], [2.2, 1.48, .52, .6], [.6, 1.5, .54, .62], [-1.2, 1.54, .46, .52], [-2.6, 1.68, .27, .32], [-3.1, 1.7, .2, .23]], 16)); m.add('glass', ball(0, 1.42, 2.74, .44, 1, 1.03, 1.35, 12)); for (const a of [0, Math.PI / 2]) m.add('main', new THREE.TorusGeometry(.45, .03, 4, 12, Math.PI).rotateX(Math.PI / 2).scale(1, 1, 1.35).rotateZ(a).translate(0, 1.42, 2.74));
  m.add('glass', ball(0, 2.0, 1.75, .36, 1, .75, 1.5, 12)); m.add('main', new THREE.TorusGeometry(.33, .035, 5, 12, Math.PI).translate(0, 1.99, 1.75), rod([0, 2.27, 1.35], [0, 2.27, 2.0], .03, 5));
  const gun = (y, z, r, dz) => { m.add('glass', ball(0, y, z, r, 1, .9, 1, 10)); m.both(s => m.add('dark', rod([s * r * .45, y + r * .3, z], [s * r * .45, y + r * .55, z + dz], .04, 5))); }; gun(2.08, -.35, .32, -.8); gun(1.72, -3.12, .24, -.6);
  pair(m, 'main', [[0, 1.42, 1.3, 1.8, .34], [2.4, 1.52, 1.05, 1.35, .24], [3.8, 1.66, .74, .85, .13], [4.2, 1.7, .5, .4, .06]]); pair(m, 'main', [[0, 1.8, -2.15, .95, .14], [1.55, 1.8, -2.3, .75, .1]]);
  m.both(s => {
    for (const x of [1.35, 2.68]) { engine(m, s * x, 1.5, -.35, 1.75, .3); prop(m, s * x, 1.5, 1.8, .6, 3, 'light'); }
    m.add('main', wing([[s * 1.56, 1.28, -2.45, .6, .08], [s * 1.56, 1.6, -2.15, 1.0, .12], [s * 1.56, 2.2, -2.3, .85, .1], [s * 1.56, 2.6, -2.6, .42, .05]], true)); m.symbol(s * 1.61, 1.9, -2.68, .25, s > 0 ? 'left' : 'right', { deep: .06 }); m.symbol(s * 3.32, 1.675, .36, .29, 'up', { deep: .05 }); m.symbol(s * 3.32, 1.56, .36, .29, 'down', { deep: .05 });
    m.add('deep', box(s * .2, .84, .35, .36, .1, 1.9, .03)); m.add('cream', box(s * .5, 1.5, -.75, .06, .5, .28, .02));
  });
  pair(m, 'deep', [[.75, 1.45, -.3, .28, .12], [3.6, 1.64, .02, .25, .08]]);
  m.add('black', rod([0, .84, .75], [0, .84, -.1], .13, 8), ball(0, .84, .78, .13, 1, 1, 1.4, 8)); m.mark('muzzles', 0, .7, .3);
  gear(m, [[-1.35, .75, 1.4, .36], [1.35, .75, 1.4, .36], [0, 2.3, 1.2, .24]]); m.mark('seat', 0, 2.4, 1.75); return m.done([8.4, 2.65, 6.95]);
}

export function transport(m) {
  const y = 1.32; // a fat, square body hanging under its wing
  m.add('main', hull([[3.2, 1.08, .16, .14], [3.12, 1.1, .38, .33], [2.9, 1.16, .6, .54], [2.3, y, .76, .74], [1.9, y, .78, .78], [-1.4, y, .78, .78], [-2.3, 1.62, .5, .55], [-3.15, 1.92, .16, .26]], 20, 3.2)); m.add('glass', hull([[2.95, 1.62, .4, .06], [2.5, 1.92, .56, .24], [2.3, 2.0, .6, .28], [1.7, 2.02, .6, .28]], 16, 3)); m.add('main', hull([[2.2, 2.05, .61, .28], [1.0, 2.1, .62, .28], [-.6, 2.02, .5, .2]], 16, 3)); m.both(s => m.add('main', rod([s * .2, 1.68, 2.98], [s * .2, 2.27, 2.35], .035, 5)));
  pair(m, 'main', [[0, 2.18, 1.25, 1.7, .34], [1.9, 2.2, 1.15, 1.4, .26], [3.6, 2.26, .8, .9, .14], [4, 2.28, .55, .4, .06]]); pair(m, 'main', [[0, 2.05, -2.25, .95, .14], [1.45, 2.05, -2.45, .62, .08], [1.6, 2.05, -2.6, .3, .04]]);
  m.add('main', wing([[0, 1.9, -1.35, 1.95, .2], [0, 2.3, -2.05, 1.2, .16], [0, 3.05, -2.5, .75, .09], [0, 3.2, -2.68, .42, .05]], true)); m.add('light', wing([[0, 2.15, -3.18, .3, .12], [0, 3.0, -3.18, .24, .08]], true));
  m.both(s => {
    engine(m, s * 1.75, 2.1, -.4, 1.8, .4); prop(m, s * 1.75, 2.1, 1.86, .85, 4, 'cream'); m.add('deep', hull([[1.0, .72, .06, .1], [.6, .68, .26, .28], [-.5, .68, .26, .28], [-1.0, .72, .06, .1]], 10, 2.4, s * .78)); m.symbol(s * 2.95, 2.3, .4, .34, 'up', { deep: .05 }); m.symbol(s * 2.95, 2.18, .4, .34, 'down', { deep: .05 }); m.symbol(s * .09, 2.72, -2.85, .24, s > 0 ? 'left' : 'right', { deep: .06 });
    for (const z of [1.5, .95, .4, -.15]) m.add('glass', box(s * .765, 1.42, z, .06, .26, .26, .02)); m.add('deep');
  });
  pair(m, 'deep', [[2.25, 2.21, -.06, .28, .12], [3.5, 2.26, .04, .25, .08]]);
  // paratroopers' door on the left, behind the wing
  m.add('yellow', box(.765, .74, -.95, .06, 1.22, .96, 0)).add('black', box(.79, .82, -.95, .05, 1.06, .8, 0)).add('dark', rod([.84, 1.93, -.4], [.84, 1.93, -1.5], .035, 5), box(.92, .68, -.95, .3, .07, .8, .02)); m.symbol(-.78, 1.32, -.95, .36, 'right', { deep: .05 });
  gear(m, [[-.98, .3, .6, .36], [.98, .3, .6, .36], [0, 2.35, .8, .26]]); m.mark('exit', 1.35, .72, -.95).mark('muzzles', 0, .5, 0).mark('seat', 0, 2.2, 2.1); return m.done([8, 3.2, 6.35]);
}

export function chute(m) {
  const n = 12, r = 1.7, yy = 2.9; // gores in two colours, both faces drawn
  for (let i = 0; i < n; i++) { const g = new THREE.SphereGeometry(r, 2, 5, i / n * Math.PI * 2, Math.PI * 2 / n, .1, 1.32).scale(1, .78, 1), p = g.attributes.position; for (let k = 0; k < p.count; k++) if (k % 3 === 1 && k > 11) p.setY(k, p.getY(k) + .07); g.computeVertexNormals(); g.translate(0, yy, 0); const inner = g.clone(), q = inner.index, no = inner.attributes.normal; for (let k = 0; k < q.count; k += 3) { const t = q.getX(k); q.setX(k, q.getX(k + 1)); q.setX(k + 1, t); } for (let k = 0; k < no.count; k++) no.setXYZ(k, -no.getX(k), -no.getY(k), -no.getZ(k)); inner.scale(.99, .99, .99).translate(0, .01 * yy, 0); m.add(i % 2 ? 'cream' : 'main', g, inner); }
  const Y = yy + r * .78 * Math.cos(1.42); for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * Math.PI * 2, R = r * Math.sin(1.42) * .97; m.add('cream', rod([Math.cos(a) * .12, .5, Math.sin(a) * .08], [Math.cos(a) * R, Y + .03, Math.sin(a) * R], .016, 3)); }
  m.both(s => m.add('cream', rod([s * .16, 0, 0], [s * .1, .52, 0], .03, 4))); return m.done([3.4, 4.25, 3.4]);
}
