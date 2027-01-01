// Sends a new level to the graphics card before anybody sees it: shaders, textures and shapes. Otherwise the first look into each room, the first
// explosion and the first vehicle would each hold up a frame.
import * as THREE from 'three';

const pause = () => new Promise(r => setTimeout(r));

/** extras: things that only turn up later in a match; they are drawn once, out of sight, and taken out again. Answers false as soon as going() does. */
export async function warmUp(renderer, world, camera, extras, going) {
  const { scene, plan } = world, box = new THREE.Group(); if (extras.length) box.add(...extras); box.scale.setScalar(1e-4); scene.add(box); const out = [];
  try {
    await Promise.race([renderer.compileAsync(scene, camera), new Promise(r => setTimeout(r, 8000))]); if (!going()) return false;
    const seen = new Set(); let t = performance.now();
    for (const list of textures(scene)) if (!seen.has(list)) { seen.add(list); renderer.initTexture(list); if (performance.now() - t > 12) { await pause(); if (!going()) return false; t = performance.now(); } }
    // Drawn into a corner of nothing that passes for the screen, so that the same shaders are used.
    const rt = new THREE.WebGLRenderTarget(8, 8); rt.isXRRenderTarget = true; rt.texture.colorSpace = renderer.outputColorSpace; const groups = plan ? [...plan.rooms, ...plan.doors].map(r => r.group) : [null];
    const hidden = []; scene.traverse(o => { if (o.isMesh || o.isPoints || o.isLine) { hidden.push([o, o.visible, o.frustumCulled]); if (!o.isInstancedMesh || o.count) o.visible = true; o.frustumCulled = false; } }); out.push(() => { for (const [o, v, f] of hidden) { o.visible = v; o.frustumCulled = f; } rt.dispose(); });
    for (const g of groups) {
      for (const o of groups) if (o) o.visible = o === g; world.shadow.before(renderer); const old = renderer.getRenderTarget(); renderer.setRenderTarget(rt); renderer.render(scene, camera); renderer.setRenderTarget(old);
      if (g) { await pause(); if (!going()) return false; }
    }
    for (const o of groups) if (o) o.visible = true; return true;
  } finally { world.shadow.forget(); for (const f of out) f(); scene.remove(box); for (const o of extras) o.userData.dispose?.(); }
}
function textures(scene) { const all = new Set(); scene.traverse(o => { for (const m of [o.material || []].flat()) for (const k in m) if (m[k]?.isTexture && m[k].image) all.add(m[k]); }); return all; }
