// What the war added to the attic: flags, spawns and pickups, the ways up, cover on the floor and the robot vacuum.
// The room itself lives in the other modules. All numbers are metres.
import * as THREE from 'three';
import { S, DECO } from '../../kit.js';
import { TINY } from './craft.js';

const SOFA = .41, TV = .576, CABINET = .785, DESK = .77, TABLE = .409; // heights of the tops

export const LAYOUT = {
  tickets: 280,
  farsight: .4, push: 30, // AI: distance puts them off half as much as usual, and every 30 s or so each side storms one flag
  points: [
    { id: 'A', name: 'TV table', x: -.17, z: 1.66, y: TV, owner: 0, quiet: true },
    { id: 'B', name: 'Sofa', x: .3, z: -.16, y: SOFA, owner: -1 },
    { id: 'C', name: 'Coffee table', x: 1.44, z: -.222, y: 0, owner: -1, radius: .2 }, // on the floor, inside the wire base
    { id: 'D', name: 'Desk', x: 1.4, z: 1.82, y: DESK, owner: -1, quiet: true },
    { id: 'E', name: 'Bookshelf', x: .82, z: -1.6, y: 0, owner: 1, quiet: true },
  ],
  spawns: {
    green: { facing: [1, 0], regions: [{ x0: -.7, x1: .3, z0: .98, z1: 1.58, y: 0 }] },
    tan: { facing: [1, 0], regions: [{ x0: -.73, x1: -.3, z0: -1.85, z1: -1.36, y: 0 }] },
  },
  pickups: [
    { type: 'health', x: .3, z: -.2, y: 0 }, { type: 'ammo', x: -.7, z: 1.92, y: 0 }, { type: 'health', x: 1.6, z: 1.55, y: 0 }, { type: 'ammo', x: .5, z: 2.0, y: CABINET }, { type: 'health', x: 1.05, z: 1.95, y: DESK },
    { type: 'ammo', x: .52, z: .45, y: SOFA }, { type: 'health', x: 1.95, z: -1.2, y: 0 }, { type: 'ammo', x: .3, z: -1.9, y: 0 }, { type: 'health', x: -1.35, z: .95, y: 0 }, { type: 'ammo', x: 1.55, z: -.3, y: TABLE },
  ],
  // Leaves its dock beside the balcony door, crosses the open floor towards the television and drives back the same way.
  rover: { path: [[1.66, -1.62], [1.12, -1.4], [.93, -1.08], [.93, .72], [.8, .98], [.52, 1.17]], r: .15, height: .09, speed: .32, first: 45, every: 45, damage: 35, text: 'The robot vacuum is loose. Get off the open floor' },
};

export function buildBattle(kit, scene, { craft: c }) {
  const P = (color, rough = .6, more) => kit.paint(color, { rough, ...more }), T = { kit, c, P, rnd: () => kit.rnd(), card: kit.cardboard() };
  waysUp(T); cover(T); return { rover: vacuum(kit, scene) };
}

// ---------------------------------------------------------------- ways up
/** Stiff board from a to b [x, y, z], w wide and t thick; its top runs through both points. pic: a picture lying lengthways on it. */
function board({ kit, c }, a, b, w, t, mat, o, pic) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], flat = Math.hypot(dx, dz), l = Math.hypot(flat, dy);
  kit.place({ x: a[0], y: a[1], z: a[2], ry: Math.atan2(dx, dz), rx: -Math.atan2(dy, flat) }, () => {
    kit.box(-w / 2, -t, 0, w / 2, 0, l, mat, o); if (pic) kit.place({ y: .0007, z: l / 2, ry: Math.PI / 2, rx: -Math.PI / 2 }, () => c.pic(pic(l), 0, 0, 0, l, w));
  });
}

function waysUp(T) {
  const { kit, c, P, rnd, card } = T, tape = P(0xd9b678, .35), lid = P(0xe9e4d8, .8);
  // Strips of tape across a cardboard ramp: grip for small boots.
  const ramp = (a, b, w) => {
    board(T, a, b, w, .012, card); const n = Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / .085), at = q => a.map((v, k) => v + (b[k] - v) * q + (k === 1 ? .0022 : 0));
    for (let i = 1; i < n; i++) board(T, at(i / n), at(i / n + .012), w - .012, .002, tape, TINY);
  };
  // Shoeboxes at both ends of the sofa bed, each with a flap of card pushed onto the blanket.
  for (const [s, end, body] of [[1, .775, 0x3f6f9c], [-1, -1.11, 0xb0513a]]) {
    const x = .29, z = end + s * .1; kit.block(x, 0, z, .25, .4, .2, P(body, .8), 0, .003, undefined, 1); kit.block(x, .372, z, .262, .034, .212, lid, 0, .003, undefined, 1); kit.block(x, .4085, end - s * .02, .22, .01, .22, card, 0, .002, undefined, 1);
    ramp([-.52, .004, z], [.175, .412, z], .2);
  }
  ramp([.75, .03, 1.73], [-.1, TV + .006, 1.73], .21); // to the television table, in front of the oak cabinet
  ramp([1.44, .004, -1.12], [1.44, TABLE + .008, -.385], .21); // to the coffee table
  // Long rulers: coffee table to desk, sofa to cabinet, sofa to television table.
  const marks = wood => l => c.print('print', Math.round(l * 700), 110, (g, w, h) => {
    g.fillStyle = wood; g.fillRect(-8, -8, w + 16, h + 16); for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(110,70,25,${.04 + rnd() * .1})`; g.fillRect(rnd() * w, rnd() * h, 60 + rnd() * 260, 1 + rnd()); }
    g.fillStyle = '#3a2a18'; for (let i = 0; i * 7 < w; i++) { const k = i % 10 ? i % 5 ? 9 : 15 : 23; g.fillRect(i * 7, 0, 1.4, k); g.fillRect(i * 7, h - k, 1.4, k); }
    g.fillStyle = 'rgba(150,60,40,.75)'; g.fillRect(0, h * .49, w, 2); g.fillStyle = '#3a2a18'; for (const x of [22, w - 22]) { g.beginPath(); g.arc(x, h / 2, 8, 0, 7); g.fill(); }
  });
  const ruler = (a, b, w, wood = '#d9b06a', edge = 0xcaa05c) => board(T, a, b, w, .01, P(edge, .55), undefined, marks(wood));
  ruler([1.41, TABLE + .008, -.12], [1.26, DESK + .02, .69], .16); ruler([-.13, SOFA + .008, .6], [.13, CABINET + .02, 2.02], .21); ruler([-.36, SOFA + .008, .63], [-.47, TV + .008, 1.675], .17, '#a9cfc6', 0x8fb9ae);
  kit.block(-.07, .407, .5, .24, .008, .2, P(0xc94f3d, .5), .08, .002, undefined, 1); kit.block(-.07, .415, .5, .2, .0012, .16, P(0xf0e2c0, .6), .08, .0005, TINY, 1); // magazine across the fold of the sofa bed
  board(T, [.79, CABINET + .006, 1.99], [.98, DESK + .004, 1.985], .14, .006, P(0x3f8f86, .6)); // exercise book across the gap to the desk
}

// ---------------------------------------------------------------- cover
function cover({ kit, P, card }) {
  const red = P(0xd43a2c, .3), blue = P(0x2b6fc2, .3), yellow = P(0xf3c02c, .35), green = P(0x3f9a4b, .35), white = P(0xf1efe8, .4), G = P(0x5d7a3a, .55), N = P(0xb8965a, .55);
  const pack = (x, z, w, h, l, r, a, b, y = 0) => { kit.block(x, y, z, w, h, l, P(a, .6), r, .002, undefined, 1); kit.block(x, y + h * .3, z, w + .001, h * .34, l + .001, P(b, .6), r, .002, TINY, 1); };
  const wall = (x, z, r, cols, y = 0) => cols.forEach((m, k) => kit.brick(x, z, 4, 2, m, r, y + k * .038));
  // Green side: in front of the television and beside the shelves.
  kit.bags(-.5, 1.42, 1.5, G); kit.bags(-.28, 1.5, .1, G, 0, 4); wall(.1, 1.45, .2, [red, yellow]); kit.letter('A', .36, 1.42, .3, 0, '#2c5fa8'); kit.letter('B', .45, 1.46, -.2); kit.letter('T', .4, 1.44, .5, .08, '#3c8d40');
  pack(-.72, 1.0, .1, .085, .06, .35, 0x2b6fc2, 0xf1efe8); wall(-1.05, 1.42, 1.35, [blue, white]);
  // Tan side: between the door and the shelves of books.
  kit.bags(.12, -1.5, 1.45, N); kit.bags(.5, -1.42, .1, N, 0, 5); kit.bags(1.04, -1.75, 1.3, N, 0, 4); wall(.18, -1.74, 1.2, [yellow, red]); kit.letter('M', -.02, -1.72, .25); kit.letter('W', .9, -1.88, -.3, 0, '#2c5fa8'); pack(-.2, -1.42, .1, .085, .06, -.2, 0x3f9a4b, 0xf3c02c);
  // Along the window side, clear of the vacuum's lane.
  wall(1.2, -.72, 1.5, [blue, blue]); kit.letter('X', 1.2, .16, .15, 0, '#3c8d40'); kit.letter('Z', 1.18, .25, -.15); kit.letter('O', 1.19, .2, .3, .08, '#2c5fa8'); pack(1.72, -.86, .07, .1, .11, .3, 0xe88aa4, 0xf1efe8); wall(1.62, -1.32, .5, [white, red]); wall(1.16, .5, 1.45, [green, yellow]);
  kit.lying(1.2, -.98, .024, .12, .4, P(0x2f3236, .35)); kit.lying(1.2, -.93, .024, .12, .3, P(0xd08a2a, .35)); // two batteries
  // Under the sofa bed: things that rolled there.
  kit.block(-.635, 0, .1, .215, .125, .16, card, 0, .003, undefined, 1); // a carton at the wall: no line of fire from base to base
  wall(.2, .3, .7, [red]); kit.letter('S', .44, -.62, .5); kit.ball(.16, .032, -.72, .032, .032, .032, P(0x7fc9b0, .45));
  // On the sofa.
  kit.bags(.3, .3, .05, G, SOFA - .003, 5); kit.bags(.3, -.58, -.05, N, SOFA - .003, 5); kit.letter('L', .55, -.1, .3, SOFA - .003, '#3c8d40'); kit.letter('U', .07, -.3, -.2, SOFA - .003, '#c0392b'); wall(.08, -.1, 1.4, [yellow, blue], SOFA - .003);
  // On the desk and the cabinet.
  kit.bags(1.38, 1.02, .25, N, DESK - .002, 4); wall(1.6, 1.22, .15, [red, white], DESK - .002); kit.letter('E', 1.24, 1.83, .4, DESK - .002, '#2c5fa8');
}

// ---------------------------------------------------------------- robot vacuum
/** Drawn at the origin, driving towards +z. Game moves it along the level's rover path, which starts at the dock. */
export function vacuum(kit, scene, dock = LAYOUT.rover.path[0]) {
  const g = new THREE.Group(), std = (color, roughness, extra) => new THREE.MeshStandardMaterial({ color, roughness, ...extra }), white = std(0xeceae4, .35), dark = std(0x26282c, .45), lamp = new THREE.MeshBasicMaterial({ color: 0x59ff8a });
  const cyl = (r, r2, h, y, m, x = 0, z = 0) => { const q = new THREE.Mesh(new THREE.CylinderGeometry(r2 * S, r * S, h * S, 48), m); q.position.set(x * S, y * S, z * S); q.castShadow = q.receiveShadow = true; g.add(q); return q; };
  cyl(.15, .15, .05, .038, dark); cyl(.147, .143, .018, .07, white); cyl(.045, .042, .018, .086, dark, 0, -.045); cyl(.012, .012, .003, .08, lamp, 0, .06);
  const bumper = new THREE.Mesh(new THREE.CylinderGeometry(.153 * S, .153 * S, .03 * S, 40, 1, true, -1.35, 2.7), std(0x9aa0a4, .3, { side: THREE.DoubleSide })); bumper.position.y = .036 * S; g.add(bumper);
  const brush = new THREE.Group(); for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(.08 * S, .003 * S, .006 * S), white); b.position.x = .04 * S; const arm = new THREE.Group(); arm.rotation.y = i * Math.PI * 2 / 3; arm.add(b); brush.add(arm); } brush.position.set(.1 * S, .008 * S, .1 * S); g.add(brush); g.userData.spin = brush;
  scene.add(g);
  // Its dock, with the back to the glass cabinet.
  const [x, z] = dock; kit.block(x + .02, 0, z - .165, .14, .11, .03, kit.paint(0xeceae4, { rough: .4 }), 0, .008); kit.block(x + .02, .085, z - .149, .05, .006, .004, kit.paint(0x59ff8a, { glow: true }), 0, .001, DECO, 1);
  return g;
}
