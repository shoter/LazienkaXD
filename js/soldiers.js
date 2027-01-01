// Moulded plastic army men. Every figure is ONE mesh, cast in code from smooth skins and cut boxes, with its shading in the vertices. The vertex shader bends
// it at waist, neck, shoulders, hips, knees and ankles, so a whole soldier is one instance of one draw call. Game units: 1.8 tall, looking along +z, left is +x.
import * as THREE from 'three';
import { TEAMS } from './teams.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), PI = Math.PI, clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const ease = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); }, bell = (v, at, w) => Math.exp(-(((v - at) / w) ** 2));

/** All levels share these, so taking a level down must leave them alone. */
export function keep(o) { o.userData.keep = true; return o; }

// ---------------------------------------------------------------- joints
const HIP = [.1, .86, 0], KNEE = [.112, .475, .022], ANKLE = [.12, .115, -.012], WAIST = .92, SHOULDER = 1.35, NECK = 1.47;
// How much of each joint a point follows: torso, arms, leg (minus = right one), knee, head, left arm alone, foot.
const BODY = (x, y) => [ease(.84, 1.02, y), 0, 0, 0, 0, 0, 0], BACK = () => [1, 0, 0, 0, 0, 0, 0], HEAD = () => [1, 0, 0, 0, 1, 0, 0], HOLD = () => [1, 1, 0, 0, 0, 0, 0], LEFT = () => [1, 1, 0, 0, 0, 1, 0], FREE = () => [1, 0, 0, 0, 0, 1, 0];
const LEG = s => (x, y) => [0, 0, s * ease(.95, .79, y), ease(.55, .4, y), 0, 0, ease(.17, .09, y)];
const HEM = (x, y) => [ease(.84, 1.02, y), 0, clamp(x / .12, -1, 1) * .5 * ease(.93, .78, y), 0, 0, 0, 0];
const stiff = (rig, ...at) => { const w = rig(...at); return () => w; };

// ---------------------------------------------------------------- the mould
/** Collects skins and boxes. q: 0 close by, 1 middle, 2 far away. `ink`: how light, white, dark and dull the next parts are. */
class Mould {
  constructor(q) { Object.assign(this, { q, p: [], n: [], c: [], r: [], i: [], at: null, rig: BODY, ink: [1, 0, 0, 0] }); }
  get count() { return this.p.length / 3; }
  /** Sides of a round part, by level. */
  k(n, mid = Math.max(5, Math.round(n * .5)), far = Math.max(4, Math.round(n * .28))) { return [n, mid, far][this.q]; }
  by(rig, f) { const was = this.rig; this.rig = rig; f(); this.rig = was; return this; }
  paint(ink, f) { const was = this.ink; this.ink = [ink[0] ?? 1, ink[1] ?? 0, ink[2] ?? 0, ink[3] ?? 0]; f(); this.ink = was; return this; }
  /** Put what f makes somewhere else: position and turns round x, y, z. */
  set(pos, rot, f) { const was = this.at, m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot, 'YXZ')).setPosition(...pos); this.at = was ? was.clone().multiply(m) : m; f(); this.at = was; return this; }
  vert(x, y, z, nx, ny, nz, light = 1, rig) {
    if (this.at) { const e = this.at.elements, X = x, Y = y, Z = z, a = nx, b = ny, c = nz; x = e[0] * X + e[4] * Y + e[8] * Z + e[12]; y = e[1] * X + e[5] * Y + e[9] * Z + e[13]; z = e[2] * X + e[6] * Y + e[10] * Z + e[14]; nx = e[0] * a + e[4] * b + e[8] * c; ny = e[1] * a + e[5] * b + e[9] * c; nz = e[2] * a + e[6] * b + e[10] * c; }
    this.p.push(x, y, z); this.n.push(nx, ny, nz); const k = this.ink; this.c.push(k[0] * light, k[1], k[2], k[3]); this.r.push(...(rig ?? this.rig(x, y, z))); return this.p.length / 3 - 1;
  }
  /** Smooth skin over n sides and m + 1 rings; f(angle, t, out) fills out with x, y, z, lightness. Angle 0 is the front, a quarter turn the left. ends: 1 shuts the start, 2 the end, 3 both. rigT(t) overrides the joints. */
  skin(n, m, f, ends = 3, rigT) {
    const P = [], L = [], R = [], o = [0, 0, 0, 1]; for (let j = 0; j <= m; j++) for (let i = 0; i < n; i++) { o[3] = 1; f(i / n * PI * 2, j / m, o); P.push(o[0], o[1], o[2]); L.push(o[3]); R.push(rigT?.(j / m)); }
    const ix = [], mid = j => { let x = 0, y = 0, z = 0; for (let i = 0; i < n; i++) { const k = (j * n + i) * 3; x += P[k] / n; y += P[k + 1] / n; z += P[k + 2] / n; } P.push(x, y, z); L.push(L[j * n]); R.push(R[j * n]); return P.length / 3 - 1; };
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n; ix.push(a, b, a + n, b, b + n, a + n); }
    if (ends & 1) { const c = mid(0); for (let i = 0; i < n; i++) ix.push(c, (i + 1) % n, i); } if (ends & 2) { const c = mid(m); for (let i = 0; i < n; i++) ix.push(c, m * n + i, m * n + (i + 1) % n); }
    const N = new Float32Array(P.length); for (let t = 0; t < ix.length; t += 3) { const a = ix[t] * 3, b = ix[t + 1] * 3, c = ix[t + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const k of [a, b, c]) { N[k] += x; N[k + 1] += y; N[k + 2] += z; } }
    const base = this.count; for (let k = 0; k < P.length; k += 3) { const l = Math.hypot(N[k], N[k + 1], N[k + 2]) || 1; this.vert(P[k], P[k + 1], P[k + 2], N[k] / l, N[k + 1] / l, N[k + 2] / l, L[k / 3], R[k / 3]); } for (const k of ix) this.i.push(base + k); return this;
  }
  /** Upright body through rings [y, z, half width, half depth, squareness], smoothed in between. bump(angle, y) pushes the skin out and lights it. */
  trunk(rings, n, m, bump, ends = 3) {
    const at = spline(rings); return this.skin(n, m, (a, t, o) => { const [y, cz, w, d, e] = at(t), c = Math.cos(a), s = Math.sin(a), f = v => Math.sign(v) * Math.abs(v) ** (2 / e), b = bump ? bump(a, y) : 0; o[0] = f(s) * w + s * b; o[1] = y; o[2] = cz + f(c) * d + c * b; o[3] = 1 + clamp(b * 30, -.42, .26); }, ends);
  }
  /** Round limb through points [x, y, z, radius, flatness]. bump(angle, t) as above, angle 0 towards `front`. */
  tube(pts, n, m, bump, ends = 3, rigT, front = [0, 0, 1]) {
    const at = spline(pts), T = V(0, 0, 0), U = V(...front), W = V(0, 0, 0);
    let last = -1, x = 0, y = 0, z = 0, r = 0, flat = 1; return this.skin(n, m, (a, t, o) => {
      if (t !== last) { last = t; [x, y, z, r, flat = 1] = at(t); const p = at(Math.max(0, t - .01)), q = at(Math.min(1, t + .01)); T.set(q[0] - p[0], q[1] - p[1], q[2] - p[2]).normalize(); U.addScaledVector(T, -U.dot(T)); if (U.lengthSq() < 1e-4) U.set(T.z, T.x, T.y).addScaledVector(T, -(T.z * T.x + T.x * T.y + T.y * T.z)); U.normalize(); W.copy(T).cross(U); }
      const b = bump ? bump(a, t) : 0, c = Math.cos(a) * (r * flat + b), s = Math.sin(a) * (r + b); o[0] = x + U.x * c + W.x * s; o[1] = y + U.y * c + W.y * s; o[2] = z + U.z * c + W.z * s; o[3] = 1 + clamp(b * 30, -.42, .26);
    }, ends, rigT);
  }
  ball(x, y, z, w, h = w, d = w, n = 10, light) { n = this.k(n, Math.max(5, Math.round(n * .6)), 4); const m = Math.max(2, Math.round(n * .55)); return this.skin(n, m, (a, t, o) => { const b = clamp((t - .5) * .94 + .5) * PI, s = Math.sin(b); o[0] = x + Math.sin(a) * s * w; o[1] = y - Math.cos(b) * h; o[2] = z + Math.cos(a) * s * d; if (light) o[3] = light; }); }
  /** Turned part from a to b with sharp edges, through [way along 0..1, radius]. */
  turn(a, b, prof, n = 10, light) {
    n = this.k(n, Math.max(5, Math.round(n * .6)), 3); if (this.q) prof = prof.filter((p, i) => !i || i === prof.length - 1 || Math.abs(p[1] - prof[i - 1][1]) > (this.q > 1 ? .03 : .008)); const A = V(...a), D = V(...b).sub(A), T = D.clone().normalize(), U = Math.abs(T.y) > .9 ? V(0, 0, 1) : V(0, 1, 0); U.addScaledVector(T, -U.dot(T)).normalize(); const W = T.clone().cross(U), P = V(0, 0, 0), N = V(0, 0, 0), L = D.length();
    for (let j = 0; j < prof.length - 1; j++) {
      const [t0, r0] = prof[j], [t1, r1] = prof[j + 1], slope = (r0 - r1), run = (t1 - t0) * L, h = Math.hypot(slope, run) || 1, base = this.count, glow = (light ?? 1) * (h < .012 ? 1.22 : 1);
      for (const [t, r] of [[t0, r0], [t1, r1]]) for (let i = 0; i < n; i++) { const g = i / n * PI * 2, c = Math.cos(g), s = Math.sin(g); P.copy(A).addScaledVector(D, t).addScaledVector(U, c * r).addScaledVector(W, s * r); N.copy(U).multiplyScalar(c).addScaledVector(W, s).multiplyScalar(run / h).addScaledVector(T, slope / h); this.vert(P.x, P.y, P.z, N.x, N.y, N.z, glow); }
      for (let i = 0; i < n; i++) { const p = base + i, q = base + (i + 1) % n; if (r0 > 1e-4) this.i.push(p, q, p + n); if (r1 > 1e-4) this.i.push(q, q + n, p + n); }
    }
    for (const [k, s] of [[0, -1], [prof.length - 1, 1]]) { const [t, r] = prof[k]; if (r < .002) continue; const base = this.count; for (let i = 0; i < n; i++) { const g = i / n * PI * 2; P.copy(A).addScaledVector(D, t).addScaledVector(U, Math.cos(g) * r).addScaledVector(W, Math.sin(g) * r); this.vert(P.x, P.y, P.z, T.x * s, T.y * s, T.z * s, light ?? 1); } for (let i = 1; i < n - 1; i++) s > 0 ? this.i.push(base, base + i, base + i + 1) : this.i.push(base, base + i + 1, base + i); }
    return this;
  }
  rod(a, b, r, n = 8, r1 = r) { return this.turn(a, b, this.q || r < .02 ? [[0, r], [1, r1]] : [[0, r * .82], [.02, r], [.98, r1], [1, r1 * .82]], n); }
  /** Box round x, y, z with cut edges that catch the light. top: how wide and deep the upper end is against the lower one. */
  box(x, y, z, w, h, d, cut = .008, top = 1, topD = top) {
    const H = [w / 2, h / 2, d / 2], r = this.q || Math.max(w, h, d) < .036 || cut <= .003 ? 0 : Math.min(cut, w / 3, h / 3, d / 3), put = (s, full, n, light) => { const q = [0, 1, 2].map(i => s[i] * (full[i] ? H[i] : H[i] - r)), k = (q[1] / H[1] + 1) / 2; return this.vert(x + q[0] * (1 + (top - 1) * k), y + q[1], z + q[2] * (1 + (topD - 1) * k), n[0], n[1], n[2], light); };
    const quad = (a, b, c, e, n) => { const g = i => [this.p[i * 3], this.p[i * 3 + 1], this.p[i * 3 + 2]], A = g(a), B = g(b), C = g(c), N = [this.n[a * 3], this.n[a * 3 + 1], this.n[a * 3 + 2]], u = B.map((v, i) => v - A[i]), v = C.map((v, i) => v - A[i]), up = (u[1] * v[2] - u[2] * v[1]) * N[0] + (u[2] * v[0] - u[0] * v[2]) * N[1] + (u[0] * v[1] - u[1] * v[0]) * N[2] > 0; up ? this.i.push(a, b, c) : this.i.push(a, c, b); if (e !== undefined) up ? this.i.push(b, e, c) : this.i.push(b, c, e); };
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) { const j = (i + 1) % 3, l = (i + 2) % 3, n = [0, 0, 0], f = [0, 0, 0]; n[i] = s; f[i] = 1; const c = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([u, v]) => { const e = [0, 0, 0]; e[i] = s; e[j] = u; e[l] = v; return put(e, f, n, 1); }); quad(...c); }
    if (!r) return this; const S = Math.SQRT1_2, T = 1 / Math.sqrt(3);
    for (let i = 0; i < 3; i++) for (const u of [-1, 1]) for (const v of [-1, 1]) { const j = (i + 1) % 3, l = (i + 2) % 3, n = [0, 0, 0]; n[j] = u * S; n[l] = v * S; const e = (t, full) => { const o = [0, 0, 0], f = [0, 0, 0]; o[i] = t; o[j] = u; o[l] = v; f[full] = 1; return put(o, f, n, 1.2); }; quad(e(-1, j), e(1, j), e(-1, l), e(1, l)); }
    for (const a of [-1, 1]) for (const b of [-1, 1]) for (const c of [-1, 1]) { const n = [a * T, b * T, c * T]; quad(...[0, 1, 2].map(i => { const f = [0, 0, 0]; f[i] = 1; return put([a, b, c], f, n, 1.22); })); } return this;
  }
  /** Flat cross, its front towards +z. */
  cross(x, y, z, s, t = .008) { return this.paint([1.06, 1, 0, -.05], () => { if (this.q > 1) { this.box(x, y, z, s * 2, s * 2, t); return; } this.box(x, y, z, s * 2, s * .7, t, .003); this.box(x, y, z + .001, s * .7, s * 2, t, .003); }); }
  /** Darken what other parts stand in front of: every ball [x, y, z, r] takes light from the points that face it. */
  bake(balls) {
    for (let k = 0; k < this.count; k++) {
      const a = k * 3; let open = 1; for (const [x, y, z, r] of balls) { const dx = x - this.p[a], dy = y - this.p[a + 1], dz = z - this.p[a + 2], d2 = dx * dx + dy * dy + dz * dz; if (d2 > r * r * 12) continue; const d = Math.sqrt(d2), c = (dx * this.n[a] + dy * this.n[a + 1] + dz * this.n[a + 2]) / (d || 1); if (c > 0) open *= 1 - Math.min(.62, c * r * r / Math.max(d2, r * r) * .7); }
      this.c[k * 4] *= (.42 + .58 * open) * (.93 + .07 * this.n[a + 1]);
    } return this;
  }
  geometry() {
    const g = new THREE.BufferGeometry(), n = this.count, N = new Int16Array(n * 4), C = new Uint8Array(n * 4), A = new Int8Array(n * 4), B = new Int8Array(n * 4);
    for (let k = 0; k < n; k++) { for (let i = 0; i < 3; i++) N[k * 4 + i] = Math.round(clamp(this.n[k * 3 + i], -1, 1) * 32767); const c = this.c, j = k * 4; C[j] = clamp(c[j] / 2) * 255; C[j + 1] = clamp(c[j + 1]) * 255; C[j + 2] = clamp(c[j + 2]) * 255; C[j + 3] = clamp(c[j + 3] + .5) * 255; for (let i = 0; i < 4; i++) { A[j + i] = Math.round(this.r[k * 7 + i] * 127); if (i < 3) B[j + i] = Math.round(this.r[k * 7 + 4 + i] * 127); } }
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('paint', new THREE.BufferAttribute(C, 4, true)); g.setAttribute('rigA', new THREE.BufferAttribute(A, 4, true)); g.setAttribute('rigB', new THREE.BufferAttribute(B, 4, true)); g.setIndex(n > 65535 ? this.i : new THREE.BufferAttribute(new Uint16Array(this.i), 1)); return g;
  }
}
/** Smooth way through rows of numbers, for t from 0 to 1. */
function spline(rows) { const n = rows.length - 1; return t => { const f = clamp(t) * n, i = Math.min(n - 1, f | 0), u = f - i, a = rows[Math.max(0, i - 1)], b = rows[i], c = rows[i + 1], d = rows[Math.min(n, i + 2)]; return b.map((v, k) => v + .5 * u * (c[k] - a[k] + u * (2 * a[k] - 5 * v + 4 * c[k] - d[k] + u * (3 * (v - c[k]) + d[k] - a[k])))); }; }

// ---------------------------------------------------------------- body
const crease = x => Math.abs(Math.sin(x)) ** .75 - .62, box2 = v => Math.sign(v) * Math.abs(v) ** .68; // folds: round ridges with sharp valleys; circle with corners
const CLOTH = [1, 0, 0, .45], FLAT = [1.03, 0, .04, .08], WEB = [.98, 0, .24, .1], LEATHER = [1, 0, .42, -.04], SKIN = [1.12, 0, 0, -.05], GUN = [1, 0, .62, -.08], STEEL = [1.25, 0, .45, -.14];

function legs(M, role) {
  for (const s of [-1, 1]) M.by(LEG(s), () => {
    M.paint(CLOTH, () => M.tube([[s * .088, .9, -.004, .088], [s * .096, .78, .002, .095], [s * .106, .62, .014, .084], [s * .112, .485, .026, .071], [s * .115, .38, .004, .077], [s * .118, .27, -.01, .079], [s * .12, .2, -.01, .07], [s * .12, .18, -.01, .05]], M.k(12, 7, 4), M.k(13, 5, 2),
      M.q ? null : (a, t) => .008 * (crease(t * 11 + Math.sin(a + s * .8) * .9 + s) * (.3 + bell(t, .55, .11) + .9 * bell(t, .86, .1))), M.q > 1 ? 0 : 3));
    // Boot: shaft, foot and sole.
    M.paint(LEATHER, () => {
      if (M.q > 1) { M.box(s * .124, .07, .045, .11, .14, .27, 0, 1, .7); return; }
      M.tube([[s * .12, .235, -.012, .06], [s * .12, .16, -.012, .058], [s * .12, .085, -.018, .069]], M.k(11, 6), M.k(3, 1), null, 0);
      const sole = (t, c, q, grow) => { const u = Math.sin(clamp(.05 + t * .9) * PI) ** .42, w = (.051 + .012 * ease(.35, .75, t) - .006 * bell(t, .42, .14)) * u + grow; return [s * (.12 + .02 * t) - box2(q) * w, -.072 - grow + t * (.256 + grow * 2), u]; };
      M.skin(M.k(12, 6), M.k(8, 4), (a, t, o) => { const c = Math.cos(a), [x, z, u] = sole(t, c, Math.sin(a), 0), top = .135 - .066 * ease(.28, .72, t); o[0] = x; o[1] = .02 + (top - .02) / 2 * (1 + box2(c) * u); o[2] = z; o[3] = 1 + (M.q ? 0 : .12 * bell(t, .8, .07) * Math.max(0, c) - .2 * bell(t, .6, .05) * Math.max(0, c)); });
      M.paint([.95, 0, .72, .2], () => M.skin(M.k(8, 4), M.k(7, 3), (a, t, o) => { const g = a + PI / 4, [x, z] = sole(t, 0, clamp(Math.sin(g) * 1.5, -1, 1), .005); o[0] = x; o[1] = .015 + clamp(Math.cos(g) * 1.5, -1, 1) * .015; o[2] = z; }));
      if (!M.q) M.paint(WEB, () => { for (let k = 0; k < 4; k++) M.box(s * .121, .122 + k * .026, [.064, .05, .046, .045][k], .046 - k * .002, .009, .012, .002); M.tube([[s * .12, .238, -.012, .0635], [s * .12, .216, -.012, .0635]], 11, 1); });
    });
    if (M.q < 2) { // thigh pocket; knee pads for the engineer
      M.paint(FLAT, () => M.set([s * .196, .655, .008], [0, s * .08, s * -.09], () => { M.box(0, 0, 0, .03, .135, .115, .012); if (!M.q) { M.box(s * .004, .05, 0, .034, .045, .124, .009); M.paint([1.25, 0, .2], () => M.box(s * .024, .036, 0, .014, .014, .01)); } }));
      if (role === 'engineer' && !M.q) M.paint(LEATHER, () => { M.ball(s * .113, .487, .058, .062, .08, .045, 9); if (!M.q) { for (const y of [.535, .44]) M.tube([[s * .113, y + .01, .012, .084], [s * .113, y - .01, .012, .084]], 10, 1, null, 0); M.ball(s * .113, .487, .096, .034, .044, .012, 6, 1.15); } });
    }
  });
  if (M.q < 2 && role === 'rifleman') M.by(stiff(LEG(-1), 0, .7, 0), () => { M.paint(LEATHER, () => M.set([-.19, .72, -.05], [.12, 0, .1], () => { M.box(-.012, 0, 0, .024, .17, .04, .007); M.paint(GUN, () => { M.box(-.012, .12, .0, .022, .075, .028, .006); M.box(-.012, .083, 0, .03, .012, .06, .003); }); })); });
}

function torso(M, role) {
  const q = M.q, folds = (a, y) => .009 * crease(y * 24 + Math.sin(a * 2 + 1) * .9) * (bell(y, 1.03, .06) + .45 * bell(y, 1.2, .08) * Math.abs(Math.sin(a))) + .003 * bell(Math.abs(Math.sin(a)), 1, .03), flat = a => a > PI ? a - 2 * PI : a;
  M.paint(CLOTH, () => {
    M.trunk([[.89, 0, .156, .116, 2.3], [.97, 0, .158, .116, 2.3], [1.07, .002, .172, .124, 2.3], [1.19, .004, .197, .138, 2.4], [1.28, -.004, .205, .134, 2.4], [1.35, -.012, .186, .112, 2.2], [1.405, -.016, .122, .084, 2], [1.44, -.012, .07, .066, 2]], M.k(18, 9, 6), M.k(11, 5, 2), q ? null : folds, 2);
    // Skirt of the jacket.
    M.by(HEM, () => M.trunk([[.775, .002, .1, .085, 2.2], [.768, .002, .198, .141, 2.3], [.8, .002, .198, .141, 2.3], [.88, 0, .18, .13, 2.3], [.945, 0, .16, .117, 2.3]], M.k(18, 9, 6), M.k(5, 2, 1), q ? null : (a, y) => (.006 * Math.sin(a * 7) + .005 * Math.sin(a * 11 + 1)) * ease(.93, .8, y) - .016 * (bell(flat(a), 0, .16) + bell(Math.abs(flat(a)), PI, .16)) * ease(.94, .88, y), 1));
    if (q < 2) { // collar, front placket, chest pockets
      M.skin(M.k(16, 7), M.k(3, 2), (a, t, o) => { const c = Math.cos(a), w = bell(flat(a), 0, .34), j = t * (M.q ? 2 : 3); o[0] = Math.sin(a) * [.128, .104, .082, .066][j] * (1 + .25 * w); o[1] = [1.385, 1.432, 1.45, 1.425][j] - (.012 * c + .05 * w) * [0, 1, 1, .6][j]; o[2] = -.016 + c * [.098, .088, .076, .064][j] + w * .012 * j; o[3] = [.9, 1.05, 1.15, .6][j]; }, 0);
      if (role !== 'engineer') {
        M.paint(FLAT, () => { if (!q) { M.box(0, 1.17, .139, .034, .42, .012, .004); for (let k = 0; k < 4; k++) M.paint([1.25, 0, .2], () => M.box(0, 1.02 + k * .1, .146, .014, .014, .01)); }
        for (const s of [-1, 1]) M.set([s * .098, 1.235, .138], [-.05, s * .34, 0], () => { M.box(0, 0, 0, .088, .1, .024, .008); if (!q) { M.box(0, .036, .005, .094, .034, .024, .007); M.paint([1.25, 0, .2], () => M.box(0, .022, .019, .014, .014, .01)); } }); });
      }
    }
  });
  // Belt and buckle.
  M.paint(WEB, () => { M.trunk([[.902, 0, .16, .118, 2.3], [.902, 0, .178, .134, 2.3], [.958, 0, .174, .13, 2.3], [.958, 0, .155, .115, 2.3]], M.k(18, 9, 6), M.k(3, 1, 1), null, 0); });
  if (!q) M.paint(STEEL, () => { M.box(0, .93, .138, .062, .05, .014, .006); M.box(0, .93, .147, .038, .026, .008, .003); });
  if (q > 1 || role === 'engineer') return;
  // Shoulder straps, front and back.
  M.paint(WEB, () => { for (const s of [-1, 1]) M.tube([[s * .085, .955, .128, .019, .32], [s * .1, 1.1, .14, .019, .32], [s * .108, 1.26, .139, .02, .32], [s * .112, 1.365, .09, .021, .32], [s * .108, 1.405, -.01, .022, .32], [s * .1, 1.35, -.118, .021, .32], [s * .07, 1.1, -.14, .019, .32], [s * .06, .955, -.125, .019, .32]], M.k(5, 3), M.k(12, 5), null, 0, t => BODY(0, .955 + Math.sin(t * PI) * .5)); });
  if (!q) M.paint(STEEL, () => { for (const s of [-1, 1]) M.set([s * .106, 1.19, .15], [0, 0, 0], () => M.box(0, 0, 0, .05, .022, .01, .004)); });
}

/** Pouch with a flap, its back at the origin. */
function pouch(M, w, h, d, flap = .42) { M.box(0, 0, d / 2, w, h, d, d > .056 ? .009 : 0, .96); if (!M.q) { M.box(0, h * (.5 - flap / 2) + .003, d / 2 + .004, w + .008, h * flap, d + .006, .008); M.paint([1.25, 0, .2], () => M.box(0, h * (.5 - flap) + .012, d + .009, .014, .014, .01)); } }
/** Hang f on the belt at an angle from the front. */
function onBelt(M, a, y, f, out = 0) { const x = Math.sin(a) * (.172 + out), z = Math.cos(a) * (.13 + out); M.by(stiff(BODY, x, y, z), () => M.set([x, y, z], [0, a, 0], f)); }

function gear(M, role, kind) {
  const q = M.q;
  if (role === 'rifleman') {
    if (q > 1) { M.by(BACK, () => M.paint(WEB, () => M.box(0, 1.2, -.19, .27, .31, .13))); return; }
    M.paint(WEB, () => {
      for (const a of [-.95, -.5, .5, .95]) onBelt(M, a, .935, () => pouch(M, .078, .115, .055));
      onBelt(M, 2.45, .9, () => { M.paint(LEATHER, () => { M.tube([[0, -.075, .04, .05, .6], [0, -.05, .04, .062, .6], [0, .03, .04, .06, .6], [0, .055, .04, .035, .7], [0, .062, .04, .022, .9]], M.k(10, 5), M.k(7, 3)); M.rod([0, .055, .04], [0, .088, .04], .02, 8); }); if (!q) M.box(0, -.005, .04, .128, .02, .086, .004); });
      onBelt(M, -2.4, .9, () => pouch(M, .12, .12, .06));
      // A light pack with a rolled blanket.
      M.by(BACK, () => {
        M.trunk([[1.045, -.19, .1, .045, 3.4], [1.06, -.2, .135, .066, 3.6], [1.16, -.204, .14, .074, 3.6], [1.26, -.2, .134, .068, 3.6], [1.315, -.19, .12, .052, 3.2], [1.325, -.19, .07, .03, 3]], M.k(14, 8), M.k(7, 3), q ? null : (a, y) => .006 * crease(y * 26 + Math.cos(a * 3)));
        M.set([0, 1.25, -.235], [.1, 0, 0], () => { M.box(0, 0, 0, .25, .12, .07, .02); if (!q) for (const s of [-1, 1]) { M.paint(LEATHER, () => M.box(s * .068, -.05, -.02, .024, .19, .05, .005)); M.paint(STEEL, () => M.box(s * .068, -.062, -.049, .034, .024, .008, .003)); } });
        M.set([0, 1.1, -.268], [0, PI, 0], () => pouch(M, .15, .09, .035));
      });
    });
    M.by(BACK, () => M.paint([1.08, 0, .06, .12], () => { M.tube([[-.205, 1.385, -.195, .05], [-.1, 1.387, -.2, .056], [0, 1.388, -.2, .057], [.1, 1.387, -.2, .056], [.205, 1.385, -.195, .05]], M.k(12, 6), M.k(10, 2), q ? null : (a, t) => .004 * Math.sin(a * 3 + t * 4) - .009 * (bell(t, .27, .03) + bell(t, .73, .03))); if (!q) M.paint(LEATHER, () => { for (const s of [-1, 1]) { M.turn([s * .094 - .013, 1.387, -.2], [s * .094 + .013, 1.387, -.2], [[0, .057], [1, .057]], 12); for (const k of [0, 2]) M.turn([s * (.208 + k * .002), 1.385, -.195], [s * (.212 + k * .002), 1.385, -.195], [[0, .04 - k * .013], [1, .038 - k * .013]], 10, k % 2 ? .7 : 1.1); } }); }));
    if (!q) for (const [x, y] of [[-.148, 1.1], [.148, 1.12]]) M.by(BACK, () => M.set([x, y, .142], [0, x * 3, .1], () => { M.paint(GUN, () => { M.ball(0, 0, .012, .027, .034, .027, 8); M.turn([0, .03, .012], [0, .056, .012], [[0, .014], [.5, .014], [.5, .018], [1, .018]], 8); M.box(.014, .03, .024, .008, .05, .008, .002); }); }));
  } else if (role === 'medic') {
    // A big square pack and a satchel, both with a cross.
    M.by(BACK, () => {
      if (q > 1) { M.paint(WEB, () => M.box(0, 1.19, -.215, .34, .42, .18)); M.cross(0, 1.2, -.308, .085); return; }
      M.paint(CLOTH, () => { M.trunk([[.975, -.2, .13, .06, 4], [.99, -.212, .165, .084, 4.4], [1.1, -.22, .174, .094, 4.4], [1.26, -.22, .174, .094, 4.4], [1.38, -.212, .166, .084, 4.4], [1.405, -.2, .12, .055, 4]], M.k(16, 8), M.k(7, 3), q ? null : (a, y) => .006 * crease(y * 22 + Math.cos(a * 4))); }); M.paint(FLAT, () => { for (const s of [-1, 1]) M.set([s * .172, 1.12, -.21], [0, s * PI / 2, 0], () => pouch(M, .12, .2, .045, .3)); });
      M.paint(WEB, () => { M.set([0, 1.37, -.222], [0, 0, 0], () => M.box(0, 0, 0, .335, .075, .2, .024)); if (!q) { for (const s of [-1, 1]) { M.box(s * .125, 1.19, -.311, .022, .34, .016, .004); M.paint(STEEL, () => M.box(s * .125, 1.3, -.321, .034, .026, .008, .003)); } M.tube([[-.05, 1.405, -.2, .01], [-.035, 1.44, -.2, .01], [.035, 1.44, -.2, .01], [.05, 1.405, -.2, .01]], 6, 8); } });
      M.set([0, 1.185, -.314], [0, PI, 0], () => { M.paint([.8, 0, .25, .1], () => M.box(0, 0, 0, .196, .196, .008, .004)); M.cross(0, 0, .008, .08, .01); });
      M.paint([1.1, 0, .05, .12], () => M.tube([[-.17, .945, -.225, .042], [0, .945, -.232, .046], [.17, .945, -.225, .042]], M.k(10, 5), M.k(8, 2), q ? null : (a, t) => -.007 * (bell(t, .25, .05) + bell(t, .75, .05))));
    });
    if (q > 1) return;
    onBelt(M, 1.72, .85, () => { M.paint(FLAT, () => { M.box(0, -.01, .05, .185, .165, .09, .018, .94); if (!q) M.box(0, .032, .054, .195, .085, .1, .014); }); M.cross(0, -.012, .108, .04); }, .012);
    M.paint(WEB, () => { // the satchel's strap runs over the right shoulder
      M.by(BACK, () => M.tube([[.2, .93, .05, .015, .35], [.14, 1.04, .14, .016, .35], [.02, 1.2, .156, .017, .35], [-.09, 1.34, .118, .017, .35], [-.125, 1.41, .0, .018, .35]], M.k(6, 3), M.k(12, 4), null, 0));
      for (const a of [-.95, -.5, .5]) onBelt(M, a, .935, () => pouch(M, .08, .1, .05)); onBelt(M, -1.75, .89, () => { pouch(M, .13, .13, .065); });
    });
    onBelt(M, -1.75, .87, () => M.cross(0, -.02, .068, .024));
  } else {
    // Short vest full of pockets, and a belt full of tools.
    if (q > 1) { M.by(BACK, () => { M.paint(WEB, () => M.box(0, 1.14, -.17, .24, .24, .09)); sling(M, kind); }); return; }
    M.paint(WEB, () => {
      M.by(BACK, () => {
        M.trunk([[1.035, .002, .165, .12, 2.3], [1.04, .002, .187, .14, 2.3], [1.17, .004, .209, .151, 2.4], [1.27, -.003, .217, .149, 2.4], [1.345, -.012, .197, .128, 2.3], [1.395, -.014, .136, .102, 2.1], [1.395, -.014, .115, .085, 2.1]], M.k(18, 8), M.k(8, 2), null, 0);
        if (!q) for (const [y, w, d] of [[1.075, .195, .1455], [1.19, .2135, .153], [1.3, .2135, .1455]]) M.paint([1.05, 0, .4, .1], () => M.trunk([[y - .012, 0, w, d, 2.4], [y + .012, 0, w, d, 2.4]], 18, 1, null, 0));
        if (!q) { M.paint(STEEL, () => M.box(0, 1.19, .155, .014, .29, .012, .003)); for (const y of [1.1, 1.28]) M.box(0, y, .156, .07, .022, .014, .004); }
        for (const s of [-1, 1]) { M.set([s * .108, 1.25, .138], [-.04, s * .38, 0], () => pouch(M, .09, .09, .032)); M.set([s * .105, 1.12, .136], [.06, s * .38, 0], () => pouch(M, .1, .1, .044)); }
        M.trunk([[1.02, -.17, .09, .035, 3], [1.04, -.172, .118, .052, 3.4], [1.16, -.176, .122, .058, 3.4], [1.26, -.17, .112, .045, 3.2], [1.275, -.165, .07, .025, 3]], M.k(14, 6), M.k(7, 2)); M.set([0, 1.1, -.225], [0, PI, 0], () => pouch(M, .17, .1, .03));
      });
      onBelt(M, -.55, .925, () => pouch(M, .09, .12, .055)); onBelt(M, .55, .925, () => pouch(M, .09, .12, .055)); onBelt(M, 2.55, .92, () => pouch(M, .12, .12, .06));
    });
    M.paint(LEATHER, () => { onBelt(M, 1.45, .89, () => M.box(0, 0, .022, .15, .1, .036, .008, 1.1)); onBelt(M, -1.45, .9, () => M.box(0, 0, .02, .07, .08, .03, .007)); });
    onBelt(M, 1.45, .89, () => { // screwdriver, pliers, spanner
      M.paint([1.2, 0, .1, -.1], () => { M.turn([-.05, .03, .024], [-.05, .115, .024], [[0, .012], [.2, .016], [.85, .016], [1, .01]], 8); });
      M.paint(STEEL, () => { M.box(.0, .075, .024, .016, .07, .012, .003); M.box(0, .11, .024, .036, .024, .014, .004); M.set([.05, .065, .024], [0, 0, -.1], () => { M.box(0, 0, 0, .01, .08, .012, .003); M.box(.014, 0, 0, .01, .08, .012, .003); }); });
    });
    M.by(stiff(LEG(-1), 0, .8, 0), () => M.set([-.215, .8, .0], [.06, 0, .06], () => { M.paint([1.1, 0, .2, .05], () => M.rod([0, -.13, 0], [0, .1, 0], .013, 7)); M.paint(STEEL, () => { M.box(0, .115, .006, .03, .036, .105, .007); }); })); // hammer
    M.by(BACK, () => sling(M, kind));
  }
}
/** What the engineer has on the back: the launcher, or the rifle while the launcher is in use. */
function sling(M, kind) {
  const q = M.q; M.set(kind === 'bazooka' ? [-.25, .72, -.29] : [.03, 1.17, -.29], [-PI / 2, 0, 0], () => M.set([0, 0, 0], [0, kind === 'bazooka' ? .5 : -.5, 0], () => { if (kind !== 'bazooka') return launcher(M, .84, .84, false); M.q = Math.max(1, q); GUNS.sniper(M); M.q = q; }));
  if (!q) M.paint(LEATHER, () => M.tube([[.17, 1.1, .155, .015, .35], [.06, 1.23, .176, .016, .35], [-.07, 1.34, .142, .016, .35], [-.13, 1.408, .01, .016, .35], [-.14, 1.34, -.16, .016, .35]], M.k(6, 3), M.k(12, 4), null, 0));
}

// ---------------------------------------------------------------- head
function head(M, role) {
  const q = M.q; M.by(HEAD, () => {
    const turnTo = a => a > PI ? a - 2 * PI : a;
    M.paint(SKIN, () => {
      if (!q) M.tube([[0, 1.42, -.012, .068], [0, 1.46, -.008, .063], [0, 1.52, -.002, .066]], 10, 2, null, 0, t => [1, 0, 0, 0, t, 0, 0]);
      // Skull and jaw, with brow, eye hollows, cheeks and mouth pressed in.
      M.skin(M.k(18, 9, 5), M.k(13, 5, 2), (a, t, o) => {
        const b = (.03 + t * .94) * PI, h = -Math.cos(b), s = Math.sin(b) ** .68, low = ease(.1, -1, h), c = Math.cos(a), f = Math.abs(turnTo(a)), face = Math.max(0, c);
        const w = .1 * (1 - .2 * low), d = .112 * (1 - .06 * low); let r = 1; if (!q) r += .05 * bell(h, .22, .12) * bell(f, 0, .8) - .1 * bell(h, .03, .12) * bell(f, .38, .2) + .05 * bell(h, -.22, .18) * bell(f, .62, .28) - .03 * bell(h, -.5, .07) * bell(f, 0, .35) + .06 * bell(h, -.82, .16) * bell(f, 0, .45);
        o[0] = Math.sin(a) * s * w * r; o[1] = 1.588 + h * .122; o[2] = .006 + c * s * d * r + .012 * low * face; o[3] = q ? 1 - .25 * bell(h, .02, .2) * bell(f, 0, .5) : 1 - .45 * bell(h, .03, .1) * bell(f, .36, .2) - .22 * bell(h, -.5, .06) * bell(f, 0, .3);
      });
      if (!q) {
        M.skin(6, 3, (a, t, o) => { const r = .017 - .008 * t; o[0] = Math.sin(a) * r * (1.15 - .2 * t); o[1] = 1.563 + t * .05; o[2] = .113 + Math.cos(a) * r + .014 * (1 - t); o[3] = t < .1 ? .75 : 1.05; }); // nose
        for (const s of [-1, 1]) { M.ball(s * .1, 1.585, -.004, .012, .03, .02, 6); M.paint([1.2, .3, 0, -.2], () => M.ball(s * .039, 1.594, .098, .0165, .0105, .008, 6)); M.paint([.5, 0, .85, -.25], () => M.ball(s * .042, 1.594, .1045, .0075, .0085, .003, 5)); M.set([s * .04, 1.612, .11], [0, s * .35, s * .16], () => M.paint([.85, 0, .35, 0], () => M.box(0, 0, 0, .036, .009, .01))); } M.paint([.95, 0, .1, 0], () => { M.ball(0, 1.532, .109, .023, .005, .009, 5); M.ball(0, 1.522, .108, .018, .006, .01, 5); });
      }
    });
    if (role === 'engineer') cap(M); else helmet(M, role);
  });
}
function helmet(M, role) {
  const q = M.q, W = .133, D = .152, H = .142, Y = 1.64; // the rim sits lower at the ears and the back than over the eyes
  const shell = (a, t, o, out = 0) => { const c = Math.cos(a), rim = -.03 * (1 - c * c) - .024 * Math.max(0, -c), up = t * PI / 2, flare = .017 * ease(.3, 0, t), r = Math.cos(up) ** .8; o[0] = Math.sin(a) * (r * W + flare + out); o[2] = -.004 + c * (r * D + flare * (1 + .6 * Math.max(0, c)) + out); o[1] = Y + rim * (1 - Math.sin(up)) + Math.sin(up) * (H + out); return o; };
  const on = (a, t, f) => { const p = shell(a, t, []), u = shell(a, t + .02, []), v = Math.hypot(u[0], u[2] + .004) - Math.hypot(p[0], p[2] + .004); M.set(p, [0, a, 0], () => M.set([0, 0, 0], [Math.atan2(v, u[1] - p[1]), 0, 0], f)); };
  M.paint([1, 0, .05, -.1], () => {
    M.skin(M.k(21, 10, 6), M.k(8, 4, 2), (a, t, o) => { shell(a, 1 - (1 - t) ** 1.25 * .985 - .015, o); if (!q) o[3] = 1 + .2 * bell(t, .02, .05) - .16 * bell(t, .24, .07); }, 2);
    if (q < 2) M.skin(M.k(21, 10), M.k(3, 1), (a, t, o) => { shell(a, 0, o); const c = [[-.04, .008], [-.004, -.004], [.006, -.002], [-.005, .012]][q ? t * 2 : Math.round(t * 3)]; o[0] += Math.sin(a) * c[0]; o[2] += Math.cos(a) * c[0]; o[1] += c[1]; o[3] = t < .2 ? .45 : 1.2; }, 1);
    if (!q) M.tube([...[.04, .3, .6, .9].map(t => [...shell(0, t, [], .0005), .0042]), ...[.9, .6, .3, .04].map(t => [...shell(PI, t, [], .0005), .0042])], 3, 12, null, 0, null, [0, 1, 0]); // where the two halves of the mould met
  });
  if (q > 1) { if (role === 'medic') M.cross(0, 1.72, .15, .042, .02); return; }
  // Band round the shell; the rifleman keeps a card and cartridges under it.
  M.paint(LEATHER, () => M.skin(M.k(21, 10), M.k(3, 1), (a, t, o) => { const j = Math.round(t * 3); shell(a, .2 + [0, 0, 1, 1][j] * .15, o, j === 1 || j === 2 || q ? .006 : -.004); }, 0));
  M.paint(WEB, () => { // chin strap
    M.tube([[-.108, 1.62, .012, .009, .5], [-.1, 1.56, .03, .009, .5], [-.078, 1.497, .052, .009, .5], [0, 1.462, .074, .012, .5], [.078, 1.497, .052, .009, .5], [.1, 1.56, .03, .009, .5], [.108, 1.62, .012, .009, .5]], M.k(4, 3), M.k(12, 6), null, 0); if (!q) M.paint(STEEL, () => { for (const s of [-1, 1]) M.box(s * .104, 1.56, .031, .01, .024, .022); });
  });
  if (role === 'medic') for (const a of q ? [0, PI] : [0, PI / 2, PI, -PI / 2]) on(a, .5, () => M.cross(0, 0, .002, .036, .014));
  else if (!q) { M.paint(STEEL, () => on(1.05, .275, () => { for (const x of [-.014, 0, .014]) M.turn([x, -.026, .01], [x, .03, .01], [[0, .006], [.7, .006], [1, .002]], 6); })); M.paint([1.1, .55, 0, .1], () => on(-1.1, .29, () => M.box(0, 0, .009, .04, .05, .006, .002))); }
}
function cap(M) {
  const q = M.q;
  M.paint(FLAT, () => {
    M.trunk([[1.61, -.004, .106, .124, 2], [1.65, -.004, .117, .136, 2], [1.695, -.006, .123, .139, 2.1], [1.732, -.004, .117, .13, 2.2], [1.756, 0, .09, .1, 2.2], [1.76, 0, .03, .034, 2]], M.k(18, 9, 6), M.k(9, 4, 2), q ? null : (a, y) => .003 * Math.sin(a * 5) * ease(1.68, 1.73, y) + .004 * bell(y, 1.732, .01), 2);
    if (q > 1) { M.box(0, 1.645, .155, .15, .014, .09); return; } // peak
    M.skin(M.k(14, 7), 1, (a, t, o) => { const c = Math.cos(a), s = Math.sin(a); o[0] = s * (.108 - .01 * t); o[1] = 1.642 + t * .012 - .02 * s * s * .9 - .022 * Math.max(0, c); o[2] = .09 + Math.max(0, c) * .128 + Math.min(0, c) * .03; o[3] = t ? 1.06 : .6; });
  });
  M.paint(LEATHER, () => { M.tube([[0, 1.672, -.005, .123, 1.13], [0, 1.672, -.005, .1295, 1.12], [0, 1.696, -.005, .1295, 1.12], [0, 1.696, -.005, .123, 1.13]], M.k(18, 9, 6), M.k(3, 1, 1), null, 0); });
  if (q > 1) return; // goggles pushed up on the cap
  for (const s of [-1, 1]) M.set([s * .05, 1.698, .138], [-.22, s * .36, 0], () => { M.paint(LEATHER, () => M.turn([0, 0, -.02], [0, 0, .026], [[0, .047], [.7, .046], [1, .038], [1, .03]], 12)); M.paint([1.5, .06, .5, -.34], () => M.ball(0, 0, .018, .034, .034, .012, 10)); });
  M.paint(LEATHER, () => M.box(0, 1.7, .154, .03, .016, .018, .004)); if (!q) M.paint(STEEL, () => { for (const s of [-1, 1]) M.box(s * .131, 1.684, .01, .008, .03, .026); });
}

// ---------------------------------------------------------------- weapons, in their own frame: the barrel lies on the z axis, the right hand is near z = .23
function launcher(M, k = 1, w = 1, loaded = true) {
  const q = M.q; M.paint([1, 0, .34, .3], () => M.turn([0, 0, -.5 * k], [0, 0, .62 * k], [[0, .084], [.05, .084], [.13, .056], [.3, .054], [.315, .062], [.335, .062], [.35, .054], [.62, .054], [.635, .062], [.655, .062], [.67, .054], [.93, .054], [.95, .066], [1, .066]].map(([t, r]) => [t, r * w]), loaded ? 14 : 10));
  M.paint(GUN, () => { M.turn([0, 0, -.5 * k - .002], [0, 0, -.5 * k + .03], [[0, .064 * w], [1, .064 * w]], 10, .3); if (!loaded) M.paint([.3, 0, .9, .35], () => M.turn([0, 0, .6 * k], [0, 0, .62 * k + .002], [[0, .05 * w], [1, .05 * w]], 10)); });
  if (loaded) M.paint([1.1, 0, .12, -.06], () => M.turn([0, 0, .6 * k], [0, 0, .88 * k], [[0, .042], [.12, .046], [.2, .064], [.45, .062], [.8, .034], [.95, .016], [1, .012]], 14));
  if (q < 2) M.paint(GUN, () => { M.box(.07 * w, .05, .16, .035, .06, .07, .007); M.turn([.075 * w, .09, .1], [.075 * w, .09, .24], [[0, .02], [.3, .016], [.7, .016], [.72, .023], [1, .023]], 8); });
}
const GUNS = {
  rifle(M) {
    const q = M.q; M.paint(GUN, () => {
      if (q > 1) { M.box(0, -.01, .3, .05, .08, .58); M.turn([0, 0, .55], [0, 0, .96], [[0, .016], [1, .016]]); M.box(0, -.11, .36, .035, .13, .06); return; }
      M.box(0, -.012, .3, .044, .074, .25, .008); M.box(0, .031, .32, .02, .014, .34, .003); M.turn([0, 0, .62], [0, 0, .97], [[0, .013], [.3, .013], [.3, .018], [.36, .018], [.36, .012], [.8, .012], [.8, .02], [.97, .02], [1, .015]], 10);
      M.set([0, -.085, .232], [.28, 0, 0], () => M.box(0, 0, 0, .034, .1, .046, .01)); M.set([0, -.092, .365], [-.12, 0, 0], () => M.box(0, 0, 0, .03, .11, .062, .006)); M.set([0, -.16, .381], [-.32, 0, 0], () => M.box(0, 0, 0, .03, .07, .06, .006));
      M.box(0, .062, .24, .02, .05, .03, .004); M.box(0, .05, .71, .012, .07, .02, .003); if (q) return;
      M.box(0, .088, .235, .026, .012, .11, .004); M.box(0, .065, .3, .018, .04, .018, .003); M.box(0, -.068, .297, .01, .006, .07, .002); M.box(0, -.052, .333, .01, .03, .006, .002); M.box(.0, -.055, .288, .006, .024, .006, .001); M.box(-.024, .008, .33, .006, .022, .07, .002); M.box(.026, -.02, .22, .01, .014, .026, .003); for (let k = 0; k < 3; k++) M.box(0, -.1 - k * .02, .366 + k * .002, .034, .006, .05, .002);
    });
    if (q < 2) M.paint([1.02, 0, .44, .04], () => { M.trunk2([[.42, .026, .032], [.44, .03, .037], [.6, .028, .034], [.63, .02, .024]], 12, 3); if (!q) for (let k = 0; k < 5; k++) M.turn([0, 0, .445 + k * .032], [0, 0, .459 + k * .032], [[0, .034], [.5, .038], [1, .034]], 10); M.box(0, -.018, .125, .036, .052, .14, .01); M.set([0, -.035, .05], [-.06, 0, 0], () => M.box(0, 0, 0, .04, .125, .055, .01)); });
    if (!q) M.paint(WEB, () => M.tube([[.02, -.06, .06, .009, .4], [.05, -.15, .2, .009, .4], [.055, -.16, .4, .009, .4], [.03, -.04, .6, .009, .4]], 4, 9, null, 0)); // sling
  },
  smg(M) {
    const q = M.q; M.paint(GUN, () => {
      if (q > 1) { M.box(0, -.005, .28, .05, .075, .3); M.box(0, -.12, .37, .03, .17, .04); M.turn([0, 0, .42], [0, 0, .58], [[0, .018], [1, .018]]); return; }
      M.box(0, 0, .29, .044, .07, .25, .01); M.turn([0, .004, .4], [0, .004, .6], [[0, .026], [.45, .026], [.5, .014], [.75, .014], [.75, .02], [1, .02]], 10); M.set([0, -.08, .232], [.22, 0, 0], () => M.box(0, 0, 0, .034, .1, .044, .01)); M.set([0, -.125, .345], [-.06, 0, 0], () => M.box(0, 0, 0, .026, .2, .038, .006));
      M.box(0, -.045, .345, .034, .04, .05, .005); M.box(0, .052, .22, .016, .03, .02, .003); M.box(0, .05, .4, .012, .03, .014, .003); for (const s of [-1, 1]) M.rod([s * .017, .012, .17], [s * .017, .0, .05], .0065, 6); M.box(0, -.025, .046, .042, .1, .016, .005); if (q) return;
      M.box(0, .04, .31, .02, .012, .17, .003); M.box(0, -.065, .29, .01, .006, .06, .002); M.box(-.024, .01, .31, .006, .018, .06, .002); M.box(-.03, .018, .35, .02, .01, .012, .003); for (let k = 0; k < 4; k++) M.turn([0, .004, .42 + k * .018], [0, .004, .427 + k * .018], [[0, .028], [1, .028]], 10, .6);
    });
    if (q < 2) M.paint(LEATHER, () => M.turn([0, -.03, .43], [0, -.115, .42], [[0, .016], [.2, .02], [.8, .02], [1, .016]], 9));
  },
  sniper(M) {
    const q = M.q; M.paint(GUN, () => {
      if (q > 1) { M.box(0, -.025, .28, .05, .07, .56); M.turn([0, 0, .5], [0, 0, 1.2], [[0, .016], [1, .014]]); M.turn([0, .07, .16], [0, .07, .44], [[0, .024], [1, .028]]); return; }
      M.turn([0, 0, .34], [0, 0, 1.2], [[0, .02], [.12, .02], [.16, .016], [.9, .012], [.9, .02], [.98, .02], [1, .014]], 10); M.box(0, .004, .29, .036, .044, .2, .007);
      M.turn([0, .071, .13], [0, .071, .47], [[0, .021], [.03, .024], [.2, .024], [.27, .015], [.45, .015], [.45, .021], [.55, .021], [.55, .015], [.72, .015], [.82, .029], [.98, .029], [1, .025]], 9); for (const z of [.235, .355]) M.box(0, .042, z, .024, .04, .02, .004);
      M.rod([-.02, .008, .25], [-.062, -.014, .235], .006, 6); M.ball(-.066, -.016, .234, .012, .012, .012, 8); M.box(0, -.07, .33, .03, .05, .075, .006); if (q) return;
      M.turn([0, .09, .295], [0, .108, .295], [[0, .012], [1, .012]], 8); M.box(0, -.062, .262, .01, .006, .055, .002); for (const s of [-1, 1]) { M.rod([s * .014, -.03, .62], [s * .024, -.038, .84], .0075, 6); M.ball(s * .024, -.038, .845, .011, .011, .011, 6); }
      M.paint([1.2, .3, .3, -.34], () => M.turn([0, .071, .468], [0, .071, .472], [[0, .024], [1, .024]], 12)); M.box(0, .028, 1.1, .008, .03, .014, .002);
    });
    if (q < 2) M.paint([1.06, 0, .2, .02], () => { M.trunk2([[.2, .022, .03, -.035], [.26, .026, .032, -.03], [.42, .027, .03, -.022], [.6, .022, .024, -.016], [.66, .012, .014, -.012]], 10, 8); M.set([0, -.075, .218], [.42, 0, 0], () => M.box(0, 0, 0, .036, .1, .048, .012)); M.box(0, -.03, .135, .036, .055, .14, .012); M.set([0, -.04, .045], [-.05, 0, 0], () => M.box(0, 0, 0, .042, .12, .07, .01)); M.box(0, .008, .1, .03, .026, .1, .01); M.paint(LEATHER, () => M.box(0, -.04, .006, .044, .124, .014, .005)); });
  },
  mg(M) { GUNS.rifle(M); M.paint(GUN, () => { M.turn([-.055, -.1, .36], [.055, -.1, .36], [[0, .075], [.1, .085], [.9, .085], [1, .075]], 14); M.turn([0, 0, .6], [0, 0, .9], [[0, .026], [1, .026]], 10); if (M.q < 2) for (const s of [-1, 1]) M.rod([0, -.02, .86], [s * .09, -.2, .92], .009, 6); }); },
  bazooka(M) { launcher(M); if (M.q < 2) M.paint(GUN, () => { M.box(0, -.07, .2, .02, .03, .05, .004); M.set([0, -.115, .2], [.2, 0, 0], () => M.box(0, 0, 0, .034, .09, .044, .01)); M.box(.02, -.065, .36, .02, .03, .04, .004); M.turn([.02, -.07, .36], [.02, -.155, .36], [[0, .016], [.2, .02], [1, .02]], 9); }); },
  /** A big adjustable spanner. */
  tool(M) {
    const q = M.q; M.paint(STEEL, () => {
      M.box(0, 0, 0, .05, .36, .026, .008, 1.12); if (q < 2) M.paint(LEATHER, () => M.box(0, -.07, 0, .056, .19, .034, .01)); M.set([0, .2, 0], [0, 0, -.25], () => { M.box(0, .01, 0, .12, .07, .042, .012); M.box(-.05, .085, 0, .036, .1, .04, .01, .7); M.box(.036, .08, 0, .036, .085, .036, .008, .75); if (!q) { M.turn([.0, .0, -.026], [0, 0, .026], [[0, .02], [1, .02]], 10, 1.1); M.box(.062, .035, 0, .02, .03, .03, .005); } });
    });
  },
};
/** Smooth fore-end along the barrel through [z, half width, half height, y]. */
Mould.prototype.trunk2 = function (rows, n, m) { const at = spline(rows.map(r => r.length < 4 ? [...r, -.002] : r)); return this.skin(this.k(n), this.k(m, Math.min(m, 3)), (a, t, o) => { const [z, w, h, y] = at(t), f = v => Math.sign(v) * Math.abs(v) ** .8; o[0] = -f(Math.sin(a)) * w; o[1] = y + f(Math.cos(a)) * h; o[2] = z; }); };

// ---------------------------------------------------------------- arms
/** Fist round a grip at g: `axis` runs along the grip towards the thumb, `palm` from the grip to the palm, r is how thick the grip is; way: to which side the fingers close. */
function hand(M, g, axis, palm, way, r) {
  const A = V(...axis).normalize(), P = V(...palm); P.addScaledVector(A, -P.dot(A)).normalize(); const Q = A.clone().cross(P).multiplyScalar(way), G = V(...g), at = (a, u, d) => { const c = Math.cos(a) * d, s = Math.sin(a) * d; return [G.x + P.x * c + Q.x * s + A.x * u, G.y + P.y * c + Q.y * s + A.y * u, G.z + P.z * c + Q.z * s + A.z * u]; };
  M.paint(SKIN, () => {
    if (M.q > 1) return; const d = r + .012, T = [P, Q, A];
    // palm: a flattened ball laid against the grip
    M.skin(M.k(9, 5), M.k(5, 2), (a, t, o) => { const b = (.04 + t * .92) * PI, s = Math.sin(b) ** .7, u = [d + .004 + Math.cos(a) * s * .021, -.004 + Math.sin(a) * s * .037 * way * (way), -Math.cos(b) * .052]; for (let i = 0; i < 3; i++) o[i] = [G.x, G.y, G.z][i] + T[0].getComponent(i) * u[0] + T[1].getComponent(i) * u[1] * way + T[2].getComponent(i) * u[2]; });
    if (M.q) { M.tube([[...at(.5, 0, d), .03], [...at(1.5, 0, d), .03], [...at(2.3, 0, d), .022]], 4, 2, null, 0); return; }
    for (let k = 0; k < 4; k++) { const u = -.04 + k * .0255, w = [.0115, .0135, .014, .0135][k], e = 2.55 - (k === 0 ? .25 : 0); M.tube([.25, .8, 1.35, 1.95, e].map((a, i) => [...at(a, u, d + (i === 1 || i === 3 ? .004 : 0)), w * (i === 4 ? .7 : 1)]), 5, 4, null, 2); }
    M.tube([[...at(-.3, .035, d + .01), .0175], [...at(-.9, .05, d + .004), .016], [...at(-1.5, .054, d), .0145], [...at(-2, .056, d), .009]], 6, 5);
  });
}
/** Arm from shoulder S to the wrist with the elbow pushed towards `pole`. bare: rolled-up sleeves. */
function arm(M, side, S, [wrist, palm], pole, free, bare) {
  const A = V(...S), B = V(...wrist), d = B.clone().sub(A), L = d.length(), u = .275, f = .262, l = Math.min(L, (u + f) * .995), k = (u * u - f * f + l * l) / (2 * l), h = Math.sqrt(Math.max(0, u * u - k * k)), D = d.normalize(), N = V(...pole); N.addScaledVector(D, -N.dot(D)).normalize(); const E = A.clone().addScaledVector(D, k).addScaledVector(N, h), mix = (p, q, t) => [p.x + (q.x - p.x) * t, p.y + (q.y - p.y) * t, p.z + (q.z - p.z) * t];
  const rig = t => { const w = ease(.02, .5, t); return side > 0 ? [1, free ? 0 : w, 0, 0, 0, free ? w : w, 0] : [1, w, 0, 0, 0, 0, 0]; }, q = M.q;
  const inner = [S[0] * .7, S[1] + .004, S[2]], cut = bare ? .2 : .9;
  if (q > 1) { M.paint(CLOTH, () => M.tube([[...inner, .07], [...mix(A, E, .25), .07], [E.x, E.y, E.z, .056], [B.x, B.y, B.z, .04]], 4, 3, null, 2, t => rig((t - .25) / .75))); return E; }
  const sleeve = [[...inner, .05], [...mix(A, E, -.03), .07], [...mix(A, E, .14), .077], [...mix(A, E, .42), .07], [...mix(A, E, .78), .061], [...mix(A, E, 1), .058], [...mix(E, B, bare ? .12 : .35), bare ? .06 : .055], [...mix(E, B, bare ? .2 : .7), bare ? .062 : .05], [...mix(E, B, bare ? .27 : .9), bare ? .05 : .046]];
  M.paint(CLOTH, () => M.tube(sleeve, M.k(11, 6), M.k(12, 5), q ? null : (a, t) => .007 * crease(t * 11 + Math.sin(a + 1) * .8 + side) * (.2 + bell(t, .58, .13) + .7 * bell(t, .88, .09)) * ease(.1, .3, t) + .003 * bell(Math.sin(a), 1, .05), 3, t => rig(t * (bare ? .68 : .98))));
  if (bare) { M.paint(CLOTH, () => M.tube([[...mix(E, B, .1), .064], [...mix(E, B, .17), .069], [...mix(E, B, .24), .067], [...mix(E, B, .28), .052]], M.k(12, 6), M.k(4, 1), null, 0, () => rig(1))); M.paint(SKIN, () => M.tube([[...mix(E, B, .2), .05], [...mix(E, B, .42), .05], [...mix(E, B, .75), .039], [...mix(E, B, 1), .034], [...palm, .03]], M.k(10, 5), M.k(7, 3), null, 2, () => rig(1))); }
  else { M.paint(CLOTH, () => M.tube([[...mix(E, B, .8), .05], [...mix(E, B, .84), .0535], [...mix(E, B, .95), .0515], [...mix(E, B, .97), .04]], M.k(12, 6), M.k(3, 1), null, 0, () => rig(1))); M.paint(SKIN, () => M.tube([[...mix(E, B, .88), .036], [...mix(E, B, 1), .035], [...palm, .03]], M.k(8, 5), M.k(3, 1), null, 2, () => rig(1))); }
  return E;
}
// Where the hands are: [grip, along the grip, towards the palm, thickness] for right and left, where the weapon is, and its turns.
const GRIPS = {
  rifle: { at: [-.085, 1.315, 0], r: [[0, -.083, .232], [0, 1, -.28], [-.75, 0, -.66], .021], l: [[0, -.004, .462], [0, 0, 1], [.35, -1, 0], .037] },
  smg: { at: [-.07, 1.305, .03], r: [[0, -.08, .232], [0, 1, -.22], [-.75, 0, -.66], .021], l: [[0, -.072, .425], [0, 1, .1], [.72, 0, -.7], .021] },
  sniper: { at: [-.085, 1.315, 0], r: [[0, -.075, .218], [0, 1, -.42], [-.75, 0, -.66], .022], l: [[0, -.018, .46], [0, 0, 1], [.35, -1, 0], .03] },
  bazooka: { at: [-.235, 1.485, .02], r: [[0, -.115, .2], [0, 1, -.2], [-.75, 0, -.66], .021], l: [[.02, -.115, .355], [0, 1, 0], [.85, 0, -.5], .021] },
  tool: { at: [-.2, 1.17, .33], turn: [.75, 0, 0], r: [[0, -.06, 0], [0, 1, 0], [-.55, 0, -.85], .024], l: null },
};
GRIPS.mg = GRIPS.rifle;
function arms(M, role, kind) {
  const H = GRIPS[kind], bare = role === 'engineer', m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...H.turn ?? [0, 0, 0], 'YXZ')).setPosition(...H.at), put = p => V(...p).applyMatrix4(m).toArray(), dir = p => V(...p).transformDirection(m).toArray(), wrist = ([g, a, p, r], back, drop) => [[.04, back, drop], [.012, .01, 0]].map(([out, b, d]) => V(...g).applyMatrix4(m).addScaledVector(V(...dir(p)), r + out).add(V(0, d, -b)).toArray());
  M.by(HOLD, () => { M.set(H.at, H.turn ?? [0, 0, 0], () => GUNS[kind](M)); const [g, a, p, r] = H.r; arm(M, -1, [-.208, 1.325, -.02], wrist(H.r, .035, -.022), kind === 'bazooka' ? [-1, -1, 0] : [-1, -.75, -.25], false, bare); hand(M, put(g), dir(a), dir(p), 1, r); });
  if (H.l) M.by(LEFT, () => { const [g, a, p, r] = H.l; arm(M, 1, [.208, 1.325, .02], wrist(H.l, .045, -.008), [.55, -1, -.1], false, bare); hand(M, put(g), dir(a), dir(p), -1, r); });
  else M.by(FREE, () => { // a toolbox in the left hand
    const g = [.325, .86, .09]; arm(M, 1, [.208, 1.325, 0], [[.322, .925, .085], [.325, .885, .09]], [.5, 0, -1], true, bare); hand(M, g, [0, 0, 1], [0, 1, 0], -1, .014);
    M.paint(STEEL, () => M.rod([.325, .86, .0], [.325, .86, .18], .013, 7)); M.paint([1.06, 0, .12, -.08], () => { M.box(.325, .735, .09, .15, .13, .34, .012); M.box(.325, .806, .09, .158, .026, .35, .009, .75); }); if (M.q < 2) M.paint(STEEL, () => { for (const z of [-.02, .2]) { M.box(.325, .835, z * .9 + .01, .014, .06, .014, .003); M.box(.405, .785, z, .01, .04, .034, .003); } });
  });
}

// What keeps the light off: torso, head, arms, thighs and packs, as balls.
const SHADE = [[0, 1.0, 0, .13], [-.07, 1.2, 0, .14], [.07, 1.2, 0, .14], [0, 1.66, 0, .15], [-.1, .72, 0, .09], [.1, .72, 0, .09], [-.112, .5, .02, .07], [.112, .5, .02, .07], [-.118, .3, 0, .07], [.118, .3, 0, .07], [0, .87, 0, .13], [-.25, 1.25, .04, .07], [.25, 1.25, .06, .07], [-.08, 1.3, .32, .05]], LOADS = { rifleman: [[0, 1.2, -.21, .12], [0, 1.38, -.2, .07]], medic: [[0, 1.12, -.22, .15], [0, 1.28, -.22, .15], [.21, .85, 0, .08]], engineer: [[0, 1.16, -.17, .09], [0, 1.25, -.3, .07], [0, 1.0, -.3, .07]] };
function cast(role, kind, q) { const M = new Mould(q); legs(M, role); torso(M, role); gear(M, role, kind); head(M, role); arms(M, role, kind); M.bake([...SHADE, ...LOADS[role]]); return M.geometry(); }

// ---------------------------------------------------------------- one material bends them all
const JOINTS = `
attribute vec4 paint, rigA, rigB, poseA, poseB, poseC, poseD;
vec3 turnX(vec3 v, float a) { float s = sin(a), c = cos(a); return vec3(v.x, c * v.y - s * v.z, s * v.y + c * v.z); }
vec3 turnY(vec3 v, float a) { float s = sin(a), c = cos(a); return vec3(c * v.x + s * v.z, v.y, c * v.z - s * v.x); }
void bend(inout vec3 p, inout vec3 n) {
  if (rigA.x > 0.) {
    vec3 o = vec3(.2, ${SHOULDER}, 0.); float a = poseC.w * rigB.y; p = o + turnX(p - o, a); n = turnX(n, a);
    if (rigA.y > 0.) { o.x = 0.; p.z -= poseC.z * rigA.y; a = poseB.z * rigA.y; p = o + turnX(p - o, a); n = turnX(n, a); a = poseB.w * rigA.y; p = turnY(p, a); n = turnY(n, a); }
    if (rigB.x > 0.) { o = vec3(0., ${NECK}, 0.); a = poseC.x * rigB.x; p = o + turnX(p - o, a); n = turnX(n, a); a = poseC.y * rigB.x; p = turnY(p, a); n = turnY(n, a); }
    o = vec3(0., ${WAIST}, 0.); a = poseB.y * rigA.x; p = turnY(p, a); n = turnY(n, a); a = poseB.x * rigA.x; p = o + turnX(p - o, a); n = turnX(n, a);
  }
  if (rigA.z != 0.) {
    float s = sign(rigA.z); bool left = s > 0.; vec3 o = vec3(s * ${ANKLE[0]}, ${ANKLE[1]}, ${ANKLE[2]}); float a = (left ? poseD.y : poseD.x) * rigB.z; p = o + turnX(p - o, a); n = turnX(n, a);
    o = vec3(s * ${KNEE[0]}, ${KNEE[1]}, ${KNEE[2]}); a = (left ? poseA.w : poseA.z) * rigA.w; p = o + turnX(p - o, a); n = turnX(n, a);
    o = vec3(s * ${HIP[0]}, ${HIP[1]}, 0.); a = (left ? poseA.y : poseA.x) * abs(rigA.z); p = o + turnX(p - o, a); n = turnX(n, a);
  }
  float t = poseD.z * (1. - rigA.x); p = turnY(p, t); n = turnY(n, t);
  p += n * poseD.w * (.03 + .03 * sin(p.y * 23. + p.x * 17.)); // melting: everything swells and runs together
}
#define USE_JOINTS
`;
// Folds of the cloth, worked out per pixel from where a point was before the joints bent it: too fine for the mesh, and only used close by.
const FOLDS = `varying float vCloth; varying vec3 vRest;
float folds(vec3 p) { // two sets of slanting ridges that take turns
  float side = p.x * 9. + p.z * 11., w = sin(p.y * 11. + side * .9) + sin(p.z * 23. - p.x * 17. + p.y * 7.) * .8, turn = smoothstep(-.6, .6, sin(side * 1.1 + p.y * 9. + w * .8));
  float a = .5 + .5 * sin(p.y * 38. + w * 1.9 + side * 2.1), b = .5 + .5 * sin(p.y * 31. - w * 1.6 - side * 2.4 + 2.), fade = .55 + .45 * sin(side * 1.9 - p.y * 15. + w), arm = smoothstep(.2, .25, abs(p.x)) * step(1., p.y) + smoothstep(.2, .3, p.z);
  float k = .25 + arm * .7 + .7 * exp(-pow((p.y - .46) * 9., 2.)) + .8 * exp(-pow((p.y - .25) * 12., 2.)) + .8 * exp(-pow((p.y - 1.03) * 13., 2.)) + .5 * exp(-pow((p.y - .76) * 13., 2.));
  return mix(a * a, b * b, turn) * fade * min(k, 1.1);
}
`;
function jointed(m, lit, close) {
  m.onBeforeCompile = s => {
    s.vertexShader = JOINTS + (lit ? 'varying float vDull;\n' : '') + (close ? 'varying float vCloth; varying vec3 vRest;\n' : '') + s.vertexShader;
    if (!lit) { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position, other = vec3(0.); bend(transformed, other);'); return; }
    s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normal.xyz, bent = position; bend(bent, objectNormal);').replace('#include <begin_vertex>', 'vec3 transformed = bent;')
      .replace('#include <color_vertex>', `#include <color_vertex>
  vec3 tint = vColor.rgb; float grey = dot(tint, vec3(.3, .6, .1)); tint = mix(tint, tint * .1 + grey * .05 + .006, paint.z); tint = mix(tint, vec3(.86, .85, .8), paint.y); vColor.rgb = tint * paint.x * 2.; float cloth = step(.9, paint.w); vDull = mix(paint.w - .5, .06, cloth);${close ? ' vCloth = cloth; vRest = position;' : ''}`);
    s.fragmentShader = 'varying float vDull;\n' + s.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = clamp(roughnessFactor + vDull, .08, 1.);').replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n  material.clearcoat *= 1. - clamp(vDull * 3., 0., 1.);');
    if (close) s.fragmentShader = FOLDS + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  float fold = 0.; if (vCloth > .5) { fold = folds(vRest); diffuseColor.rgb *= .93 + .14 * fold; }`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  if (vCloth > .5) { vec3 sx = dFdx(vViewPosition), sy = dFdy(vViewPosition), rx = cross(sy, normal), ry = cross(normal, sx); float det = dot(sx, rx); vec3 grad = sign(det) * (folds(vRest + dFdx(vRest)) - fold) * rx + sign(det) * (folds(vRest + dFdy(vRest)) - fold) * ry; normal = normalize(abs(det) * normal + .012 * grad); }`);
  };
  m.customProgramCacheKey = () => lit ? close ? 'soldier close' : 'soldier' : 'soldier shadow'; return keep(m);
}
const plastic = [true, false].map(close => jointed(new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .42, clearcoat: .25, clearcoatRoughness: .4 }), true, close)), shadow = jointed(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), false);
const unseen = new THREE.MeshBasicMaterial(); // of shapes that only throw a shadow
const tints = TEAMS.map(t => new THREE.Color(t.plastic));

// ---------------------------------------------------------------- soldiers
const ROLE = { rifle: 'rifleman', mg: 'rifleman', smg: 'medic', sniper: 'engineer', bazooka: 'engineer', tool: 'engineer' };
/**
 * Where a soldier is and what it holds. Nothing in here is drawn by itself: Troops puts all soldiers on screen together.
 * root: position, and visible. hide: leave it out of the picture for now. tip, roll, lift: falling over, in radians and units. wide, tall: melting.
 * kind: weapon in hand, 'rifle' | 'smg' | 'sniper' | 'bazooka' | 'tool' ('mg' still works); role: 'rifleman' | 'medic' | 'engineer', by the weapon until setRole() says so.
 * Optional, for whoever moves it: m.fire() at a shot, m.aim = true | false to raise or lower the weapon, m.work = true while repairing (else seen from s.fixing or s.fixT).
 */
export function makeSoldier(team, kind, role) {
  const m = { root: new THREE.Group(), hide: false, tip: 0, roll: 0, lift: 0, wide: 1, tall: 1, team, kind, role: role ?? ROLE[kind] ?? 'rifleman', shots: 0, setKind(k) { m.kind = k; if (!m.given) m.role = ROLE[k] ?? 'rifleman'; }, setRole(r) { m.given = true; m.role = r; }, fire() { m.shots++; } }; m.given = !!role; return m;
}

const KICK = { rifle: .028, mg: .022, smg: .018, sniper: .085, bazooka: .07, tool: 0 }, lerp = (a, b, k) => a + (b - a) * k, angle = a => { a %= 2 * PI; return a > PI ? a - 2 * PI : a < -PI ? a + 2 * PI : a; };
const THIGH = HIP[1] - KNEE[1], SHIN = KNEE[1] - .03, reach = (h, k) => THIGH * Math.cos(h) + SHIN * Math.cos(h + k);
/** Work out a soldier's pose from what it is doing; fills p with the 16 numbers of the shader and returns how far the body sinks. */
function pose(s, m, now, p) {
  const a = m.now ??= { t: now - 1, x: s.pos.x, z: s.pos.z, walk: (s.i ?? 0) * 1.7, run: 0, turn: 0, aim: 1, kick: 0, shotT: 0, left: 0, shots: 0, fixT: s.fixT, last: -9, swing: 0, fall: 0, seed: ((s.i ?? 0) * .618 + m.team * .37) % 1 };
  const gap = now - a.t, dt = clamp(gap, .0001, .1), dx = s.pos.x - a.x, dz = s.pos.z - a.z, far = Math.hypot(dx, dz), near = k => 1 - Math.exp(-dt * k); a.t = now; a.x = s.pos.x; a.z = s.pos.z;
  const air = s.grounded === false, alive = s.alive !== false, still = gap > .25 || far > 2, v = still ? s.speed ?? 0 : far / dt; let dir = far > .004 && !still ? angle(Math.atan2(dx, dz) - s.yaw) : 0, back = Math.abs(dir) > 1.85; if (back) dir = angle(dir + PI); dir = clamp(dir, -1, 1);
  a.run = lerp(a.run, alive && !air ? Math.min(1.25, v / 6) : 0, near(10)); a.turn = lerp(a.turn, a.run > .1 ? dir : 0, near(9)); if (!still) a.walk += Math.min(far, 1) * 2.1 * (back ? -1 : 1);
  // A shot: told by fire(), seen in the time to the next one, or in the magazine.
  const left = s.ammo?.[s.weapon]?.[0] ?? 0, told = m.shots !== a.shots; if (told || alive && !m.shots && (s.isPlayer ? left < a.left && s.weapon === a.weapon : (s.shotT ?? 0) > a.shotT + .03 && s.target)) { a.kick = 1; a.last = now; } a.left = left; a.weapon = s.weapon; a.shotT = s.shotT ?? 0; a.shots = m.shots;
  a.kick *= Math.exp(-dt * (KICK[m.kind] > .05 ? 9 : 20)); const ready = m.aim ?? (now - a.last < 1.8 || (s.isPlayer ? v < 7.4 : !!s.target)); a.aim = lerp(a.aim, ready && alive ? 1 : 0, near(ready ? 16 : 6));
  const g = Math.min(1, a.run), w = a.walk, sin = Math.sin(w), cos = Math.cos(w), low = 1 - a.aim, tool = m.kind === 'tool', tube = m.kind === 'bazooka', breath = Math.sin(now * 1.9 + a.seed * 6.3) * (1 - g);
  // Legs: each swings forward with its knee bent and comes back straight; standing, the left foot is in front.
  const wide = 1 - g, rest = (.1 + .1 * a.aim) * wide; let h0 = sin * .72 * g + .22 * wide - .08 * g, h1 = -sin * .72 * g - .3 * wide - .08 * g, k0 = (.18 + .95 * Math.max(0, -cos) ** 1.3) * g + rest * 1.3, k1 = (.18 + .95 * Math.max(0, cos) ** 1.3) * g + rest * 1.9 + .06 * wide;
  let f0 = -(h0 + k0) * .86 + .25 * Math.max(0, sin) * g, f1 = -(h1 + k1) * .86 + .25 * Math.max(0, -sin) * g, lean = .03 + .22 * g * (back ? -.3 : 1) + .05 * a.aim * wide, twist = sin * -.1 * g, pitch = -(s.pitch ?? 0) * .85, nod = -lean * .8 - pitch * .25, look = -twist, drop = 0, swing = 0, raise = 0, across = 0;
  if (air && alive) { const c = s.chute ? 1 : 0; a.fall = lerp(a.fall, 1, near(9)); const k = a.fall; h0 = lerp(h0, c ? -.25 : .35, k); h1 = lerp(h1, c ? -.4 : -.75, k); k0 = lerp(k0, c ? .5 : .75, k); k1 = lerp(k1, c ? .7 : .9, k); f0 = lerp(f0, .45, k); f1 = lerp(f1, .35, k); } else a.fall = lerp(a.fall, 0, near(14));
  const work = m.work ?? (s.fixing || s.fixT !== a.fixT); a.fixT = s.fixT;
  // Arms: lowered across the body on the way, up at the shoulder to shoot, off to the belt for a new magazine.
  if (tool) { a.busy = lerp(a.busy ?? 0, work ? 1 : 0, near(7)); a.swing += dt * 11; raise = a.busy > .05 ? lerp(.25 * low, -.25 + .42 * Math.sin(a.swing), a.busy) : .25 * low + sin * .32 * g; across = .1; swing = -sin * .4 * g; } else { raise = low * (tube ? .22 : .62) + breath * .012 + Math.abs(cos) * .05 * g; across = low * (tube ? .12 : .5) + sin * .06 * g; twist -= .12 * a.aim * (tube ? 0 : 1) * wide; look += .12 * a.aim * (tube ? 0 : 1) * wide; if (!tube) nod += .1 * a.aim; }
  const hands = Math.max(s.reloadT ?? 0, s.healT ?? 0); if (hands > 0 && alive && !tool) { const k = Math.min(1, hands * 4), c = Math.sin(now * 7); raise += .28 * k; swing += (.5 + .25 * c) * k; nod += .16 * k; }
  raise -= a.kick * (KICK[m.kind] > .05 ? .16 : .035); const kick = a.kick * KICK[m.kind]; lean -= a.kick * KICK[m.kind] * .8; nod += breath * .015;
  const down = alive ? clamp((s.downT ?? 0) * 3) : Math.min(1, (s.deadT ?? 1) / .4);
  if (down > 0) { const r = a.seed, l = (x, y) => lerp(x, y, down); const face = s.fallDir > 0 && !alive, u = face ? .05 : -.2 - r * .6, o = face ? .12 : -.5 + r * .45; h0 = l(h0, u); h1 = l(h1, o); k0 = l(k0, face ? .2 + r : -u * .85); k1 = l(k1, face ? 1 - r * .8 : -o * .85); f0 = l(f0, .4); f1 = l(f1, .5); raise = l(raise, face ? -1.5 : -.8 - r * .5); across = l(across, r - .6); swing = l(swing, tool ? -1.4 : -.25); nod = l(nod, -.35); look = l(look, r * 1.4 - .7); twist = l(twist, r * .5 - .25); lean = l(lean, -.1); pitch = l(pitch, 0); }
  else if (!air) drop = reach(0, 0) - Math.max(reach(h0, k0), reach(h1, k1)) - (g > .5 ? .03 * (g - .5) * Math.abs(sin) : 0);
  p[0] = h0; p[1] = h1; p[2] = k0; p[3] = k1; p[4] = lean + pitch; p[5] = twist; p[6] = raise; p[7] = across; p[8] = nod; p[9] = look; p[10] = kick; p[11] = swing; p[12] = f0; p[13] = f1; p[14] = a.turn; p[15] = alive ? 0 : clamp(((s.deadT ?? 0) - 2.4) / 2); return drop;
}

// Distances up to which a shape is used, for a picture 70 degrees high. A soldier is about 80 pixels tall at the first and 25 at the second.
const FAR = [18, 58], LEVELS = 3, geos = {}, STOCK = ['rifleman rifle', 'medic smg', 'engineer sniper', 'engineer bazooka', 'engineer tool'], frustum = new THREE.Frustum(), vp = new THREE.Matrix4(), world = new THREE.Matrix4(), lean = new THREE.Matrix4(), turn = new THREE.Euler(), ball = new THREE.Sphere(new THREE.Vector3(), 2.2), now16 = new Float32Array(16);
function shape(key, level) { const k = key + level; if (!geos[k]) { const [role, kind] = key.split(' '); geos[k] = keep(cast(role, GUNS[kind] ? kind : 'rifle', level)); } return geos[k]; }

/** All soldiers of a battle: one draw call per class with its weapon and level of detail. */
export class Troops {
  constructor(parent, room) { Object.assign(this, { parent, room, sets: new Map(), shades: [], near: 1, warm: makeMedkit(0) }); for (const k of STOCK) this.set(k); this.warm.scale.setScalar(0); this.warm.children[0].frustumCulled = false; parent.add(this.warm); }
  /** Meshes of a class and weapon; the usual ones are there from the start. */
  set(key) {
    let l = this.sets.get(key); if (l) return l; const n = this.room; this.sets.set(key, l = Array.from({ length: LEVELS }, (_, level) => {
      const g = new THREE.BufferGeometry(), from = shape(key, level), b = new THREE.InstancedInterleavedBuffer(new Float32Array(n * 16), 16).setUsage(THREE.DynamicDrawUsage); for (const k in from.attributes) g.setAttribute(k, from.attributes[k]); g.setIndex(from.index); ['poseA', 'poseB', 'poseC', 'poseD'].forEach((k, i) => g.setAttribute(k, new THREE.InterleavedBufferAttribute(b, 4, i * 4)));
      const m = new THREE.InstancedMesh(g, plastic[level ? 1 : 0], n); m.customDepthMaterial = shadow; m.setColorAt(0, tints[0]); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.instanceColor.setUsage(THREE.DynamicDrawUsage); m.userData.pose = b; m.frustumCulled = false; m.receiveShadow = true; m.count = 0; m.visible = false;
      // Its shadow is thrown by the next coarser shape, at the same places. shadows.js shows these only while it draws the map.
      const t = new THREE.BufferGeometry(), less = shape(key, Math.min(LEVELS - 1, level + 1)); for (const k in less.attributes) t.setAttribute(k, less.attributes[k]); t.setIndex(less.index); for (const k of ['poseA', 'poseB', 'poseC', 'poseD']) t.setAttribute(k, g.attributes[k]);
      const d = m.userData.shade = new THREE.InstancedMesh(t, unseen, n); d.instanceMatrix = m.instanceMatrix; d.customDepthMaterial = shadow; d.frustumCulled = false; d.castShadow = true; d.visible = false; d.count = 0; this.shades.push(d);
      this.parent.add(m, d); return m;
    })); return l;
  }
  /** Fill in everyone this camera can see, or whose shadow it can. shows(x, z): whether a place is in a room in sight. */
  draw(soldiers, camera, shows) {
    for (const l of this.sets.values()) for (const m of l) m.count = 0; camera.updateMatrixWorld(); frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); const zoom = Math.tan(camera.fov * PI / 360) / .7, now = performance.now() / 1000;
    for (const s of soldiers) {
      const m = s.m, p = m.root.position; if (!m.root.visible || m.hide || shows && !shows(s.pos.x, s.pos.z)) continue; ball.center.set(p.x, p.y + 1, p.z); ball.radius = s.grounded || !s.alive ? 2.6 : 30; if (!frustum.intersectsSphere(ball)) continue; // in the air the shadow falls far away
      const d = ball.center.distanceTo(camera.position) * zoom / this.near, q = this.set(m.role + ' ' + m.kind)[d < FAR[0] ? 0 : d < FAR[1] ? 1 : 2]; if (q.count >= this.room) continue;
      const drop = pose(s, m, now, now16); const sn = Math.sin(s.yaw), cs = Math.cos(s.yaw), e = world.elements, { wide, tall } = m; e[0] = cs * wide; e[1] = 0; e[2] = -sn * wide; e[3] = 0; e[4] = 0; e[5] = tall; e[6] = 0; e[7] = 0; e[8] = sn * wide; e[9] = 0; e[10] = cs * wide; e[11] = 0; e[12] = p.x; e[13] = p.y; e[14] = p.z; e[15] = 1;
      if (m.tip || m.roll) { lean.makeRotationFromEuler(turn.set(m.tip, 0, m.roll)); lean.elements[13] = m.lift; world.multiply(lean); } const off = drop; e[12] -= e[4] * off; e[13] -= e[5] * off; e[14] -= e[6] * off;
      q.setMatrixAt(q.count, world); q.setColorAt(q.count, tints[m.team]); q.userData.pose.array.set(now16, q.count++ * 16);
    }
    // The first picture, still behind the menu, holds one of everything at size nothing, so that nothing has to be made or sent to the graphics card in the middle of a battle.
    if (this.warm) { for (const l of this.sets.values()) for (const m of l) if (!m.count) { m.setMatrixAt(0, world.makeScale(0, 0, 0)); m.count = 1; } if (this.seen) { this.parent.remove(this.warm); this.warm = null; } this.seen = true; }
    for (const l of this.sets.values()) for (const m of l) { m.visible = m.count > 0; m.userData.shade.count = m.count; if (!m.count) continue; for (const [a, n] of [[m.instanceMatrix, 16], [m.instanceColor, 3], [m.userData.pose, 16]]) { a.clearUpdateRanges(); a.addUpdateRange(0, m.count * n); a.needsUpdate = true; } }
  }
}

// ---------------------------------------------------------------- the medic's kit
const kits = {}, kitPlastic = keep(new THREE.MeshPhysicalMaterial({ color: 0xffffff, vertexColors: true, roughness: .36, clearcoat: .3, clearcoatRoughness: .35 }));
const tinted = (M, team) => { const b = new THREE.BufferGeometry(), n = M.count, C = new Float32Array(n * 3), t = tints[team] ?? tints[0], c = new THREE.Color(), deep = new THREE.Color(), white = new THREE.Color().setRGB(.86, .85, .8); for (let k = 0; k < n; k++) { const j = k * 4, grey = t.r * .3 + t.g * .6 + t.b * .1; deep.copy(t).multiplyScalar(.1).addScalar(grey * .05 + .006); c.copy(t).lerp(deep, M.c[j + 2]).lerp(white, M.c[j + 1]).multiplyScalar(M.c[j]); C.set([c.r, c.g, c.b], k * 3); }
  b.setAttribute('position', new THREE.Float32BufferAttribute(M.p, 3)); b.setAttribute('normal', new THREE.Float32BufferAttribute(M.n, 3)); b.setAttribute('color', new THREE.BufferAttribute(C, 3)); b.setIndex(M.i); return keep(b); };
const stand = g => { const o = new THREE.Group(), m = new THREE.Mesh(g, kitPlastic); m.castShadow = m.receiveShadow = true; o.add(m); return o; };
/** The rifleman's ammo box: an open steel case with rows of cartridges, three of them drawn on its front. */
export function makeAmmoBox(team) {
  return stand(kits['ammo' + team] ??= (() => {
    const M = new Mould(0), white = [1.1, .85, 0, .15]; M.rig = BACK;
    M.paint(LEATHER, () => { M.box(0, .18, 0, .84, .34, .44, .02); M.box(0, .03, 0, .88, .04, .48, .01); M.set([0, .35, -.22], [-.5, 0, 0], () => { M.box(0, .2, -.02, .86, .42, .05, .015); }); for (const s of [-1, 1]) { M.box(s * .44, .22, 0, .03, .05, .2, .008); M.box(s * .3, .18, .224, .05, .3, .02, .006); } });
    M.paint(STEEL, () => { M.box(0, .345, 0, .76, .012, .36, .004); M.box(0, .3, .232, .12, .09, .02, .006); });
    M.paint(white, () => { for (let i = 0; i < 9; i++) for (const z of [-.1, .0, .1]) { const x = -.32 + i * .08; M.turn([x, .34, z], [x, .48, z], [[0, .028], [.55, .028], [.7, .017], [1, .003]], 8); } for (const x of [-.13, 0, .13]) M.turn([x, .06, .222], [x, .24, .222], [[0, .03], [.6, .03], [.8, .018], [1, .004]], 8); });
    M.bake([[0, .36, 0, .2]]); return tinted(M, team);
  })());
}
/** An open first aid case, .8 wide, standing on y = 0 with its front towards +z. */
export function makeMedkit(team) {
  return stand(kits[team] ??= (() => {
    const M = new Mould(0); M.rig = BACK; M.paint(CLOTH, () => { M.box(0, .15, 0, .78, .26, .46, .035); M.box(0, .285, 0, .81, .035, .49, .012); M.set([0, .3, -.22], [-.32, 0, 0], () => { M.box(0, .23, -.05, .78, .46, .1, .035); M.box(0, .23, .004, .81, .49, .024, .01); }); });
    M.cross(0, .125, .234, .072, .016); M.set([0, .3, -.22], [-.32, 0, 0], () => M.cross(0, .24, .02, .15, .02));
    M.paint(LEATHER, () => { for (const s of [-1, 1]) { M.box(s * .28, .285, .25, .08, .09, .025, .008); M.box(s * .3, .012, .0, .09, .03, .4, .008); } M.tube([[-.1, .285, .245, .014], [-.095, .275, .3, .015], [.095, .275, .3, .015], [.1, .285, .245, .014]], 8, 12); });
    M.paint([1.1, .85, 0, .15], () => { for (const [x, z] of [[-.26, .08], [-.14, .1], [-.2, -.06]]) M.turn([x, .27, z], [x, .36, z], [[0, .055], [.1, .06], [.9, .06], [1, .055], [1, .022]], 14); M.box(.06, .32, .09, .16, .08, .12, .012); M.turn([.02, .33, -.08], [.2, .33, -.08], [[0, .05], [1, .05]], 14); });
    M.paint([1.15, 0, .1, -.2], () => { for (const x of [.24, .32]) { M.turn([x, .27, .08], [x, .42, .08], [[0, .034], [.65, .034], [.78, .018], [1, .018]], 12); } }); M.paint(STEEL, () => { M.box(.28, .31, -.08, .12, .03, .12, .006); });
    M.bake([[0, .32, -.02, .12], [-.2, .3, 0, .1], [.2, .3, 0, .1]]);
    return tinted(M, team);
  })());
}
