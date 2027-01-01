// What every level is built from: the layered collision field and the geometry builder.
// Levels work in metres; S scales them to game units. Everything inside Field is in game units.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/addons/BufferGeometryUtils.js';
import { weld } from './rooms.js';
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
  constructor(x0, z0, x1, z1, ceilAt) {
    Object.assign(this, { x0, z0, x1, z1, cell: HC, w: Math.ceil((x1 - x0) / HC), d: Math.ceil((z1 - z0) / HC) });
    const n = this.w * this.d; this.data = new Float32Array(n); this.lo = this.hi = null; this.layers = 0; // room for slabs is made in finish(), when it is known how many lie above each other
    this.roof = new Float32Array(n); if (ceilAt) for (let i = 0; i < n; i++) this.roof[i] = ceilAt((i % this.w + .5) * HC + x0, (Math.floor(i / this.w) + .5) * HC + z0);
    this.layered = false; this.raw = new Map(); this.clip = 0; // clip: number of the room whose cells solids may change; 0 for all
  }
  scan(geo, visit) {
    const { w, d, x0: ox, z0: oz, clip, mask } = this, p = geo.attributes.position, idx = geo.index, n = idx ? idx.count : p.count;
    const g = i => idx ? idx.getX(i) : i;
    for (let i = 0; i < n; i += 3) {
      const a = g(i), b = g(i + 1), c = g(i + 2);
      const ax = (p.getX(a) - ox) / HC - .5, az = (p.getZ(a) - oz) / HC - .5, ay = p.getY(a);
      const bx = (p.getX(b) - ox) / HC - .5, bz = (p.getZ(b) - oz) / HC - .5, by = p.getY(b);
      const cx = (p.getX(c) - ox) / HC - .5, cz = (p.getZ(c) - oz) / HC - .5, cy = p.getY(c);
      const den = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
      if (Math.abs(den) < 1e-6) continue;
      const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx))), x1 = Math.min(w - 1, Math.floor(Math.max(ax, bx, cx)));
      const z0 = Math.max(0, Math.ceil(Math.min(az, bz, cz))), z1 = Math.min(d - 1, Math.floor(Math.max(az, bz, cz)));
      for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
        const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / den;
        const v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / den;
        if (u < -1e-4 || v < -1e-4 || u + v > 1.0001) continue;
        if (clip && !this.owns(clip, mask[z * w + x])) continue;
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
    const i = v => Math.floor((v - this.x0) / HC), j = v => Math.floor((v - this.z0) / HC);
    for (let b = j(z0); b <= j(z1); b++) for (let a = i(x0); a <= i(x1); a++) if (!this.clip || this.owns(this.clip, this.mask[b * this.w + a])) this.data[b * this.w + a] = y;
  }
  /** Fuse touching slabs, and slabs resting on the ground, then keep at most LAYERS per cell. */
  finish() {
    const found = [];
    for (const [c, list] of this.raw) {
      const spans = [[-Infinity, this.data[c]]]; list.sort((a, b) => a[0] - b[0]);
      for (const [lo, hi] of list) { const l = Math.min(lo, hi - MIN_THICK), last = spans[spans.length - 1]; if (l - last[1] < MIN_GAP) last[1] = Math.max(last[1], hi); else spans.push([l, hi]); }
      while (spans.length > LAYERS + 1) { let k = 1; for (let i = 2; i < spans.length; i++) if (spans[i][0] - spans[i - 1][1] < spans[k][0] - spans[k - 1][1]) k = i; spans[k - 1][1] = spans[k][1]; spans.splice(k, 1); }
      this.data[c] = spans[0][1]; if (spans.length > 1) { found.push([c, spans]); this.layers = Math.max(this.layers, spans.length - 1); }
    }
    this.raw = null; const L = this.layers; if (!L) return; this.layered = true; this.lo = new Float32Array(this.data.length * L).fill(Infinity); this.hi = new Float32Array(this.data.length * L).fill(Infinity);
    for (const [c, spans] of found) for (let k = 1; k < spans.length; k++) { this.lo[c * L + k - 1] = spans[k][0]; this.hi[c * L + k - 1] = spans[k][1]; }
  }

  // Surface queries take y: the answer is the highest top at or below y, or the top of whatever solid y is inside.
  // For something standing at `feet`, pass feet + STEP. Without y they see the topmost surface, as from above.
  index(x, z) { const i = Math.floor((x - this.x0) / HC), j = Math.floor((z - this.z0) / HC); return Math.min(this.d - 1, Math.max(0, j)) * this.w + Math.min(this.w - 1, Math.max(0, i)); }
  top(c, y) {
    let f = this.data[c]; if (!this.layered) return f;
    for (let k = c * this.layers, e = k + this.layers; k < e && this.lo[k] < Infinity; k++) { if (this.hi[k] <= y || this.lo[k] < y) f = this.hi[k]; else break; }
    return f;
  }
  /** Surface of the single cell at x,z. */
  heightNear(x, z, y = Infinity) { return this.top(this.index(x, z), y); }
  /** Surface at x,z, smoothed across cells unless there is an edge. */
  height(x, z, y = Infinity) {
    const fx = (x - this.x0) / HC - .5, fz = (z - this.z0) / HC - .5, i = Math.floor(fx), j = Math.floor(fz), w = this.w;
    if (i >= 0 && j >= 0 && i < w - 1 && j < this.d - 1) { // most places: no edge of the level, and mostly nothing that one can walk under
      const c0 = j * w + i, c1 = c0 + w, { data, lo, layers: L } = this; let a = data[c0], b = data[c0 + 1], c = data[c1], d = data[c1 + 1];
      if (this.layered) { if (lo[c0 * L] < Infinity) a = this.top(c0, y); if (lo[c0 * L + L] < Infinity) b = this.top(c0 + 1, y); if (lo[c1 * L] < Infinity) c = this.top(c1, y); if (lo[c1 * L + L] < Infinity) d = this.top(c1 + 1, y); }
      const hi = Math.max(a, b, c, d), low = Math.min(a, b, c, d); if (hi - low > .6) return this.heightNear(x, z, y);
      const u = fx - i, v = fz - j; return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
    }
    const i0 = Math.min(w - 1, Math.max(0, i)), i1 = Math.min(w - 1, Math.max(0, i + 1)), j0 = Math.min(this.d - 1, Math.max(0, j)) * w, j1 = Math.min(this.d - 1, Math.max(0, j + 1)) * w;
    const a = this.top(j0 + i0, y), b = this.top(j0 + i1, y), c = this.top(j1 + i0, y), d = this.top(j1 + i1, y);
    if (Math.max(a, b, c, d) - Math.min(a, b, c, d) > .6) return this.heightNear(x, z, y);
    const u = fx - i, v = fz - j;
    return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
  }
  /** Underside of the first solid above the surface that height(x, z, y) returns, or the ceiling. */
  headroom(x, z, y) {
    const c = this.index(x, z);
    if (this.layered) for (let k = c * this.layers, e = k + this.layers; k < e && this.lo[k] < Infinity; k++) if (this.hi[k] > y && this.lo[k] >= y) return Math.min(this.lo[k], this.roof[c]);
    return this.roof[c];
  }
  solid(x, y, z) {
    if (x < this.x0 || x > this.x1 || z < this.z0 || z > this.z1) return true;
    const c = this.index(x, z); if (y < this.data[c] || y > this.roof[c]) return true;
    return this.layered && this.inSlab(c, y);
  }
  inSlab(c, y) { for (let k = c * this.layers, e = k + this.layers; k < e && this.lo[k] < y; k++) if (y < this.hi[k]) return true; return false; }
  /** Distance along the ray to the first solid surface, or max. */
  ray(o, d, max, step = .2) {
    const { x0, z0, x1, z1, w, data, roof, lo: low, hi: high, layers: L, layered } = this, mw = w - 1, md = this.d - 1, ox = o.x, oy = o.y, oz = o.z, dx = d.x, dy = d.y, dz = d.z;
    for (let t = step; t < max; t += step) {
      const x = ox + dx * t, y = oy + dy * t, z = oz + dz * t; // solid(x, y, z), written out: this is the busiest line of the game
      if (!(x < x0 || x > x1 || z < z0 || z > z1)) {
        let i = Math.floor((x - x0) / HC), j = Math.floor((z - z0) / HC); if (i > mw) i = mw; if (j > md) j = md; const c = j * w + i;
        if (!(y < data[c] || y > roof[c])) { let free = true; if (layered) for (let k = c * L, e = k + L; k < e && low[k] < y; k++) if (y < high[k]) { free = false; break; } if (free) continue; }
      }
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
/** Where to cut a ceiling line of height h(t) between a and b: every 25 cm, and exactly where it bends, so that wall, flat part and slope share their edges. */
function bends(a, b, h) {
  const n = Math.ceil((b - a) / .25), step = (b - a) / n, e = step * .01, out = [a];
  for (let k = 0; k < n; k++) {
    const p = a + step * k, q = p + step, l = h(p + e), r = h(q - e), sl = (h(p + 2 * e) - l) / e, sr = (r - h(q - 2 * e)) / e, t = Math.abs(sl - sr) < 1e-3 ? -1 : (r - sr * (q - e) - l + sl * (p + e)) / (sl - sr);
    if (t > p + e && t < q - e) out.push(t); out.push(k === n - 1 ? b : q);
  }
  return out;
}

// ---------------------------------------------------------------- builder
/** Options for add(): DECO is drawn but not solid, SHELL also casts no shadow (walls, ceiling, window). */
const still = () => {}; // a batch lies in level coordinates and never moves
export const DECO = { solid: false }, SHELL = { solid: false, cast: false };

export class Kit {
  /** plan: the floor plan of a level made of rooms, see rooms.js. */
  constructor(level, scene, plan = null) {
    this.scene = scene; this.plan = plan; const { ceiling, ceilingAt, halfX, halfZ } = level, [x0, z0, x1, z1] = plan?.bounds ?? [-halfX, -halfZ, halfX, halfZ];
    this.field = new Field(x0 * S, z0 * S, x1 * S, z1 * S, plan ? null : ceilingAt ? (x, z) => Math.min(ceiling, ceilingAt(x / S, z / S)) * S : () => ceiling * S); plan?.carve(this.field);
    this.cast = true; // whether meshes throw a sun shadow unless the call says otherwise
    this.as = 'ground'; // what solid meshes count as unless the call says otherwise: 'ground' or 'slab'
    this.batches = new Map(); this.sites = [[scene, this.batches, null]]; this.room = null; this.letters = {}; this.seed = 7; this.frame = null; this.paints = { mats: {}, cells: {}, n: 0, tex: null };
  }

  // ---------------------------------------------------------------- materials
  /** Seeded, so a level looks the same every time. */
  rnd() { return (this.seed = (this.seed * 16807) % 2147483647) / 2147483647; }
  /** Canvas texture. draw(ctx, w, h). */
  canvas(w, h, draw, repeat) {
    const seed = this.seed, make = o => { const c = document.createElement('canvas'), g = c.getContext('2d', o); c.width = w; c.height = h; draw(g, w, h); return [c, g]; };
    let [c, g] = make(); if (g.isContextLost?.()) { this.seed = seed; [c] = make({ willReadFrequently: true }); } // the graphics card was in trouble and wiped it: once more, slowly, in main memory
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
  /**
   * Everything fn adds belongs to a room or doorway of the plan: it is written in the room's own metres, is drawn only while
   * the room is in sight, and is solid only inside the room. kit.as, kit.cast and the random numbers start afresh.
   */
  inRoom(r, fn) {
    if (this.room) throw new Error('A room inside a room'); const { batches, frame, as, cast, seed } = this; this.sites.push([r.group, this.batches = new Map(), r]);
    Object.assign(this, { room: r, frame: null, as: r.door ? 'ground' : 'slab', cast: true, seed: 7 }); this.field.clip = r.door ? 0 : r.n; fn(r.local, r); this.field.clip = 0; Object.assign(this, { room: null, batches, frame, as, cast, seed });
  }
  /** Add a geometry that is already in game units. Static geometry is batched by material. */
  add(geo, mat, { solid = true, cast = this.cast, as = this.as } = {}) {
    const { swatch } = mat; if (swatch) mat = mat.mat;
    const key = mat.uuid + cast;
    if (!this.batches.has(key)) this.batches.set(key, { mat, cast, list: [] });
    const g = geo.index ? geo.toNonIndexed() : geo; if (this.frame) g.applyMatrix4(this.frame);
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (swatch) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, ...swatch); }
    if (mat.userData.uv) this.worldUV(g, ...mat.userData.uv);
    g.clearGroups(); if (this.room) g.applyMatrix4(this.room.matrix); this.batches.get(key).list.push(g);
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
  blocker(x0, y0, z0, x1, y1, z1, as) { const g = this.boxGeo(x0, y0, z0, x1, y1, z1); if (this.frame) g.applyMatrix4(this.frame); if (this.room) g.applyMatrix4(this.room.matrix); this.collide(g, as); }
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

  // ---------------------------------------------------------------- walls of a room
  /**
   * Floor, walls and ceiling of the room being built, with its doorways left open. Leave one out to draw it yourself.
   * holes: more openings, such as windows: [{ x0, z0, x1, z1, y0 = 0, top }] boxes in room metres that cut through a wall.
   */
  shell({ floor, wall, ceiling, skirt, holes = [] } = {}) {
    const r = this.room, xs = [...new Set(r.boxes.flatMap(b => [b[0], b[2]]))].sort((a, b) => a - b), zs = [...new Set(r.boxes.flatMap(b => [b[1], b[3]]))].sort((a, b) => a - b), top = (x, z) => Math.min(r.ceiling, r.ceilingAt ? r.ceilingAt(x, z) : Infinity), flat = !r.ceilingAt;
    const open = (i, j) => { const x = (xs[i] + xs[i + 1]) / 2, z = (zs[j] + zs[j + 1]) / 2; return r.boxes.some(b => x > b[0] && x < b[2] && z > b[1] && z < b[3]); }, o = SHELL, gaps = [...this.plan.doors.filter(d => d.rooms.includes(r)).map(d => { const [a, b] = this.plan.in(r, d.x0, d.z0), [c, e] = this.plan.in(r, d.x1, d.z1); return { x0: Math.min(a, c), x1: Math.max(a, c), z0: Math.min(b, e), z1: Math.max(b, e), y0: d.y0 ?? 0, top: d.top }; }), ...holes.map(h => ({ y0: 0, ...h }))];
    for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < zs.length - 1; j++) if (open(i, j)) {
      const [a, c, b, d] = [xs[i], xs[i + 1], zs[j], zs[j + 1]]; if (floor) this.quad([a, 0, d], [c, 0, d], [c, 0, b], [a, 0, b], floor, o);
      if (ceiling) { const X = flat ? [a, c] : bends(a, c, x => top(x, (b + d) / 2)), Z = flat ? [b, d] : bends(b, d, z => top((a + c) / 2, z)); for (let p = 0; p < X.length - 1; p++) for (let q = 0; q < Z.length - 1; q++) { const P = (k, l) => [X[k], top(X[k], Z[l]), Z[l]]; this.quad(P(p, q), P(p + 1, q), P(p + 1, q + 1), P(p, q + 1), ceiling, o); } }
    }
    /** One straight wall: at(t, y) puts a point on it, dir: 1 when t runs to the right as seen from inside. */
    const run = (t0, t1, at, dir, cuts) => {
      const marks = [t0, t1]; for (const c of cuts) for (const t of [c.a, c.b]) if (t > t0 && t < t1) marks.push(t); const H = t => { const [x, , z] = at(t, 0); return top(x, z); }; if (!flat) marks.push(...bends(t0, t1, H).slice(1, -1)); marks.sort((a, b) => a - b);
      const face = (a, b, y0, y1, Y0, Y1, mat, lift = 0) => { const P = (t, y) => at(t, y, lift), q = [P(a, y0), P(b, Y0), P(b, Y1), P(a, y1)]; if (Math.max(y1 - y0, Y1 - Y0) > .001) this.quad(...dir > 0 ? q : [q[1], q[0], q[3], q[2]], mat, o); };
      for (let k = 1; k < marks.length; k++) {
        const a = marks[k - 1], b = marks[k]; if (b - a < 1e-4) continue; const m = (a + b) / 2, here = cuts.filter(c => m > c.a && m < c.b).sort((p, q) => p.y0 - q.y0); let y = 0;
        if (wall) { for (const c of here) { if (c.y0 > y) face(a, b, y, Math.min(c.y0, H(a)), y, Math.min(c.y0, H(b)), wall); y = Math.max(y, c.top); } if (y < Math.max(H(a), H(b))) face(a, b, Math.min(y, H(a)), H(a), Math.min(y, H(b)), H(b), wall); }
        if (skirt && !here.some(c => c.y0 < .06)) { face(a, b, 0, .06, 0, .06, skirt, .012); const p = [at(a, .06), at(b, .06), at(b, .06, .012), at(a, .06, .012)]; this.quad(...dir > 0 ? [p[3], p[2], p[1], p[0]] : [p[2], p[3], p[0], p[1]], skirt, o); }
      }
    };
    for (let i = 0; i < xs.length; i++) for (let j = 0; j < zs.length - 1; j++) { const l = i > 0 && open(i - 1, j), q = i < xs.length - 1 && open(i, j); if (l !== q) { const x = xs[i], s = q ? 1 : -1; run(zs[j], zs[j + 1], (t, y, d = 0) => [x + s * d, y, t], -s, gaps.filter(g => g.x0 < x + .01 && g.x1 > x - .01).map(g => ({ a: g.z0, b: g.z1, y0: g.y0, top: g.top }))); } }
    for (let j = 0; j < zs.length; j++) for (let i = 0; i < xs.length - 1; i++) { const l = j > 0 && open(i, j - 1), q = j < zs.length - 1 && open(i, j); if (l !== q) { const z = zs[j], s = q ? 1 : -1; run(xs[i], xs[i + 1], (t, y, d = 0) => [t, y, z + s * d], s, gaps.filter(g => g.z0 < z + .01 && g.z1 > z - .01).map(g => ({ a: g.x0, b: g.x1, y0: g.y0, top: g.top }))); } }
  }
  /** Threshold, sides and top of a doorway of the plan. */
  doorway(d, { floor, side } = {}) {
    const { along, x0, z0, x1, z1, top, y0 = 0 } = d, o = SHELL; this.inRoom(d, () => {
      if (floor) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y0, z0], [x0, y0, z0], floor, o); if (!side) return; this.quad([x0, top, z0], [x1, top, z0], [x1, top, z1], [x0, top, z1], side, o);
      if (along === 'x') { this.quad([x0, y0, z0], [x1, y0, z0], [x1, top, z0], [x0, top, z0], side, o); this.quad([x1, y0, z1], [x0, y0, z1], [x0, top, z1], [x1, top, z1], side, o); }
      else { this.quad([x0, y0, z1], [x0, y0, z0], [x0, top, z0], [x0, top, z1], side, o); this.quad([x1, y0, z0], [x1, y0, z1], [x1, top, z1], [x1, top, z0], side, o); }
    });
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
  /** Returns what it has made: [[room or null, meshes]]. */
  finish() {
    this.field.finish(); const made = [];
    for (const [parent, batches, room] of this.sites) {
      for (const { mat, cast, list } of batches.values()) {
        let geo = mergeGeometries(list); for (const g of list) g.dispose();
        if (this.plan && mat.isMeshStandardMaterial) { geo = this.plan.light(geo, room); mat.vertexColors = true; } geo = weld(geo);
        const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; m.matrixAutoUpdate = false; m.updateMatrixWorld = still; parent.add(m); list.length = 0; (made.find(q => q[0] === room) ?? (made.push([room, []]), made.at(-1)))[1].push(m);
      }
      batches.clear();
    }
    return made;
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
