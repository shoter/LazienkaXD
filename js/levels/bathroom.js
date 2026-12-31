// The bathroom, rebuilt from the measurements in the original 3D leak model. All numbers are metres.
import * as THREE from 'three';
import { S, DECO, SHELL } from '../kit.js';
import { card } from './index.js';

const LEAKS = [-1.52, -.30, .87]; // light fittings along the ceiling, z

export default {
  ...card('bathroom'),
  halfX: 1.012, halfZ: 2.04, ceiling: 2.63,
  points: [
    { id: 'A', name: 'Laundry', x: .42, z: 1.24, owner: 0 },
    { id: 'B', name: 'Washing machine', x: -.62, z: 1.32, owner: -1 },
    { id: 'C', name: 'Bath mat', x: .45, z: .12, owner: -1 },
    { id: 'D', name: 'Bathtub', x: -.65, z: -.66, owner: -1, radius: .205 },
    { id: 'E', name: 'The Throne', x: .30, z: -1.03, owner: 1 },
  ],
  spawns: {
    green: { facing: [0, -1], regions: [{ z0: 1.8, y: 0 }] },
    tan: { facing: [0, 1], regions: [{ z1: -1.78, x1: .52, y: 0 }] },
  },
  pickups: [
    { type: 'health', x: .675, z: .25 }, { type: 'health', x: -.63, z: .68 }, { type: 'health', x: .1, z: -.975 }, { type: 'health', x: -.525, z: -.4 }, { type: 'ammo', x: .3, z: 1.575 },
    { type: 'ammo', x: .25, z: -.4 }, { type: 'ammo', x: -.65, z: 1.25 }, { type: 'ammo', x: .05, z: -1.425 }, { type: 'ammo', x: .63, z: -1.615 }, { type: 'health', x: .7, z: 1.75 },
  ],
  // Puddles decide matches: keep as much water near the green base as near the tan one, and none on a home flag.
  puddles: [{ x: 0, z: -1.52, r: .11 }, { x: 0, z: -.30, r: .17 }, { x: .62, z: -.72, r: .12 }, { x: .40, z: 1.72, r: .12 }, { x: -.02, z: .62, r: .13 }],
  // Water drips from the fittings; the front one lands in the bucket. Each stage drips faster and spreads the puddles.
  leaks: {
    drips: LEAKS.map(z => ({ x: 0, z, top: 2.6, floor: z > .8 ? .221 : .0025 })),
    stages: [{ after: 110, spread: 1.35, text: 'The leak upstairs is getting worse' }, { after: 240, spread: 1.75, text: 'Water everywhere. Stay off the puddles' }],
  },
  background: 0xcfd8da, fog: { color: 0xcbd5d8, near: 2.5, far: 9.5 },
  lighting: {
    exposure: .92, environment: .32, hemi: { sky: 0xdcebf5, ground: 0x8a8072, intensity: .6 },
    sun: { color: 0xfff0d8, intensity: 2.3, dir: [.42, 1, -.55] },
    lamps: LEAKS.map(z => ({ x: 0, y: 2.45, z, color: 0xffd9a0, intensity: 200, range: 3, decay: 1.7 })),
  },
  text: { win: ['Bathroom secured', 'The {foe} army is down the drain.'], lose: ['Washed out', '{foe} holds the bathroom. Regroup and try again.'] },
  menuCamera(t) { const a = t * .05 + 2.2; return { position: [Math.sin(a) * .65 + .1, .85 + Math.sin(t * .11) * .2, Math.cos(a) * 1.3 + .1], lookAt: [.1, .1, Math.cos(a) * -.2], fov: 58 }; },
  thumbCamera: { position: [.62, 1.0, .95], lookAt: [-.4, .2, -.95], fov: 55 },
  build,
};

function build(kit, scene) {
  const M = {
    floor: kit.tiled(.30 * 4, .31 * 4, .28, kit.tileTexture([138, 151, 158], '#5d6a71', .13)),
    tile: kit.tiled(.29 * 4, .29 * 4, .22, kit.tileTexture([229, 233, 233], '#a3b0b5', .04)),
    plaster: kit.std(0xe6e2d9, .95), gk: kit.std(0xd6dfe1, .95), wood: kit.std(0xc5a16e, .8), board: kit.std(0xb99866, .85),
    steel: kit.std(0x9caeb7, .35, { metalness: .8 }), chrome: kit.std(0xdfe8ec, .12, { metalness: 1 }),
    porcelain: kit.std(0xf4f5f3, .12, { side: THREE.DoubleSide }), porcelainIn: kit.std(0xdfe8ea, .14, { side: THREE.DoubleSide }),
    cabinet: kit.std(0xc5c7c3, .5), dark: kit.std(0x39454b, .4), glassDark: kit.std(0x4f7482, .08, { metalness: .3 }),
    pipe: kit.std(0x738a96, .45), waterpipe: kit.std(0x779bab, .4), wool: kit.std(0xe1c774, 1), white: kit.std(0xf4f2ea, .7),
    paper: kit.std(0xfbf8f0, .95), core: kit.std(0xb08d62, .9), bamboo: kit.std(0xd3ad6c, .55),
    red: kit.std(0xd43a2c, .3), blue: kit.std(0x2b6fc2, .3), yellow: kit.std(0xf3c02c, .35), pink: kit.std(0xe88aa4, .4),
    mint: kit.std(0x7fc9b0, .45), orange: kit.std(0xee7f2d, .35), lilac: kit.std(0x9d8cc9, .4),
    mat: kit.std(0x2d8f8c, 1), towel: kit.std(0xd96b52, 1), towel2: kit.std(0xf0e3c8, 1), denim: kit.std(0x4a648c, 1),
    sponge: kit.std(0xf2d34b, 1), rubber: kit.std(0x3d4246, .8), bagG: kit.std(0x5d7a3a, .55), bagT: kit.std(0xb8965a, .55),
    light: new THREE.MeshBasicMaterial({ color: 0xffedc4 }),
  };
  M.card = kit.cardboard();

  // ---------------------------------------------------------------- shell
  kit.box(-1.05, -.1, -2.1, 1.05, 0, 2.1, M.floor, { solid: true, cast: false });
  kit.box(-1.15, 0, -2.14, -1.025, 3.02, 2.14, M.plaster, SHELL);
  kit.box(1.025, 0, -2.14, 1.15, 3.02, 2.14, M.plaster, SHELL);
  kit.box(-1.15, 0, 2.055, 1.15, 3.02, 2.14, M.plaster, SHELL);
  const back = (a, b, y0, y1) => kit.box(a, y0, -2.145, b, y1, -2.055, M.plaster, SHELL);
  back(-1.05, -.30, 0, 3.02); back(.42, 1.05, 0, 3.02); back(-.30, .42, 0, .24); back(-.30, .42, .55, .88); back(-.30, .42, 2.55, 3.02);
  // Tiles up to 1.47 m.
  kit.box(-1.025, 0, -2.055, -1.012, 1.47, 2.055, M.tile, SHELL);
  kit.box(1.012, 0, -2.055, 1.025, 1.47, 2.055, M.tile, SHELL);
  const bt = (a, b, y0, y1) => kit.box(a, y0, -2.055, b, y1, -2.041, M.tile, SHELL);
  bt(-1.025, -.30, 0, 1.47); bt(.42, 1.025, 0, 1.47); bt(-.30, .42, 0, .24); bt(-.30, .42, .55, .87);
  kit.box(-1.025, 0, 2.041, .1, 1.47, 2.055, M.tile, SHELL); kit.box(.86, 0, 2.041, 1.025, 1.47, 2.055, M.tile, SHELL);
  // Door.
  kit.box(.10, 0, 2.035, .86, 2.05, 2.055, M.white, SHELL); kit.box(.17, .012, 2.022, .79, 1.98, 2.04, M.wood, SHELL);
  kit.box(.25, .15, 2.014, .71, .85, 2.024, M.bamboo, SHELL); kit.box(.25, 1.0, 2.014, .71, 1.85, 2.024, M.bamboo, SHELL);
  kit.cyl([.72, .98, 2.02], [.72, .98, 1.97], .012, M.chrome, DECO); kit.cyl([.72, .98, 1.975], [.60, .98, 1.975], .011, M.chrome, DECO);
  // Niche with the water meter.
  kit.box(-.30, .24, -2.16, .42, .55, -2.13, M.gk, SHELL);
  for (const b of [[-.30, .22, .42, .24], [-.30, .55, .42, .58], [-.32, .22, -.30, .58], [.42, .22, .44, .58]]) kit.box(b[0], b[1], -2.06, b[2], b[3], -1.99, M.white, SHELL);
  kit.cyl([-.20, .38, -2.05], [.30, .38, -2.05], .025, M.chrome, DECO);
  kit.cyl([.02, .38, -2.08], [.02, .38, -1.98], .07, M.chrome, DECO); kit.cyl([.02, .38, -1.98], [.02, .38, -1.972], .058, M.white, DECO);
  // Window.
  kit.box(-.30, .88, -2.10, .42, 2.55, -2.07, M.white, SHELL);
  const sky = kit.canvas(64, 256, (g, w, h) => { const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, '#a9c9e4'); l.addColorStop(.7, '#e9eff0'); l.addColorStop(1, '#f6e2c4'); g.fillStyle = l; g.fillRect(0, 0, w, h); });
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(.60 * S, 1.53 * S), new THREE.MeshBasicMaterial({ map: sky }));
  pane.position.set(.06 * S, 1.715 * S, -2.066 * S); scene.add(pane);
  kit.box(.05, .94, -2.066, .07, 2.49, -2.05, M.white, SHELL); kit.box(-.24, 1.9, -2.066, .36, 1.92, -2.05, M.white, SHELL);
  kit.box(-.36, .855, -2.12, .48, .9, -1.94, M.white, DECO);
  // Ceiling: plasterboard over the back, open frame and old timber over the front, as in the cutaway.
  kit.box(-1.05, 3.02, -2.1, 1.05, 3.06, 2.1, M.board, SHELL);
  for (let z = -1.97; z < 2.05; z += .67) kit.box(-1.05, 2.86, z - .055, 1.05, 3.02, z + .055, M.wood, SHELL);
  kit.box(-1.05, 2.63, -2.06, 1.05, 2.65, -.65, M.gk, SHELL);
  for (let z = -1.87; z < 2; z += .42) kit.box(-1.025, 2.65, z - .03, 1.025, 2.70, z + .03, M.steel, SHELL);
  for (const x of [-.6, 0, .6]) kit.box(x - .016, 2.65, -2.05, x + .016, 2.69, 2.05, M.steel, SHELL);
  kit.box(-1.025, 2.65, -2.05, -.965, 2.71, 2.05, M.steel, SHELL); kit.box(.965, 2.65, -2.05, 1.025, 2.71, 2.05, M.steel, SHELL);
  for (const z of LEAKS) {
    if (z > -.65) kit.box(-.13, 2.63, z - .13, .13, 2.65, z + .13, M.gk, SHELL);
    kit.cyl([0, 2.614, z], [0, 2.65, z], .081, M.steel, SHELL); kit.cyl([0, 2.604, z], [0, 2.614, z], .061, M.light, SHELL);
  }
  // Water stains.
  const stain = kit.canvas(512, 512, (g, w) => {
    for (const [x, y, r] of [[250, 170, 160], [160, 230, 110], [350, 240, 120], [250, 330, 90]]) {
      const l = g.createRadialGradient(x, y, 0, x, y, r);
      l.addColorStop(0, 'rgba(150,115,60,.22)'); l.addColorStop(.82, 'rgba(140,100,45,.3)'); l.addColorStop(.92, 'rgba(110,70,25,.5)'); l.addColorStop(1, 'rgba(110,70,25,0)');
      g.fillStyle = l; g.fillRect(0, 0, w, w);
    }
  });
  const stainMat = new THREE.MeshStandardMaterial({ map: stain, transparent: true, roughness: .6, depthWrite: false });
  function stainAt(w, h, x, y, z, rx, ry) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w * S, h * S), stainMat); m.position.set(x * S, y * S, z * S); m.rotation.set(rx, ry, 0); scene.add(m); }
  stainAt(1.2, 1.2, 0, 2.628, -1.45, Math.PI / 2, 0); stainAt(1.4, 1.1, -1.022, 2.2, -1.1, 0, Math.PI / 2); stainAt(1.1, 1, 1.022, 2.25, -.9, 0, -Math.PI / 2);

  // ---------------------------------------------------------------- bathtub
  const tx = -.655, tz = -.96;
  const t0 = kit.ring(tx, tz, 0, .70, 1.67, .115), t1 = kit.ring(tx, tz, .56, .74, 1.73, .11), rim = kit.ring(tx, tz, .59, .74, 1.73, .11), inn = kit.ring(tx, tz, .59, .62, 1.59, .18), inn2 = kit.ring(tx, tz, .25, .44, 1.35, .20);
  kit.connect(t0, t1, M.porcelain); kit.connect(t1, rim, M.porcelain); kit.connect(rim, inn, M.porcelain); kit.connect(inn, inn2, M.porcelainIn); kit.cap(inn2, M.porcelainIn);
  kit.box(-1.025, 0, -2.05, -1.0, .585, .02, M.white); // sealing the gap to the wall
  kit.cyl([tx, .25, -.36], [tx, .254, -.36], .03, M.chrome, DECO);
  kit.cyl([-1.02, .83, -1.34], [-.90, .83, -1.34], .024, M.chrome, DECO); kit.cyl([-.90, .83, -1.41], [-.90, .83, -1.27], .034, M.chrome, DECO); kit.cyl([-.90, .83, -1.34], [-.80, .78, -1.34], .02, M.chrome, DECO);
  kit.cyl([-.982, .94, -1.34], [-.982, 1.65, -1.34], .012, M.chrome, DECO); kit.cyl([-.982, 1.65, -1.34], [-.88, 1.65, -1.34], .012, M.chrome, DECO); kit.cyl([-.88, 1.65, -1.34], [-.86, 1.61, -1.34], .03, M.chrome, DECO, 24, .055);
  // Way up: a cardboard ramp, a bamboo bath tray, and a sponge wedge down into the basin.
  kit.ramp(-.285, -.115, [[-.45, 0], [-1.42, .60], [-1.60, .60], [-1.60, 0]], M.card);
  kit.box(-1.0, .588, -1.60, -.115, .605, -1.42, M.bamboo);
  kit.ramp(-.745, -.565, [[-.93, .245], [-1.42, .60], [-1.45, .60], [-1.45, .245]], M.sponge);
  // Rubber duck.
  const dx = -.79, dz = -.40, dy = .25;
  kit.ball(dx, dy + .045, dz, .062, .05, .078, M.yellow); kit.ball(dx, dy + .115, dz + .035, .038, .038, .038, M.yellow); kit.ball(dx, dy + .11, dz + .075, .02, .009, .018, M.orange, DECO);
  kit.ball(dx, dy + .075, dz - .075, .025, .02, .02, M.yellow, DECO);
  for (const e of [-1, 1]) kit.ball(dx + e * .019, dy + .125, dz + .066, .006, .007, .005, M.dark, DECO);

  // ---------------------------------------------------------------- toilet and riser shaft
  const wx = .77, wz = -1.13, lv = [[0, .12, .19], [.11, .12, .19], [.22, .11, .14], [.27, .14, .21], [.44, .205, .28], [.48, .21, .275], [.48, .15, .205], [.39, .12, .15], [.30, .05, .06]].map(l => kit.ellipse(wx, wz, l));
  for (let i = 1; i < lv.length; i++) kit.connect(lv[i - 1], lv[i], i > 5 ? M.porcelainIn : M.porcelain);
  kit.cap(kit.ellipse(wx, wz, [.36, .1, .12]), kit.std(0x9cc9d6, .05), DECO);
  kit.block(wx, .43, -1.44, .40, .39, .18, M.porcelain, 0, .03); kit.block(wx, .82, -1.44, .42, .03, .19, M.porcelain, 0, .014); kit.cyl([wx, .85, -1.44], [wx, .865, -1.44], .035, M.chrome);
  kit.block(wx, 0, -1.42, .20, .43, .16, M.porcelain, 0, .03);
  kit.box(.56, 0, -2.05, .59, 2.63, -1.66, M.gk); kit.box(.55, 0, -2.05, .56, 1.47, -1.66, M.tile);
  kit.cyl([.66, 0, -1.93], [.66, 2.63, -1.93], .04, M.waterpipe); kit.cyl([.88, 0, -1.87], [.88, 2.63, -1.87], .075, M.pipe); kit.cyl([.88, .18, -1.87], [.88, .18, -1.35], .061, M.pipe);
  for (const y of [.5, 1.3, 2.1]) kit.cyl([.88, y, -1.87], [.88, y + .05, -1.87], .085, M.pipe, DECO);
  kit.box(.75, 0, -2.045, .80, 2.63, -1.80, M.wool); kit.box(.965, 0, -2.045, 1.025, 2.63, -1.59, M.wool); kit.box(.59, 0, -2.045, .965, 2.63, -2.0, M.wool);

  // ---------------------------------------------------------------- vanity and washing machine
  kit.block(-.66, 0, .5, .61, .76, .70, M.cabinet, 0, .02); kit.block(-.66, .76, .5, .65, .075, .74, M.porcelain, 0, .02);
  kit.box(-.352, .08, .17, -.345, .72, .49, M.white, DECO); kit.box(-.352, .08, .51, -.345, .72, .83, M.white, DECO);
  // carve the basin out of the height field, then add the bowl
  const so = kit.ring(-.66, .5, .845, .48, .52, .11), si = kit.ring(-.66, .5, .79, .34, .38, .09);
  kit.field.carve(-.895 * S, .248 * S, -.425 * S, .755 * S, .79 * S);
  kit.connect(so, si, M.porcelainIn); kit.cap(si, M.porcelainIn); kit.connect(kit.ring(-.66, .5, .835, .50, .54, .11), so, M.porcelain);
  kit.cyl([-.66, .845, .5], [-.66, .8455, .5], .001, M.chrome, DECO);
  kit.cyl([-.935, .83, .5], [-.935, .99, .5], .024, M.chrome); kit.cyl([-.935, .99, .5], [-.80, .985, .5], .018, M.chrome, DECO);
  kit.block(-.655, 0, 1.305, .63, .86, .67, M.white, 0, .015); kit.box(-.95, .70, 1.64, -.36, .83, 1.652, M.gk, DECO);
  kit.cyl([-.66, .42, 1.64], [-.66, .42, 1.677], .22, M.steel, DECO, 36); kit.cyl([-.66, .42, 1.677], [-.66, .42, 1.683], .17, M.glassDark, DECO, 36);
  kit.cyl([-.45, .765, 1.65], [-.45, .765, 1.675], .035, M.chrome, DECO); kit.box(-.90, .74, 1.65, -.74, .79, 1.656, M.dark, DECO);
  kit.ramp(-.335, -.165, [[.02, 0], [1.28, .86], [1.56, .86], [1.56, 0]], M.card);
  kit.ramp(-.357, -.335, [[.02, 0], [.97, .648], [.97, 0]], M.card); // closes the crack along the vanity, where soldiers got stuck
  // A slim pull-out cupboard fills the gap between vanity and washer, or soldiers fall in and cannot get out.
  kit.box(-.97, 0, .866, -.357, .836, .974, M.gk); kit.box(-.357, .66, .872, -.350, .82, .968, M.white, DECO); kit.cyl([-.344, .74, .892], [-.344, .74, .948], .005, M.chrome, DECO, 10); kit.block(-.86, .836, .92, .18, .065, .07, M.red, .1, .004);
  // Mirror above the sink.
  kit.box(-1.012, 1.15, .15, -1.0, 1.95, .85, kit.std(0xcfe0e6, .04, { metalness: 1 }), DECO);

  // ---------------------------------------------------------------- clutter = cover
  const roll = (x, z, y = 0) => {
    kit.cyl([x, y, z], [x, y + .10, z], .055, M.paper); kit.cyl([x, y + .1, z], [x, y + .1012, z], .021, M.core, DECO);
  };
  // Bath mat with ribs.
  kit.block(.45, 0, .12, .52, .010, .80, M.mat, 0, .004); for (let i = 0; i < 15; i++) kit.box(.215, .010, -.24 + i * .05, .685, .0135, -.225 + i * .05, M.mat);
  // Bucket under the front light, catching the leak.
  kit.cyl([0, 0, .87], [0, .22, .87], .095, M.blue, undefined, 32, .12); kit.cyl([0, .2205, .87], [0, .221, .87], .108, kit.std(0x8fc6dc, .03), DECO, 32);
  kit.hoop(0, .22, .87, .12, .006, M.blue);
  // Laundry: a walkable heap.
  {
    const g = new THREE.CircleGeometry(.24 * S, 48, 0, Math.PI * 2), rings = 14, pos = [], ix = [], n = 48;
    for (let i = 0; i <= rings; i++) for (let j = 0; j < n; j++) {
      const r = i / rings, a = j / n * Math.PI * 2, x = Math.cos(a) * r * .24, z = Math.sin(a) * r * .24;
      const y = r === 1 ? 0 : (.125 * Math.pow(Math.cos(r * Math.PI / 2), 1.1) + .008 * Math.sin(x * 55 + 1) * Math.cos(z * 48) * (1 - r));
      pos.push((.76 + x) * S, Math.max(0, y) * S, (1.08 + z) * S);
    }
    for (let i = 0; i < rings; i++) for (let j = 0; j < n; j++) { const a = i * n + j, b = i * n + (j + 1) % n; ix.push(a, b, b + n, a, b + n, a + n); }
    const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); h.setIndex(ix); h.computeVertexNormals(); g.dispose();
    kit.add(h, new THREE.MeshStandardMaterial({ color: 0xd96b52, roughness: 1, side: THREE.DoubleSide }));
  }
  kit.lying(.80, .82, .035, .20, .5, M.denim); 
  // Slippers.
  for (const [x, z, r] of [[.70, 1.50, .15], [.87, 1.47, -.1]]) { kit.block(x, 0, z, .10, .022, .26, M.lilac, r, .011); const g = new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(.056 * S, .04 * S, .088 * S); g.translate(0, .012 * S, -.052 * S); g.rotateY(r); g.translate(x * S, 0, z * S); kit.add(g, M.lilac); }
  // Laundry basket, bin, scale.
  kit.cyl([.86, 0, .60], [.86, .38, .60], .12, M.mint, undefined, 28, .145); for (let i = 1; i < 6; i++) kit.hoop(.86, i * .065, .6, .12 + i * .0045, .005, M.white, DECO, 32, 6);
  kit.cyl([.90, 0, -.66], [.90, .26, -.66], .085, M.steel, undefined, 28, .095); kit.cyl([.90, .26, -.66], [.90, .28, -.66], .098, M.dark);
  kit.block(.84, 0, -.28, .28, .022, .28, M.dark, .1, .01); kit.box(.79, .022, -.40, .89, .0235, -.36, M.mint, DECO);
  // Barricades.
  roll(.30, .72); roll(.415, .74); roll(.36, .72, .10); roll(.10, -.62); roll(.62, -.52); roll(.12, .42);
  kit.lying(.42, -.46, .055, .10, 1.1, M.paper);
  kit.lying(.50, .84, .045, .34, -.15, M.towel2); kit.lying(.30, -.72, .045, .32, .2, M.towel);
  kit.letter('X', .14, .12, .2); kit.letter('D', .235, .145, -.1, 0, '#2c5fa8'); kit.letter('L', .16, .13, .5, .08, '#3c8d40');
  kit.letter('A', .80, .22, .3, 0, '#2c5fa8'); kit.letter('Z', .86, .30, .9); kit.letter('W', .56, -.60, .4, 0, '#3c8d40'); kit.letter('C', .02, -.86, .6);
  kit.brick(.03, .20, 4, 2, M.red, .3); kit.brick(.03, .20, 2, 2, M.yellow, .3, .038); kit.brick(.72, -.42, 4, 2, M.blue, -.5); kit.brick(.24, 1.02, 4, 2, M.yellow, .1); kit.brick(.24, 1.02, 4, 2, M.blue, .1, .038); kit.brick(.38, -.18 - .24, 2, 2, M.orange, .8);
  kit.block(.55, 0, 1.02, .22, .075, .11, M.mint, -.2, .003); kit.box(.52, .075, 1.0, .58, .0765, 1.04, M.paper, DECO); // tissue box
  kit.lying(.12, 1.32, .032, .19, 1.2, M.pink); kit.cyl([.09, .032, 1.21], [.082, .032, 1.18], .016, M.white, DECO); // shampoo
  kit.lying(.40, -1.42, .032, .20, .15, M.orange); kit.cyl([.505, .032, -1.405], [.53, .032, -1.401], .015, M.white, DECO);
  kit.block(.88, 0, .02, .10, .032, .065, M.pink, .4, .016); kit.block(.10, 0, -1.12, .10, .032, .065, M.mint, -.6, .016); // soap
  kit.cyl([.48, 0, -1.80], [.48, .05, -1.80], .05, M.red, undefined, 24, .03); kit.cyl([.48, .05, -1.80], [.48, .42, -1.80], .010, M.wood, undefined, 12); // plunger
  kit.bags(.30, 1.52, .1, M.bagG); kit.bags(.55, 1.36, -.5, M.bagG, 0, 4); kit.bags(.20, 1.16, .5, M.bagG, 0, 4);
  kit.bags(.30, -1.22, 0, M.bagT); kit.bags(.44, -.86, .5, M.bagT, 0, 4); kit.bags(.17, -.90, -.4, M.bagT, 0, 4);
  // On the washing machine and the vanity.
  kit.block(-.88, .86, 1.12, .14, .24, .09, M.orange, .2, .004); kit.cyl([-.88, .86, 1.52], [-.88, 1.04, 1.52], .05, M.blue); kit.cyl([-.88, 1.04, 1.52], [-.88, 1.08, 1.52], .025, M.white);
  kit.bags(-.42, 1.14, 1.57, M.bagG, .86, 4); kit.bags(-.62, 1.52, 0, M.bagG, .86, 5); kit.bags(-.72, 1.10, .2, M.bagG, .86, 3);
  kit.cyl([-.88, .835, .22], [-.88, .92, .22], .035, M.mint); kit.cyl([-.885, .85, .22], [-.93, 1.02, .20], .005, M.red, DECO, 8); kit.cyl([-.875, .85, .225], [-.84, 1.02, .25], .005, M.yellow, DECO, 8);
  kit.block(-.44, .835, .20, .085, .028, .055, M.pink, .3, .013);
  // In the tub.
  kit.block(-.52, .25, -.62, .10, .032, .06, M.lilac, 1.2, .015); kit.lying(-.68, -.40, .026, .13, .3, M.red, .25);
}
