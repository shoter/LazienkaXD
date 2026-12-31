// Soft toys and gamepads: small things that stand around on both sides of the attic. Local frame: standing at the origin, facing +z.
import { TINY } from './craft.js';

/** A sitting soft toy put together from balls. o: { body, belly, limb, ear, ears: 'round' | 'long' | 'none', h, scarf, beak }. */
export function plush(kit, c, { x, y, z, ry = 0, rx = 0, h = .17, body, belly = body, limb = body, ear = body, ears = 'round', nose = 0x2a2420, beak, scarf, solid = { cast: false } }) {
  const P = k => kit.paint(k, { rough: .95 }), b = P(body), l = P(limb), dark = P(0x141210), o = TINY;
  kit.place({ x, y, z, ry, rx, k: h / .17 }, () => {
    c.ball(0, .052, 0, .05, .054, .044, b, solid); c.ball(0, .05, .012, .037, .042, .036, P(belly), o); c.ball(0, .121, .004, .043, .04, .039, b, solid);
    for (const s of [-1, 1]) {
      c.ball(s * .036, .016, .042, .019, .017, .03, l, o); c.ball(s * .05, .068, .018, .014, .028, .017, l, o);
      if (ears === 'round') c.ball(s * .034, .158, 0, .015, .016, .009, P(ear), o); else if (ears === 'long') kit.place({ x: s * .024, y: .15, rz: -s * .42 }, () => { c.ball(0, .024, 0, .012, .034, .009, b, o); c.ball(0, .05, 0, .007, .012, .006, P(ear), o); });
      c.ball(s * .016, .128, .04, .0045, .0055, .004, dark, o, 8);
    }
    if (beak) c.ball(0, .112, .05, .021, .008, .018, P(beak), o); else { c.ball(0, .112, .036, .017, .013, .012, P(belly), o); c.ball(0, .117, .048, .005, .004, .004, P(nose), o, 8); }
    if (scarf) { c.torus(0, .088, .003, .036, .009, P(scarf), o, { rx: Math.PI / 2, seg: 18, sides: 6 }); kit.block(.018, .045, .045, .016, .045, .006, P(scarf), 0, .002, o, 1); }
  });
}

/** Gamepad lying on its back at x, y, z with the grips towards +z of angle ry. */
export function gamepad(kit, c, { x, y, z, ry = 0, color = 0x1d1b1b, k = 1 }) {
  const shell = kit.paint(color, { rough: .5 }), black = kit.paint(0x121214, { rough: .45 }), grey = kit.paint(0x5d5f64, { rough: .4 }), soft = kit.paint(0x2b2b2e, { rough: .85 });
  const half = [[0, -.026], [.034, -.03], [.056, -.032], [.071, -.02], [.079, .006], [.084, .036], [.082, .062], [.07, .07], [.058, .062], [.048, .036], [.034, .026], [.016, .024]];
  const outline = c.smooth([...half, ...half.slice(1).reverse().map(([a, b]) => [-a, b])], 60, 2).map(([a, b]) => [a, -b]); // shape space: y points away from the player
  kit.place({ x, y: y + .021, z, ry, k }, () => {
    kit.place({ rx: -Math.PI / 2 }, () => c.extrude(outline, .034, shell, undefined, { bevel: .01, bend: (a, b, h) => { const grip = Math.max(0, -b - .015); return [a, b, h * (1 - .12 * Math.min(1, grip / .05)) - grip * grip * 3.2 + Math.max(0, .03 - Math.abs(b)) * .08]; } }));
    for (const s of [-1, 1]) {
      const sx = s * .027; c.lathe([[.013, 0], [.0135, .003], [.007, .005], [.0055, .011], [.0095, .013], [.0098, .016], [.007, .0165], [0, .0155]], sx, .0155, .013, soft, TINY, 16);
      kit.block(s * .053, .0, -.0265, .032, .012, .014, black, 0, .005, TINY, 2); kit.block(s * .054, -.013, -.029, .024, .014, .014, black, 0, .006, TINY, 2);
    }
    for (const [a, b] of [[.007, .024], [.024, .007]]) kit.block(-.052, .0155, -.006, a, .005, b, black, 0, .0015, TINY, 1);
    for (const [a, b, col] of [[0, -.0095, 0x4a6a58], [.0095, 0, 0x74504c], [0, .0095, 0x4a5874], [-.0095, 0, 0x6e5a66]]) kit.cyl([.052 + a, .015, -.006 + b], [.052 + a, .0205, -.006 + b], .0042, kit.paint(col, { rough: .35 }), TINY, 12);
    kit.block(0, .0165, -.011, .036, .0025, .02, black, 0, .001, TINY, 1); for (const s of [-1, 1]) kit.block(s * .024, .017, -.017, .004, .002, .008, grey, 0, .001, TINY, 1); kit.cyl([0, .016, .01], [0, .0185, .01], .0048, grey, TINY, 12);
  });
}
