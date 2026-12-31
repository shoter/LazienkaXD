// The attic room as one room of a bigger level: shell and furniture, without the flags, ramps and cover of the attic level.
// Its doorway to the hall is open; the level lists it as { rooms: ['attic', ...], at: 'attic', ...ATTIC_DOOR }.
import { ROOM as R, roofAt, roomLight, buildShell, finishShell } from './shell.js';
import { Craft } from './craft.js';
import { buildWindowSide } from './window-side.js';
import { buildTvSide } from './tv-side.js';

/** The doorway through the wall, in the room's metres. */
export const ATTIC_DOOR = { x0: R.hall, z0: R.doorway[0], x1: R.sofa, z1: R.doorway[1], top: R.doorH };

/**
 * Room for level.rooms. place: { id, name, x, z, turn, ... } as for any room. day: daylight left, 1 = as in the attic level.
 * lamp: what lights it instead. holes: doors of the level through the wall beside the bookshelves, cut out of it. extra(kit, group, parts): the level's own additions, in the room's metres.
 */
export function atticRoom({ day = .05, fill = .32, lamp = { x: .6, y: 2.2, z: -.6, color: 0xffe2bd, power: .9 }, holes = [], extra, ...place } = {}) {
  return {
    id: 'attic', name: 'Attic room', ceiling: R.top, ceilingAt: (x, z) => roofAt(z), ambient: .42, lamps: lamp ? [{ ...lamp, reach: 2.2 }] : [], ...place,
    bounds: [[R.sofa, R.door, R.window, R.knee], [R.step, R.corner, R.sofa, R.knee], [R.niche, R.stepZ, R.step, R.knee], [R.window, R.recess[0], R.frame, R.recess[1]]],
    build(kit, group) {
      const light = roomLight(), o = { hall: false, day, holes: holes.filter(h => h.rooms.includes('attic')) }; Object.assign(light, { day, fill, lamps: lamp ? [lamp] : [] }); buildShell(kit, group, o); const parts = { light, craft: new Craft(kit) };
      buildWindowSide(kit, parts); buildTvSide(kit, parts); const live = extra?.(kit, group, parts); finishShell(kit, group, light, o); return live;
    },
  };
}
