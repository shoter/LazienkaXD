// What every level is built from: the layered collision field and the geometry builder.
// Levels work in metres; S scales them to game units. Everything inside Field is in game units.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/addons/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from '../vendor/addons/RoundedBoxGeometry.js';

export const S = 20;
/** Highest step a soldier walks up, and the headroom one needs. */
export const STEP = .55, BODY = 1.85;
/** Raised slabs a column can hold: enough for a shelf unit. */
export const LAYERS = 6;
const HC = .25, MIN_GAP = .3, MIN_THICK = .42; // MIN_THICK: rays advance .4 at a time and must not jump through a tabletop

// ---------------------------------------------------------------- layered height field
// Every solid mesh is rasterised top-down into this grid. Walking, bullets, camera and AI all read it,
// so collision always matches what is drawn. A cell holds the ground (solid from there down) and up to
// LAYERS raised slabs (bottom, top), lowest first, that leave the space beneath them open.
export class Field {
  constructor(hx, hz, ceilAt) {
    this.hx = hx; this.hz = hz; this.cell = HC; this.w = Math.ceil(2 * hx / HC); this.d = Math.ceil(2 * hz / HC);
    const n = this.w * this.d; this.data = new Float32Array(n);
    this.lo = new Float32Array(n * LAYERS).fill(Infinity); this.hi = new Float32Array(n * LAYERS).fill(Infinity);
    this.roof = new Float32Array(n); for (let i = 0; i < n; i++) this.roof[i] = ceilAt((i % this.w + .5) * HC - hx, (Math.floor(i / this.w) + .5) * HC - hz);
    this.layered = false; this.raw = new Map();
  }
  scan(geo, visit) {
    const { w, d, hx, hz } = this, p = geo.attributes.position, idx = geo.index, n = idx ? idx.count : p.count;
    const g = i => idx ? idx.getX(i) : i;
    for (let i = 0; i < n; i += 3) {
      const a = g(i), b = g(i + 1), c = g(i + 2);
      const ax = (p.getX(a) + hx) / HC - .5, az = (p.getZ(a) + hz) / HC - .5, ay = p.getY(a);
      const bx = (p.getX(b) + hx) / HC - .5, bz = (p.getZ(b) + hz) / HC - .5, by = p.getY(b);
      const cx = (p.getX(c) + hx) / HC - .5, cz = (p.getZ(c) + hz) / HC - .5, cy = p.getY(c);
      const den = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
      if (Math.abs(den) < 1e-6) continue;
      const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx))), x1 = Math.min(w - 1, Math.floor(Math.max(ax, bx, cx)));
      const z0 = Math.max(0, Math.ceil(Math.min(az, bz, cz))), z1 = Math.min(d - 1, Math.floor(Math.max(az, bz, cz)));
      for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
        const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / den;
        const v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / den;
        if (u < -1e-4 || v < -1e-4 || u + v > 1.0001) continue;
        visit(z * w + x, u * ay + v * by + (1 - u - v) * cy);
      }
    }
  }
  /** Solid from the mesh's top surface all the way down. */
  addGround(geo) { const H = this.data; this.scan(geo, (c, y) => { if (y > H[c]) H[c] = y; }); }
  /** Solid only between the mesh's own lowest and highest surface in each cell. */
  addSlab(geo) {
    const cells = new Map();
    this.scan(geo, (c, y) => { const s = cells.get(c); if (!s) cells.set(c, [y, y]); else if (y < s[0]) s[0] = y; else if (y > s[1]) s[1] = y; });
    for (const [c, s] of cells) { if (!this.raw.has(c)) this.raw.set(c, []); this.raw.get(c).push(s); }
  }
  /** Overwrite the ground in a rectangle, for hollows such as a sink. */
  carve(x0, z0, x1, z1, y) {
    const i = v => Math.floor((v + this.hx) / HC), j = v => Math.floor((v + this.hz) / HC);
    for (let b = j(z0); b <= j(z1); b++) for (let a = i(x0); a <= i(x1); a++) this.data[b * this.w + a] = y;
  }
  /** Fuse touching slabs, and slabs resting on the ground, then keep at most LAYERS per cell. */
  finish() {
    for (const [c, list] of this.raw) {
      const spans = [[-Infinity, this.data[c]]]; list.sort((a, b) => a[0] - b[0]);
      for (const [lo, hi] of list) { const l = Math.min(lo, hi - MIN_THICK), last = spans[spans.length - 1]; if (l - last[1] < MIN_GAP) last[1] = Math.max(last[1], hi); else spans.push([l, hi]); }
      while (spans.length > LAYERS + 1) { let k = 1; for (let i = 2; i < spans.length; i++) if (spans[i][0] - spans[i - 1][1] < spans[k][0] - spans[k - 1][1]) k = i; spans[k - 1][1] = spans[k][1]; spans.splice(k, 1); }
      this.data[c] = spans[0][1]; for (let k = 1; k < spans.length; k++) { this.lo[c * LAYERS + k - 1] = spans[k][0]; this.hi[c * LAYERS + k - 1] = spans[k][1]; this.layered = true; }
    }
    this.raw = null;
  }

  // Surface queries take y: the answer is the highest top at or below y, or the top of whatever solid y is inside.
  // For something standing at `feet`, pass feet + STEP. Without y they see the topmost surface, as from above.
  index(x, z) { const i = Math.floor((x + this.hx) / HC), j = Math.floor((z + this.hz) / HC); return Math.min(this.d - 1, Math.max(0, j)) * this.w + Math.min(this.w - 1, Math.max(0, i)); }
  top(c, y) {
    let f = this.data[c]; if (!this.layered) return f;
    for (let k = c * LAYERS, e = k + LAYERS; k < e && this.lo[k] < Infinity; k++) { if (this.hi[k] <= y || this.lo[k] < y) f = this.hi[k]; else break; }
    return f;
  }
  /** Surface of the single cell at x,z. */
  heightNear(x, z, y = Infinity) { return this.top(this.index(x, z), y); }
  /** Surface at x,z, smoothed across cells unless there is an edge. */
  height(x, z, y = Infinity) {
    const fx = (x + this.hx) / HC - .5, fz = (z + this.hz) / HC - .5, i = Math.floor(fx), j = Math.floor(fz), w = this.w;
    const i0 = Math.min(w - 1, Math.max(0, i)), i1 = Math.min(w - 1, Math.max(0, i + 1)), j0 = Math.min(this.d - 1, Math.max(0, j)) * w, j1 = Math.min(this.d - 1, Math.max(0, j + 1)) * w;
    const a = this.top(j0 + i0, y), b = this.top(j0 + i1, y), c = this.top(j1 + i0, y), d = this.top(j1 + i1, y);
    if (Math.max(a, b, c, d) - Math.min(a, b, c, d) > .6) return this.heightNear(x, z, y);
    const u = fx - i, v = fz - j;
    return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
  }
  /** Underside of the first solid above the surface that height(x, z, y) returns, or the ceiling. */
  headroom(x, z, y) {
    const c = this.index(x, z);
    if (this.layered) for (let k = c * LAYERS, e = k + LAYERS; k < e && this.lo[k] < Infinity; k++) if (this.hi[k] > y && this.lo[k] >= y) return Math.min(this.lo[k], this.roof[c]);
    return this.roof[c];
  }
  solid(x, y, z) {
    if (x < -this.hx || x > this.hx || z < -this.hz || z > this.hz) return true;
    const c = this.index(x, z); if (y < this.data[c] || y > this.roof[c]) return true;
    return this.layered && this.inSlab(c, y);
  }
  inSlab(c, y) { for (let k = c * LAYERS, e = k + LAYERS; k < e && this.lo[k] < y; k++) if (y < this.hi[k]) return true; return false; }
  /** Distance along the ray to the first solid surface, or max. */
  ray(o, d, max, step = .2) {
    for (let t = step; t < max; t += step) if (this.solid(o.x + d.x * t, o.y + d.y * t, o.z + d.z * t)) {
      let lo = t - step, hi = t;
      for (let k = 0; k < 4; k++) { const m = (lo + hi) / 2; if (this.solid(o.x + d.x * m, o.y + d.y * m, o.z + d.z * m)) hi = m; else lo = m; }
      return lo;
    }
    return max;
  }
  /** True when a raised slab (never the ground) lies between two points. */
  slabBetween(a, b) {
    if (!this.layered) return false; const l = a.distanceTo(b);
    for (let t = .2; t < l; t += .2) { const k = t / l, c = this.index(a.x + (b.x - a.x) * k, a.z + (b.z - a.z) * k); if (this.inSlab(c, a.y + (b.y - a.y) * k)) return true; }
    return false;
  }
}

// ---------------------------------------------------------------- builder
/** Options for add(): DECO is drawn but not solid, SHELL also casts no shadow (walls, ceiling, window). */
export const DECO = { solid: false }, SHELL = { solid: false, cast: false };

export class Kit {
  constructor(level, scene) {
    this.scene = scene; this.hx = level.halfX * S; this.hz = level.halfZ * S;
    const { ceiling, ceilingAt } = level;
    this.field = new Field(this.hx, this.hz, ceilingAt ? (x, z) => Math.min(ceiling, ceilingAt(x / S, z / S)) * S : () => ceiling * S);
    this.as = 'ground'; // what solid meshes count as unless the call says otherwise: 'ground' or 'slab'
    this.batches = new Map(); this.letters = {}; this.seed = 7; this.frame = null; this.paints = { mats: {}, cells: {}, n: 0, tex: null };
  }

  // ---------------------------------------------------------------- materials
  /** Seeded, so a level looks the same every time. */
  rnd() { return (this.seed = (this.seed * 16807) % 2147483647) / 2147483647; }
  /** Canvas texture. draw(ctx, w, h). */
  canvas(w, h, draw, repeat) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }
  speckle(g, w, h, n, a) {
    for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${this.rnd() > .5 ? '255,255,255' : '0,0,0'},${this.rnd() * a})`; g.fillRect(this.rnd() * w, this.rnd() * h, 1 + this.rnd() * 2, 1 + this.rnd() * 2); }
  }
  tileTexture(rgb, grout, vary) {
    return this.canvas(1024, 1024, (g, w) => {
      g.fillStyle = grout; g.fillRect(0, 0, w, w);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
        const k = 1 - this.rnd() * vary, x = i * 256, y = j * 256;
        g.fillStyle = `rgb(${rgb.map(c => c * k | 0)})`; g.fillRect(x + 4, y + 4, 248, 248);
        const gr = g.createLinearGradient(x, y, x + 256, y + 256);
        gr.addColorStop(0, 'rgba(255,255,255,.16)'); gr.addColorStop(1, 'rgba(0,0,0,.08)');
        g.fillStyle = gr; g.fillRect(x + 4, y + 4, 248, 248);
      }
      this.speckle(g, w, w, 9000, .05);
    }, true);
  }
  std(color, roughness = .5, extra = {}) { return new THREE.MeshStandardMaterial({ color, roughness, ...extra }); }
  /**
   * Plain colour for small things. All paints of one finish share a material and a small palette texture, so hundreds of
   * colours cost one draw call. Use it wherever a material goes. finish: { rough, metal, opacity, glow }; glow = unlit.
   */
  paint(color, { rough = .6, metal = 0, opacity = 1, glow = false } = {}) {
    const p = this.paints, n = 32, key = [rough, metal, opacity, glow].join();
    if (!p.tex) { p.tex = new THREE.DataTexture(new Uint8Array(n * n * 4).fill(255), n, n); p.tex.colorSpace = THREE.SRGBColorSpace; p.tex.needsUpdate = true; }
    const glass = opacity < 1 ? { transparent: true, opacity, depthWrite: false } : {};
    const mat = p.mats[key] ||= glow ? new THREE.MeshBasicMaterial({ map: p.tex, toneMapped: false, ...glass }) : this.std(0xffffff, rough, { map: p.tex, metalness: metal, ...glass });
    const i = p.cells[color] ??= p.n++; if (i >= n * n) throw new Error('Too many paints');
    p.tex.image.data.set([color >> 16, color >> 8 & 255, color & 255], i * 4); return { mat, swatch: [(i % n + .5) / n, (Math.floor(i / n) + .5) / n] };
  }
  /** Material whose texture covers su x sv metres and lines up across pieces, whatever their size. */
  tiled(su, sv, roughness, map, extra = {}) { const m = this.std(0xffffff, roughness, { map, ...extra }); m.userData.uv = [su, sv]; return m; }
  cardboard() {
    return this.tiled(.25, .25, .95, this.canvas(512, 512, (g, w) => {
      g.fillStyle = '#b98d5a'; g.fillRect(0, 0, w, w);
      for (let i = 0; i < w; i += 8) { g.fillStyle = 'rgba(80,45,10,.07)'; g.fillRect(i, 0, 3, w); }
      this.speckle(g, w, w, 5000, .08);
    }, true));
  }

  // ---------------------------------------------------------------- meshes
  /** Everything fn adds is moved and turned as one piece: metres and radians, turned about y last. */
  place({ x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, k = 1 }, fn) {
    const outer = this.frame, m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z).multiplyScalar(S), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(k, k, k));
    this.frame = outer ? outer.clone().multiply(m) : m; fn(); this.frame = outer;
  }
  /** Add a geometry that is already in game units. Static geometry is batched by material. */
  add(geo, mat, { solid = true, cast = true, as = this.as } = {}) {
    const { swatch } = mat; if (swatch) mat = mat.mat;
    const key = mat.uuid + cast;
    if (!this.batches.has(key)) this.batches.set(key, { mat, cast, list: [] });
    const g = geo.index ? geo.toNonIndexed() : geo; if (this.frame) g.applyMatrix4(this.frame);
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (swatch) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, ...swatch); }
    if (mat.userData.uv) this.worldUV(g, ...mat.userData.uv);
    g.clearGroups(); this.batches.get(key).list.push(g);
    if (solid) this.collide(g, as);
  }
  collide(g, as = this.as) { if (as === 'slab') this.field.addSlab(g); else this.field.addGround(g); }
  // UVs from world position, so tiles line up across separate wall pieces.
  worldUV(g, su, sv) {
    const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) {
      const nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i));
      const u = nx > .7 ? p.getZ(i) : p.getX(i), v = ny > .7 ? p.getZ(i) : p.getY(i);
      uv[i * 2] = u / (su * S); uv[i * 2 + 1] = v / (sv * S);
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  }
  boxGeo(x0, y0, z0, x1, y1, z1) { const g = new THREE.BoxGeometry((x1 - x0) * S, (y1 - y0) * S, (z1 - z0) * S); g.translate((x0 + x1) / 2 * S, (y0 + y1) / 2 * S, (z0 + z1) / 2 * S); return g; }
  /** Axis-aligned box from corner to corner. */
  box(x0, y0, z0, x1, y1, z1, mat, o) { this.add(this.boxGeo(x0, y0, z0, x1, y1, z1), mat, o); }
  /** Collision without a mesh. */
  blocker(x0, y0, z0, x1, y1, z1, as) { const g = this.boxGeo(x0, y0, z0, x1, y1, z1); if (this.frame) g.applyMatrix4(this.frame); this.collide(g, as); }
  /** Rounded block centred on x,z, standing at y, rotated by r. seg 1 is enough for small things. */
  block(x, y, z, w, h, l, mat, r = 0, rad = .008, o, seg = 3) {
    const g = new RoundedBoxGeometry(w * S, h * S, l * S, seg, Math.min(rad, w / 2.01, h / 2.01, l / 2.01) * S);
    g.rotateY(r); g.translate(x * S, (y + h / 2) * S, z * S); this.add(g, mat, o);
  }
  /** Cylinder from a to b, radius r at a and r2 at b. */
  cyl(a, b, r, mat, o, seg = 24, r2 = r) {
    const A = new THREE.Vector3(...a).multiplyScalar(S), B = new THREE.Vector3(...b).multiplyScalar(S), d = B.clone().sub(A);
    const g = new THREE.CylinderGeometry(r2 * S, r * S, d.length(), seg);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
    g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); this.add(g, mat, o);
  }
  ball(x, y, z, rx, ry, rz, mat, o) {
    const g = new THREE.SphereGeometry(1, 28, 18); g.scale(rx * S, ry * S, rz * S); g.translate(x * S, y * S, z * S); this.add(g, mat, o);
  }
  /** Horizontal torus. */
  hoop(x, y, z, r, tube, mat, o = DECO, seg = 40, sides = 8) { const g = new THREE.TorusGeometry(r * S, tube * S, sides, seg); g.rotateX(Math.PI / 2); g.translate(x * S, y * S, z * S); this.add(g, mat, o); }
  /** Rounded-rectangle outline at height y, for connect() and cap(). */
  ring(x, z, y, w, l, r) {
    const pts = [];
    for (let j = 0; j < 4; j++) {
      const sx = [1, -1, -1, 1][j], sz = [1, 1, -1, -1][j], cx = x + sx * (w / 2 - r), cz = z + sz * (l / 2 - r);
      for (let i = 0; i <= 6; i++) { const a = j * Math.PI / 2 + i * Math.PI / 12; pts.push([cx + r * Math.cos(a), y, cz + r * Math.sin(a)]); }
    }
    return pts;
  }
  ellipse(x, z, [y, rx, rz]) { return Array.from({ length: 40 }, (_, i) => { const a = i / 20 * Math.PI; return [x + rx * Math.cos(a), y, z + rz * Math.sin(a)]; }); }
  /** Skin between two outlines with the same number of points. */
  connect(a, b, mat, o) {
    const n = a.length, pos = [], ix = [];
    for (const p of [...a, ...b]) pos.push(p[0] * S, p[1] * S, p[2] * S);
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; ix.push(i, j, n + j, i, n + j, n + i); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); this.add(g, mat, o);
  }
  /** Flat lid over an outline, facing up. */
  cap(r, mat, o) {
    const c = r.reduce((s, p) => [s[0] + p[0] / r.length, p[1], s[2] + p[2] / r.length], [0, 0, 0]), pos = [];
    for (let i = 0; i < r.length; i++) for (const p of [c, r[(i + 1) % r.length], r[i]]) pos.push(p[0] * S, p[1] * S, p[2] * S);
    this.faces(pos, mat, o);
  }
  faces(pos, mat, o) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); this.add(g, mat, o); }
  /** Flat four-cornered face, visible from the side where a,b,c,d run anticlockwise. */
  quad(a, b, c, d, mat, o) { this.faces([a, b, c, a, c, d].flat().map(v => v * S), mat, o); }
  /** Six-sided solid between two four-point outlines, both anticlockwise seen from above. */
  hexa(top, bottom, mat, o) {
    const pos = [], q = (a, b, c, d) => pos.push(...[a, b, c, a, c, d].flat().map(v => v * S));
    q(...top); q(bottom[3], bottom[2], bottom[1], bottom[0]); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; q(bottom[i], bottom[j], top[j], top[i]); }
    this.faces(pos, mat, o);
  }
  /** Profile [[z,y],...] pushed along x from x0 to x1. As a ramp: start and end the profile at y=0. */
  ramp(x0, x1, profile, mat, o) {
    const sh = new THREE.Shape(profile.map(([z, y]) => new THREE.Vector2(z * S, y * S)));
    const g = new THREE.ExtrudeGeometry(sh, { depth: (x1 - x0) * S, bevelEnabled: false });
    g.rotateY(-Math.PI / 2); g.translate(x1 * S, 0, 0); // shape x -> world z, extrusion -> -x
    this.add(g, mat, o);
  }
  /** The same with the profile as [[x,y],...], pushed along z from z0 to z1. */
  rampX(z0, z1, profile, mat, o) {
    const sh = new THREE.Shape(profile.map(([x, y]) => new THREE.Vector2(x * S, y * S)));
    const g = new THREE.ExtrudeGeometry(sh, { depth: (z1 - z0) * S, bevelEnabled: false }); g.translate(0, 0, z0 * S); this.add(g, mat, o);
  }
  /** Straight way up between two points [x,y,z] in any direction. thick makes it a plank with room beneath; without it, a solid wedge. */
  incline(a, b, width, mat, thick, o) {
    const l = Math.hypot(b[0] - a[0], b[2] - a[2]), nx = -(b[2] - a[2]) / l * width / 2, nz = (b[0] - a[0]) / l * width / 2;
    const top = [[a[0] + nx, a[1], a[2] + nz], [b[0] + nx, b[1], b[2] + nz], [b[0] - nx, b[1], b[2] - nz], [a[0] - nx, a[1], a[2] - nz]];
    const low = Math.min(a[1], b[1]); this.hexa(top, top.map(([x, y, z]) => [x, thick ? y - thick : low - .001, z]), mat, { as: thick ? 'slab' : 'ground', ...o });
  }

  // ---------------------------------------------------------------- toys used as cover
  /** Cylinder lying at angle a. */
  lying(x, z, r, len, a, mat, y = 0, o) { const c = Math.cos(a) * len / 2, s = Math.sin(a) * len / 2; this.cyl([x - c, y + r, z - s], [x + c, y + r, z + s], r, mat, o); }
  /** 8 cm wooden letter cube. */
  letter(ch, x, z, r = 0, y = 0, col = '#c0392b', o) {
    const m = this.letters[ch + col] ||= this.std(0xffffff, .7, { map: this.canvas(256, 256, (g, w) => {
      g.fillStyle = '#e2c08d'; g.fillRect(0, 0, w, w); this.speckle(g, w, w, 1500, .07);
      g.strokeStyle = col; g.lineWidth = 16; g.strokeRect(20, 20, w - 40, w - 40);
      g.fillStyle = col; g.font = '900 170px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, w / 2, w / 2 + 10);
    }) });
    const g = new THREE.BoxGeometry(.08 * S, .08 * S, .08 * S); g.rotateY(r); g.translate(x * S, (y + .04) * S, z * S); this.add(g, m, o);
  }
  /** Studded toy brick, 32 mm pitch. */
  brick(x, z, nx, nz, mat, r = 0, y = 0, o) {
    const p = .032, h = .038; this.block(x, y, z, nx * p, h, nz * p, mat, r, .002, o);
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const lx = (i - (nx - 1) / 2) * p, lz = (j - (nz - 1) / 2) * p, c = Math.cos(r), s = Math.sin(r);
      this.cyl([x + lx * c + lz * s, y + h, z - lx * s + lz * c], [x + lx * c + lz * s, y + h + .007, z - lx * s + lz * c], .01, mat, DECO, 12);
    }
  }
  /** Plastic sandbag wall, moulded in team colour. */
  bags(x, z, r, mat, y = 0, n = 5, o) {
    for (let k = 0; k < 2; k++) for (let i = 0; i < n - k; i++) {
      const d = (i - (n - 1 - k) / 2) * .046; this.block(x + Math.cos(r) * d, y + k * .023, z - Math.sin(r) * d, .046, .026, .03, mat, r, .011, o);
    }
  }

  // ---------------------------------------------------------------- finishing
  finish() {
    for (const { mat, cast, list } of this.batches.values()) {
      const m = new THREE.Mesh(mergeGeometries(list), mat); m.castShadow = cast; m.receiveShadow = true; m.matrixAutoUpdate = false; this.scene.add(m);
      for (const g of list) g.dispose();
    }
    this.batches.clear(); this.field.finish();
  }
  /** Water that slows soldiers down: [{x, z, r, y?}] in metres. */
  puddles(list = []) {
    if (!list.length) return [];
    const water = new THREE.MeshStandardMaterial({ color: 0x9fd0e2, roughness: .02, metalness: .15, transparent: true, opacity: .5, depthWrite: false });
    return list.map(({ x, z, r, y = 0 }, k) => {
      const sh = new THREE.Shape();
      for (let i = 0; i <= 48; i++) { const a = i / 48 * Math.PI * 2, q = 1 + .10 * Math.sin(a * 3 + k) + .06 * Math.sin(a * 5 + k * 2), px = Math.cos(a) * q, py = Math.sin(a) * q; i ? sh.lineTo(px, py) : sh.moveTo(px, py); }
      const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), water); m.rotation.x = -Math.PI / 2; m.position.set(x * S, y * S + .04 + k * .004, z * S); m.scale.setScalar(r * S); m.receiveShadow = true; m.renderOrder = 1; this.scene.add(m);
      return { x: x * S, y: y * S, z: z * S, base: r * S, r: r * S, slow: .58, mesh: m };
    });
  }
}
