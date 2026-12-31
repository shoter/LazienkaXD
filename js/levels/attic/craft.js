// Workshop for the attic's furniture: wood grain, picture sheets, upholstery, cloth, turned and bent shapes. Metres throughout.
// Everything goes through kit.add(), so it is batched by material and rasterised for collision like any other piece.
import * as THREE from 'three';
import { S } from '../../kit.js';

/** Drawn only, and too small to be worth a shadow. */
export const TINY = { solid: false, cast: false };
const V = (x, y) => new THREE.Vector2(x, y), sheetSize = 2048;

export class Craft {
  constructor(kit) {
    this.kit = kit; this.pages = {};
    const grain = kit.canvas(512, 1024, (g, w, h) => {
      g.fillStyle = '#efefef'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 900; i++) { const x = kit.rnd() * w, y = kit.rnd() * h, l = 60 + kit.rnd() * 460; g.fillStyle = kit.rnd() > .4 ? `rgba(70,45,22,${.03 + kit.rnd() * .1})` : `rgba(255,255,250,${.05 + kit.rnd() * .16})`; for (const o of [0, -h]) g.fillRect(x, y + o, .7 + kit.rnd() * 2, l); }
      for (let i = 0; i < 3; i++) { const x = (i + .2 + kit.rnd() * .6) / 3 * w, y = kit.rnd() * h; for (let k = 1; k < 9; k++) for (const o of [0, -h, h]) for (const q of [0, -w, w]) { g.strokeStyle = `rgba(84,56,28,${.15 - k * .013})`; g.lineWidth = 1.5 + k % 3; g.beginPath(); g.ellipse(x + q, y + o, k * 5.5, k * 46, 0, 0, 7); g.stroke(); } }
    }, true), across = grain.clone(); across.rotation = Math.PI / 2;
    /** Wood. along: true runs the grain sideways on fronts and along x on tops. */
    this.wood = (color, along = false, rough = .55) => kit.tiled(...along ? [.85, .4] : [.4, .85], rough, along ? across : grain, { color: new THREE.Color(color) });
  }

  // ---------------------------------------------------------------- shapes. put() takes geometry in metres
  put(g, mat, o) { g.scale(S, S, S); this.kit.add(g, mat, o); }
  /** Outline [[x, y], ...] or a Shape, with optional holes, pushed out towards +z by depth, centred on z = 0. */
  extrude(outline, depth, mat, o, { bevel = 0, holes = [], bend, curve = 6 } = {}) {
    const shape = Array.isArray(outline) ? new THREE.Shape(outline.map(p => V(...p))) : outline; for (const h of holes) shape.holes.push(new THREE.Path(h.map(p => V(...p))));
    const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(1e-4, depth - 2 * bevel), bevelEnabled: bevel > 0, bevelSize: bevel, bevelOffset: -bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: curve }); g.translate(0, 0, -depth / 2 + bevel);
    if (bend) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, ...bend(p.getX(i), p.getY(i), p.getZ(i))); g.computeVertexNormals(); }
    this.put(g, mat, o);
  }
  /** Upright prism over the plan outline [[x, z], ...]. Without a material it is collision only. */
  prism(outline, y0, y1, mat, o, bevel = 0) {
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(outline.map(([x, z]) => V(x, -z))), { depth: y1 - y0 - 2 * bevel, bevelEnabled: bevel > 0, bevelSize: bevel, bevelOffset: -bevel, bevelThickness: bevel, bevelSegments: 2 }); g.rotateX(-Math.PI / 2); g.translate(0, y0 + bevel, 0);
    if (mat) this.put(g, mat, o); else { g.scale(S, S, S); this.kit.collide(g, o?.as); }
  }
  /** Turned on a lathe: [[radius, height], ...] from the bottom up. */
  lathe(profile, x, y, z, mat, o, seg = 28) { const g = new THREE.LatheGeometry(profile.map(p => V(Math.max(1e-5, p[0]), p[1])), seg); g.translate(x, y, z); this.put(g, mat, o); }
  /** Cable, wire or bent bar through the points. */
  tube(points, r, mat, o = TINY, { seg = points.length * 6, sides = 6, closed = false, sharp = false } = {}) {
    const p = points.map(q => new THREE.Vector3(...q)), path = sharp ? p.slice(1).reduce((c, q, i) => (c.add(new THREE.LineCurve3(p[i], q)), c), new THREE.CurvePath()) : new THREE.CatmullRomCurve3(p, closed, 'centripetal');
    this.put(new THREE.TubeGeometry(path, seg, r, sides, closed), mat, o);
  }
  ball(x, y, z, rx, ry, rz, mat, o, seg = 14) { const g = new THREE.SphereGeometry(1, seg, Math.round(seg * .7)); g.scale(rx, ry, rz); g.translate(x, y, z); this.put(g, mat, o); }
  torus(x, y, z, r, t, mat, o = TINY, { rx = 0, ry = 0, seg = 28, sides = 8 } = {}) { const g = new THREE.TorusGeometry(r, t, sides, seg); g.rotateX(rx); g.rotateY(ry); g.translate(x, y, z); this.put(g, mat, o); }
  /** Surface f(u, v) -> [x, y, z] with nu x nv faces; print puts a picture on it, u to the right and v up. */
  sheet(nu, nv, f, mat, o, print = mat) {
    const pos = [], uv = [], ix = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { pos.push(...f(i / nu, j / nv)); uv.push(i / nu, j / nv); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; ix.push(a, b, d, a, d, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); this.put(this.onto(g, print), mat.page ? mat.mat : mat, o);
  }

  // ---------------------------------------------------------------- pictures: all drawings share a few large canvases
  /** page: 'print' (paper and card), 'cloth' (matt, both sides, may have holes) or 'glow' (screens). draw(ctx, w, h) in pixels. */
  print(page, w, h, draw, back) {
    const n = sheetSize, P = this.pages[page] ||= this.newPage(page), pad = 6; if (P.x + w + pad * 2 > n) { P.x = 0; P.y += P.row; P.row = 0; }
    if (P.y + h + pad * 2 > n) throw new Error(`No room left on the ${page} sheet`);
    const x = P.x + pad, y = P.y + pad, g = P.g; P.x += w + pad * 2; P.row = Math.max(P.row, h + pad * 2);
    g.save(); g.beginPath(); g.rect(x - pad, y - pad, w + pad * 2, h + pad * 2); g.clip(); g.translate(x, y); if (back) { g.fillStyle = back; g.fillRect(-pad, -pad, w + pad * 2, h + pad * 2); } draw(g, w, h); g.restore();
    return { page, mat: P.mat, u: x / n, v: 1 - (y + h) / n, du: w / n, dv: h / n };
  }
  newPage(page) {
    let g; const map = this.kit.canvas(sheetSize, sheetSize, c => { g = c; });
    const mat = page === 'glow' ? new THREE.MeshBasicMaterial({ map, toneMapped: false }) : page === 'cloth' ? this.kit.std(0xffffff, .95, { map, alphaTest: .5, side: THREE.DoubleSide }) : this.kit.std(0xffffff, .5, { map });
    return { g, mat, x: 0, y: 0, row: 0 };
  }
  /** Move a geometry's own 0..1 texture coordinates onto a picture. */
  onto(g, p) { if (p?.page) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.u + uv.getX(i) * p.du, p.v + uv.getY(i) * p.dv); } return g; }
  /** Picture on a flat rectangle: x, y is the middle, z the plane, facing +z. Turn it with kit.place(). */
  pic(p, x, y, z, w, h, o = TINY) { const g = new THREE.PlaneGeometry(w, h); g.translate(x, y, z); this.put(this.onto(g, p), p.mat, o); }
  /** Carton standing at x, y, z with its front towards +z of angle ry; front, top and side are pictures. */
  carton(x, y, z, w, h, d, ry, mat, { front, top, side } = {}, o, rad = .0015) {
    this.kit.place({ x, y, z, ry }, () => {
      this.kit.block(0, 0, 0, w, h, d, mat, 0, rad, o, 1); const e = .0006, i = rad * 2;
      if (front) this.pic(front, 0, h / 2, d / 2 + e, w - i, h - i);
      if (top) this.kit.place({ y: h, rx: -Math.PI / 2 }, () => this.pic(top, 0, 0, e, w - i, d - i));
      if (side) for (const s of [-1, 1]) this.kit.place({ x: s * w / 2, ry: s * Math.PI / 2 }, () => this.pic(side, 0, h / 2, e, d - i, h - i));
    });
  }

  // ---------------------------------------------------------------- upholstery
  /** Round off a closed outline [[x, z], ...], then give n evenly spaced points. */
  smooth(outline, n, rounds = 3) {
    let p = outline; for (let k = 0; k < rounds; k++) p = p.flatMap((a, i) => { const b = p[(i + 1) % p.length]; return [[a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]]; });
    const l = [0]; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; l.push(l[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
    const out = []; for (let k = 0, i = 0; k < n; k++) { const t = k / n * l[p.length]; while (l[i + 1] < t) i++; const f = (t - l[i]) / (l[i + 1] - l[i] || 1), a = p[i], b = p[(i + 1) % p.length]; out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]); } return out;
  }
  /** Outward normals of an evenly spaced closed outline. */
  normals(p) {
    let area = 0; const n = p.length; for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; }
    const s = Math.sign(area); return p.map((_, i) => { const a = p[(i + n - 1) % n], b = p[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l * s, -(b[0] - a[0]) / l * s]; });
  }
  inset(p, d) { const n = this.normals(p); return p.map((q, i) => [q[0] - n[i][0] * d, q[1] - n[i][1] * d]); }
  /** Blanket pulled over a flat shape: hem(x, z) is where it ends, r the rounding at the top, folds (number or function of x, z) how much the sides wave, flare(x, z) how far the hem stands out. */
  cover(outline, y, hem, mat, o, { r = .04, folds = .004, flare = () => 0, ripple = .002, tile = 1.4 } = {}) {
    const n = outline.length, N = this.normals(outline), F = typeof folds === 'function' ? folds : () => folds, rows = [], c = outline.reduce((s, p) => [s[0] + p[0] / n, s[1] + p[1] / n], [0, 0]);
    const wave = (x, z) => ripple * (Math.sin(x * 23 + z * 9) + Math.sin(z * 31 - x * 13 + 1) * .7 + Math.sin(x * 57 + z * 41) * .35);
    const row = f => rows.push(outline.map((p, i) => f(p, N[i], i)));
    for (let k = 0; k <= 5; k++) row((p, m, i) => { const a = hem(...p), v = k / 5, f = F(...p) * (1 - v) * (Math.sin(i * .9) + Math.sin(i * .37 + 2) * 1.4) + flare(...p) * (1 - v) ** 1.5; return [p[0] + m[0] * f, a + (y - r - a) * v, p[1] + m[1] * f, (y - r - a) * (1 - v) + r]; });
    for (let k = 1; k <= 5; k++) { const a = k / 5 * Math.PI / 2; row((p, m) => { const d = r * (1 - Math.cos(a)); const x = p[0] - m[0] * d, z = p[1] - m[1] * d; return [x, y - r + r * Math.sin(a) + wave(x, z) * (k / 5), z, r - d]; }); }
    const inner = rows[rows.length - 1].map(q => [q[0], q[2]]); for (let k = 1; k <= 14; k++) { const t = k / 14; rows.push(inner.map(q => { const x = q[0] + (c[0] - q[0]) * t, z = q[1] + (c[1] - q[1]) * t; return [x, y + wave(x, z), z, 0]; })); }
    const pos = [], uv = [], ix = []; for (const q of rows) for (let i = 0; i < n; i++) { const [x, h, z, side] = q[i]; pos.push(x, h, z); uv.push((x + N[i][0] * side) / tile, (z + N[i][1] * side) / tile); }
    let turn = 0; for (let i = 0; i < n; i++) { const a = outline[i], b = outline[(i + 1) % n]; turn += a[0] * b[1] - b[0] * a[1]; }
    for (let k = 0; k < rows.length - 1; k++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = k * n + i, b = k * n + j, d = b + n, e = a + n; turn > 0 ? ix.push(a, d, b, a, e, d) : ix.push(a, b, d, a, d, e); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); this.put(g, mat, o);
  }
  /** Upright band around a closed outline between lo(x, z) and hi(x, z), set in by d. u runs along it in metres. */
  band(outline, d, lo, hi, mat, o, tile = [.1, .1]) {
    const p = this.inset(outline, d), n = p.length, pos = [], uv = [], ix = []; let l = 0, turn = 0; const L = typeof lo === 'function' ? lo : () => lo, H = typeof hi === 'function' ? hi : () => hi;
    for (let i = 0; i <= n; i++) { const a = p[i % n], b = p[(i + 1) % n], y0 = L(...a), y1 = H(...a); pos.push(a[0], y0, a[1], a[0], y1, a[1]); uv.push(l / tile[0], y0 / tile[1], l / tile[0], y1 / tile[1]); l += Math.hypot(b[0] - a[0], b[1] - a[1]); if (i < n) turn += a[0] * b[1] - b[0] * a[1]; }
    for (let i = 0; i < n; i++) { const a = i * 2; turn > 0 ? ix.push(a, a + 1, a + 3, a, a + 3, a + 2) : ix.push(a, a + 3, a + 1, a, a + 2, a + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); this.put(g, mat, o);
  }
  /** Cushion lying flat, middle at the origin: w along x, l along z. bend(x, z) lifts it. */
  cushion(w, l, t, top, under, o, { bend = () => 0, n = 16, plump = .5 } = {}) {
    for (const s of [1, -1]) this.sheet(n, n, (u, v) => {
      const a = (s > 0 ? u : 1 - u) * 2 - 1, b = 1 - v * 2, q = (1 - Math.abs(a) ** 3.2) * (1 - Math.abs(b) ** 3.2), pull = 1 - .05 * (1 - Math.abs(a) ** 4) * Math.abs(b), draw = 1 - .05 * (1 - Math.abs(b) ** 4) * Math.abs(a);
      const x = a * w / 2 * draw, z = b * l / 2 * pull; return [x, s * (.006 + (t / 2 - .006) * Math.max(0, q) ** plump) + bend(x, z), z];
    }, s > 0 ? top : under, o);
  }

  // ---------------------------------------------------------------- light and shade that the renderer does not work out
  /** Soft red light lying on a surface: the corner o and the sides u and v. */
  glow(o, u, v, power = 1, edge = false) {
    this.haze ||= this.film((g, w) => { const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); for (const [p, a] of [[0, .74], [.3, .46], [.65, .14], [1, 0]]) r.addColorStop(p, `rgba(255,22,36,${a})`); g.fillStyle = r; g.fillRect(0, 0, w, w); }, { fog: false });
    const P = (a, b) => [0, 1, 2].map(k => o[k] + u[k] * a + v[k] * b), cells = edge ? [0, .5] : [0, 1]; // edge: brightest along the side u
    for (let k = 0; k < Math.round(power); k++) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([P(0, 0), P(1, 0), P(1, 1), P(0, 0), P(1, 1), P(0, 1)].flat(), 3)); const [a, b] = edge ? [.5, 0] : cells; g.setAttribute('uv', new THREE.Float32BufferAttribute([0, a, 1, a, 1, b, 0, a, 1, b, 0, b], 2)); g.computeVertexNormals(); this.put(g, this.haze, TINY); }
  }
  /** Dark, soft-edged patch on the floor under a piece of furniture. */
  ground(x0, z0, x1, z1, soft = .06, y = .0022) {
    this.dusk ||= this.film((g, w) => { g.filter = 'blur(12px)'; g.fillStyle = 'rgba(20,18,20,.5)'; g.fillRect(24, 24, w - 48, w - 48); }, {});
    const g = new THREE.PlaneGeometry(1, 1, 3, 3), p = g.attributes.position, uv = g.attributes.uv; g.rotateX(-Math.PI / 2);
    for (let i = 0; i < p.count; i++) { const a = i % 4, b = Math.floor(i / 4), pick = (k, lo, hi) => [lo - soft, lo + soft, hi - soft, hi + soft][k], q = [0, .375, .625, 1]; p.setXYZ(i, pick(a, x0, x1), y, pick(b, z0, z1)); uv.setXY(i, q[a], q[b]); }
    this.put(g, this.dusk, TINY);
  }
  film(draw, extra) { return new THREE.MeshBasicMaterial({ map: this.kit.canvas(128, 128, draw), transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, ...extra }); }
}
