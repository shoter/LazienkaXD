// Turns a level description into a scene ready to play in, and takes it down again.
import * as THREE from 'three';
import { Kit, S } from './kit.js';
import { Plan, settle } from './rooms.js';
import { SunShadow } from './shadows.js';
import { LEVELS } from './levels/index.js';

/** Load a level's module. Nothing is built yet. */
export async function fetchLevel(id) {
  const entry = LEVELS.find(l => l.id === id); if (!entry) throw new Error(`No level called ${id}`);
  return (await entry.load()).default;
}

/** step(done 0..1) is awaited between rooms, so that the page stays alive; when it answers false the build is given up and null returned. */
export async function buildStage(level, environment, step = () => true) {
  const plan = level.rooms ? new Plan(level) : null; if (plan) level = settle(level, plan);
  const scene = new THREE.Scene(), L = level.lighting, kit = new Kit(level, scene, plan);
  scene.background = new THREE.Color(level.background); if (level.fog) scene.fog = new THREE.Fog(level.fog.color, level.fog.near * S, level.fog.far * S);
  scene.environment = environment; scene.environmentIntensity = L.environment;
  scene.add(new THREE.HemisphereLight(L.hemi.sky, L.hemi.ground, L.hemi.intensity));
  const sun = new THREE.DirectionalLight(L.sun.color, L.sun.intensity), sunDir = new THREE.Vector3(...L.sun.dir).normalize(); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { near: 1, far: 130 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .05; sun.shadow.intensity = L.sun.shadow ?? 1; scene.add(sun, sun.target);
  for (const l of L.lamps || []) { const p = new THREE.PointLight(l.color, l.intensity, l.range * S, l.decay ?? 1.7); p.position.set(l.x * S, l.y * S, l.z * S); scene.add(p); }
  const live = [], keep = o => { if (o) live.push(o); };
  if (plan) {
    for (const [i, room] of plan.rooms.entries()) { scene.add(room.group); if (room.build) kit.inRoom(room, (group, r) => keep(room.build(kit, group, r))); if (!await step((i + 1) / (plan.rooms.length + 2))) { discard(scene, live); return null; } }
    for (const d of plan.doors) scene.add(d.group);
  }
  let bases = null, Fleet = null; if (level.bases) { const [b, f] = await Promise.all([import('./vehicles/bases.js'), import('./vehicles/fleet.js')]); bases = b.placeBases(level, kit, scene, plan); Fleet = f.Fleet; }
  if (level.build) keep(level.build(kit, scene, plan)); const shadow = new SunShadow(scene, sun, plan, kit.finish()); if (plan && !await step(1)) { discard(scene, live); return null; }
  const rover = live.find(l => l.rover)?.rover; if (rover && rover.parent !== scene) scene.add(rover);
  const puddles = kit.puddles(level.puddles), hazards = (level.hazards || []).map(h => ({ slow: 1, dps: 0, ...h, x: h.x * S, y: (h.y || 0) * S, z: h.z * S, r: h.r * S }));
  const drips = (level.leaks?.drips || []).map(d => ({ x: d.x * S, z: d.z * S, top: d.top * S, floor: (d.floor ?? .0025) * S }));
  const f = kit.field, wide = Math.ceil(Math.max(f.x1 - f.x0, f.z1 - f.z0) / 2 + 5), to = new THREE.Vector3(); let dir = null;
  return {
    level, scene, plan, field: kit.field, puddles, wet: [...puddles, ...hazards], drips, sun, shadow, rover, bases, Fleet,
    update(dt, t) { for (const l of live) l.update?.(dt, t); },
    /** Shadows follow a point closely in play, or cover the whole room. In a level made of rooms they fall away from the lamp of the room that point is in. */
    aimSun(at, eye) {
      if (plan) {
        at ??= eye; const room = plan.roomAt(at.x, at.z), l = room && plan.lampsOf(room)[0];
        if (l) { to.set(l.x - at.x, 0, l.z - at.z); to.setLength(Math.min(to.length(), l.y)).setY(l.y).normalize(); } else to.copy(sunDir); // never flatter than 45 degrees
        if (!dir) dir = to.clone(); else if (room) dir.lerp(to, .06).normalize();
        const c = sun.shadow.camera; if (c.right !== 30) { Object.assign(c, { left: -30, right: 30, top: 30, bottom: -30 }); c.updateProjectionMatrix(); }
        sun.target.position.set(Math.round(at.x), 0, Math.round(at.z)); sun.position.copy(sun.target.position).addScaledVector(dir, 70); return;
      }
      const c = sun.shadow.camera, half = at ? 30 : wide; if (c.right !== half) { Object.assign(c, { left: -half, right: half, top: half, bottom: -half }); c.updateProjectionMatrix(); }
      sun.target.position.set(at ? Math.round(at.x) : 0, 0, at ? Math.round(at.z) : 0); sun.position.copy(sun.target.position).addScaledVector(sunDir, 70);
    },
    /** Leave out rooms that cannot be in the camera's picture. */
    cull(camera) { plan?.cull(camera); },
    /** Free everything on the graphics card, except what the next level uses again. */
    dispose() { discard(scene, live); shadow.dispose(); },
  };
}

/**
 * Shapes and materials marked with userData.keep, such as the soldiers, stay on the graphics card. Three.js uploads a shape at most once a frame,
 * so one that is freed and drawn again straight away can miss its upload, and is then never seen again.
 */
function discard(scene, live) {
  for (const l of live) l.dispose?.();
  scene.traverse(o => {
    o.skeleton?.dispose();
    if (!o.geometry?.userData.keep) o.geometry?.dispose(); if (o.isInstancedMesh || o.isLight) o.dispose();
    for (const m of [o.material || []].flat()) if (!m.userData.keep) { for (const v of Object.values(m)) if (v?.isTexture) v.dispose(); m.dispose(); }
  });
  scene.environment = null; scene.clear();
}
