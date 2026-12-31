// The bathroom, rebuilt from the measurements in the original 3D leak model.
// All coordinates passed to the helpers are metres (as in that model); S scales them to game units.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/addons/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from '../vendor/addons/RoundedBoxGeometry.js';

export const S = 20;
export const BX = 1.012 * S, BZ = 2.04 * S, CEIL = 2.63 * S;

// ---------------------------------------------------------------- height field
// Every solid mesh is rasterised top-down into this grid. Walking, bullets, camera and AI all read it,
// so collision always matches what is drawn.
const HC = 0.25, HW = Math.ceil(2 * BX / HC), HD = Math.ceil(2 * BZ / HC);
export const field = { data: new Float32Array(HW * HD), w: HW, d: HD, cell: HC };
const H = field.data;

function raster(geo) {
  const p = geo.attributes.position, idx = geo.index, n = idx ? idx.count : p.count;
  const g = i => idx ? idx.getX(i) : i;
  for (let i = 0; i < n; i += 3) {
    const a = g(i), b = g(i + 1), c = g(i + 2);
    const ax = (p.getX(a) + BX) / HC - .5, az = (p.getZ(a) + BZ) / HC - .5, ay = p.getY(a);
    const bx = (p.getX(b) + BX) / HC - .5, bz = (p.getZ(b) + BZ) / HC - .5, by = p.getY(b);
    const cx = (p.getX(c) + BX) / HC - .5, cz = (p.getZ(c) + BZ) / HC - .5, cy = p.getY(c);
    const den = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
    if (Math.abs(den) < 1e-6) continue;
    const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx))), x1 = Math.min(HW - 1, Math.floor(Math.max(ax, bx, cx)));
    const z0 = Math.max(0, Math.ceil(Math.min(az, bz, cz))), z1 = Math.min(HD - 1, Math.floor(Math.max(az, bz, cz)));
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
      const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / den;
      const v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / den;
      if (u < -1e-4 || v < -1e-4 || u + v > 1.0001) continue;
      const y = u * ay + v * by + (1 - u - v) * cy;
      if (y > H[z * HW + x]) H[z * HW + x] = y;
    }
  }
}
const at = (i, j) => H[Math.min(HD - 1, Math.max(0, j)) * HW + Math.min(HW - 1, Math.max(0, i))];
export function heightNear(x, z) { return at(Math.floor((x + BX) / HC), Math.floor((z + BZ) / HC)); }
export function height(x, z) {
  const fx = (x + BX) / HC - .5, fz = (z + BZ) / HC - .5, i = Math.floor(fx), j = Math.floor(fz);
  const a = at(i, j), b = at(i + 1, j), c = at(i, j + 1), d = at(i + 1, j + 1);
  if (Math.max(a, b, c, d) - Math.min(a, b, c, d) > .6) return heightNear(x, z);
  const u = fx - i, v = fz - j;
  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
}
/** Distance along the ray to the first solid surface, or max. */
export function rayWorld(o, d, max, step = .2) {
  for (let t = step; t < max; t += step) {
    const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t;
    if (x < -BX || x > BX || z < -BZ || z > BZ || y > CEIL || y < heightNear(x, z)) {
      let lo = t - step, hi = t;
      for (let k = 0; k < 4; k++) {
        const m = (lo + hi) / 2, mx = o.x + d.x * m, my = o.y + d.y * m, mz = o.z + d.z * m;
        if (Math.abs(mx) > BX || Math.abs(mz) > BZ || my > CEIL || my < heightNear(mx, mz)) hi = m; else lo = m;
      }
      return lo;
    }
  }
  return max;
}

// ---------------------------------------------------------------- textures
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function canvas(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
function speckle(g, w, h, n, a) {
  for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${rnd() > .5 ? '255,255,255' : '0,0,0'},${rnd() * a})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2); }
}
function tileTexture(rgb, grout, vary) {
  return canvas(1024, 1024, (g, w) => {
    g.fillStyle = grout; g.fillRect(0, 0, w, w);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const k = 1 - rnd() * vary, x = i * 256, y = j * 256;
      g.fillStyle = `rgb(${rgb.map(c => c * k | 0)})`; g.fillRect(x + 4, y + 4, 248, 248);
      const gr = g.createLinearGradient(x, y, x + 256, y + 256);
      gr.addColorStop(0, 'rgba(255,255,255,.16)'); gr.addColorStop(1, 'rgba(0,0,0,.08)');
      g.fillStyle = gr; g.fillRect(x + 4, y + 4, 248, 248);
    }
    speckle(g, w, w, 9000, .05);
  }, true);
}

const std = (color, roughness = .5, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });

export function buildWorld(scene) {
  const M = {
    floor: std(0xffffff, .28, { map: tileTexture([138, 151, 158], '#5d6a71', .13) }),
    tile: std(0xffffff, .22, { map: tileTexture([229, 233, 233], '#a3b0b5', .04) }),
    plaster: std(0xe6e2d9, .95), gk: std(0xd6dfe1, .95), wood: std(0xc5a16e, .8), board: std(0xb99866, .85),
    steel: std(0x9caeb7, .35, { metalness: .8 }), chrome: std(0xdfe8ec, .12, { metalness: 1 }),
    porcelain: std(0xf4f5f3, .12, { side: THREE.DoubleSide }), porcelainIn: std(0xdfe8ea, .14, { side: THREE.DoubleSide }),
    cabinet: std(0xc5c7c3, .5), dark: std(0x39454b, .4), glassDark: std(0x4f7482, .08, { metalness: .3 }),
    pipe: std(0x738a96, .45), waterpipe: std(0x779bab, .4), wool: std(0xe1c774, 1), white: std(0xf4f2ea, .7),
    paper: std(0xfbf8f0, .95), core: std(0xb08d62, .9), bamboo: std(0xd3ad6c, .55),
    red: std(0xd43a2c, .3), blue: std(0x2b6fc2, .3), yellow: std(0xf3c02c, .35), pink: std(0xe88aa4, .4),
    mint: std(0x7fc9b0, .45), orange: std(0xee7f2d, .35), lilac: std(0x9d8cc9, .4),
    mat: std(0x2d8f8c, 1), towel: std(0xd96b52, 1), towel2: std(0xf0e3c8, 1), denim: std(0x4a648c, 1),
    sponge: std(0xf2d34b, 1), rubber: std(0x3d4246, .8), bagG: std(0x5d7a3a, .55), bagT: std(0xb8965a, .55),
    light: new THREE.MeshBasicMaterial({ color: 0xffedc4 }),
  };
  M.card = std(0xffffff, .95, { map: canvas(512, 512, (g, w) => {
    g.fillStyle = '#b98d5a'; g.fillRect(0, 0, w, w);
    for (let i = 0; i < w; i += 8) { g.fillStyle = 'rgba(80,45,10,.07)'; g.fillRect(i, 0, 3, w); }
    speckle(g, w, w, 5000, .08);
  }, true) });

  // Static geometry is batched by material.
  const batches = new Map();
  function add(geo, mat, { solid = true, cast = true } = {}) {
    const key = mat.uuid + cast;
    if (!batches.has(key)) batches.set(key, { mat, cast, list: [] });
    let g = geo.index ? geo.toNonIndexed() : geo;
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    g.clearGroups();
    batches.get(key).list.push(g);
    if (solid) raster(g);
  }
  const deco = { solid: false }, shell = { solid: false, cast: false };
  // UVs from world position, so tiles line up across separate wall pieces.
  function worldUV(g, su, sv) {
    const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) {
      const nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i));
      const u = nx > .7 ? p.getZ(i) : p.getX(i), v = ny > .7 ? p.getZ(i) : p.getY(i);
      uv[i * 2] = u / (su * S); uv[i * 2 + 1] = v / (sv * S);
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
  }
  function box(x0, y0, z0, x1, y1, z1, mat, o) {
    const g = new THREE.BoxGeometry((x1 - x0) * S, (y1 - y0) * S, (z1 - z0) * S);
    g.translate((x0 + x1) / 2 * S, (y0 + y1) / 2 * S, (z0 + z1) / 2 * S);
    if (mat === M.tile) worldUV(g, .29 * 4, .29 * 4); else if (mat === M.floor) worldUV(g, .30 * 4, .31 * 4); else if (mat === M.card) worldUV(g, .25, .25);
    add(g, mat, o);
  }
  /** Rounded block centred on x,z, standing at y, rotated by r. */
  function block(x, y, z, w, h, l, mat, r = 0, rad = .008, o) {
    const g = new RoundedBoxGeometry(w * S, h * S, l * S, 3, Math.min(rad, w / 2.01, h / 2.01, l / 2.01) * S);
    g.rotateY(r); g.translate(x * S, (y + h / 2) * S, z * S); add(g, mat, o);
  }
  function cyl(a, b, r, mat, o, seg = 24, r2 = r) {
    const A = new THREE.Vector3(...a).multiplyScalar(S), B = new THREE.Vector3(...b).multiplyScalar(S), d = B.clone().sub(A);
    const g = new THREE.CylinderGeometry(r2 * S, r * S, d.length(), seg);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
    g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); add(g, mat, o);
  }
  function ball(x, y, z, rx, ry, rz, mat, o) {
    const g = new THREE.SphereGeometry(1, 28, 18); g.scale(rx * S, ry * S, rz * S); g.translate(x * S, y * S, z * S); add(g, mat, o);
  }
  function ring(x, z, y, w, l, r) {
    const pts = [];
    for (let j = 0; j < 4; j++) {
      const sx = [1, -1, -1, 1][j], sz = [1, 1, -1, -1][j], cx = x + sx * (w / 2 - r), cz = z + sz * (l / 2 - r);
      for (let i = 0; i <= 6; i++) { const a = j * Math.PI / 2 + i * Math.PI / 12; pts.push([cx + r * Math.cos(a), y, cz + r * Math.sin(a)]); }
    }
    return pts;
  }
  const ellipse = (x, z, [y, rx, rz]) => Array.from({ length: 40 }, (_, i) => { const a = i / 20 * Math.PI; return [x + rx * Math.cos(a), y, z + rz * Math.sin(a)]; });
  function connect(a, b, mat, o) {
    const n = a.length, pos = [], ix = [];
    for (const p of [...a, ...b]) pos.push(p[0] * S, p[1] * S, p[2] * S);
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; ix.push(i, j, n + j, i, n + j, n + i); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); add(g, mat, o);
  }
  function cap(r, mat, o) {
    const c = r.reduce((s, p) => [s[0] + p[0] / r.length, p[1], s[2] + p[2] / r.length], [0, 0, 0]), pos = [];
    for (let i = 0; i < r.length; i++) for (const p of [c, r[(i + 1) % r.length], r[i]]) pos.push(p[0] * S, p[1] * S, p[2] * S);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); add(g, mat, o);
  }
  /** Solid ramp running along z. profile: [[z,y],...] with y=0 closing it. */
  function ramp(x0, x1, profile, mat) {
    const sh = new THREE.Shape(profile.map(([z, y]) => new THREE.Vector2(z * S, y * S)));
    const g = new THREE.ExtrudeGeometry(sh, { depth: (x1 - x0) * S, bevelEnabled: false });
    g.rotateY(-Math.PI / 2); g.translate(x1 * S, 0, 0); // shape x -> world z, extrusion -> -x
    if (mat === M.card) worldUV(g, .25, .25);
    add(g, mat);
  }

  // ---------------------------------------------------------------- shell
  box(-1.05, -.1, -2.1, 1.05, 0, 2.1, M.floor, { solid: true, cast: false });
  box(-1.15, 0, -2.14, -1.025, 3.02, 2.14, M.plaster, shell);
  box(1.025, 0, -2.14, 1.15, 3.02, 2.14, M.plaster, shell);
  box(-1.15, 0, 2.055, 1.15, 3.02, 2.14, M.plaster, shell);
  const back = (a, b, y0, y1) => box(a, y0, -2.145, b, y1, -2.055, M.plaster, shell);
  back(-1.05, -.30, 0, 3.02); back(.42, 1.05, 0, 3.02); back(-.30, .42, 0, .24); back(-.30, .42, .55, .88); back(-.30, .42, 2.55, 3.02);
  // Tiles up to 1.47 m.
  box(-1.025, 0, -2.055, -1.012, 1.47, 2.055, M.tile, shell);
  box(1.012, 0, -2.055, 1.025, 1.47, 2.055, M.tile, shell);
  const bt = (a, b, y0, y1) => box(a, y0, -2.055, b, y1, -2.041, M.tile, shell);
  bt(-1.025, -.30, 0, 1.47); bt(.42, 1.025, 0, 1.47); bt(-.30, .42, 0, .24); bt(-.30, .42, .55, .87);
  box(-1.025, 0, 2.041, .1, 1.47, 2.055, M.tile, shell); box(.86, 0, 2.041, 1.025, 1.47, 2.055, M.tile, shell);
  // Door.
  box(.10, 0, 2.035, .86, 2.05, 2.055, M.white, shell); box(.17, .012, 2.022, .79, 1.98, 2.04, M.wood, shell);
  box(.25, .15, 2.014, .71, .85, 2.024, M.bamboo, shell); box(.25, 1.0, 2.014, .71, 1.85, 2.024, M.bamboo, shell);
  cyl([.72, .98, 2.02], [.72, .98, 1.97], .012, M.chrome, deco); cyl([.72, .98, 1.975], [.60, .98, 1.975], .011, M.chrome, deco);
  // Niche with the water meter.
  box(-.30, .24, -2.16, .42, .55, -2.13, M.gk, shell);
  for (const b of [[-.30, .22, .42, .24], [-.30, .55, .42, .58], [-.32, .22, -.30, .58], [.42, .22, .44, .58]]) box(b[0], b[1], -2.06, b[2], b[3], -1.99, M.white, shell);
  cyl([-.20, .38, -2.05], [.30, .38, -2.05], .025, M.chrome, deco);
  cyl([.02, .38, -2.08], [.02, .38, -1.98], .07, M.chrome, deco); cyl([.02, .38, -1.98], [.02, .38, -1.972], .058, M.white, deco);
  // Window.
  box(-.30, .88, -2.10, .42, 2.55, -2.07, M.white, shell);
  const sky = canvas(64, 256, (g, w, h) => { const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, '#a9c9e4'); l.addColorStop(.7, '#e9eff0'); l.addColorStop(1, '#f6e2c4'); g.fillStyle = l; g.fillRect(0, 0, w, h); });
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(.60 * S, 1.53 * S), new THREE.MeshBasicMaterial({ map: sky }));
  pane.position.set(.06 * S, 1.715 * S, -2.066 * S); scene.add(pane);
  box(.05, .94, -2.066, .07, 2.49, -2.05, M.white, shell); box(-.24, 1.9, -2.066, .36, 1.92, -2.05, M.white, shell);
  box(-.36, .855, -2.12, .48, .9, -1.94, M.white, deco);
  // Ceiling: plasterboard over the back, open frame and old timber over the front, as in the cutaway.
  box(-1.05, 3.02, -2.1, 1.05, 3.06, 2.1, M.board, shell);
  for (let z = -1.97; z < 2.05; z += .67) box(-1.05, 2.86, z - .055, 1.05, 3.02, z + .055, M.wood, shell);
  box(-1.05, 2.63, -2.06, 1.05, 2.65, -.65, M.gk, shell);
  for (let z = -1.87; z < 2; z += .42) box(-1.025, 2.65, z - .03, 1.025, 2.70, z + .03, M.steel, shell);
  for (const x of [-.6, 0, .6]) box(x - .016, 2.65, -2.05, x + .016, 2.69, 2.05, M.steel, shell);
  box(-1.025, 2.65, -2.05, -.965, 2.71, 2.05, M.steel, shell); box(.965, 2.65, -2.05, 1.025, 2.71, 2.05, M.steel, shell);
  const LEAKS = [-1.52, -.30, .87];
  for (const z of LEAKS) {
    if (z > -.65) box(-.13, 2.63, z - .13, .13, 2.65, z + .13, M.gk, shell);
    cyl([0, 2.614, z], [0, 2.65, z], .081, M.steel, shell); cyl([0, 2.604, z], [0, 2.614, z], .061, M.light, shell);
  }
  // Water stains.
  const stain = canvas(512, 512, (g, w) => {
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
  const t0 = ring(tx, tz, 0, .70, 1.67, .115), t1 = ring(tx, tz, .56, .74, 1.73, .11), rim = ring(tx, tz, .59, .74, 1.73, .11), inn = ring(tx, tz, .59, .62, 1.59, .18), inn2 = ring(tx, tz, .25, .44, 1.35, .20);
  connect(t0, t1, M.porcelain); connect(t1, rim, M.porcelain); connect(rim, inn, M.porcelain); connect(inn, inn2, M.porcelainIn); cap(inn2, M.porcelainIn);
  box(-1.025, 0, -2.05, -1.0, .585, .02, M.white); // sealing the gap to the wall
  cyl([tx, .25, -.36], [tx, .254, -.36], .03, M.chrome, deco);
  cyl([-1.02, .83, -1.34], [-.90, .83, -1.34], .024, M.chrome, deco); cyl([-.90, .83, -1.41], [-.90, .83, -1.27], .034, M.chrome, deco); cyl([-.90, .83, -1.34], [-.80, .78, -1.34], .02, M.chrome, deco);
  cyl([-.982, .94, -1.34], [-.982, 1.65, -1.34], .012, M.chrome, deco); cyl([-.982, 1.65, -1.34], [-.88, 1.65, -1.34], .012, M.chrome, deco); cyl([-.88, 1.65, -1.34], [-.86, 1.61, -1.34], .03, M.chrome, deco, 24, .055);
  // Way up: a cardboard ramp, a bamboo bath tray, and a sponge wedge down into the basin.
  ramp(-.285, -.115, [[-.45, 0], [-1.42, .60], [-1.60, .60], [-1.60, 0]], M.card);
  box(-1.0, .588, -1.60, -.115, .605, -1.42, M.bamboo);
  ramp(-.745, -.565, [[-.93, .245], [-1.42, .60], [-1.45, .60], [-1.45, .245]], M.sponge);
  // Rubber duck.
  const dx = -.79, dz = -.40, dy = .25;
  ball(dx, dy + .045, dz, .062, .05, .078, M.yellow); ball(dx, dy + .115, dz + .035, .038, .038, .038, M.yellow); ball(dx, dy + .11, dz + .075, .02, .009, .018, M.orange, deco);
  ball(dx, dy + .075, dz - .075, .025, .02, .02, M.yellow, deco);
  for (const e of [-1, 1]) ball(dx + e * .019, dy + .125, dz + .066, .006, .007, .005, M.dark, deco);

  // ---------------------------------------------------------------- toilet and riser shaft
  const wx = .77, wz = -1.13, lv = [[0, .12, .19], [.11, .12, .19], [.22, .11, .14], [.27, .14, .21], [.44, .205, .28], [.48, .21, .275], [.48, .15, .205], [.39, .12, .15], [.30, .05, .06]].map(l => ellipse(wx, wz, l));
  for (let i = 1; i < lv.length; i++) connect(lv[i - 1], lv[i], i > 5 ? M.porcelainIn : M.porcelain);
  cap(ellipse(wx, wz, [.36, .1, .12]), std(0x9cc9d6, .05), deco);
  block(wx, .43, -1.44, .40, .39, .18, M.porcelain, 0, .03); block(wx, .82, -1.44, .42, .03, .19, M.porcelain, 0, .014); cyl([wx, .85, -1.44], [wx, .865, -1.44], .035, M.chrome);
  block(wx, 0, -1.42, .20, .43, .16, M.porcelain, 0, .03);
  box(.56, 0, -2.05, .59, 2.63, -1.66, M.gk); box(.55, 0, -2.05, .56, 1.47, -1.66, M.tile);
  cyl([.66, 0, -1.93], [.66, 2.63, -1.93], .04, M.waterpipe); cyl([.88, 0, -1.87], [.88, 2.63, -1.87], .075, M.pipe); cyl([.88, .18, -1.87], [.88, .18, -1.35], .061, M.pipe);
  for (const y of [.5, 1.3, 2.1]) cyl([.88, y, -1.87], [.88, y + .05, -1.87], .085, M.pipe, deco);
  box(.75, 0, -2.045, .80, 2.63, -1.80, M.wool); box(.965, 0, -2.045, 1.025, 2.63, -1.59, M.wool); box(.59, 0, -2.045, .965, 2.63, -2.0, M.wool);

  // ---------------------------------------------------------------- vanity and washing machine
  block(-.66, 0, .5, .61, .76, .70, M.cabinet, 0, .02); block(-.66, .76, .5, .65, .075, .74, M.porcelain, 0, .02);
  box(-.352, .08, .17, -.345, .72, .49, M.white, deco); box(-.352, .08, .51, -.345, .72, .83, M.white, deco);
  // carve the basin out of the height field, then add the bowl
  const so = ring(-.66, .5, .845, .48, .52, .11), si = ring(-.66, .5, .79, .34, .38, .09);
  for (let z = .24; z <= .76; z += .008) for (let x = -.9; x <= -.42; x += .008) {
    const i = Math.floor((x * S + BX) / HC), j = Math.floor((z * S + BZ) / HC); if (Math.abs(x + .66) < .235 && Math.abs(z - .5) < .255) H[j * HW + i] = .79 * S;
  }
  connect(so, si, M.porcelainIn); cap(si, M.porcelainIn); connect(ring(-.66, .5, .835, .50, .54, .11), so, M.porcelain);
  cyl([-.66, .845, .5], [-.66, .8455, .5], .001, M.chrome, deco);
  cyl([-.935, .83, .5], [-.935, .99, .5], .024, M.chrome); cyl([-.935, .99, .5], [-.80, .985, .5], .018, M.chrome, deco);
  block(-.655, 0, 1.305, .63, .86, .67, M.white, 0, .015); box(-.95, .70, 1.64, -.36, .83, 1.652, M.gk, deco);
  cyl([-.66, .42, 1.64], [-.66, .42, 1.677], .22, M.steel, deco, 36); cyl([-.66, .42, 1.677], [-.66, .42, 1.683], .17, M.glassDark, deco, 36);
  cyl([-.45, .765, 1.65], [-.45, .765, 1.675], .035, M.chrome, deco); box(-.90, .74, 1.65, -.74, .79, 1.656, M.dark, deco);
  ramp(-.335, -.165, [[.02, 0], [1.28, .86], [1.56, .86], [1.56, 0]], M.card);
  block(-.65, .79, .92, .20, .065, .15, M.red, 0, .004); // toothpaste box bridging vanity and washer
  // Mirror above the sink.
  box(-1.012, 1.15, .15, -1.0, 1.95, .85, std(0xcfe0e6, .04, { metalness: 1 }), deco);

  // ---------------------------------------------------------------- clutter = cover
  const roll = (x, z, y = 0) => {
    cyl([x, y, z], [x, y + .10, z], .055, M.paper); cyl([x, y + .1, z], [x, y + .1012, z], .021, M.core, deco);
  };
  const lying = (x, z, r, len, a, mat, y = 0) => { const c = Math.cos(a) * len / 2, s = Math.sin(a) * len / 2; cyl([x - c, y + r, z - s], [x + c, y + r, z + s], r, mat); };
  const letters = {};
  function abc(ch, x, z, r = 0, y = 0, col = '#c0392b') {
    const m = letters[ch + col] ||= std(0xffffff, .7, { map: canvas(256, 256, (g, w) => {
      g.fillStyle = '#e2c08d'; g.fillRect(0, 0, w, w); speckle(g, w, w, 1500, .07);
      g.strokeStyle = col; g.lineWidth = 16; g.strokeRect(20, 20, w - 40, w - 40);
      g.fillStyle = col; g.font = '900 170px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, w / 2, w / 2 + 10);
    }) });
    const g = new THREE.BoxGeometry(.08 * S, .08 * S, .08 * S); g.rotateY(r); g.translate(x * S, (y + .04) * S, z * S); add(g, m);
  }
  function brick(x, z, nx, nz, mat, r = 0, y = 0) { // studded toy brick, 32 mm pitch
    const p = .032, h = .038; block(x, y, z, nx * p, h, nz * p, mat, r, .002);
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const lx = (i - (nx - 1) / 2) * p, lz = (j - (nz - 1) / 2) * p, c = Math.cos(r), s = Math.sin(r);
      cyl([x + lx * c + lz * s, y + h, z - lx * s + lz * c], [x + lx * c + lz * s, y + h + .007, z - lx * s + lz * c], .01, mat, deco, 12);
    }
  }
  function bags(x, z, r, mat, y = 0, n = 5) { // plastic sandbag wall, moulded in team colour
    for (let k = 0; k < 2; k++) for (let i = 0; i < n - k; i++) {
      const o = (i - (n - 1 - k) / 2) * .046; block(x + Math.cos(r) * o, y + k * .023, z - Math.sin(r) * o, .046, .026, .03, mat, r, .011);
    }
  }
  // Bath mat with ribs.
  block(.45, 0, .12, .52, .010, .80, M.mat, 0, .004); for (let i = 0; i < 15; i++) box(.215, .010, -.24 + i * .05, .685, .0135, -.225 + i * .05, M.mat);
  // Bucket under the front light, catching the leak.
  cyl([0, 0, .87], [0, .22, .87], .095, M.blue, undefined, 32, .12); cyl([0, .2205, .87], [0, .221, .87], .108, std(0x8fc6dc, .03), deco, 32);
  { const g = new THREE.TorusGeometry(.12 * S, .006 * S, 8, 40); g.rotateX(Math.PI / 2); g.translate(0, .22 * S, .87 * S); add(g, M.blue, deco); }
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
    add(h, new THREE.MeshStandardMaterial({ color: 0xd96b52, roughness: 1, side: THREE.DoubleSide }));
  }
  lying(.80, .82, .035, .20, .5, M.denim); 
  // Slippers.
  for (const [x, z, r] of [[.70, 1.50, .15], [.87, 1.47, -.1]]) { block(x, 0, z, .10, .022, .26, M.lilac, r, .011); const g = new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(.056 * S, .04 * S, .088 * S); g.translate(0, .012 * S, -.052 * S); g.rotateY(r); g.translate(x * S, 0, z * S); add(g, M.lilac); }
  // Laundry basket, bin, scale.
  cyl([.86, 0, .60], [.86, .38, .60], .12, M.mint, undefined, 28, .145); for (let i = 1; i < 6; i++) { const g = new THREE.TorusGeometry((.12 + i * .0045) * S, .005 * S, 6, 32); g.rotateX(Math.PI / 2); g.translate(.86 * S, i * .065 * S, .6 * S); add(g, M.white, deco); }
  cyl([.90, 0, -.66], [.90, .26, -.66], .085, M.steel, undefined, 28, .095); cyl([.90, .26, -.66], [.90, .28, -.66], .098, M.dark);
  block(.84, 0, -.28, .28, .022, .28, M.dark, .1, .01); box(.79, .022, -.40, .89, .0235, -.36, M.mint, deco);
  // Barricades.
  roll(.30, .72); roll(.415, .74); roll(.36, .72, .10); roll(.10, -.62); roll(.62, -.52); roll(.12, .42);
  lying(.42, -.46, .055, .10, 1.1, M.paper);
  lying(.50, .84, .045, .34, -.15, M.towel2); lying(.30, -.72, .045, .32, .2, M.towel);
  abc('X', .14, .12, .2); abc('D', .235, .145, -.1, 0, '#2c5fa8'); abc('L', .16, .13, .5, .08, '#3c8d40');
  abc('A', .80, .22, .3, 0, '#2c5fa8'); abc('Z', .86, .30, .9); abc('W', .56, -.60, .4, 0, '#3c8d40'); abc('C', .02, -.86, .6);
  brick(.03, .20, 4, 2, M.red, .3); brick(.03, .20, 2, 2, M.yellow, .3, .038); brick(.72, -.42, 4, 2, M.blue, -.5); brick(.24, 1.02, 4, 2, M.yellow, .1); brick(.24, 1.02, 4, 2, M.blue, .1, .038); brick(.38, -.18 - .24, 2, 2, M.orange, .8);
  block(.55, 0, 1.02, .22, .075, .11, M.mint, -.2, .003); box(.52, .075, 1.0, .58, .0765, 1.04, M.paper, deco); // tissue box
  lying(.12, 1.32, .032, .19, 1.2, M.pink); cyl([.09, .032, 1.21], [.082, .032, 1.18], .016, M.white, deco); // shampoo
  lying(.40, -1.42, .032, .20, .15, M.orange); cyl([.505, .032, -1.405], [.53, .032, -1.401], .015, M.white, deco);
  block(.88, 0, .02, .10, .032, .065, M.pink, .4, .016); block(.10, 0, -1.12, .10, .032, .065, M.mint, -.6, .016); // soap
  cyl([.48, 0, -1.80], [.48, .05, -1.80], .05, M.red, undefined, 24, .03); cyl([.48, .05, -1.80], [.48, .42, -1.80], .010, M.wood, undefined, 12); // plunger
  bags(.30, 1.52, .1, M.bagG); bags(.55, 1.36, -.5, M.bagG, 0, 4); bags(.20, 1.16, .5, M.bagG, 0, 4);
  bags(.30, -1.22, 0, M.bagT); bags(.44, -.86, .5, M.bagT, 0, 4); bags(.17, -.90, -.4, M.bagT, 0, 4);
  // On the washing machine and the vanity.
  block(-.88, .86, 1.12, .14, .24, .09, M.orange, .2, .004); cyl([-.88, .86, 1.52], [-.88, 1.04, 1.52], .05, M.blue); cyl([-.88, 1.04, 1.52], [-.88, 1.08, 1.52], .025, M.white);
  bags(-.42, 1.14, 1.57, M.bagG, .86, 4); bags(-.62, 1.52, 0, M.bagG, .86, 5); bags(-.72, 1.10, .2, M.bagG, .86, 3);
  cyl([-.88, .835, .22], [-.88, .92, .22], .035, M.mint); cyl([-.885, .85, .22], [-.93, 1.02, .20], .005, M.red, deco, 8); cyl([-.875, .85, .225], [-.84, 1.02, .25], .005, M.yellow, deco, 8);
  block(-.44, .835, .20, .085, .028, .055, M.pink, .3, .013);
  // In the tub.
  block(-.52, .25, -.62, .10, .032, .06, M.lilac, 1.2, .015); lying(-.68, -.40, .026, .13, .3, M.red, .25); 

  for (const { mat, cast, list } of batches.values()) {
    const m = new THREE.Mesh(mergeGeometries(list), mat); m.castShadow = cast; m.receiveShadow = true; m.matrixAutoUpdate = false; scene.add(m);
  }

  // ---------------------------------------------------------------- puddles
  const water = new THREE.MeshStandardMaterial({ color: 0x9fd0e2, roughness: .02, metalness: .15, transparent: true, opacity: .5, depthWrite: false });
  const puddles = [[0, -1.52, .17], [0, -.30, .17], [.30, -1.04, .15], [.62, 1.80, .10], [-.02, .62, .11]].map(([x, z, r], k) => {
    const sh = new THREE.Shape();
    for (let i = 0; i <= 48; i++) { const a = i / 48 * Math.PI * 2, q = 1 + .10 * Math.sin(a * 3 + k) + .06 * Math.sin(a * 5 + k * 2), px = Math.cos(a) * q, py = Math.sin(a) * q; i ? sh.lineTo(px, py) : sh.moveTo(px, py); }
    const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), water); m.rotation.x = -Math.PI / 2; m.position.set(x * S, .04 + k * .004, z * S); m.receiveShadow = true; m.renderOrder = 1; scene.add(m);
    return { x: x * S, z: z * S, base: r * S, r: r * S, mesh: m };
  });
  return { puddles, leaks: LEAKS.map(z => ({ x: 0, z: z * S, top: 2.6 * S, floor: z > .8 ? .221 * S : .05 })) };
}

export const POINTS = [
  { id: 'A', name: 'Laundry', x: .42, z: 1.24, owner: 0 },
  { id: 'B', name: 'Washing machine', x: -.62, z: 1.32, owner: -1 },
  { id: 'C', name: 'Bath mat', x: .45, z: .12, owner: -1 },
  { id: 'D', name: 'Bathtub', x: -.65, z: -.66, owner: -1 },
  { id: 'E', name: 'The Throne', x: .30, z: -1.03, owner: 1 },
].map(p => ({ ...p, x: p.x * S, z: p.z * S }));
