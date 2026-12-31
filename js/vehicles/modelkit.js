// What the vehicle and building models are made with. A model is ONE skinned mesh: every moving part (turret, barrel, wheel, propeller, door) is a bone that
// carries its faces rigidly, so a whole vehicle costs one draw call. Colours sit in the vertices, so all sides share one material. Game units (1 m = 20).
import * as THREE from 'three';
import { mergeGeometries } from '../../vendor/addons/BufferGeometryUtils.js';
import { TEAMS, NEUTRAL } from '../teams.js';
import { keep } from '../soldiers.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), hex = c => new THREE.Color(c), mix = (a, b, t) => hex(a).lerp(hex(b), t);

/** The same moulded plastic as the soldiers, coloured by the vertices. */
export const plastic = keep(new THREE.MeshPhysicalMaterial({ color: 0xffffff, vertexColors: true, roughness: .42, clearcoat: .25, clearcoatRoughness: .4 }));

const palettes = {};
/** Colours of one side; anything that is no side (-1) gets bare grey. */
export function palette(side) {
  return palettes[side] ||= (() => {
    const t = TEAMS[side], p = t ? t.plastic : 0x8f8d86, flag = t ? t.flag : NEUTRAL.flag;
    return { shape: t ? t.shape : 'ring', main: hex(p), deep: mix(p, 0x000000, .45), light: mix(p, 0xffffff, .22), dark: mix(0x1e2122, p, .1), flag: hex(flag), cream: hex(0xfffbe8), glass: hex(0x24485c), asphalt: hex(0x33363a), steel: hex(0x73787b), black: hex(0x17181a), yellow: hex(0xf2b31c), grey: hex(0x85857f), pale: hex(0xb9b7ae) };
  })();
}

// ---------------------------------------------------------------- shapes, all in the model's own frame
const along = (g, a, b) => { const d = V(...b).sub(V(...a)); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize())); return g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); };
const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
/** Box round x, z with its underside at y. */
export const box = (x, y, z, w, h, l, r = .05) => (r ? chamfer(w / 2, h / 2, l / 2, Math.min(r, w / 4, h / 4, l / 4)) : new THREE.BoxGeometry(w, h, l)).translate(x, y + h / 2, z);
/** Box with cut edges: 44 faces against the 108 of a rounded one. */
function chamfer(...a) {
  const r = a.pop(), p = [], n = [], at = (full, s) => a.map((h, i) => s[i] * (i === full ? h : h - r)), tri = (q, d) => { const [A, B, C] = q.map(v => V(...v)), m = B.clone().sub(A).cross(C.clone().sub(A)); if (m.dot(V(...d)) < 0) q = [q[0], q[2], q[1]]; const u = V(...d).normalize(); for (const v of q) { p.push(...v); n.push(u.x, u.y, u.z); } };
  const quad = (q, d) => { tri([q[0], q[1], q[2]], d); tri([q[2], q[1], q[3]], d); }, S2 = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) { const j = (i + 1) % 3, l = (i + 2) % 3; quad(S2.map(([u, v]) => { const e = []; e[i] = s; e[j] = u; e[l] = v; return at(i, e); }), [0, 1, 2].map(q => q === i ? s : 0)); }
  for (let i = 0; i < 3; i++) for (const [u, v] of S2) { const j = (i + 1) % 3, l = (i + 2) % 3, e = t => { const o = []; o[i] = t; o[j] = u; o[l] = v; return o; }; quad([at(j, e(-1)), at(j, e(1)), at(l, e(-1)), at(l, e(1))], [0, 1, 2].map(q => q === j ? u : q === l ? v : 0)); }
  for (const x of [-1, 1]) for (const [y, z] of S2) tri([0, 1, 2].map(i => at(i, [x, y, z])), [x, y, z]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); return g;
}
/** Round bar from a to b; r1 is the radius at b. */
export const rod = (a, b, r, n = 8, r1 = r, open = false) => along(new THREE.CylinderGeometry(r1, r, dist(a, b), n, 1, open), a, b);
export const limb = (a, b, r) => along(new THREE.CapsuleGeometry(r, dist(a, b), 2, 7), a, b);
export const ball = (x, y, z, r, sx = 1, sy = 1, sz = 1, n = 12) => new THREE.SphereGeometry(r, n, Math.ceil(n * .6)).scale(sx, sy, sz).translate(x, y, z);
/** Side view [[z, y], ...] pulled from x0 to x1, with its edges broken by `r`. */
export function slab(profile, x0, x1, r = .05) {
  const s = new THREE.Shape(profile.map(([z, y]) => new THREE.Vector2(z, y))), w = Math.abs(x1 - x0);
  return new THREE.ExtrudeGeometry(s, { depth: w - 2 * r, bevelEnabled: r > 0, bevelSize: r, bevelThickness: r, bevelOffset: -r, bevelSegments: 1, curveSegments: 8 }).translate(0, 0, r).rotateY(-Math.PI / 2).translate(Math.max(x0, x1), 0, 0);
}
/** Front view [[x, y], ...] pulled from z0 to z1. */
export function arch(profile, z0, z1, r = .05) {
  const s = new THREE.Shape(profile.map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(s, { depth: z1 - z0 - 2 * r, bevelEnabled: r > 0, bevelSize: r, bevelThickness: r, bevelOffset: -r, bevelSegments: 1 }).translate(0, 0, z0 + r);
}
/** Skin over closed rings of points, all of the same length, with both ends shut. */
function skin(rings, flat = false) {
  const n = rings[0].length, p = [], ix = [];
  rings.forEach(r => r.forEach(q => p.push(...q)));
  for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < n; i++) { const a = k * n + i, b = k * n + (i + 1) % n, c = a + n, d = b + n; ix.push(a, b, d, a, d, c); }
  for (const [k, turn] of [[0, 1], [rings.length - 1, 0]]) { const at = p.length / 3, r = rings[k]; r.forEach(q => p.push(...q)); for (let i = 1; i < n - 1; i++) turn ? ix.push(at, at + i + 1, at + i) : ix.push(at, at + i, at + i + 1); }
  // The rings may run either way: the volume tells whether the faces look outwards.
  let vol = 0; const P = i => V(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]); for (let i = 0; i < ix.length; i += 3) vol += P(ix[i]).dot(P(ix[i + 1]).cross(P(ix[i + 2])));
  if (vol < 0) for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]];
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); if (flat) g = g.toNonIndexed(); g.computeVertexNormals(); return g;
}
/** Ground plan [[x, z], ...] raised through levels [y, scale, shift in z], with sharp edges. */
export const tier = (plan, levels) => skin(levels.map(([y, s, d = 0]) => plan.map(([x, z]) => [x * s, y, z * s + d])), true);
/** Body along z through sections [z, y, half width, half height]; `e` 2 is an ellipse, more is boxier. */
export const hull = (sections, n = 14, e = 2, x = 0) => skin(sections.map(([z, y, w, h]) => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2 + Math.PI / n, c = Math.cos(a), s = Math.sin(a), f = v => Math.sign(v) * Math.abs(v) ** (2 / e); return [x + w * f(c), y + h * f(s), z]; })));
/** Wing or fin through sections [x, y, z of the leading edge, chord, thickness]; up = true stands it on end, with x and y as given. */
export function wing(sections, up = false) {
  const prof = [[0, 0], [.08, .42], [.35, .5], [.75, .26], [1, .04], [1, -.04], [.75, -.2], [.35, -.36], [.08, -.32]];
  return skin(sections.map(([x, y, z, c, t]) => prof.map(([u, v]) => up ? [x + v * t, y, z - u * c] : [x, y + v * t, z - u * c])));
}
export const lathe = (pts, n = 16) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n);

function outline(shape, r) {
  const s = new THREE.Shape(), P = pts => pts.forEach(([a, b], i) => i ? s.lineTo(a * r, b * r) : s.moveTo(a * r, b * r));
  if (shape === 'square') P([[-.92, -.92], [.92, -.92], [.92, .92], [-.92, .92]]); else if (shape === 'shield') P([[-1, .9], [-1, -.1], [0, -1.2], [1, -.1], [1, .9]]); else if (shape === 'diamond') P([[0, -1.28], [1.28, 0], [0, 1.28], [-1.28, 0]]); else P(Array.from({ length: 18 }, (_, i) => [Math.cos(i / 9 * Math.PI), Math.sin(i / 9 * Math.PI)]));
  return s;
}

// ---------------------------------------------------------------- model
export class Model {
  constructor(side) { this.c = palette(side); this.geos = []; this.bones = [{ at: [0, 0, 0], parent: -1 }]; this.now = 0; this.marks = []; this.lists = {}; this.info = {}; }
  /** Start a moving part turning round `at`; what follows belongs to it. `list` names the userData entry. */
  part(list, at, parent = 0) { this.bones.push({ at, parent }); this.now = this.bones.length - 1; (this.lists[list] ||= []).push(this.now); return this.now; }
  on(i = 0) { this.now = i; return this; }
  /** An empty anchor on the current part. */
  mark(name, x, y, z) { this.marks.push({ name, at: [x, y, z], bone: this.now }); return this; }
  add(colour, ...geos) {
    const c = typeof colour === 'string' ? this.c[colour] : colour;
    for (let g of geos) {
      if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i)); g.deleteAttribute('uv'); g.clearGroups(); const n = g.attributes.position.count;
      const col = new Float32Array(n * 3), bi = new Uint8Array(n * 4), bw = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { col.set([c.r, c.g, c.b], i * 3); bi[i * 4] = this.now; bw[i * 4] = 255; }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('skinIndex', new THREE.BufferAttribute(bi, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(bw, 4, true)); this.geos.push(g);
    }
    return this;
  }
  /** The same on both sides of the middle: f(-1) and f(1). */
  both(f) { f(-1); f(1); return this; }
  /** The side's symbol, pale on a dark edge, on a face that looks up, down, left (+x), right (-x), front or back. `lean` tips the face (up: backwards; others: skywards when negative), `deep` sinks it into a curved surface. */
  symbol(x, y, z, r, face = 'up', { lean = 0, deep = 0 } = {}) {
    const lay = (shape, size, d, colour, hole) => {
      const s = outline(shape, size); if (hole) s.holes.push(new THREE.Path(outline(shape, hole).getPoints())); const g = new THREE.ExtrudeGeometry(s, { depth: d + deep, bevelEnabled: false }).translate(0, 0, -deep); if (lean) g.rotateX(lean);
      if (face === 'up') g.rotateX(-Math.PI / 2).rotateY(Math.PI); else if (face === 'down') g.rotateX(Math.PI / 2); else if (face === 'left') g.rotateY(Math.PI / 2); else if (face === 'right') g.rotateY(-Math.PI / 2); else if (face === 'back') g.rotateY(Math.PI); this.add(colour, g.translate(x, y, z));
    };
    const s = this.c.shape; if (s === 'ring') return lay('circle', r, .04, 'cream', r * .6), this;
    lay(s, r * 1.22, .025, 'dark'); lay(s, r, .045, 'cream'); lay(s, r * .5, .065, 'flag'); return this;
  }
  done(size, more) {
    const g = keep(mergeGeometries(this.geos)); for (const o of this.geos) o.dispose(); g.computeBoundingSphere(); this.geos = null;
    Object.assign(this, { geo: g, sphere: new THREE.Sphere(g.boundingSphere.center.clone(), g.boundingSphere.radius * 1.15), inverses: this.bones.map(b => new THREE.Matrix4().makeTranslation(-b.at[0], -b.at[1], -b.at[2])) }); this.info = { size, ...more }; return this;
  }
  /** A new instance. Shape and material are shared; the bones are its own. */
  make() {
    const group = new THREE.Group(), mesh = new THREE.SkinnedMesh(this.geo, plastic), bones = this.bones.map(() => new THREE.Bone()), rel = (at, p) => p < 0 ? at : at.map((v, i) => v - this.bones[p].at[i]);
    this.bones.forEach((b, i) => { bones[i].position.set(...rel(b.at, b.parent)); (b.parent < 0 ? mesh : bones[b.parent]).add(bones[i]); });
    mesh.boundingSphere = this.sphere; mesh.castShadow = mesh.receiveShadow = true; group.add(mesh); mesh.bind(new THREE.Skeleton(bones, this.inverses), new THREE.Matrix4());
    const u = group.userData = { muzzles: [], ...this.info, mesh, dispose: () => mesh.skeleton.dispose() }; // dispose frees the small bone texture; a model that is drawn again simply gets a new one
    for (const [k, l] of Object.entries(this.lists)) u[k] = l.map(i => bones[i]); for (const k of ['turret', 'barrel', 'door', 'ramp', 'gear', 'crane']) if (u[k]) u[k] = u[k][0];
    for (const m of this.marks) { const o = new THREE.Object3D(); o.position.set(...rel(m.at, m.bone)); bones[m.bone].add(o); if (m.name === 'muzzles') u.muzzles.push(o); else u[m.name] = o; }
    group.addEventListener('removed', u.dispose); return group;
  }
}
