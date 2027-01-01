import * as THREE from 'three';
const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p3 = new THREE.Vector3(), s3 = new THREE.Vector3(), mid = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);

export class FX {
  /** crowd: more of everything for a big battle. */
  constructor(parent, field, crowd = false) {
    const MAX = this.max = crowd ? 1100 : 700, lines = crowd ? 170 : 50;
    const scene = this.group = new THREE.Group(); parent.add(scene); this.field = field; this.parts = []; this.head = 0;
    this.inst = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ roughness: .5 }), MAX);
    this.inst.frustumCulled = false; const c = new THREE.Color(1, 1, 1); m4.makeScale(0, 0, 0);
    for (let i = 0; i < MAX; i++) { this.inst.setMatrixAt(i, m4); this.inst.setColorAt(i, c); this.parts.push({ life: 0 }); } scene.add(this.inst);
    // Tracers in one draw call; the fourth number of a colour is how opaque its line is.
    const tg = new THREE.BoxGeometry(.035, .035, 1); this.glow = new THREE.InstancedBufferAttribute(new Float32Array(lines * 4).fill(1), 4); tg.setAttribute('color', this.glow); this.lines = new THREE.InstancedMesh(tg, new THREE.MeshBasicMaterial({ color: 0xfff2b0, vertexColors: true, transparent: true, depthWrite: false }), lines); this.lines.frustumCulled = false; this.lines.visible = false; scene.add(this.lines);
    this.tracers = Array.from({ length: lines }, (_, i) => { this.lines.setMatrixAt(i, m4); this.glow.setW(i, 0); return { life: 0 }; }); this.ti = 0;
    const bg = new THREE.SphereGeometry(1, 20, 14); this.blasts = Array.from({ length: crowd ? 16 : 8 }, () => { const m = new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ color: 0xffc05a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); m.visible = false; scene.add(m); return { m, life: 0 }; }); this.bi = 0;
    this.flash = new THREE.PointLight(0xffb054, 0, 26, 1.6); scene.add(this.flash);
    this.col = c;
  }
  emit(x, y, z, n, color, speed, size, life, up = .5, grav = 16) {
    if (this.skip?.(x, z)) return; const MAX = this.max;
    for (let i = 0; i < n; i++) {
      const p = this.parts[this.head], a = Math.random() * 6.283, v = speed * (.3 + Math.random() * .7), k = Math.random();
      Object.assign(p, { x, y, z, vx: Math.cos(a) * v * k, vz: Math.sin(a) * v * k, vy: v * (up + Math.random() * .7), size: size * (.5 + Math.random()), life: life * (.6 + Math.random() * .5), grav, r: Math.random() * 6 }); p.max = p.life;
      this.col.setHex(color); this.col.multiplyScalar(.8 + Math.random() * .4); this.inst.setColorAt(this.head, this.col); this.head = (this.head + 1) % MAX;
    }
    this.inst.instanceColor.needsUpdate = true;
  }
  tracer(a, b) {
    if (this.skip?.(a.x, a.z) && this.skip(b.x, b.z)) return; const i = this.ti = (this.ti + 1) % this.tracers.length, d = mid.copy(b).sub(a), l = d.length(); if (l < .5) return;
    p3.copy(a).addScaledVector(d, .5); this.lines.setMatrixAt(i, m4.compose(p3, q.setFromUnitVectors(Z, d.normalize()), s3.set(1, 1, l))); this.lines.instanceMatrix.needsUpdate = true; this.tracers[i].life = .07;
  }
  blast(x, y, z, r) {
    const b = this.blasts[this.bi = (this.bi + 1) % this.blasts.length]; b.m.position.set(x, y, z); b.m.visible = true; b.life = .32; b.r = r;
    this.flash.position.set(x, y + 1, z); this.flash.intensity = 500;
    this.emit(x, y + .2, z, 26, 0xffa53c, 11, .16, .5, .5); this.emit(x, y + .2, z, 26, 0x5b5852, 6, .34, 1.1, .8, 2);
  }
  update(dt) {
    let any = false, lit = false;
    for (let i = 0; i < this.max; i++) {
      const p = this.parts[i]; if (p.life <= 0) continue; any = true; p.life -= dt; const y0 = p.y; p.vy -= p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.r += dt * 8;
      if (p.vy > 0 && p.y > this.field.headroom(p.x, p.z, y0)) { p.y = y0; p.vy *= -.35; }
      const g = this.field.height(p.x, p.z, y0) + p.size * .5; if (p.y < g && p.vy < 0) { if (g - p.y > .7) { p.vx *= -.4; p.vz *= -.4; } else { p.y = g; p.vy *= -.35; p.vx *= .6; p.vz *= .6; } }
      const s = p.life <= 0 ? 0 : p.size * Math.min(1, p.life / p.max * 2); m4.compose(p3.set(p.x, p.y, p.z), q.setFromEuler(e.set(p.r, p.r * .7, 0)), s3.set(s, s, s)); this.inst.setMatrixAt(i, m4);
    }
    if (any) this.inst.instanceMatrix.needsUpdate = true;
    for (const [i, t] of this.tracers.entries()) if (t.life > 0) { lit = true; t.life -= dt; this.glow.setW(i, Math.max(0, Math.min(1, t.life * 12))); } this.lines.visible = lit; if (lit) this.glow.needsUpdate = true;
    for (const b of this.blasts) if (b.life > 0) { b.life -= dt; const k = 1 - b.life / .32; b.m.scale.setScalar(b.r * (.25 + k * .75)); b.m.material.opacity = (1 - k) * .9; if (b.life <= 0) b.m.visible = false; }
    this.flash.intensity = Math.max(0, this.flash.intensity - dt * 2500);
  }
}
