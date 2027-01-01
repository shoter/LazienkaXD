// The sun's shadow map, in two halves. Depth has 16 bits; red and green hold what never moves, blue and alpha what does. The first half is only drawn again
// when the light or the rooms in sight change, the second one in every frame. One look at a pixel gives both, and the nearer one counts.
import * as THREE from 'three';

{ // Three.js packs depth into all four parts of a pixel. This has to happen before the first material is made ready.
  const a = 'gl_FragColor = packDepthToRGBA( fragCoordZ );', b = 'float depth = unpackRGBAToDepth( texture2D( depths, uv ) );', { ShaderLib, ShaderChunk } = THREE;
  if (!ShaderLib.depth.fragmentShader.includes(a) || !ShaderChunk.shadowmap_pars_fragment.includes(b)) throw new Error('This version of three.js packs shadows in another way');
  ShaderLib.depth.fragmentShader = ShaderLib.depth.fragmentShader.replace(a, 'float far255 = clamp( fragCoordZ, 0., 1. ) * 255.; gl_FragColor = vec4( floor( far255 ) / 255., fract( far255 ), floor( far255 ) / 255., fract( far255 ) );');
  ShaderChunk.shadowmap_pars_fragment = ShaderChunk.shadowmap_pars_fragment.replace(b, 'vec4 both = texture2D( depths, uv ); float depth = min( both.r + both.g / 255., both.b + both.a / 255. );');
}

const CELL = 24; // game units: pieces of this size are left out when the light does not reach them

{ // Light that cannot arrive is not worked out: no shadow on faces turned away from the sun, and nothing for an explosion's light that is out or too far away.
  const { ShaderChunk } = THREE, at = ShaderChunk.lights_fragment_begin, spot = at.indexOf('#if ( NUM_SPOT_LIGHTS'), call = /RE_Direct\( directLight, [^;]*;/;
  ShaderChunk.lights_fragment_begin = at.slice(0, spot).replace(call, m => `if ( directLight.visible ) { ${m} }`) + at.slice(spot).replace('( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap', '( receiveShadow && ( dot( geometryNormal, directLight.direction ) > 0. || dot( geometryClearcoatNormal, directLight.direction ) > 0. ) ) ? getShadow( directionalShadowMap');
}

/** Which triangles of a static mesh can be drawn without looking at its material. */
const plain = m => m.castShadow && m.isMesh && !m.isInstancedMesh && !m.isSkinnedMesh && !Array.isArray(m.material) && !(m.material.alphaTest > 0) && !m.material.alphaToCoverage;

/** Collects static meshes as bare positions, cut into cells. They stop throwing a shadow by themselves. */
function gather(meshes) {
  const out = []; for (const both of [false, true]) {
    const list = meshes.filter(m => plain(m) && (m.material.side === THREE.DoubleSide) === both); if (!list.length) continue;
    let verts = 0, corners = 0; for (const { geometry: g } of list) { verts += g.attributes.position.count; corners += g.index ? g.index.count : g.attributes.position.count; }
    let cells = 1; while (cells < verts * 2) cells *= 2; const table = new Int32Array(cells).fill(-1), P = new Float32Array(verts * 3), bits = new Uint32Array(P.buffer), parts = new Map(); let n = 0;
    for (const m of list) {
      const p = m.geometry.attributes.position.array, from = new Uint32Array(p.buffer, p.byteOffset, p.length), ix = m.geometry.index?.array, count = ix ? ix.length : p.length / 3, to = new Uint32Array(p.length / 3);
      for (let i = 0; i < to.length; i++) { const a = from[i * 3], b = from[i * 3 + 1], c = from[i * 3 + 2]; let h = Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791); h = (h ^ h >>> 15) & cells - 1; for (;;) { const e = table[h]; if (e < 0) { table[h] = n; bits[n * 3] = a; bits[n * 3 + 1] = b; bits[n * 3 + 2] = c; to[i] = n++; break; } if (bits[e * 3] === a && bits[e * 3 + 1] === b && bits[e * 3 + 2] === c) { to[i] = e; break; } h = h + 1 & cells - 1; } }
      for (let i = 0; i < count; i += 3) { const a = to[ix ? ix[i] : i], b = to[ix ? ix[i + 1] : i + 1], c = to[ix ? ix[i + 2] : i + 2]; if (a === b || b === c || a === c) continue; const k = Math.floor(P[a * 3] / CELL) * 4096 + Math.floor(P[a * 3 + 2] / CELL); let l = parts.get(k); if (!l) parts.set(k, l = []); l.push(a, b, c); }
      m.castShadow = false;
    }
    const position = new THREE.BufferAttribute(P.slice(0, n * 3), 3);
    for (const l of parts.values()) { const g = new THREE.BufferGeometry(), box = new THREE.Box3(), v = new THREE.Vector3(); g.setAttribute('position', position); g.setIndex(new THREE.BufferAttribute(n < 65536 ? Uint16Array.from(l) : Uint32Array.from(l), 1)); for (const i of l) box.expandByPoint(v.fromBufferAttribute(position, i)); g.boundingBox = box; g.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); out.push({ g, both }); }
  }
  return out;
}

/** Set up once for a renderer: things in world.shadow.only are drawn into the shadow map and nowhere else, and the still half is left alone. */
export function splitShadows(renderer, current) {
  const map = renderer.shadowMap, draw = map.render;
  map.render = (lights, scene, camera) => {
    const s = current(); if (!lights.length || s?.scene3 !== scene) return draw.call(map, lights, scene, camera);
    for (const o of s.only) o.visible = o.count > 0; only(renderer, false, () => draw.call(map, lights, scene, camera)); for (const o of s.only) o.visible = false;
  };
}
/** Draw into one half of the colours: still or moving. */
function only(renderer, still, fn) {
  const gl = renderer.getContext(), { color } = renderer.state.buffers; color.setMask(true); color.setLocked(true); gl.colorMask(still, still, !still, !still);
  try { fn(); } finally { color.setLocked(false); gl.colorMask(true, true, true, true); }
}

export class SunShadow {
  /** groups: [[room or null, its static meshes]]. Without a room they always count. */
  constructor(scene, sun, plan, groups) {
    this.scene3 = scene; this.sun = sun; this.plan = plan; this.scene = new THREE.Scene(); this.key = null; this.only = [];
    this.mats = [THREE.BackSide, THREE.DoubleSide].map(side => new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side, blending: THREE.NoBlending }));
    this.groups = groups.map(([room, meshes]) => { const o = new THREE.Group(); for (const { g, both } of gather(meshes)) { const m = new THREE.Mesh(g, this.mats[+both]); m.matrixAutoUpdate = false; o.add(m); } this.scene.add(o); return [room, o]; });
  }
  /** Before the picture is drawn, after the rooms in sight are known. */
  before(renderer) {
    const { sun, plan } = this, { shadow } = sun; if (!sun.castShadow || !renderer.shadowMap.enabled) return;
    const n = shadow.mapSize.x; if (shadow.map && shadow.map.width !== n) { shadow.map.dispose(); shadow.map = null; }
    if (!shadow.map) { shadow.map = new THREE.WebGLRenderTarget(n, n, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); shadow.camera.updateProjectionMatrix(); this.key = null; }
    sun.updateMatrixWorld(); sun.target.updateMatrixWorld(); shadow.updateMatrices(sun); let key = String(shadow.camera.right); const e = shadow.camera.matrixWorldInverse.elements; for (let i = 0; i < 16; i++) key += ' ' + e[i].toFixed(4); if (plan) for (const [room] of this.groups) key += room && !room.group.visible ? '-' : '+';
    if (key === this.key) return; this.key = key; for (const [room, o] of this.groups) o.visible = !room || room.group.visible;
    const a = renderer.getClearAlpha(), t = renderer.getRenderTarget(); renderer.getClearColor(old); renderer.setClearColor(0xffffff, 1); renderer.setRenderTarget(shadow.map);
    only(renderer, true, () => { renderer.clear(); const auto = renderer.autoClear; renderer.autoClear = false; renderer.render(this.scene, shadow.camera); renderer.autoClear = auto; }); renderer.setRenderTarget(t); renderer.setClearColor(old, a);
  }
  /** The graphics card has lost everything. */
  forget() { this.key = null; }
  dispose() { for (const m of this.mats) m.dispose(); for (const [, o] of this.groups) for (const m of o.children) m.geometry.dispose(); }
}
const old = new THREE.Color();
