// The upstairs bathroom: corner bath under a three-cornered window, shower, bidet, toilet and vanity. Everything is drawn in code.
import * as THREE from 'three';
import { S, DECO, SHELL } from '../../kit.js';
import { TOP, roof, oak as doorOak, casing, dice, veins } from './common.js';

const X0 = -6.1, X1 = -4.01, Z0 = -.95, Z1 = 2.25, LIGHT = [-4.93, -.02], SOLID = { as: 'ground' }, slope = roof(Z1, 1), CREASE = Z1 - (TOP - slope(0, Z1)) / (slope(0, Z1 - 1) - slope(0, Z1));
const WHITE = { rough: .16 }, CHROME = { rough: .22, metal: .55 }, SATIN = { rough: .45 };

export default {
  id: 'bath', name: 'Bathroom', bounds: [X0, Z0, X1, Z1], ceiling: TOP, ceilingAt: slope, ambient: .5, lamps: [{ x: LIGHT[0], y: 2.28, z: LIGHT[1], color: 0xfdf2e2, power: .74, reach: 2.4 }],
  build(kit) {
    const stone = [206, 199, 181], wood = [86, 68, 62], rnd = dice(61), sand = '150,132,104', milk = '252,249,240';
    /** Streaks along x on a patch of a canvas, over the edges of a repeating one as well. */
    const streaks = (g, x, y, w, h, n, a, dark = '92,70,48') => { for (let i = 0; i < n; i++) { const l = w * (.3 + kit.rnd() * .9), v = y + kit.rnd() * h, t = 1 + kit.rnd() ** 2 * h * .035; g.fillStyle = `rgba(${kit.rnd() < .5 ? dark : '255,250,236'},${a * (.3 + kit.rnd() * .7)})`; g.beginPath(); g.ellipse(x + kit.rnd() * w, v, l / 2, t, (kit.rnd() - .5) * .05, 0, 7); g.fill(); } };
    // One picture of the whole wall, floor to ceiling: beige tiles, two dark bands, white above. Rows: from, to, dark?
    const PX = 620, rows = [[0, .35], [.35, .57, 1], [.57, .885], [.885, 1.2], [1.2, 1.5, 1], [1.5, 1.825], [1.825, 2.15]];
    const wall = kit.tiled(2.4, TOP, .3, kit.canvas(2.4 * PX, Math.round(TOP * PX), (g, w, h) => {
      g.fillStyle = '#e6e5e8'; g.fillRect(0, 0, w, h);
      rows.forEach(([a, b, dark], r) => { for (let i = 0; i < 4; i++) {
        const c = dark ? wood : stone, k = 1 + (kit.rnd() - .5) * .07, x = i * w / 4, y = h - b * PX, H = (b - a) * PX; g.save(); g.beginPath(); g.rect(x, y, w / 4, H); g.clip();
        g.fillStyle = `rgb(${c.map(v => v * k | 0)})`; g.fillRect(x, y, w / 4, H); if (dark) { veins(g, rnd, w / 4, H, 16, ['44,30,26', '132,108,98'], .12, 420, 50, false, x, y); veins(g, rnd, w / 4, H, 40, ['40,26,22', '140,116,104'], .13, 260, 4, false, x, y); } else { veins(g, rnd, w / 4, H, 26, [sand, milk], .11, 460, 60, false, x, y); veins(g, rnd, w / 4, H, 34, [sand, milk], .1, 300, 9, false, x, y); } g.restore();
        g.fillStyle = dark ? 'rgba(205,190,165,.55)' : 'rgba(240,232,214,.6)'; g.fillRect(x, y, 1.5, H); if (!dark && !rows[r + 1]?.[2]) { g.fillStyle = 'rgba(130,112,88,.35)'; g.fillRect(x, y, w / 4, 1); }
      } });
    }, true));
    const plain = kit.tiled(.6, .3, .35, kit.canvas(512, 256, (g, w, h) => { g.fillStyle = `rgb(${stone.map(v => v * .95 | 0)})`; g.fillRect(0, 0, w, h); veins(g, rnd, w, h, 26, [sand, milk], .12, 460, 40); veins(g, rnd, w, h, 34, [sand, milk], .1, 300, 7); g.fillStyle = 'rgba(120,100,76,.5)'; g.fillRect(0, 0, 1.5, h); g.fillRect(0, 0, w, 1.5); }, true));
    // Floor tiles of 45 cm on the diagonal; eight different ones make up the repeating square.
    const span = .45 * Math.SQRT2 * 2, floor = kit.tiled(span, span, .36, kit.canvas(1024, 1024, (g, w) => {
      const q = w / 4, side = q * Math.SQRT2, tiles = {}; for (let i = -4; i <= 8; i++) for (let j = -6; j <= 6; j++) {
        const cx = (i + j) * q, cy = (i - j) * q; if (cx < -q || cy < -q || cx > w + q || cy > w + q) continue; const key = [((i + j) % 4 + 4) % 4, ((i - j) % 4 + 4) % 4].join();
        tiles[key] ||= kit.canvas(362, 362, (t, n) => { const k = 1 + (kit.rnd() - .5) * .07; t.fillStyle = `rgb(${[166, 160, 149].map(v => v * k | 0)})`; t.fillRect(0, 0, n, n); veins(t, rnd, n, n, 22, ['122,108,92', '226,220,208'], .1, 420, 46); veins(t, rnd, n, n, 30, ['122,108,92', '226,220,208'], .08, 300, 7); });
        g.save(); g.translate(cx, cy); g.rotate(Math.PI / 4); g.drawImage(tiles[key].image, -side / 2, -side / 2, side + .5, side + .5); g.strokeStyle = '#5b5046'; g.lineWidth = 4; g.strokeRect(-side / 2, -side / 2, side, side); g.restore();
      } Object.values(tiles).forEach(t => t.dispose());
    }, true));
    const oak = kit.tiled(.4, .8, .55, kit.canvas(512, 512, (g, w) => { g.fillStyle = '#9c8a70'; g.fillRect(0, 0, w, w); for (let i = 0; i < 260; i++) { const x = kit.rnd() * w, l = w * (.2 + kit.rnd() * .7), y = kit.rnd() * w; g.fillStyle = `rgba(${kit.rnd() < .55 ? '86,66,44' : '205,186,156'},${(.03 + kit.rnd() * .09)})`; for (const d of [0, -w]) g.fillRect(x, y + d, 1 + kit.rnd() * 5, l); } }, true));
    const white = kit.paint(0xf1f0ee, WHITE), chrome = kit.paint(0xc9ccd0, CHROME), black = kit.paint(0x17181a, SATIN), upper = kit.std(0xe6e5e8, .95, { emissive: 0xe6e5ea, emissiveIntensity: .2 }), carton = kit.cardboard(); carton.color.setRGB(.7, .95, 1.6); kit.seed = 1882169647;

    /** Skin over a row of outlines, from the innermost over the rim and down the outside. */
    const loft = (rings, mat, o = SOLID) => {
      const n = rings[0].length, pos = rings.flat(2).map(v => v * S), ix = []; for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = r * n, b = a + n; ix.push(a + i, a + j, b + j, a + i, b + j, b + i); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); kit.add(g, mat, o);
    };
    /** Half round in front, square at the back, as sanitary ware is. Front towards dir along x; back edge at x. */
    const bowl = (x, z, y, len, w, dir, back = .5) => Array.from({ length: 36 }, (_, i) => { const a = i / 18 * Math.PI, c = Math.cos(a), s = Math.sin(a), e = c * dir < 0 ? back : 1, u = Math.sign(c) * Math.abs(c) ** e, v = Math.sign(s) * Math.abs(s) ** (c * dir < 0 ? back : .85); return [x + dir * len / 2 + u * len / 2, y, z + v * w / 2]; });
    const tube = (pts, r, mat, seg = 32) => kit.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p).multiplyScalar(S))), seg, r * S, 8), mat, DECO);
    /** Rounded sheet on a wall along z, x from a to b. */
    const plate = (a, b, z, y, w, h, r, mat) => { const s = new THREE.Shape(), p = w / 2 - r, q = h / 2 - r; s.absarc(p, q, r, 0, Math.PI / 2); s.absarc(-p, q, r, Math.PI / 2, Math.PI); s.absarc(-p, -q, r, Math.PI, Math.PI * 1.5); s.absarc(p, -q, r, Math.PI * 1.5, Math.PI * 2); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: (b - a) * S, bevelEnabled: false, curveSegments: 10 }); g.scale(S, S, 1); g.rotateY(Math.PI / 2); g.translate(a * S, y * S, z * S); kit.add(g, mat, DECO); };

    // ---- walls, roof and the window that cuts through it
    kit.shell({ floor, wall }); casing(kit, 'x', -5.16, -4.44, Z0, 1); kit.ball(LIGHT[0], TOP, LIGHT[1], .18, .085, .18, kit.paint(0xfbf9f2, { glow: true }), SHELL);
    const gap = kit.paint(0x2b231d, SATIN), foam = kit.paint(0xb98a45, { rough: .95 }); for (const s of [-1, 1]) { const x = s < 0 ? -5.16 - .065 : -4.44 + .065, a = Math.min(x, x + s * .028); kit.box(a, 0, Z0, a + .028, 2.12, Z0 + .004, gap, DECO); for (let i = 0; i < 6; i++) kit.block(a + .014, .25 + i * .32 + kit.rnd() * .1, Z0 + .004, .022, .07, .012, foam, 0, .005, DECO, 1); } kit.box(-5.253, 2.09, Z0, -4.347, 2.12, Z0 + .004, gap, DECO);
    const W = [[-5.59, 1.15], [-4.58, 1.15], [-5.08, 1.92]], meets = y => Z1 - (y - slope(0, Z1)) / (slope(0, Z1 - 1) - slope(0, Z1)), mouth = [[-5.66, 1.13], [-4.5, 1.13], [-5.08, 2.1]], hole = mouth.map(([x, y]) => [x, meets(y)]);
    kit.quad([X0, TOP, Z0], [X1, TOP, Z0], [X1, TOP, CREASE], [X0, TOP, CREASE], upper, SHELL);
    { const v = p => p.map(([x, z]) => new THREE.Vector2(x, z)), out = [[X0, CREASE], [X1, CREASE], [X1, Z1], [X0, Z1]], all = [...out, ...hole], pos = []; for (const t of THREE.ShapeUtils.triangulateShape(v(out), [v(hole)])) { const [a, b, c] = t.map(i => all[i]), turn = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0; for (const [x, z] of turn ? [a, b, c] : [a, c, b]) pos.push(x * S, slope(x, z) * S, z * S); } kit.faces(pos, upper, SHELL); }
    for (const [x, d] of [[X0 + .002, 1], [X1 - .002, -1]]) for (const [a, b] of [[CREASE - .3, CREASE], [CREASE, CREASE + .3]]) { const q = [[x, 2, a], [x, 2, b], [x, slope(x, b), b], [x, slope(x, a), a]]; kit.quad(...d < 0 ? q : q.reverse(), wall, SHELL); } // where wall, ceiling and roof meet
    const reveal = kit.std(0xdcdadd, .95, { emissive: 0xdcdadd, emissiveIntensity: .12 }), sides = W.map(([x, y], i) => [[x, y, Z1 - .004], [mouth[i][0], mouth[i][1], hole[i][1]]]), join = (i, j, m) => kit.quad(sides[i][0], sides[i][1], sides[j][1], sides[j][0], m, SHELL); join(0, 2, reveal); join(2, 1, reveal); join(1, 0, plain);
    { // frame: the window's outline, and the same drawn in by the width of the frame
      const pvc = kit.paint(0xe8e8e8, SATIN), c = [-5.083, 1.40], In = (k, z) => W.map(([x, y]) => [c[0] + (x - c[0]) * k, c[1] + (y - c[1]) * k, z]), bar = (o, i, m) => { for (let k = 0; k < 3; k++) { const j = (k + 1) % 3; kit.quad(o[k], i[k], i[j], o[j], m, SHELL); } };
      const a = In(1, Z1 - .03), b = In(.8, Z1 - .03), d = In(.8, Z1 - .012), e = In(.72, Z1 - .012), f = In(.72, Z1 - .004); bar(a, b, pvc); bar(b, d, pvc); bar(d, e, pvc); bar(e, f, pvc); kit.faces([f[0], f[2], f[1]].flat().map(v => v * S), kit.paint(0x0d1016, { rough: .06 }), SHELL);
      kit.box(-5.53, 1.152, Z1 - .06, -5.48, 1.185, Z1 - .02, black, DECO);
    }

    // ---- bath: steep sides, but a slanting back under the window that a soldier can walk up
    {
      const curve = new THREE.CatmullRomCurve3([[-5.74, .72], [-5.5, 1.1], [-5.32, 1.6], [-5.22, Z1]].map(([x, z]) => new THREE.Vector3(x, 0, z))), line = (a, b, n) => Array.from({ length: n }, (_, i) => [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]);
      const edge = [...line([-5.22, Z1], [X0, Z1], 28), ...line([X0, Z1], [X0, .72], 48), ...line([X0, .72], [-5.74, .72], 12), ...curve.getSpacedPoints(56).slice(0, -1).map(p => [p.x, p.z])], n = edge.length;
      const soft = (r, k) => { for (; k--;) r = r.map((p, i) => { const a = r[(i + n - 1) % n], b = r[(i + 1) % n]; return [(a[0] + p[0] * 2 + b[0]) / 4, (a[1] + p[1] * 2 + b[1]) / 4]; }); return r; };
      const inset = d => edge.map((p, i) => { const a = edge[(i + n - 1) % n], b = edge[(i + 1) % n], N = (u, v) => { const x = v[1] - u[1], z = u[0] - v[0], l = Math.hypot(x, z); return [x / l, z / l]; }, m = N(a, p), q = N(p, b), k = d / (1 + m[0] * q[0] + m[1] * q[1]); return [p[0] - (m[0] + q[0]) * k, p[1] - (m[1] + q[1]) * k]; });
      const lip = soft(inset(.06), 5).map(([x, z]) => [x - .035 * Math.min(1, Math.max(0, (x + 5.8) * 4)), z > 1.5 ? 1.5 + (z - 1.5) * .9 : z]), zs = lip.map(p => p[1]), a = Math.min(...zs), b = Math.max(...zs), at = (r, y) => r.map(([x, z]) => [x, y, z]);
      const down = (t, y, k = 0) => lip.map(([x, z]) => { const u = (z - a) / (b - a), mid = -5.78 + u * .1; return [mid + (x - mid) * (1 - .2 * t - k), y, a + .06 * t + k * .2 + u * (b - a - .5 * t - k * .3)]; });
      const base = down(1, .2, .12); kit.cap(base, white, SOLID); loft([base, down(1, .212), down(.88, .25), down(.5, .4), down(.06, .534), at(lip, .55), at(soft(inset(.012), 2), .552), at(edge, .54), at(edge, .515)], white);
      const front = inset(.004); loft([at(front, .515), at(front, 0)], plain); kit.cyl([-5.8, .2, 1.0], [-5.8, .204, 1.0], .03, chrome, DECO); kit.cyl([X0 + .115, .43, 1.35], [X0 + .135, .43, 1.35], .03, chrome, DECO);
      kit.cyl([X0, .72, .9], [X0 + .05, .72, .9], .022, chrome, DECO); kit.cyl([X0, .72, 1.03], [X0 + .05, .72, 1.03], .022, chrome, DECO); kit.cyl([X0 + .06, .72, .87], [X0 + .06, .72, 1.06], .02, chrome, DECO); kit.cyl([X0 + .06, .72, .98], [X0 + .17, .69, .98], .012, chrome, DECO); kit.cyl([X0 + .06, .74, .96], [X0 + .1, .79, .96], .008, chrome, DECO);
      kit.cyl([X0 + .07, .76, .92], [X0 + .16, .83, .86], .012, chrome, DECO, 16, .026); tube([[X0 + .06, .7, .92], [X0 + .1, .5, .86], [X0 + .13, .42, .97], [X0 + .12, .6, 1.08], [X0 + .08, .75, .93]], .006, chrome, 48);
    }

    // ---- shower: tray with an edge one can climb from inside, glass, and a sliding door that stands half open
    {
      const cx = -5.7, cz = -.405, w = .8, l = 1.07, ring = (d, y, r) => kit.ring(cx, cz, y, w - d, l - d, r), floorRing = ring(.22, .118, .06); kit.cap(floorRing, white, SOLID); loft([floorRing, ring(.07, .156, .05), ring(.03, .16, .02), ring(.004, .158, .006), ring(0, .15, .004), ring(0, 0, .004)], white);
      kit.cyl([-5.95, .118, -.1], [-5.95, .121, -.1], .035, chrome, DECO); kit.cyl([-5.95, .121, -.1], [-5.95, .122, -.1], .016, black, DECO);
      const glass = kit.paint(0x9fb0b0, { rough: .05, opacity: .22 }), rail = kit.paint(0xd6d8d8, { rough: .3, metal: .5 }), x = -5.325, z = .1, edge = kit.paint(0x2c3436, SATIN);
      const pane = (a, b, X) => { kit.box(X - .003, .175, a, X + .003, 1.9, b, glass, SHELL); kit.blocker(X - .014, .15, a, X + .014, 1.95, b); for (const t of [a, b]) kit.box(X - .004, .175, t - .004, X + .004, 1.9, t + .004, edge, DECO); };
      kit.box(X0 + .02, .175, z - .003, x, 1.9, z + .003, glass, SHELL); kit.blocker(X0, .15, z - .014, x, 1.95, z + .014); pane(-.92, -.4, x + .006); pane(-.896, -.396, x - .012);
      kit.box(X0, 1.9, z - .02, x + .02, 1.95, z + .02, rail, DECO); kit.box(x - .025, 1.9, Z0, x + .025, 1.95, z + .02, rail, DECO); kit.box(x - .016, .158, z - .016, x + .016, 1.9, z + .016, rail); kit.box(x - .016, .158, Z0, x + .016, .176, z, rail, DECO); kit.box(X0, .158, z - .012, x, .176, z + .012, rail, DECO); kit.box(X0, .17, z - .012, X0 + .02, 1.9, z + .012, rail, DECO); kit.box(x - .012, .17, Z0, x + .012, 1.9, Z0 + .02, rail, DECO);
      kit.cyl([x - .012, .95, -.4], [x - .055, .95, -.4], .012, black, DECO); kit.cyl([x + .01, .95, -.4], [x + .04, .95, -.4], .012, black, DECO);
      const sx = X0 + .055, sz = -.36, dark = kit.paint(0x4b4e52, CHROME); kit.cyl([sx, 1.42, sz], [sx, 2.2, sz], .011, dark, DECO); for (const y of [1.44, 2.14]) kit.cyl([X0, y, sz], [sx, y, sz], .016, dark, DECO); kit.cyl([sx, 1.4, sz - .08], [sx, 1.4, sz + .08], .022, dark, DECO); kit.cyl([sx, 2.12, sz], [sx, 2.18, sz], .022, dark, DECO); kit.cyl([sx, 1.33, sz], [sx, 1.4, sz], .026, dark, DECO);
      kit.cyl([sx, 1.05, sz - .2], [sx + .07, 1.22, sz - .14], .012, chrome, DECO, 16, .012); kit.cyl([sx + .06, 1.21, sz - .14], [sx + .1, 1.2, sz - .13], .036, chrome, DECO); tube([[sx, 1.38, sz - .05], [sx + .03, .8, sz - .06], [sx + .03, .62, sz - .14], [sx, 1.05, sz - .2]], .006, chrome, 40);
      // the towel over the rail
      const red = kit.std(0xd63640, 1, { side: THREE.DoubleSide, emissive: 0x2a0306 }), g = new THREE.PlaneGeometry(1, 1, 26, 34), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) + .5, v = .5 - p.getY(i), t = Math.max(0, v * 1.06 - .06), pinch = 1 - .22 * (1 - t) ** 3; p.setXYZ(i, (x + (v < .055 ? -.034 + v / .055 * .084 : .05) + Math.min(1, v / .055) * .018 * Math.sin(u * 15 + t * 2) * (.45 + .55 * (1 - t)) + .006 * Math.sin(u * 37)) * S, (1.964 - t * .97) * S, (-.63 + (u - .5) * .47 * pinch + t * .015) * S); } g.computeVertexNormals(); kit.add(g, red, DECO);
      const hem = kit.paint(0x8d0d16, { rough: .95 }); kit.box(x + .034, 1.045, -.84, x + .06, 1.052, -.41, hem, DECO);
    }

    // ---- bidet, its bowl a shallow dish one can walk out of
    {
      const z = .36, x = X0 + .005, r = (y, len, w, off = 0) => bowl(x + off, z, y, len, w, 1); const dish = r(.352, .16, .1, .2); kit.cap(dish, white, SOLID);
      loft([dish, r(.366, .27, .2, .155), r(.396, .38, .28, .13), r(.401, .4, .3, .12), r(.402, .52, .345, .008), r(.392, .54, .36, 0), r(.35, .54, .355, 0), r(.24, .46, .28, 0), r(.13, .36, .22, .02), r(0, .36, .24, .02)], white);
      kit.cyl([x + .07, .4, z], [x + .07, .46, z], .018, chrome, DECO); kit.cyl([x + .07, .45, z], [x + .16, .435, z], .011, chrome, DECO); kit.cyl([x + .06, .46, z], [x + .03, .5, z], .006, chrome, DECO); kit.cyl([x + .27, .353, z], [x + .27, .356, z], .018, chrome, DECO);
      kit.blocker(X0, 0, .13, X0 + .5, .16, .21, 'ground'); // no way into the slot beside the shower
    }

    // ---- toilet, lid closed
    {
      const z = 1.06, x = X1 - .005, r = (y, len, w, off = 0) => bowl(x - off, z, y, len, w, -1), seat = kit.paint(0xf7f6f3, { rough: .25 }), lid = r(.442, .3, .22, .24); kit.cap(lid, seat, SOLID);
      loft([lid, r(.44, .43, .345, .19), r(.43, .455, .365, .18), r(.415, .455, .365, .18)], seat); loft([r(.414, .44, .35, .18), r(.41, .455, .36, .17), r(.36, .455, .355, .17), r(.24, .47, .27, .05), r(.12, .44, .21, .05), r(0, .47, .24, .05)], white);
      kit.block(x - .1, .37, z, .19, .4, .38, white, 0, .025); kit.block(x - .1, .77, z, .205, .035, .4, white, 0, .014); kit.cyl([x - .1, .805, z], [x - .1, .812, z], .022, chrome, DECO);
      const paper = kit.paint(0xf3f1ec, { rough: .95 }), core = kit.paint(0x8d7a62, { rough: .95 }), roll = (a, y, b) => { kit.cyl([a, y, b], [a, y + .1, b], .055, paper); kit.cyl([a, y + .1, b], [a, y + .1005, b], .02, core, DECO); }; roll(x - .1, .806, z - .1); roll(x - .09, .806, z + .11);
      kit.box(X1 - .035, .86, 1.32, X1, .9, 1.36, chrome, DECO); kit.block(X1 - .06, .74, 1.34, .1, .11, .14, chrome, 0, .03, DECO); kit.cyl([X1 - .06, .75, 1.28], [X1 - .06, .75, 1.4], .045, paper, DECO);
    }

    // ---- vanity, basin, mirror
    {
      const x = X1 - .41, a = -.07, b = .53, front = doorOak(kit).clone(); front.color.setRGB(1.5, 1.6, 1.75); kit.box(x, .24, a, X1, .64, b, oak); const seam = kit.paint(0x4c3d2a, SATIN); kit.box(x - .002, .243, a + .003, x, .637, b - .003, front, DECO); kit.box(x - .003, .535, a, x, .54, b, seam, DECO); kit.box(x - .003, .24, .228, x, .535, .232, seam, DECO); // pale fronts on a darker body
      for (const z of [.02, .33]) { kit.box(x - .022, .488, z, x - .014, .505, z + .1, chrome, DECO); for (const e of [z + .005, z + .095]) kit.box(x - .016, .49, e - .004, x, .502, e + .004, chrome, DECO); }
      const cx = X1 - .23, cz = .24, r = (d, y, q, dx = 0, dz = 0) => kit.ring(cx + dx, cz + dz, y, .46 - d, .68 - d - (d > .02 ? .06 : 0), q); // hollow with ends that slope like a ramp
      const low = kit.ring(cx - .03, cz, .692, .24, .3, .04); kit.cap(low, white, SOLID); loft([low, kit.ring(cx - .035, cz, .698, .29, .36, .05), kit.ring(cx - .035, cz, .772, .35, .6, .04), kit.ring(cx - .035, cz, .778, .364, .62, .04), r(.006, .78, .012), r(0, .775, .01), r(0, .64, .01)], white, { as: 'slab' }); kit.box(cx - .22, .64, cz - .33, cx + .22, .68, cz + .33, white);
      kit.cyl([cx - .02, .692, cz], [cx - .02, .696, cz], .028, chrome, DECO); kit.cyl([cx + .19, .78, cz], [cx + .19, .85, cz], .022, chrome, DECO, 20, .018); tube([[cx + .19, .84, cz], [cx + .11, .875, cz - .03], [cx + .04, .87, cz - .055], [cx + .02, .845, cz - .06]], .011, chrome, 20); kit.cyl([cx + .19, .85, cz], [cx + .205, .9, cz + .01], .013, chrome, DECO);
      const yellow = kit.paint(0xd9a916, SATIN), lid = kit.paint(0xb98a12, SATIN), print = kit.paint(0x3a3327, SATIN); for (const [y, d] of [[0, 0], [.112, .015]]) { kit.box(x + .06 + d, y, -.02, x + .36 + d, y + .11, .43, yellow); kit.box(x + .057 + d, y + .075, -.021, x + .06 + d, y + .08, .431, lid, DECO); kit.box(x + .057 + d, y + .02, .1, x + .06 + d, y + .06, .2, print, DECO); }
      kit.blocker(x + .06, 0, -.02, X1, .2, .56); const bottle = (X, z, h, r, c, cap) => { kit.cyl([X, 0, z], [X, h * .72, z], r, kit.paint(c, SATIN), undefined, 16); kit.cyl([X, h * .72, z], [X, h * .84, z], r, kit.paint(c, SATIN), DECO, 16, r * .4); kit.cyl([X, h * .84, z], [X, h, z], r * .42, kit.paint(cap, SATIN), DECO, 12); }; bottle(x + .1, .5, .22, .035, 0x5a2b45, 0xe7e4e0); bottle(x + .19, .545, .235, .038, 0x1f7f3a, 0xd7372f); bottle(x + .3, .5, .21, .035, 0x2c8f8a, 0xf0eee8);
      plate(X1 - .03, X1 - .004, .325, 1.6, .55, .8, .13, black); // what the mirror shows, out of focus: white roof above, the tiles and the dark band of the wall opposite
      plate(X1 - .032, X1 - .028, .325, 1.6, .524, .774, .118, kit.tiled(2.4, 2.4, .08, kit.canvas(64, 480, (g, w, h) => { const s = g.createLinearGradient(0, h, 0, 0); for (const [y, c] of [[0, '#a59c8c'], [1.2, '#a59c8c'], [1.27, '#5e4f49'], [1.42, '#5e4f49'], [1.5, '#a9a194'], [1.74, '#aea799'], [1.86, '#cbccd1'], [2.4, '#d6d8dd']]) s.addColorStop(y / 2.4, c); g.fillStyle = s; g.fillRect(0, 0, w, h); }, true), { emissive: 0x1a1b1d }));
      kit.box(X1 - .03, 2.04, .28, X1, 2.09, .37, black, DECO); kit.cyl([X1 - .02, 2.07, .325], [X1 - .13, 2.13, .325], .006, chrome, DECO); kit.cyl([X1 - .13, 2.13, .17], [X1 - .13, 2.13, .48], .011, black, DECO);
      const ivory = kit.paint(0xe9e4d6, SATIN); kit.block(X1 - .006, .95, .74, .012, .08, .08, black, 0, .004, DECO); kit.block(X1 - .006, .95, .82, .012, .08, .08, ivory, 0, .004, DECO);
    }

    // ---- open shelves: a tall one on feet, a low one beside the door
    {
      const T = .017, shelves = (x, z0, z1, y0, y1, n) => { kit.box(x, y0, z0, X1, y1, z0 + T, oak); kit.box(x, y0, z1 - T, X1, y1, z1, oak); kit.box(X1 - .006, y0, z0, X1, y1, z1, oak, DECO); return Array.from({ length: n + 1 }, (_, i) => { const y = y0 + (y1 - y0 - T) * i / n; kit.box(x + (i && i < n ? .008 : 0), y, z0, X1, y + T, z1, oak); return y + T; }); };
      const a = -.47, b = -.13, x = -4.32, tall = shelves(x, a, b, .08, 1.72, 6); for (const q of [x + .03, X1 - .03]) for (const z of [a + .03, b - .03]) kit.cyl([q, 0, z], [q, .08, z], .02, kit.paint(0xc9bfa8, SATIN), undefined, 14); kit.blocker(x, 0, a, X1, .08, b);
      const low = shelves(x + .02, -.79, -.5, 0, .66, 2), colors = [0x3b7d4b, 0xe9e7e1, 0x24262b, 0xc9552a, 0x315f86, 0x7a4b8c, 0xd8c9a0, 0x8fae5a, 0xb23a3f], tone = () => kit.paint(colors[Math.floor(kit.rnd() * colors.length)], SATIN), lids = [kit.paint(0xefece6, SATIN), black];
      const fill = (y, z0, z1, top) => { for (let z = z0 + .045; z < z1 - .03; z += .05 + kit.rnd() * .035) { const h = Math.min(top, .07 + kit.rnd() * .12), r = .015 + kit.rnd() * .008, X = x + .09 + kit.rnd() * .1; kit.cyl([X, y, z], [X, y + h * .8, z], r, tone(), undefined, 14); kit.cyl([X, y + h * .8, z], [X, y + h, z], r * .6, lids[kit.rnd() < .5 ? 0 : 1], DECO, 12); } };
      for (const i of [2, 3, 4, 5]) fill(tall[i], a, b, .2); kit.block(x + .15, tall[0], (a + b) / 2, .2, .1, .26, kit.paint(0xc2a9bd, { rough: .95 }), 0, .04); kit.block(x + .15, tall[1], a + .1, .16, .07, .13, kit.paint(0x4f8f5e, SATIN), .1, .004); kit.block(x + .15, tall[1], b - .08, .1, .05, .08, kit.paint(0xe3dccb, SATIN), -.2, .004);
      fill(low[0], -.79, -.5, .16); fill(low[1], -.79, -.5, .18); kit.box(x - .02, 1.72, a - .01, X1 - .005, 1.86, b + .01, carton); kit.box(x - .024, 1.835, a - .014, X1 - .005, 1.842, b + .014, kit.paint(0x8f6b42, { rough: .9 }), DECO); kit.place({ x: x + .02, y: 1.855, z: (a + b) / 2, rz: .25 }, () => kit.box(0, 0, -.17, .14, .004, .17, carton, DECO));
      const board = kit.paint(0xc7a67c, { rough: .7 }); kit.place({ x: X1 - .1, z: -.86, rz: -.05 }, () => { kit.box(0, 0, -.055, .02, 1.75, .02, board); kit.box(.03, 0, -.06, .05, 1.6, .03, board); }); kit.blocker(X1 - .12, 0, Z0, X1, 1.6, -.79);
    }

    // ---- radiator with a fluffy mat over it, bins
    {
      const a = 1.4, b = 1.95, iron = kit.paint(0xe6e2d8, SATIN), pinks = [0xb59f98, 0xbda89f, 0xb39c96, 0xc4b2a8].map(c => kit.paint(c, { rough: 1 })), under = kit.paint(0xf6e6de, { rough: 1 }); for (let i = 0; i < 7; i++) kit.box(X1 - .1, .12, a + i * .079, X1 - .035, .68, a + i * .079 + .074, iron); kit.blocker(X1 - .11, .1, a, X1, .7, b);
      kit.box(X1 - .122, .17, a - .01, X1 - .1, .7, b + .01, under, DECO); kit.box(X1 - .122, .68, a - .01, X1 - .02, .7, b + .01, pinks[2], DECO);
      for (let j = 0; j < 17; j++) for (let i = 0; i < 17; i++) { const z = a + (i + .5) * .0335 + (kit.rnd() - .5) * .014, y = .175 + j * .031 + (kit.rnd() - .5) * .012; kit.place({ x: X1 - .124, y, z, rz: -.5 - kit.rnd() * .5, rx: (kit.rnd() - .5) * .8 }, () => kit.box(-.009, 0, -.012, .009, .04, .012, pinks[i * 7 + j * 3 & 3], DECO)); }
      for (let j = 0; j < 4; j++) for (let i = 0; i < 17; i++) kit.place({ x: X1 - .11 + j * .026, y: .695, z: a + (i + .5) * .0335, ry: kit.rnd() }, () => kit.box(-.012, 0, -.013, .012, .016 + kit.rnd() * .012, .013, pinks[i + j * 2 & 3], DECO));
      const z = 1.62, x = -4.45; kit.cyl([x, .012, z], [x, .25, z], .098, white, undefined, 28); kit.cyl([x, .25, z], [x, .285, z], .102, kit.paint(0xe9e9e7, SATIN), undefined, 28, .096); kit.cyl([x, 0, z], [x, .012, z], .1, black, undefined, 28); kit.hoop(x, .287, z, .06, .003, kit.paint(0x6d6d70, SATIN), DECO, 28, 6); kit.block(x - .11, .01, z, .05, .012, .04, black, 0, .004, DECO, 1);
      kit.cyl([-4.33, 0, 1.44], [-4.33, .12, 1.44], .05, white, undefined, 20, .045); kit.cyl([-4.33, .12, 1.44], [-4.33, .38, 1.44], .008, white, undefined, 10);
      // folding laundry basket of black mesh, its lid shut
      const bx = -4.42, bz = 2.03, mesh = kit.paint(0x101113, { rough: .9, opacity: .72 }), ring = y => kit.ellipse(bx, bz, [y, .19, .19]); loft([ring(.5), ring(0)], mesh, DECO); kit.cap(ring(.498), mesh, DECO); for (const y of [.004, .5]) kit.hoop(bx, y, bz, .19, .005, black, DECO, 36, 6); for (let i = 0; i < 4; i++) { const t = i * Math.PI / 2 + .6; kit.cyl([bx + .19 * Math.cos(t), 0, bz + .19 * Math.sin(t)], [bx + .19 * Math.cos(t), .5, bz + .19 * Math.sin(t)], .004, black, DECO, 8); }
      kit.cyl([bx, 0, bz], [bx, .3, bz], .17, kit.paint(0x1b1c1f, { rough: 1 }), undefined, 20, .15); kit.blocker(bx - .16, 0, bz - .16, bx + .16, .5, bz + .16); kit.blocker(bx + .1, 0, 1.96, X1, .5, Z1); // and nothing gets lost behind it
    }

    { const v = kit.paint(0xeceae6, SATIN), slot = kit.paint(0x55565a, SATIN); kit.box(X0, 2.2, -.1, X0 + .014, 2.42, .05, v, DECO); for (let i = 0; i < 4; i++) for (let j = 0; j < 9; j++) kit.box(X0 + .014, 2.225 + j * .02, -.085 + i * .032, X0 + .016, 2.236 + j * .02, -.061 + i * .032, slot, DECO); }
  },
};
