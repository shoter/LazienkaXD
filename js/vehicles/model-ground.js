// Jeep, tank and APC.
import { box, rod, limb, ball, slab, tier, lathe } from './modelkit.js';
import * as THREE from 'three';

/** Axles, front to back, each one a part that rolls; the wheels stand at x on both sides. */
export function axles(m, zs, x, r, w, { y = r, n = 14, track = false } = {}) {
  for (const z of zs) {
    m.part('wheels', [0, y, z]);
    m.both(s => { const turn = g => g.rotateZ(-s * Math.PI / 2).translate(s * x, y, z), b = r * .16;
      if (track) m.add('main', turn(lathe([[r, -w / 2], [r, w / 2 - b], [r - b, w / 2], [r * .6, w / 2], [r * .5, w / 2 - .06], [0, w / 2 + .04]], n)));
      else m.add('dark', turn(lathe([[0, -w / 2], [r - b, -w / 2], [r, -w / 2 + b], [r, w / 2 - b], [r - b, w / 2], [r * .6, w / 2], [r * .56, w / 2 - .06]], n)));
      if (!track) m.add('main', turn(lathe([[r * .6, w / 2 - .07], [r * .5, w / 2 - .05], [r * .24, w / 2 + .03], [0, w / 2 + .04]], 10)));
      m.add('deep', box(s * (x + w / 2), y - r * .09, z, .05, r * .18, r * 1.02, 0), box(s * (x + w / 2), y - r * .51, z, .05, r * 1.02, r * .18, 0)); });
  }
  return m.on();
}
/** Toy soldier from the hips up, or whole when `feet` is given; hands at [x, y, z] for right and left. y: hips. */
export function crew(m, x, y, z, hands, feet) {
  const t = new THREE.CapsuleGeometry(.2, .3, 3, 10).scale(1.08, 1, .8).translate(x, y + .3, z); m.add('main', t, ball(x, y + .76, z + .02, .125, 1, 1.1, 1, 8), rod([x, y + .5, z], [x, y + .7, z], .07, 6));
  m.add('main', lathe([[.21, -.02], [.2, .03], [.17, .1], [.1, .16], [0, .18]], 12).translate(x, y + .79, z)); // helmet
  [-1, 1].forEach((s, i) => { const h = hands[i], a = [x + s * .25, y + .5, z], e = [(a[0] + h[0]) / 2 + s * .12, (a[1] + h[1]) / 2 - .12, (a[2] + h[2]) / 2 - .04]; m.add('main', limb(a, e, .07), limb(e, h, .06)); });
  if (feet !== undefined) m.both(s => m.add('main', limb([x + s * .12, y, z], [x + s * .15, feet + .12, z - .02], .095), box(x + s * .15, feet, z + .05, .15, .12, .3, .04)));
  else m.both(s => m.add('main', limb([x + s * .12, y + .05, z], [x + s * .13, y + .08, z + .5], .1), limb([x + s * .13, y + .08, z + .5], [x + s * .13, y - .3, z + .62], .08)));
}
/** Heavy machine gun on its pivot x, y, z; returns the z of its muzzle. */
export function heavy(m, x, y, z, k = 1) {
  m.add('dark', box(x, y - .11 * k, z + .05 * k, .2 * k, .24 * k, .85 * k, .03), rod([x, y, z + .45 * k], [x, y, z + 1.0 * k], .095 * k, 8), rod([x, y, z + 1 * k], [x, y, z + 1.85 * k], .055 * k, 8), rod([x, y, z + 1.78 * k], [x, y, z + 1.95 * k], .08 * k, 8), box(x, y + .12 * k, z + .3 * k, .05 * k, .09 * k, .06 * k, 0));
  m.add('deep', box(x + .24 * k, y - .2 * k, z + .1 * k, .24 * k, .3 * k, .36 * k, .02)); m.both(s => m.add('dark', rod([x + s * .09 * k, y - .1 * k, z - .5 * k], [x + s * .09 * k, y + .14 * k, z - .5 * k], .03 * k, 6))); m.add('dark', box(x, y - .02 * k, z - .46 * k, .24 * k, .06 * k, .14 * k, 0));
  return z + 1.95 * k;
}
const lamp = (m, x, y, z, r = .15) => m.add('dark', rod([x, y, z - .1], [x, y, z + .03], r * 1.25, 10)).add('cream', ball(x, y, z + .02, r, 1, 1, .5, 8));
const hatch = (m, x, y, z, r) => m.add('deep', rod([x, y - .03, z], [x, y + .07, z], r, 12)).add('dark', box(x, y + .06, z - r * .3, r * .7, .06, .07, 0));

export function jeep(m) {
  m.add('dark', box(0, .42, 0, 1.3, .22, 4.3)); m.both(s => m.add('dark', rod([0, .5, s * 1.5], [s * 1.1, .5, s * 1.5], .08, 6)));
  // bonnet, open tub with a cut for the door, mudguards
  m.add('main', slab([[.6, .62], [2.2, .62], [2.28, 1.26], [.6, 1.42]], -.86, .86, .07), box(0, .6, -.8, 2.1, .1, 2.9, .03), box(0, .64, -2.2, 2.3, .8, .14), box(0, .64, .62, 2.3, .8, .12));
  m.both(s => { m.add('main', slab([[-2.27, .62], [.68, .62], [.68, 1.44], [.4, 1.44], [.12, .98], [-.5, .98], [-.74, 1.44], [-2.27, 1.44]], s * 1.05, s * 1.19, .03));
    m.add('main', slab([[.62, .68], [.74, 1.1], [2.2, 1.1], [2.36, .86], [2.36, .98], [2.24, 1.22], [.68, 1.22], [.5, .68]], s * .84, s * 1.44, .025), slab([[-2.24, .92], [-2.05, 1.14], [-.95, 1.14], [-.76, .92], [-.8, 1.1], [-.95, 1.24], [-2.05, 1.24], [-2.24, 1.1]], s * 1.16, s * 1.46, .02));
    lamp(m, s * .62, 1.0, 2.27, .16); m.add('deep', box(s * .5, .72, -.35, .62, .3, .6), box(s * .5, .9, -.66, .62, .62, .13)); m.add('dark', box(s * .8, .6, 2.45, .1, .34, .1, 0)); });
  for (let i = -2; i <= 2; i++) m.add('dark', box(i * .16, .74, 2.24, .075, .42, .04, 0));
  m.add('deep', box(0, .5, 2.42, 2.5, .22, .16, .04), box(0, .5, -2.36, 2.0, .18, .12, .03)); m.symbol(0, 1.33, 1.35, .4, 'up', { lean: -.09, deep: .06 });
  // windscreen, wheel, driver
  m.both(s => m.add('main', rod([s * .98, 1.4, .66], [s * .98, 2.02, .46], .055, 6))); for (const [y, z] of [[1.46, .64], [2.02, .46]]) m.add('main', rod([-1.02, y, z], [1.02, y, z], .055, 6)); m.add('main', rod([0, 1.46, .64], [0, 2.02, .46], .035, 6));
  m.add('dark', new THREE.TorusGeometry(.21, .035, 5, 12).rotateX(-.6).translate(.5, 1.42, .22)); crew(m, .5, 1.05, -.38, [[.32, 1.42, .16], [.68, 1.42, .16]]);
  m.add('dark', rod([-.35, 1.1, -2.27], [-.35, 1.1, -2.52], .47, 14)).add('main', rod([-.35, 1.1, -2.5], [-.35, 1.1, -2.55], .2, 10)); m.add('deep', box(.7, .72, -2.38, .5, .66, .22, .04));
  axles(m, [1.5, -1.5], 1.2, .52, .38, { y: .52 });
  m.add('dark', rod([0, .68, -1.25], [0, 1.95, -1.25], .09, 8, .06)); m.both(s => m.add('dark', rod([s * .35, .68, -1.4], [0, 1.3, -1.25], .045, 5))); m.mark('seat', 0, 2.35, -1.3);
  const Z = -1.25, y = 2.05, t = m.part('turret', [0, .7, Z]); m.add('dark', box(0, 1.86, Z, .3, .14, .18, .02)); crew(m, 0, 1.55, -1.9, [[-.09, y, Z - .5], [.09, y, Z - .5]], .7);
  m.part('barrel', [0, y, Z], t); m.mark('muzzles', 0, y, heavy(m, 0, y, Z)); return m.done([2.95, 2.55, 5]);
}

export function tank(m) {
  const run = [[-2.55, .1], [-2.35, 0], [2.1, 0], [2.75, .38], [3, .72], [2.92, 1.02], [2.65, 1.18], [-2.6, 1.18], [-2.98, 1.0], [-3.05, .72]];
  m.both(s => {
    m.add('dark', slab(run.map(([z, y]) => [z * .985, .03 + y * .96]), s * .98, s * 1.64, .04));
    for (let i = 0; i < run.length; i++) { const a = run[i], b = run[(i + 1) % run.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / .31)), ang = Math.atan2(b[1] - a[1], b[0] - a[0]); if (a[1] > 1.1 && b[1] > 1.1) continue; for (let k = 0; k < n; k++) { const f = (k + .5) / n; m.add('black', new THREE.BoxGeometry(.7, .09, .13).rotateX(-ang).translate(s * 1.31, Math.max(.045, a[1] + (b[1] - a[1]) * f), a[0] + (b[0] - a[0]) * f)); } }
    m.add('main', box(s * 1.33, 1.2, -.02, .74, .1, 6.1, .03), slab([[-2.5, .84], [2.3, .84], [2.75, 1.24], [-2.75, 1.24]], s * 1.63, s * 1.7, .02)); for (const z of [-1.5, 0, 1.4]) m.add('deep', box(s * 1.69, .86, z, .03, .36, .05, 0));
    m.add('main', box(s * 1.36, 1.3, -1.75, .5, .3, 1.3)); m.add('deep', box(s * 1.36, 1.3, 1.75, .44, .2, .8)); lamp(m, s * .82, 1.12, 2.66, .13); m.add('dark', rod([s * .62, 1.0, -2.8], [s * .62, 1.0, -3.08], .14, 8));
  });
  m.add('main', slab([[-2.85, .55], [2.35, .45], [2.85, .85], [1.95, 1.48], [-2.6, 1.48], [-2.95, 1.1]], -1.02, 1.02, .05)); m.add('deep', box(0, 1.46, -2.0, 1.7, .07, 1.05, .02)); for (let i = 0; i < 5; i++) m.add('dark', box(0, 1.5, -2.4 + i * .2, 1.5, .06, .08, 0));
  hatch(m, .5, 1.47, 1.55, .24); m.add('main', ball(-.52, 1.24, 2.3, .2, 1, 1, 1, 8)).add('dark', rod([-.52, 1.26, 2.4], [-.52, 1.3, 2.85], .05, 6)); m.both(s => m.add('dark', rod([s * .45, .68, 2.68], [s * .45, .68, 2.86], .08, 6)));
  axles(m, [1.75, .9, .05, -.8, -1.65], 1.62, .37, .14, { y: .42, track: true, n: 12 }); axles(m, [2.55, -2.62], 1.62, .27, .14, { y: .74, track: true, n: 10 });
  m.mark('seat', 0, 2.75, -.5);
  const t = m.part('turret', [0, 1.48, -.2]); m.add('deep', rod([0, 1.46, -.2], [0, 1.58, -.2], 1.0, 18));
  m.add('main', tier([[-.62, 1.2], [.62, 1.2], [1.12, .6], [1.18, -.7], [.8, -1.5], [-.8, -1.5], [-1.18, -.7], [-1.12, .6]].map(([x, z]) => [x, z]), [[1.56, .97, -.2], [1.7, 1, -.2], [2.24, .84, -.26], [2.3, .78, -.26]]));
  m.add('deep', box(0, 1.68, -1.92, 1.3, .42, .5, .05)); m.add('main', rod([.48, 2.26, -.2], [.48, 2.46, -.2], .33, 12)); hatch(m, .48, 2.46, -.2, .25); m.add('dark', box(.48, 2.3, .13, .2, .1, .06, 0), rod([-.75, 2.2, -1.1], [-.8, 2.72, -2.0], .025, 5)); m.symbol(-.25, 2.3, -.72, .42);
  m.both(s => m.symbol(s * 1.085, 1.93, -.3, .24, s > 0 ? 'left' : 'right', { lean: -.32, deep: .05 }));
  m.part('barrel', [0, 1.9, .85], t); m.add('main', slab([[.7, 1.66], [1.28, 1.7], [1.36, 1.9], [1.28, 2.1], [.7, 2.14]], -.5, .5, .06), rod([0, 1.9, 1.2], [0, 1.9, 2.1], .21, 12, .18), rod([0, 1.9, 2.1], [0, 1.9, 3.7], .14, 12), rod([0, 1.9, 3.62], [0, 1.9, 4.05], .22, 12)); m.add('dark', rod([0, 1.9, 4.0], [0, 1.9, 4.06], .13, 10), rod([-.32, 1.86, 1.3], [-.32, 1.86, 1.65], .045, 6), box(0, 1.84, 3.74, .47, .12, .16, 0));
  m.mark('muzzles', 0, 1.9, 4.1); return m.done([3.45, 2.55, 6.15]);
}

export function apc(m) {
  m.add('deep', slab([[-2.8, .5], [2.3, .5], [2.75, .85], [2.75, 1.3], [-2.8, 1.3]], -.92, .92, .05));
  m.add('main', slab([[-2.95, 1.02], [2.62, 1.02], [3.08, 1.34], [1.85, 2.12], [-2.75, 2.12], [-2.95, 1.9]], -1.5, 1.5, .1), box(0, 2.1, -1.0, 2.2, .1, 3.2, .04));
  m.both(s => {
    for (const z of [2.0, 0, -2.0]) m.add('main', slab([[z - .82, .92], [z - .56, 1.22], [z + .56, 1.22], [z + .82, .92], [z + .86, 1.02], [z + .6, 1.34], [z - .6, 1.34], [z - .86, 1.02]], s * 1.4, s * 1.62, .02));
    m.add('glass', box(s * .56, 1.62, 2.45, .78, .34, .1, .02)); lamp(m, s * 1.12, 1.3, 2.98, .16);
    m.add('deep', box(s * 1.5, 1.68, 1.15, .06, .3, .5, .02), box(s * 1.24, 2.1, 1.05, .4, .06, .6, .02)); for (const z of [-2.35, -1.75]) m.add('dark', box(s * 1.51, 1.76, z, .03, .12, .3, 0)); m.symbol(s * 1.5, 1.68, -.55, .33, s > 0 ? 'left' : 'right'); m.add('dark', rod([s * 1.52, 2.0, .7], [s * 1.52, 2.0, -.0], .03, 5));
    m.add('yellow', box(s * 1.18, 1.05, -2.96, .16, .16, .06, 0)); m.add('dark', rod([s * .45, .92, 2.65], [s * .45, .92, 2.95], .08, 6));
  });
  m.add('dark', box(-1.15, 2.12, 0, .3, .1, 1.3, .02)); m.symbol(0, 2.2, -1.75, .5); hatch(m, .62, 2.2, -.62, .27); hatch(m, -.62, 2.2, -.62, .27); m.add('dark', rod([-1.2, 2.1, -1.7], [-1.25, 2.7, -2.75], .025, 5), box(0, .78, -2.97, 1.7, 1.12, .05, 0));
  axles(m, [2.0, 0, -2.0], 1.27, .58, .42);
  m.part('ramp', [0, .74, -2.99]); m.add('main', box(0, .74, -3.03, 1.76, 1.24, .1, .03)); for (const y of [.92, 1.24, 1.56]) m.add('deep', box(0, y, -3.1, 1.4, .09, .06, 0)); m.on();
  m.mark('exit', 0, 0, -4.1).mark('seat', 0, 2.9, .5);
  const t = m.part('turret', [0, 2.16, .72]); m.add('deep', rod([0, 2.1, .72], [0, 2.22, .72], .62, 14)); m.add('main', tier([[-.3, .62], [.3, .62], [.58, .2], [.52, -.52], [-.52, -.52], [-.58, .2]], [[2.2, 1, .72], [2.52, .8, .7], [2.56, .72, .7]])); hatch(m, 0, 2.55, .55, .2);
  m.part('barrel', [0, 2.38, 1.1], t); m.add('deep', box(0, 2.24, 1.16, .42, .26, .3, .04)); m.mark('muzzles', 0, 2.38, heavyTip(m, 2.38, 1.3)); return m.done([3.25, 2.62, 6.15], { rampOpen: -2 });
}
/** Only the barrel of the heavy gun, for a closed turret. */
function heavyTip(m, y, z) { m.add('dark', rod([0, y, z - .1], [0, y, z + .55], .11, 8), rod([0, y, z + .5], [0, y, z + 1.4], .065, 8), rod([0, y, z + 1.3], [0, y, z + 1.5], .1, 8)); return z + 1.5; }
