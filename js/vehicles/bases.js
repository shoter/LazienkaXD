// War factories and airports: puts the models into the level and makes them solid.
import { S } from '../kit.js';
import { makeFactory, makeAirport } from './models.js';

/** Before the collision field is finished. One entry per building, in game units. */
export function placeBases(level, kit, scene, plan) {
  return level.bases.buildings.map(b => {
    const y = (b.y ?? 0) * S, x = b.x * S, z = b.z * S, yaw = (b.turn ?? 0) * Math.PI / 2, model = b.type === 'airport' ? makeAirport(-1) : makeFactory(-1); model.position.set(x, y, z); model.rotation.y = yaw;
    kit.place({ x: b.x, y: b.y ?? 0, z: b.z, ry: yaw }, () => { for (const q of model.userData.boxes ?? []) kit.blocker(...q.map(v => v / S), 'slab'); });
    (plan?.roomAt(x, z)?.group ?? scene).add(model); model.updateMatrixWorld(true); const door = model.userData.door; return { flag: b.flag, type: b.type, x, y, z, yaw, model, size: model.userData.size, door, shut: door?.position.y };
  });
}
