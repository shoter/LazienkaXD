// The living room: the red army starts here. Size of the room, sofa and television bench as in the owner's drawing. The furniture is in living-*.js.
import { TOP, roof, laminate, casing, doorLeaf, blindWindow, radiator } from './common.js';
import { DECO, SHELL } from '../../kit.js';
import { Craft, TINY } from '../attic/craft.js';
import { dresser, kitchen, desk, cartons, small } from './living-things.js';
import { sofa, bed, table, television } from './living-seats.js';

const X0 = -9.32, Z0 = -6.45, X1 = -4.03, Z1 = -2.41, KNEE = 1.05, FOLD = -4.84; // FOLD: where the slope meets the ceiling
const REVEAL = X0 - .2, W0 = -4.52, POST = -3.47, D1 = -2.53, HEAD = 2.3; // the recess that window and balcony door share

export default {
  id: 'living', name: 'Living room', bounds: [[X0, Z0, X1, FOLD], [X0, FOLD, X1, Z1], [REVEAL, W0, X0, D1]], ceiling: TOP, ceilingAt: roof(Z0, -1), ambient: [.42, .44, .48], lamps: [{ x: -6.4, y: 2.2, z: -4.25, color: 0xfff3e8, power: .9, reach: 2.8 }],
  build(kit) {
    const c = new Craft(kit), P = (color, rough = .6, metal = 0) => kit.paint(color, { rough: [.15, .35, .6, .92].reduce((a, b) => Math.abs(b - rough) < Math.abs(a - rough) ? b : a), metal: metal && .8 }), T = { kit, c, P };
    shell(T); sofa(T); bed(T); table(T); television(T); dresser(T); kitchen(T); desk(T); cartons(T); small(T);
  },
};

function shell({ kit, c, P }) {
  const lit = (c, k) => kit.std(c, .95, { emissive: c, emissiveIntensity: k }), wall = lit(0xdad6cd, .05), white = P(0xe4e2dc, .45);
  kit.shell({ floor: laminate(kit, [152, 146, 138]), wall, skirt: kit.std(0xbdb4a8, .6) });
  kit.quad([X0, TOP, FOLD], [X1, TOP, FOLD], [X1, TOP, Z1], [X0, TOP, Z1], lit(0xd3d2ce, .1), SHELL);
  kit.quad([X0, KNEE, Z0], [X1, KNEE, Z0], [X1, TOP, FOLD], [X0, TOP, FOLD], lit(0xc8cb91, .06), SHELL); kit.quad([X0, 0, Z0 + .004], [X1, 0, Z0 + .004], [X1, KNEE, Z0 + .004], [X0, KNEE, Z0 + .004], kit.std(0xc3c485, .95), SHELL);
  // Window and balcony door in one recess; below the window the wall is flush with the room
  const flat = { cast: false }; kit.box(REVEAL, HEAD, W0, X0 + .0005, TOP, D1, wall, flat); kit.box(REVEAL, 0, W0, X0 + .0005, .8, POST, wall, flat); kit.box(REVEAL, .8, W0 - .03, X0 + .045, .825, POST + .03, P(0xcdc3b2, .5), flat);
  blindWindow(kit, REVEAL, POST, D1, .015, HEAD, 1); blindWindow(kit, REVEAL, W0, POST, .825, HEAD, 1); kit.box(REVEAL, 0, POST, X0, .015, D1, P(0xb9b4ab), flat);
  radiator(kit, 'z', -5.23, -3.47, X0, 1); kit.cyl([X0 + .07, .66, -3.47], [X0 + .07, .66, -3.4], .014, P(0xb5b2ab, .35, .8), DECO, 10); kit.cyl([X0 + .07, .66, -3.42], [X0 + .07, .72, -3.42], .018, white, DECO, 12);
  casing(kit, 'x', -5.55, -4.8, Z1, -1); doorLeaf(kit, -4.8, Z1 - .02, Math.PI * .5, .79);
  kit.block(-5.82, 1.16, Z1 - .006, .082, .082, .012, white, 0, .006, DECO); kit.block(-5.82, .3, Z1 - .006, .082, .082, .012, white, 0, .006, DECO); kit.block(X1 - .006, .3, -3.62, .012, .082, .082, white, 0, .006, DECO);
  lamp(kit, c, P);
  const halo = c.film((g, w) => { const r = g.createRadialGradient(w / 2, w / 2, 4, w / 2, w / 2, w / 2); r.addColorStop(0, 'rgba(255,250,242,.75)'); r.addColorStop(.3, 'rgba(255,248,238,.32)'); r.addColorStop(1, 'rgba(255,248,238,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); }, {});
  c.sheet(1, 1, (u, v) => [-7.4 + u * 2, TOP - .004, -4.84 + v * 1.54], halo, TINY);
}
/** Chrome fitting on the ceiling with three small globes in a row; the light itself is the room's lamp. */
function lamp(kit, c, P) {
  const chrome = P(0xc9c9c6, .2, .9), glow = kit.paint(0xfff3dd, { glow: true }), x = -6.4, z = -4.3;
  c.lathe([[.0, -.035], [.07, -.03], [.085, 0]], x, TOP, z, chrome, TINY, 24); c.torus(x, TOP - .05, z, .1, .008, chrome, TINY, { rx: Math.PI / 2 });
  for (const [dx, dz] of [[-.13, -.05], [0, .02], [.13, -.05]]) { c.tube([[x + dx * .5, TOP - .05, z + dz], [x + dx, TOP - .08, z + dz], [x + dx * 1.1, TOP - .11, z + dz]], .008, chrome); c.lathe([[.022, .03], [.03, 0], [.026, -.005]], x + dx * 1.1, TOP - .14, z + dz, chrome, TINY, 16); c.ball(x + dx * 1.1, TOP - .17, z + dz, .036, .042, .036, glow, TINY); }
}
