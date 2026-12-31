// Finishes and small shapes for the orange room. Metres.
import * as THREE from 'three';
import { S, DECO } from '../../kit.js';

/** Every finish of the room, made once per level so that things share draw calls. */
export function finishes(kit) {
  const wood = kit.tiled(.9, .45, .55, kit.canvas(512, 256, (g, w, h) => {
    g.fillStyle = '#c4a884'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) { g.fillStyle = kit.rnd() < .5 ? 'rgba(110,72,34,.10)' : 'rgba(255,226,178,.10)'; g.fillRect(kit.rnd() * w - 60, kit.rnd() * h, 80 + kit.rnd() * 300, 1 + kit.rnd() * 2); }
  }, true));
  const leaves = kit.tiled(.9, .9, .95, kit.canvas(512, 512, (g, w) => {
    g.fillStyle = '#bdb1ab'; g.fillRect(0, 0, w, w); kit.speckle(g, w, w, 5000, .035);
    const tones = ['#3b383e', '#3b383e', '#5f6a55', '#3b383e', '#a8954a'];
    for (let i = 0; i < 26; i++) { // sprigs, copied over the edges so that the print repeats without a seam
      const x = (i % 5 + .2 + kit.rnd() * .6) * w / 5, y = (Math.floor(i / 5) + .2 + kit.rnd() * .6) * w / 5.2, a = kit.rnd() * 6.28, n = 3 + Math.floor(kit.rnd() * 3), size = 9 + kit.rnd() * 7, tone = tones[i % 5];
      for (const ox of [-w, 0, w]) for (const oy of [-w, 0, w]) { g.save(); g.translate(x + ox, y + oy); g.rotate(a); g.strokeStyle = g.fillStyle = tone; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, 0); g.lineTo(n * size, 0); g.stroke(); for (let k = 0; k < n; k++) for (const s of [-1, 1]) { g.beginPath(); g.ellipse((k + .8) * size, s * size * .5, size * .55, size * .3, s * .7, 0, 6.29); g.fill(); } g.restore(); }
    }
  }, true));
  const p = (c, o) => kit.paint(c, o), soft = { rough: .9 }, dull = { rough: .5 }, metal = { rough: .35, metal: .8 };
  return {
    wood, leaves, soft: c => p(c, soft), dull: c => p(c, dull), glow: c => p(c, { glow: true }), white: p(0xeceae5, dull), cream: p(0xd8d4cc, dull), black: p(0x17181a, dull), dark: p(0x2a2b2e, dull), rubber: p(0x1d1e20, soft),
    steel: p(0x9b9da0, metal), brown: p(0x3f2c22, dull), clear: p(0xaab0b5, { rough: .3, opacity: .3 }), gloss: p(0x101113, { rough: .2 }),
  };
}

/** Pillow, duvet or seat: flat in the middle, falling off to the seam. p: the higher, the squarer. x, z: centre; y: underside. */
export function cushion(kit, x, y, z, w, h, l, mat, { p = 4, n = 16, low = .35 } = {}, o) {
  const pos = [], ix = [], m = n + 1, at = i => Math.sin((i / n * 2 - 1) * Math.PI / 2);
  for (const side of [1, -1]) for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) { const u = at(i), v = at(j), f = Math.sqrt(Math.max(0, (1 - Math.abs(u) ** p) * (1 - Math.abs(v) ** p))); pos.push((x + u * w / 2) * S, (y + h * low + (side > 0 ? h * (1 - low) : -h * low) * f) * S, (z + v * l / 2) * S); }
  for (let k = 0; k < 2; k++) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const a = k * m * m + i * m + j, b = a + 1, c = a + m, d = c + 1; if (k) ix.push(a, c, b, b, c, d); else ix.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); kit.add(g, mat, o);
}
/** Ball with few faces: small things do not need more. */
export function orb(kit, x, y, z, rx, ry, rz, mat, o, seg = 14) { const g = new THREE.SphereGeometry(1, seg, Math.ceil(seg * .65)); g.scale(rx * S, ry * S, rz * S); g.translate(x * S, y * S, z * S); kit.add(g, mat, o); }
/** Box or bundle with softened edges, few faces. x, z: centre; y: underside. */
export const crate = (kit, x, y, z, w, h, l, mat, r = 0, rad = .004, o, seg = 1) => kit.block(x, y, z, w, h, l, mat, r, rad, o, seg);
/** Tube through a list of points. */
export function tube(kit, pts, r, mat, o, seg = 10) { for (let i = 1; i < pts.length; i++) { kit.cyl(pts[i - 1], pts[i], r, mat, o, seg); if (i > 1) orb(kit, ...pts[i - 1], r, r, r, mat, DECO, 8); } }
/** Flat outline [[x, z], ...] with a thickness. */
export function plate(kit, outline, y0, y1, mat, o) {
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(outline.map(([x, z]) => new THREE.Vector2(x * S, -z * S))), { depth: (y1 - y0) * S, bevelEnabled: false }); g.rotateX(-Math.PI / 2); g.translate(0, y0 * S, 0); kit.add(g, mat, o);
}
/** Upright picture, centre x, y, z, turned about y. Its front looks along +z at ry = 0. */
export function panel(kit, x, y, z, w, h, ry, mat) { const g = new THREE.PlaneGeometry(w * S, h * S); g.rotateY(ry); g.translate(x * S, y * S, z * S); kit.add(g, mat, DECO); }
