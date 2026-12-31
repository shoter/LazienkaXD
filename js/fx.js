import * as THREE from 'three';
const MAX = 700, m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p3 = new THREE.Vector3(), s3 = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);

export class FX {
  constructor(parent, field) {
    const scene = this.group = new THREE.Group(); parent.add(scene); this.field = field; this.parts = []; this.head = 0;
    this.inst = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ roughness: .5 }), MAX);
    this.inst.frustumCulled = false; const c = new THREE.Color(1, 1, 1); m4.makeScale(0, 0, 0);
    for (let i = 0; i < MAX; i++) { this.inst.setMatrixAt(i, m4); this.inst.setColorAt(i, c); this.parts.push({ life: 0 }); } scene.add(this.inst);
    const tg = new THREE.BoxGeometry(.035, .035, 1); this.tracers = Array.from({ length: 50 }, () => { const m = new THREE.Mesh(tg, new THREE.MeshBasicMaterial({ color: 0xfff2b0, transparent: true, opacity: .85, depthWrite: false })); m.visible = false; scene.add(m); return { m, life: 0 }; }); this.ti = 0;
    const bg = new THREE.SphereGeometry(1, 20, 14); this.blasts = Array.from({ length: 8 }, () => { const m = new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ color: 0xffc05a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); m.visible = false; scene.add(m); return { m, life: 0 }; }); this.bi = 0;
    this.flash = new THREE.PointLight(0xffb054, 0, 26, 1.6); scene.add(this.flash);
    this.col = c;
  }
  emit(x, y, z, n, color, speed, size, life, up = .5, grav = 16) {
    for (let i = 0; i < n; i++) {
      const p = this.parts[this.head], a = Math.random() * 6.283, v = speed * (.3 + Math.random() * .7), k = Math.random();
      Object.assign(p, { x, y, z, vx: Math.cos(a) * v * k, vz: Math.sin(a) * v * k, vy: v * (up + Math.random() * .7), size: size * (.5 + Math.random()), life: life * (.6 + Math.random() * .5), grav, r: Math.random() * 6 }); p.max = p.life;
      this.col.setHex(color); this.col.multiplyScalar(.8 + Math.random() * .4); this.inst.setColorAt(this.head, this.col); this.head = (this.head + 1) % MAX;
    }
    this.inst.instanceColor.needsUpdate = true;
  }
  tracer(a, b) {
    const t = this.tracers[this.ti = (this.ti + 1) % this.tracers.length], d = p3.copy(b).sub(a), l = d.length(); if (l < .5) return;
    t.m.position.copy(a).addScaledVector(d, .5); t.m.quaternion.setFromUnitVectors(Z, d.normalize()); t.m.scale.set(1, 1, l); t.m.visible = true; t.life = .07;
  }
  blast(x, y, z, r) {
    const b = this.blasts[this.bi = (this.bi + 1) % this.blasts.length]; b.m.position.set(x, y, z); b.m.visible = true; b.life = .32; b.r = r;
    this.flash.position.set(x, y + 1, z); this.flash.intensity = 500;
    this.emit(x, y + .2, z, 26, 0xffa53c, 11, .16, .5, .5); this.emit(x, y + .2, z, 26, 0x5b5852, 6, .34, 1.1, .8, 2);
  }
  update(dt) {
    let any = false;
    for (let i = 0; i < MAX; i++) {
      const p = this.parts[i]; if (p.life <= 0) continue; any = true; p.life -= dt; const y0 = p.y; p.vy -= p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.r += dt * 8;
      if (p.vy > 0 && p.y > this.field.headroom(p.x, p.z, y0)) { p.y = y0; p.vy *= -.35; }
      const g = this.field.height(p.x, p.z, y0) + p.size * .5; if (p.y < g && p.vy < 0) { if (g - p.y > .7) { p.vx *= -.4; p.vz *= -.4; } else { p.y = g; p.vy *= -.35; p.vx *= .6; p.vz *= .6; } }
      const s = p.life <= 0 ? 0 : p.size * Math.min(1, p.life / p.max * 2); m4.compose(p3.set(p.x, p.y, p.z), q.setFromEuler(e.set(p.r, p.r * .7, 0)), s3.set(s, s, s)); this.inst.setMatrixAt(i, m4);
    }
    if (any) this.inst.instanceMatrix.needsUpdate = true;
    for (const t of this.tracers) if (t.life > 0) { t.life -= dt; t.m.material.opacity = t.life * 12; if (t.life <= 0) t.m.visible = false; }
    for (const b of this.blasts) if (b.life > 0) { b.life -= dt; const k = 1 - b.life / .32; b.m.scale.setScalar(b.r * (.25 + k * .75)); b.m.material.opacity = (1 - k) * .9; if (b.life <= 0) b.m.visible = false; }
    this.flash.intensity = Math.max(0, this.flash.intensity - dt * 2500);
  }
}
