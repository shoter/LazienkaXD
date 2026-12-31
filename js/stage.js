// Turns a level description into a scene ready to play in, and takes it down again.
import * as THREE from 'three';
import { Kit, S } from './kit.js';
import { LEVELS } from './levels/index.js';

/** Load a level's module. Nothing is built yet. */
export async function fetchLevel(id) {
  const entry = LEVELS.find(l => l.id === id); if (!entry) throw new Error(`No level called ${id}`);
  return (await entry.load()).default;
}

export function buildStage(level, environment) {
  const scene = new THREE.Scene(), L = level.lighting, kit = new Kit(level, scene);
  scene.background = new THREE.Color(level.background); if (level.fog) scene.fog = new THREE.Fog(level.fog.color, level.fog.near * S, level.fog.far * S);
  scene.environment = environment; scene.environmentIntensity = L.environment;
  scene.add(new THREE.HemisphereLight(L.hemi.sky, L.hemi.ground, L.hemi.intensity));
  const sun = new THREE.DirectionalLight(L.sun.color, L.sun.intensity), sunDir = new THREE.Vector3(...L.sun.dir).normalize(); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { near: 1, far: 130 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .09; sun.shadow.intensity = L.sun.shadow ?? 1; scene.add(sun, sun.target);
  for (const l of L.lamps || []) { const p = new THREE.PointLight(l.color, l.intensity, l.range * S, l.decay ?? 1.7); p.position.set(l.x * S, l.y * S, l.z * S); scene.add(p); }
  const live = level.build(kit, scene) || {}; kit.finish();
  const puddles = kit.puddles(level.puddles), hazards = (level.hazards || []).map(h => ({ slow: 1, dps: 0, ...h, x: h.x * S, y: (h.y || 0) * S, z: h.z * S, r: h.r * S }));
  const drips = (level.leaks?.drips || []).map(d => ({ x: d.x * S, z: d.z * S, top: d.top * S, floor: (d.floor ?? .0025) * S }));
  const wide = Math.ceil(Math.max(kit.hx, kit.hz) + 5);
  return {
    level, scene, field: kit.field, puddles, wet: [...puddles, ...hazards], drips, sun,
    update: live.update, rover: live.rover,
    /** Shadows follow a point closely in play, or cover the whole room. */
    aimSun(at) {
      const c = sun.shadow.camera, half = at ? 30 : wide; if (c.right !== half) { Object.assign(c, { left: -half, right: half, top: half, bottom: -half }); c.updateProjectionMatrix(); }
      sun.target.position.set(at ? Math.round(at.x) : 0, 0, at ? Math.round(at.z) : 0); sun.position.copy(sun.target.position).addScaledVector(sunDir, 70);
    },
    /** Free everything on the graphics card. Shared soldier models upload again by themselves when next drawn. */
    dispose() {
      live.dispose?.();
      scene.traverse(o => {
        o.geometry?.dispose(); if (o.isInstancedMesh || o.isLight) o.dispose();
        for (const m of [o.material || []].flat()) { for (const v of Object.values(m)) if (v?.isTexture) v.dispose(); m.dispose(); }
      });
      scene.environment = null; scene.clear();
    },
  };
}
