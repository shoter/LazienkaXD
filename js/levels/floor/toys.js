// Toys the soldiers use on the whole floor: ways up, cover, and the cardboard frames of the mouse holes. Metres, plain colours, no labels.
import { DECO } from '../../kit.js';

const TINY = { solid: false, cast: false }, cards = new WeakMap();
export const card = kit => { if (!cards.has(kit)) cards.set(kit, kit.cardboard()); return cards.get(kit); };

export const COLOURS = { red: 0xd43a2c, blue: 0x2b6fc2, yellow: 0xf3c02c, green: 0x3f9a4b, white: 0xf1efe8, orange: 0xe07b2a };
/** Sandbags in the colours of the four armies. */
export const BAGS = { green: 0x5d7a3a, tan: 0xb8965a, blue: 0x4a6a94, red: 0x9c4a3c, none: 0x9a927f };

export function toys(kit) {
  const P = (c, rough = .6) => kit.paint(c, { rough }), tape = P(0xd9b678, .35), dark = P(0x3a2a18), C = k => P(COLOURS[k] ?? k, .35), block = (x, y, z, w, h, l, m, r = 0, o) => kit.block(x, y, z, w, h, l, m, r, .003, o, 1);
  /** Stiff board from a to b [x, y, z], w wide and t thick; its top runs through both points. more(length) adds things in its own frame: x across, z along. */
  const board = (a, b, w, t, mat, more) => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], flat = Math.hypot(dx, dz), l = Math.hypot(flat, dy); kit.place({ x: a[0], y: a[1], z: a[2], ry: Math.atan2(dx, dz), rx: -Math.atan2(dy, flat) }, () => { kit.box(-w / 2, -t, 0, w / 2, 0, l, mat); more?.(l); }); };
  return {
    P, board,
    /** Cardboard ramp with strips of tape for small boots. kerb: height of folded-up edges, so that vehicles come from the front only. post: colour of a brick standing in the middle near the foot, so that only soldiers pass. */
    ramp: (a, b, w = .21, kerb = 0, post) => board(a, b, w, .012, card(kit), l => { const n = Math.round(l / .085); for (let i = 1; i < n; i++) kit.box(-w / 2 + .006, 0, l * i / n, w / 2 - .006, .0022, l * i / n + .012, tape, TINY); if (kerb) for (const s of [-1, 1]) kit.box(Math.min(s * w / 2, s * (w / 2 + .012)), -.012, 0, Math.max(s * w / 2, s * (w / 2 + .012)), kerb, l, card(kit)); if (post) { kit.box(-.032, 0, .12, .032, .09, .184, C(post)); for (const x of [-.016, .016]) for (const z of [.136, .168]) kit.cyl([x, .09, z], [x, .097, z], .01, C(post), TINY, 12); } }),
    /** Wooden rule with a mark every centimetre. */
    ruler: (a, b, w = .17, wood = 0xd9b06a) => board(a, b, w, .01, P(wood), l => { for (let i = 1; i * .01 < l; i++) { const q = i % 10 ? i % 5 ? .012 : .02 : .032; for (const s of [-1, 1]) kit.box(Math.min(s * w / 2, s * (w / 2 - q)), 0, i * .01 - .0007, Math.max(s * w / 2, s * (w / 2 - q)), .0008, i * .01 + .0007, dark, TINY); } kit.box(-.001, 0, 0, .001, .0008, l, P(0x963c28), TINY); }),
    /** Flat building plate from a brick set, w along x and l along z, its top at height y: keeps an airstrip level on cushions and blankets. */
    deck: (x, z, w, l, y, t, c = 0x9aa0a3) => block(x, y - t, z, w, t, l, P(c, .5), 0, .004),
    /** Wall of toy bricks, n long; one colour per course from the ground up. */
    wall: (x, z, r, n, cols, y = 0) => cols.forEach((c, k) => { for (let i = 0; i < n; i++) { const d = (i - (n - 1) / 2) * .1285 + (k % 2 ? .032 : 0); kit.brick(x + Math.cos(r) * d, z - Math.sin(r) * d, 4, 2, C(c), r, y + k * .038); } }),
    bags: (x, z, r, of = 'none', n = 5, y = 0) => kit.bags(x, z, r, P(BAGS[of], .55), y, n),
    /** Shoebox with its lid on. */
    box: (x, z, r, w, h, l, c, y = 0) => { block(x, y, z, w, h - .03, l, P(c, .8), r); block(x, y + h - .032, z, w + .01, .032, l + .01, P(0xe9e4d8, .8), r); },
    /** Books lying on top of each other: [colour, thickness, turn]. */
    books: (x, z, r, w, l, list, y = 0) => { for (const [c, t, a = 0] of list) { kit.place({ x, y, z, ry: r + a }, () => { block(0, 0, 0, w, t, l, P(c)); kit.box(-w / 2 + .006, .004, -l / 2 - .0008, w / 2 + .001, t - .004, l / 2 + .0008, P(0xe8e0cc, .9), TINY); }); y += t; } },
    letters: (list, r = 0) => list.forEach(([ch, x, z, y = 0, turn = 0, c]) => kit.letter(ch, x, z, r + turn, y, c)),
    /** Dominoes standing in a row. */
    dominoes: (x, z, r, n, y = 0) => { for (let i = 0; i < n; i++) { const d = (i - (n - 1) / 2) * .03, X = x + Math.cos(r) * d, Z = z - Math.sin(r) * d; kit.place({ x: X, y, z: Z, ry: r }, () => { block(0, 0, 0, .012, .09, .046, P(0x24262b, .35)); kit.box(-.0068, .044, -.02, .0068, .046, .02, P(0xe9e4d8), TINY); for (const [a, b] of [[.025, 0], [.065, .011], [.065, -.011]]) kit.box(-.0066, a - .004, b - .004, .0066, a + .004, b + .004, P(0xe9e4d8), TINY); }); } },
    /** Red and white barrier of a toy road, l long. */
    barrier: (x, z, r, l = .4, h = .17) => kit.place({ x, z, ry: r }, () => { const n = Math.round(l / .05), w = l / n; for (const y of [h - .05, h - .115]) for (let i = 0; i < n; i++) kit.box(-l / 2 + i * w, y, -.007, -l / 2 + (i + 1) * w, y + .045, .007, C(i % 2 ? 'white' : 'red'), DECO); for (const s of [-1, 1]) { kit.box(s * l * .36 - .008, 0, -.012, s * l * .36 + .008, h + .008, -.007, C('white'), DECO); block(s * l * .36, 0, 0, .03, .018, .1, C('yellow')); } kit.blocker(-l / 2, 0, -.02, l / 2, h, .02); }),
    pencil: (x, z, a, l, c, y = 0) => { const r = .011, X = Math.cos(a), Z = Math.sin(a), at = t => [x + X * t, y + r, z + Z * t]; kit.cyl(at(-l / 2), at(l / 2 - .03), r, C(c), undefined, 6); kit.cyl(at(l / 2 - .03), at(l / 2), r, P(0xe2c08d), DECO, 6, .002); },
    tube: (x, z, a, l, r, c = 0xb08a5a) => { const X = Math.cos(a) * l / 2, Z = Math.sin(a) * l / 2; kit.cyl([x - X, r, z - Z], [x + X, r, z + Z], r, P(c, .9), undefined, 20); },
    /** Hand-cut cardboard frame round a hole in a wall. axis: direction the wall runs in; a, b: its sides; at: wall face; out: +1 or -1 into the room. */
    frame: (axis, a, b, at, out, top) => { const w = .035, put = (u0, y0, u1, y1, d) => { const lo = Math.min(at, at + d * out), hi = Math.max(at, at + d * out); axis === 'x' ? kit.box(u0, y0, lo, u1, y1, hi, card(kit), DECO) : kit.box(lo, y0, u0, hi, y1, u1, card(kit), DECO); }; put(a - w, 0, a, top + .004, .008); put(b, 0, b + w * .9, top + .01, .007); put(a - w - .008, top, b + w + .006, top + w, .01); for (const u of [a - w * .5, b + w * .4]) put(u - .014, top - .006, u + .014, top + w + .012, .0115); },
  };
}
