// The whole upper floor: seven rooms round one hall, in the attic room's frame. Shells, sizes and doors here and in floor/*.js; the fight in floor/battle.js.
import { card } from './index.js';
import { atticRoom, ATTIC_DOOR } from './attic/room.js';
import orange from './floor/orange.js';
import living from './floor/living.js';
import gym from './floor/gym.js';
import bath from './floor/bath.js';
import storage from './floor/storage.js';
import { hall, stairs, STAIR_GAP } from './floor/hall.js';
import { LAYOUT, TOYS, HOLES } from './floor/battle.js';
import { card as cardboard } from './floor/toys.js';
import { DOOR_H, laminate, oak } from './floor/common.js';

const top = DOOR_H, withToys = room => ({ ...room, build(kit, group, r) { const live = room.build(kit, group, r); TOYS[room.id]?.(kit, group, r); return live; } });

export default {
  ...card('floor'), ...LAYOUT, far: 16,
  rooms: [...[hall, orange, living, gym, bath, storage].map(withToys), stairs, atticRoom({ holes: HOLES, extra: (kit, group, parts) => TOYS.attic?.(kit, group, parts) })],
  doors: [
    { rooms: ['hall', 'attic'], at: 'attic', ...ATTIC_DOOR }, { rooms: ['hall', 'orange'], x0: -2.37, z0: -2.41, x1: -1.47, z1: -2.27, top }, { rooms: ['hall', 'storage'], x0: -3.6, z0: -2.41, x1: -2.8, z1: -2.27, top },
    { rooms: ['hall', 'living'], x0: -5.55, z0: -2.41, x1: -4.8, z1: -2.27, top }, { rooms: ['hall', 'gym'], x0: -6.24, z0: -2.1, x1: -6.1, z1: -1.3, top }, { rooms: ['hall', 'bath'], x0: -5.16, z0: -1.09, x1: -4.44, z1: -.95, top }, STAIR_GAP, ...HOLES,
  ],
  background: 0x15171c,
  lighting: { exposure: .82, environment: .3, hemi: { sky: 0xfff2e0, ground: 0xbfae98, intensity: 1.25 }, sun: { color: 0xffe9cc, intensity: 1.35, dir: [.2, 1, .1], shadow: .75 } },
  text: { win: ['The floor is yours', 'Three armies swept under the rug.'], lose: ['Melted down', 'The {me} army is out of the war. Regroup and try again.'] },
  // The card of the menu covers the left half, so the railing and the way to the attic stand on the right.
  menuCamera(t) { const a = t * .06; return { position: [-4.02 + Math.sin(a) * .16, 1.55 + Math.sin(t * .11) * .06, -1.76 + Math.cos(a) * .12], lookAt: [-2.3, .42, -1.93 + Math.sin(a * .7) * .12], fov: 63 }; },
  thumbCamera: { position: [-4.2, 1.5, -1.95], lookAt: [-2.3, .55, -1.3], fov: 56 },
  build(kit, scene, plan) { const side = oak(kit), floor = laminate(kit); for (const d of plan.doors) if (!d.window) kit.doorway(d, { side: d.hole ? cardboard(kit) : d.rooms.some(r => r.id === 'attic') ? null : side, floor }); },
};
