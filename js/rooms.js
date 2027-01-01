// Floor plan of a level made of rooms: where each one lies, what is wall, and which rooms can be seen from where.
// A room is written in its own frame, in metres, and placed with an offset and a number of quarter turns.
import * as THREE from 'three';
import { S } from './kit.js';

const COS = [1, 0, -1, 0], SIN = [0, 1, 0, -1], WALL = 1.5; // walls end this far above the highest ceiling
const DOOR = 100, SEEN = [-1, -1, 1, 1]; // mask: 0 wall, 1.. rooms, 100.. doorways
const corners = Array.from({ length: 8 }, () => new THREE.Vector4()), vp = new THREE.Matrix4();

export class Plan {
  constructor(level) {
    this.rooms = level.rooms.map((r, i) => {
      const o = { x: 0, z: 0, lamps: [], ...r, n: i + 1, turn: ((r.turn || 0) % 4 + 4) % 4 }; o.boxes = Array.isArray(r.bounds[0]) ? r.bounds : [r.bounds]; o.rects = o.boxes.map(q => this.rect(o, q)); return this.dress(o);
    });
    this.byId = Object.fromEntries(this.rooms.map(r => [r.id, r]));
    this.doors = (level.doors || []).map((d, i) => {
      for (const id of d.rooms) if (!this.byId[id]) throw new Error(`Doorway to unknown room ${id}`);
      const rooms = d.rooms.map(id => this.byId[id]), [x0, z0, x1, z1] = this.rect(d.at ? this.byId[d.at] : null, [d.x0, d.z0, d.x1, d.z1]);
      return this.dress({ top: 2.03, along: x1 - x0 < z1 - z0 ? 'x' : 'z', ...d, x: 0, z: 0, turn: 0, n: DOOR + i, door: true, rooms, x0, z0, x1, z1, rects: [[x0, z0, x1, z1]], lamps: [] });
    });
    const all = [...this.rooms, ...this.doors].flatMap(r => r.rects), m = .1; this.top = Math.max(...this.rooms.map(r => r.ceiling)) + WALL;
    this.bounds = [Math.min(...all.map(r => r[0])) - m, Math.min(...all.map(r => r[1])) - m, Math.max(...all.map(r => r[2])) + m, Math.max(...all.map(r => r[3])) + m];
    this.hidden = 0;
  }
  dress(r) { // group: what the kit builds, in level coordinates. local: for things a room adds itself, in its own coordinates
    r.group = asleep(new THREE.Group()); r.local = new THREE.Group(); r.local.position.set(r.x * S, 0, r.z * S); r.local.rotation.y = r.turn * Math.PI / 2; r.local.updateMatrix(); r.matrix = r.local.matrix.clone(); r.group.add(r.local); return r;
  }
  /** Room coordinates to level coordinates, and back. */
  out(r, x, z) { return r ? [r.x + x * COS[r.turn] + z * SIN[r.turn], r.z - x * SIN[r.turn] + z * COS[r.turn]] : [x, z]; }
  in(r, x, z) { const a = x - r.x, b = z - r.z; return [a * COS[r.turn] - b * SIN[r.turn], a * SIN[r.turn] + b * COS[r.turn]]; }
  rect(r, [a, b, c, d]) { const p = this.out(r, a, b), q = this.out(r, c, d); return [Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[0], q[0]), Math.max(p[1], q[1])]; }

  /** Everything outside rooms and doorways is wall, all the way up. */
  carve(field) {
    this.field = field; const { w, d, cell, x0, z0 } = field; this.mask = field.mask = new Uint8Array(w * d); field.owns = (n, m) => m === n || m >= DOOR && (this.doors[m - DOOR]?.rooms.some(r => r.n === n) ?? false);
    field.data.fill(this.top * S); field.roof.fill(this.top * S);
    const cells = ([a, b, c, e], fn) => { for (let j = Math.max(0, Math.ceil((b * S - z0) / cell - .5)); j < d && (j + .5) * cell + z0 < e * S; j++) for (let i = Math.max(0, Math.ceil((a * S - x0) / cell - .5)); i < w && (i + .5) * cell + x0 < c * S; i++) fn(j * w + i, ((i + .5) * cell + x0) / S, ((j + .5) * cell + z0) / S); };
    for (const r of this.rooms) for (const q of r.rects) cells(q, (c, x, z) => { this.mask[c] = r.n; field.data[c] = 0; field.roof[c] = Math.min(r.ceiling, r.ceilingAt ? r.ceilingAt(...this.in(r, x, z)) : Infinity) * S; });
    // A doorway reaches 3 cm further through the wall than it says, so that it always meets both rooms.
    for (const o of this.doors) if (!o.window) cells(o.rects[0].map((v, i) => i % 2 === (o.along === 'x' ? 0 : 1) ? v + (i < 2 ? -.03 : .03) : v), c => { if (this.mask[c]) return; this.mask[c] = o.n; field.data[c] = 0; field.roof[c] = o.top * S; });
    // Its whole width has to open into both rooms, or it would show nothing behind it.
    for (const o of this.doors) if (!o.window) {
      const [a, b, c, e] = o.rects[0].map(v => v * S), ends = o.along === 'x' ? [b + .5, e - .5].map(z => [[a - .9, z], [c + .9, z]]) : [a + .5, c - .5].map(x => [[x, b - .9], [x, e + .9]]);
      if (!ends.every(side => o.rooms.every(r => side.some(p => this.at(...p) === r)))) throw new Error(`The doorway between ${o.rooms.map(r => r.id).join(' and ')} does not open into both rooms over its whole width`);
    }
  }
  /** Room or doorway at a point in game units; null in a wall. */
  at(x, z) { const f = this.field; if (x < f.x0 || x > f.x1 || z < f.z0 || z > f.z1) return null; const n = this.mask[f.index(x, z)]; return !n ? null : n >= DOOR ? this.doors[n - DOOR] : this.rooms[n - 1]; }
  /** The room at a point; in a doorway the first of the two. */
  roomAt(x, z) { const r = this.at(x, z); return r?.door ? r.rooms[0] : r; }

  // ---------------------------------------------------------------- what is in sight
  /** Hide the rooms that no line of open doorways connects with the picture. From outside the plan everything shows. */
  cull(camera) {
    const p = camera.position, here = p.y < this.top * S ? this.at(p.x, p.z) : null; this.seen = null;
    if (here) {
      camera.updateMatrixWorld(); vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); const seen = this.seen = new Set();
      const visit = (room, view, from, depth) => {
        seen.add(room.n); if (depth > 5) return;
        for (const d of this.doors) if (d !== from && d.rooms.includes(room)) { const v = this.screen(d, view, p); if (v) { seen.add(d.n); visit(d.rooms[0] === room ? d.rooms[1] : d.rooms[0], v, d, depth + 1); } }
      };
      if (here.door) { seen.add(here.n); for (const r of here.rooms) visit(r, SEEN, here, 0); } else visit(here, SEEN, null, 0);
    }
    this.hidden = 0; for (const r of [...this.rooms, ...this.doors]) { r.group.visible = !this.seen || this.seen.has(r.n); if (!r.group.visible) this.hidden++; }
  }
  /** The part of the view that a doorway leaves open, or null. */
  screen(d, view, eye) {
    const y0 = (d.y0 ?? 0) * S, y1 = d.top * S; if (eye.x > d.x0 * S - 2 && eye.x < d.x1 * S + 2 && eye.z > d.z0 * S - 2 && eye.z < d.z1 * S + 2) return view;
    let a = Infinity, b = Infinity, c = -Infinity, e = -Infinity; const put = (x, y, w) => { x /= w; y /= w; a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); e = Math.max(e, y); }, near = .05;
    corners.forEach((v, i) => v.set((i & 1 ? d.x1 : d.x0) * S, i & 2 ? y1 : y0, (i & 4 ? d.z1 : d.z0) * S, 1).applyMatrix4(vp));
    for (let i = 0; i < 8; i++) { // corners in front of the eye, and where edges pass it
      const p = corners[i]; if (p.w >= near) put(p.x, p.y, p.w);
      for (const k of [1, 2, 4]) { const q = corners[i | k]; if (i & k || p.w >= near === q.w >= near) continue; const t = (near - p.w) / (q.w - p.w); put(p.x + (q.x - p.x) * t, p.y + (q.y - p.y) * t, near); }
    }
    if (a > c) return null;
    const r = [Math.max(a - .01, view[0]), Math.max(b - .01, view[1]), Math.min(c + .01, view[2]), Math.min(e + .01, view[3])]; return r[0] < r[2] && r[1] < r[3] ? r : null;
  }
  /** Whether something standing at x, z (game units) can be in the picture. */
  shows(x, z) { if (!this.seen) return true; const r = this.at(x, z); return !r || this.seen.has(r.n); }

  // ---------------------------------------------------------------- lamplight, worked out per corner of the geometry
  lampsOf(r) { return r.world ||= r.door ? r.rooms.flatMap(q => this.lampsOf(q)) : r.lamps.map(l => { const [x, z] = this.out(r, l.x, l.z), c = new THREE.Color(l.color ?? 0xfff0dc), k = l.power ?? 1; return { x: x * S, y: l.y * S, z: z * S, r: c.r * k, g: c.g * k, b: c.b * k, reach: ((l.reach ?? 2) * S) ** 2 }; }); }
  ambientOf(r) { if (r.door) { const [a, b] = r.rooms.map(q => this.ambientOf(q)); return a.map((v, i) => (v + b[i]) / 2); } const a = r.ambient ?? .5; return Array.isArray(a) ? a : [a, a, a]; }
  /** Give each vertex of g its brightness, as a colour that multiplies its material: 1 is the level's plain light. */
  light(g, room) {
    g = subdivide(g, .45 * S); this.bake(g, room); return g;
  }
  bake(g, room) {
    const f = this.field, p = g.attributes.position, n = g.attributes.normal, out = new Float32Array(p.count * 3).fill(1);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), nx = n.getX(i), ny = n.getY(i), nz = n.getZ(i), r = room ?? this.at(x, z); if (!r) continue;
      const amb = this.ambientOf(r), k = i * 3; let R = amb[0], G = amb[1], B = amb[2];
      for (const l of this.lampsOf(r)) { const a = l.x - x, b = l.y - y, c = l.z - z, d2 = a * a + b * b + c * c, dot = (a * nx + b * ny + c * nz) / Math.sqrt(d2 + .01), e = (.3 + .7 * Math.max(0, dot)) / (1 + d2 / l.reach); R += l.r * e; G += l.g * e; B += l.b * e; }
      // Darker under furniture and where walls meet the floor.
      const c = f.index(x + nx * .4, z + nz * .4), sky = f.roof[c] - y, gap = f.headroom(x + nx * .4, z + nz * .4, y + ny * .3 + .2) - y; let q = gap < sky - 1 ? .5 + .5 * Math.min(1, Math.max(0, gap) / 24) : 1;
      if (Math.abs(ny) < .5) q *= .78 + .22 * Math.min(1, Math.max(0, y) / 8);
      out[k] = Math.min(1.7, R * q); out[k + 1] = Math.min(1.7, G * q); out[k + 2] = Math.min(1.7, B * q);
    }
    g.setAttribute('color', new THREE.BufferAttribute(out, 3));
  }
}

/** Cut the triangles of a non-indexed geometry until no edge is longer than max, so that light per corner looks smooth. */
export function subdivide(g, max) {
  const names = Object.keys(g.attributes), size = names.map(n => g.attributes[n].itemSize), from = names.map(n => g.attributes[n].array), w = size.reduce((a, b) => a + b), at = size.map((_, k) => size.slice(0, k).reduce((a, b) => a + b, 0)), q = at[names.indexOf('position')], m2 = max * max;
  const P = g.attributes.position.array, n = g.attributes.position.count, far = (a, i, b, j) => { const x = a[i] - b[j], y = a[i + 1] - b[j + 1], z = a[i + 2] - b[j + 2]; return x * x + y * y + z * z; };
  let any = false; for (let i = 0; i < n * 3 && !any; i += 9) any = far(P, i, P, i + 3) > m2 || far(P, i + 3, P, i + 6) > m2 || far(P, i, P, i + 6) > m2; if (!any) return g;
  const t = w * 3; let out = new Float32Array(n * w * 2), o = 0, stack = new Float64Array(t * 64), top;
  const mid = new Float64Array(w);
  for (let i = 0; i < n; i += 3) {
    for (let v = 0; v < 3; v++) for (let k = 0; k < size.length; k++) for (let c = 0; c < size[k]; c++) stack[v * w + at[k] + c] = from[k][(i + v) * size[k] + c]; top = 1;
    while (top) {
      const k = --top * t, a = k + q, b = a + w, c = b + w, ab = far(stack, a, stack, b), bc = far(stack, b, stack, c), ca = far(stack, c, stack, a), l = Math.max(ab, bc, ca);
      if (l <= m2) { if (o + t > out.length) { const more = new Float32Array(out.length * 2); more.set(out); out = more; } for (let e = 0; e < t; e++) out[o++] = stack[k + e]; continue; }
      const [A, B] = l === ab ? [0, 1] : l === bc ? [1, 2] : [2, 0]; for (let e = 0; e < w; e++) mid[e] = (stack[k + A * w + e] + stack[k + B * w + e]) / 2; // the longest edge is cut in the middle: one half stays here, the other goes on top
      if (k + 2 * t > stack.length) { const more = new Float64Array(stack.length * 2); more.set(stack); stack = more; }
      stack.copyWithin(k + t, k, k + t); stack.set(mid, k + B * w); stack.set(mid, k + t + A * w); top += 2;
    }
  }
  const r = new THREE.BufferGeometry(), count = o / w; names.forEach((name, k) => { const a = new Float32Array(count * size[k]); for (let i = 0; i < count; i++) for (let c = 0; c < size[k]; c++) a[i * size[k] + c] = out[i * w + at[k] + c]; r.setAttribute(name, new THREE.BufferAttribute(a, size[k])); }); g.dispose(); return r;
}

/** Work out places of a thing and its parts only while it is visible. */
export const asleep = o => { o.updateMatrixWorld = function (force) { if (this.visible) THREE.Object3D.prototype.updateMatrixWorld.call(this, force); }; return o; };
/** Share equal corners between triangles: the graphics card works each one out once. What is drawn stays exactly the same. */
export function weld(g) {
  const names = Object.keys(g.attributes), n = g.attributes.position.count, size = names.map(k => g.attributes[k].itemSize), bits = names.map(k => { const a = g.attributes[k].array; return new Uint32Array(a.buffer, a.byteOffset, a.length); });
  let cells = 1; while (cells < n * 2) cells *= 2; const table = new Int32Array(cells).fill(-1), index = new Uint32Array(n), first = new Uint32Array(n); let m = 0;
  for (let i = 0; i < n; i++) {
    let h = 2166136261; for (let k = 0; k < bits.length; k++) for (let c = 0; c < size[k]; c++) h = Math.imul(h ^ bits[k][i * size[k] + c], 16777619) ^ h >>> 15; h = (h ^ h >>> 13) & cells - 1;
    for (;;) { const e = table[h]; if (e < 0) { table[h] = m; first[m] = i; index[i] = m++; break; } const j = first[e]; let same = true; for (let k = 0; k < bits.length && same; k++) for (let c = 0; c < size[k]; c++) if (bits[k][i * size[k] + c] !== bits[k][j * size[k] + c]) { same = false; break; } if (same) { index[i] = e; break; } h = h + 1 & cells - 1; }
  }
  const r = new THREE.BufferGeometry(); names.forEach((name, k) => { const a = g.attributes[name].array, b = new Float32Array(m * size[k]); for (let i = 0; i < m; i++) for (let c = 0; c < size[k]; c++) b[i * size[k] + c] = a[first[i] * size[k] + c]; r.setAttribute(name, new THREE.BufferAttribute(b, size[k])); });
  r.setIndex(new THREE.BufferAttribute(m < 65536 ? Uint16Array.from(index) : index, 1)); g.dispose(); return r;
}

/** A copy of the level in which flags, spawns, puddles and the like that name a room (`at`) are in level coordinates. */
export function settle(level, plan) {
  const room = o => { if (!o.at) return null; const r = plan.byId[o.at]; if (!r) throw new Error(`Unknown room ${o.at}`); return r; };
  const spot = o => { const r = room(o); if (!r) return o; const [x, z] = plan.out(r, o.x, o.z); return { ...o, x, z }; }, list = l => l?.map(spot);
  const region = o => { const r = room(o), b = r ? r.rects.reduce((m, q) => [Math.min(m[0], q[0]), Math.min(m[1], q[1]), Math.max(m[2], q[2]), Math.max(m[3], q[3])]) : null; if (!r) return o;
    const p = plan.in(r, b[0], b[1]), q = plan.in(r, b[2], b[3]), [x0, z0, x1, z1] = plan.rect(r, [o.x0 ?? Math.min(p[0], q[0]), o.z0 ?? Math.min(p[1], q[1]), o.x1 ?? Math.max(p[0], q[0]), o.z1 ?? Math.max(p[1], q[1])]); return { ...o, x0, z0, x1, z1 }; };
  const spawns = Object.fromEntries(Object.entries(level.spawns).map(([k, s]) => { const r = room(s), [a, b] = s.facing; return [k, { ...s, facing: r ? [a * COS[r.turn] + b * SIN[r.turn], -a * SIN[r.turn] + b * COS[r.turn]] : s.facing, regions: s.regions.map(q => region({ at: s.at, ...q })) }]; }));
  return { ...level, points: list(level.points), puddles: list(level.puddles), hazards: list(level.hazards), bases: level.bases && { ...level.bases, buildings: level.bases.buildings.map(b => { const r = room(b); return r ? { ...spot(b), turn: (b.turn ?? 0) + r.turn } : b; }) }, spawns, rover: level.rover && { ...level.rover, path: level.rover.path.map(([x, z]) => { const o = spot({ at: level.rover.at, x, z }); return [o.x, o.z]; }) } };
}
