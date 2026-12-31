// Light that the attic's walls and floor receive, worked out once while the room is built:
// daylight through the two panes, and the glow of the red light strips. Metres throughout.
import * as THREE from 'three';
import { S, DECO } from '../../kit.js';

const RED = [1, .012, .025], SKY = [1, 1.02, 1.03], LAND = [.29, .285, .25], AMBIENT = [.77, .775, .765];
const WASH = .0026, PITCH = .066; // between two lights of a strip

export class RoomLight {
  /** panes: [{ x, y: [lo, hi], z: [lo, hi] }] facing -x. walls: boxes [x0, y0, z0, x1, y1, z1] that stop daylight. */
  constructor(panes, walls) {
    this.day = this.fill = 1; this.lamps = []; // evening: turn the daylight and the general light down and hang lamps [{ x, y, z, color, power }]
    this.dots = []; this.runs = []; this.boxes = walls.map(b => [...b]); this.samples = [];
    for (const { x, y, z } of panes) {
      const n = Math.round((y[1] - y[0]) / .2), m = Math.max(2, Math.round((z[1] - z[0]) / .2)), area = (y[1] - y[0]) * (z[1] - z[0]) / n / m;
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) this.samples.push([x, y[0] + (i + .5) / n * (y[1] - y[0]), z[0] + (j + .5) / m * (z[1] - z[0]), area]);
    }
  }
  /** A red light strip along the points. It is drawn, and it colours the walls and floor around it. band: false leaves out the white carrier. */
  led(points, { power = 1, band = true } = {}) {
    this.runs.push({ points, band }); let carry = PITCH / 2;
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      for (; carry < l; carry += PITCH) this.dots.push([...a.map((v, k) => v + (b[k] - v) * carry / l), power]); carry -= l;
    }
  }
  /** Something big that keeps daylight off the floor and walls behind it. */
  shade(x0, y0, z0, x1, y1, z1) { this.boxes.push([x0, y0, z0, x1, y1, z1]); }

  clear(p, q) {
    for (const b of this.boxes) {
      let lo = .02, hi = .98;
      for (let k = 0; k < 3 && lo < hi; k++) {
        const d = q[k] - p[k]; if (Math.abs(d) < 1e-6) { if (p[k] <= b[k] || p[k] >= b[k + 3]) lo = 2; continue; }
        const s = (b[k] - p[k]) / d, t = (b[k + 3] - p[k]) / d; lo = Math.max(lo, Math.min(s, t)); hi = Math.min(hi, Math.max(s, t));
      }
      if (lo < hi) return false;
    }
    return true;
  }
  /** Light arriving at point p of a surface facing n. */
  at(p, n, daylight, ambient, soft, out, red = 1) {
    const near = Math.exp(-Math.hypot(p[0] - 1.8, (p[2] + .8) * .8) / 2.2), fill = this.fill * ambient * (.62 + .75 * near) * (.86 + .14 * n[1]);
    let r = AMBIENT[0] * fill, g = AMBIENT[1] * fill, b = AMBIENT[2] * fill;
    daylight *= this.day;
    for (const l of this.lamps) { const dx = l.x - p[0], dy = l.y - p[1], dz = l.z - p[2], d2 = dx * dx + dy * dy + dz * dz, e = (l.power ?? 1) * ambient * (.25 + .75 * Math.max(0, (dx * n[0] + dy * n[1] + dz * n[2]) / Math.sqrt(d2 + .01))) / (1 + d2 / 4), c = l.rgb ||= new THREE.Color(l.color ?? 0xfff0dc); r += c.r * e; g += c.g * e; b += c.b * e; }
    if (daylight) for (const s of this.samples) {
      const dx = s[0] - p[0], dy = s[1] - p[1], dz = s[2] - p[2], d2 = dx * dx + dy * dy + dz * dz + soft, d = Math.sqrt(d2), c = (dx * n[0] + dy * n[1] + dz * n[2]) / d;
      if (c <= 0 || dx <= 0 || !this.clear(p, s)) continue;
      const e = daylight * s[3] * c * (dx / d) / d2, up = Math.min(1, Math.max(0, .5 + dy / d * 6));
      r += e * (LAND[0] + (SKY[0] - LAND[0]) * up); g += e * (LAND[1] + (SKY[1] - LAND[1]) * up); b += e * (LAND[2] + (SKY[2] - LAND[2]) * up);
    }
    // Red: a bright edge close to a strip, and a wash over everything around it, strongest in the narrow niche.
    if (red) for (let i = 0; i < this.dots.length; i++) {
      const s = this.dots[i], dx = s[0] - p[0], dy = s[1] - p[1], dz = s[2] - p[2], d2 = dx * dx + dy * dy + dz * dz; let e = 0;
      if (i % 4 === 0 && d2 < 6) { const q = d2 + .16; e = WASH * 4 * red * ambient * s[3] / (q * Math.sqrt(q)) * (1 - d2 / 6); }
      if (d2 < .8) { const h = dx * n[0] + dy * n[1] + dz * n[2], q = d2 + .004; if (h > -.03) e += .003 * s[3] ** 2 * (h + .04) / (q * Math.sqrt(q)) * (1 - d2 / .8); } // the strip sits on this wall, or in front of it
      r += e * RED[0]; g += e * RED[1]; b += e * RED[2];
    }
    out[0] = r; out[1] = g; out[2] = b;
  }
  /** Light map for the parallelogram o + s*u + t*v, s and t from 0 to 1. corners(p) darkens where walls meet. */
  bake(o, u, v, n, { daylight = 10.5, ambient = 1, soft = .01, texel = .035, corners, red = 1 }) {
    const len = a => Math.hypot(...a), w = Math.min(160, Math.max(4, Math.round(len(u) / texel))), h = Math.min(160, Math.max(4, Math.round(len(v) / texel)));
    const raw = new Float32Array(w * h * 3), data = new Uint16Array(w * h * 4), e = [0, 0, 0], half = THREE.DataUtils.toHalfFloat;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const s = (i + .5) / w, t = (j + .5) / h, p = [0, 1, 2].map(k => o[k] + u[k] * s + v[k] * t + n[k] * .004); this.at(p, n, daylight, ambient, soft, e, red);
      const k = (j * w + i) * 3, c = corners ? corners(p, n) : 1; for (let q = 0; q < 3; q++) raw[k + q] = e[q] * c;
    }
    // Smooth away the steps left by counting daylight in patches.
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) for (let q = 0, k = (j * w + i) * 4; q < 4; q++) {
      let sum = 0, n = 0; if (q < 3) for (let b = Math.max(0, j - 1); b <= Math.min(h - 1, j + 1); b++) for (let a = Math.max(0, i - 1); a <= Math.min(w - 1, i + 1); a++) { sum += raw[(b * w + a) * 3 + q]; n++; }
      data[k + q] = half(q < 3 ? Math.min(40, sum / n) : 1);
    }
    const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.HalfFloatType); tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.channel = 1; tex.needsUpdate = true; return tex;
  }

  /** Draw the strips. */
  draw(kit, scene) {
    if (!this.dots.length) return;
    const carrier = kit.std(0xc99a94, .6);
    for (const { points, band } of this.runs) if (band) for (let i = 1; i < points.length; i++) kit.cyl(points[i - 1], points[i], .0022, carrier, { ...DECO, cast: false }, 6);
    const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(.0078 * S, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffc9c0, toneMapped: false }), this.dots.length), m = new THREE.Matrix4(), at = [];
    this.dots.forEach((d, i) => { bulbs.setMatrixAt(i, m.makeTranslation(d[0] * S, d[1] * S, d[2] * S)); at.push(d[0] * S, d[1] * S, d[2] * S); });
    const halo = new THREE.BufferGeometry(); halo.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    const soft = kit.canvas(64, 64, (g, w) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,60,70,1)'); r.addColorStop(.18, 'rgba(255,22,42,.8)'); r.addColorStop(.5, 'rgba(255,8,32,.22)'); r.addColorStop(1, 'rgba(255,0,20,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); });
    const haze = new THREE.PointsMaterial({ map: soft, size: .088 * S, transparent: true, toneMapped: false, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    // Test depth 4 cm nearer to the eye, or the wall behind a strip would cut its halo in half.
    haze.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>\n\tvec4 near4 = projectionMatrix * (mvPosition + vec4(0., 0., ${(.04 * S).toFixed(2)}, 0.)); gl_Position.z = near4.z / near4.w * gl_Position.w;`); };
    const glow = new THREE.Points(halo, haze);
    bulbs.frustumCulled = glow.frustumCulled = false; scene.add(bulbs, glow);
  }
}
