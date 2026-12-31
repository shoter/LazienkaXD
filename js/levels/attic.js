// An attic room under a roof slope: window side to the right (+x), low wall under the slope ahead (+z). All numbers are metres.
import { card } from './index.js';
import { ROOM, roofAt, roomLight, buildShell, finishShell } from './attic/shell.js';
import { Craft } from './attic/craft.js';
import { buildWindowSide } from './attic/window-side.js';
import { buildTvSide } from './attic/tv-side.js';
import { LAYOUT, buildBattle } from './attic/battle.js';

export default {
  ...card('attic'),
  halfX: ROOM.frame, halfZ: ROOM.knee, ceiling: ROOM.top, ceilingAt: (x, z) => roofAt(z), far: 60,
  ...LAYOUT, // flags, spawns, pickups and the robot vacuum
  background: 0xdfe6e6, fog: { color: 0xb9b2ac, near: 5, far: 22 },
  lighting: {
    exposure: .95, environment: .3, hemi: { sky: 0xdfe8ec, ground: 0x9a8f88, intensity: .6 },
    sun: { color: 0xf2f6ff, intensity: 1.05, dir: [1, 1.25, -.25] }, // soft daylight from the window side
    lamps: [{ x: -1.35, y: .9, z: 1.75, color: 0xff2030, intensity: 26, range: 1.5 }, { x: 1.55, y: 1.0, z: 1.7, color: 0xff2030, intensity: 18, range: 1.2 }],
  },
  text: { win: ['Attic secured', 'The Tan army is out of the room.'], lose: ['Overrun', 'Tan holds the attic. Regroup and try again.'] },
  menuCamera(t) { const a = t * .045; return { position: [.75 + Math.sin(a) * .55, 1.25 + Math.sin(t * .11) * .08, .1 + Math.cos(a) * .9], lookAt: [.35 - Math.sin(a) * .9, .45, -Math.cos(a) * 1.2], fov: 62 }; },
  thumbCamera: { position: [-.5, 1.35, -1.6], lookAt: [.75, .55, 1.1], fov: 62 },
  build(kit, scene) {
    kit.as = 'slab'; // furniture leaves the space beneath it open; pieces that touch the floor fuse with it
    const light = roomLight(), M = buildShell(kit, scene), room = { M, light, ROOM, roofAt, craft: new Craft(kit) };
    const live = [buildWindowSide(kit, scene, room), buildTvSide(kit, scene, room)].filter(Boolean);
    const { rover } = buildBattle(kit, scene, room); finishShell(kit, scene, light);
    return { rover, update: (dt, t) => live.forEach(l => l.update?.(dt, t)), dispose: () => live.forEach(l => l.dispose?.()) };
  },
};
