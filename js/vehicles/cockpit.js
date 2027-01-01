// The player in a vehicle: controls, camera, and what the HUD says. main.js calls it while pl.vehicle is set.
import * as THREE from 'three';
import { turnTo } from './fleet.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), pivot = V(), back = V(), dir = V(), to = V(), from = V();
const BACK = { jeep: [7.5, 1.7], tank: [9.5, 2.3], apc: [9.5, 2.3], fighter: [9.5, 2.2], bomber: [12.5, 3], transport: [12.5, 3] }; // camera: distance behind, height over the seat

export class Cockpit {
  constructor(fleet) {
    this.f = fleet; const m = this.ring = new THREE.Mesh(new THREE.RingGeometry(.82, 1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd36b, transparent: true, opacity: .85, depthWrite: false, toneMapped: false })); m.visible = false; fleet.g.troops.add(m);
  }
  /** io: keys (Set), yaw, pitch, aimPt, fire, aim. Changes io.yaw where the keys or a wall turn the view. */
  drive(v, io, dt) {
    const f = this.f, k = io.keys, on = (...c) => c.some(q => k.has(q)), gas = on('KeyW', 'ArrowUp') - on('KeyS', 'ArrowDown'), wheel = on('KeyA', 'ArrowLeft') - on('KeyD', 'ArrowRight'), s = v.spec, me = v.driver;
    if (v.plane) {
      if (v.state === 'roll') return; io.yaw += wheel * 1.7 * dt; const lift = on('Space') ? .5 : on('ShiftLeft', 'ControlLeft') ? -.5 : io.pitch;
      // A hand on the stick: close to a wall the plane leans to the free side, and the view follows slowly.
      if ((v.lookT = (v.lookT ?? 0) - dt) <= 0) { v.lookT = .07; const y = io.yaw + Math.PI, p = clamp(lift, -.9, .7), near = f.air.way(v, v.yaw, v.pitch, 30), far = 3 + v.speed * .75; v.help = near < far ? f.air.avoid(v, y, p) : null; }
      if (v.help && v.state !== 'climb') { const [y, p] = v.help; io.yaw += clamp(turnTo(io.yaw + Math.PI, y), -1, 1) * 3.2 * dt; if (!f.air.fly(v, y, p, gas > 0 ? .95 : .6, dt)) io.yaw += turnTo(io.yaw + Math.PI, v.yaw) * Math.min(1, dt * 9); } else
      if (!f.air.fly(v, io.yaw + Math.PI, v.state === 'climb' ? Math.max(lift, .5) : lift, gas > 0 ? 1.3 : gas < 0 ? .6 : 1, dt)) { const a = turnTo(io.yaw + Math.PI, v.yaw); io.yaw += a * Math.min(1, dt * 9); io.pitch *= .95; }
      else { const a = turnTo(io.yaw + Math.PI, v.yaw); if (Math.abs(a) > 1.5) io.yaw += (a - Math.sign(a) * 1.5) * Math.min(1, dt * 4); } // nobody aims backwards out of a plane
      if (s.bombs && io.fire) f.bomb(v, me); if (!s.guns) return; const w = v.guns[0]; if (!io.fire || w.wait > 0) return; w.wait = s.guns[0].rate; const c = Math.cos(v.pitch), nose = dir.set(Math.sin(v.yaw) * c, Math.sin(v.pitch), Math.cos(v.yaw) * c); to.copy(io.aimPt).sub(f.muzzle(v, v.shotN ?? 0, from)).normalize(); this.spray(v, 0, to.dot(nose) > .9 ? to : nose, me); return;
    }
    f.ground.move(v, gas, wheel, dt); from.set(v.pos.x, v.pos.y + s.h * .8, v.pos.z); to.copy(io.aimPt).sub(from); const off = f.ground.aim(v, Math.atan2(to.x, to.z), Math.atan2(to.y, Math.hypot(to.x, to.z)), dt);
    s.guns.forEach((q, n) => { const w = v.guns[n]; if (!(n ? io.aim : io.fire) || w.wait > 0) return; const m = f.muzzle(v, 0, from), c = Math.cos(v.aimPitch); if (off < .12) dir.copy(io.aimPt).sub(m).normalize(); else dir.set(Math.sin(v.aimYaw) * c, Math.sin(v.aimPitch), Math.cos(v.aimYaw) * c); w.wait = q.rate; this.spray(v, n, dir, me); });
  }
  spray(v, n, d, me) { const q = v.spec.guns[n], e = q.err * (q.shell ? .15 : .45), a = d.clone(); a.x += (Math.random() - .5) * 2 * e; a.y += (Math.random() - .5) * 2 * e; a.z += (Math.random() - .5) * 2 * e; this.f.fire(v, n, a.normalize(), me); }
  /** Camera behind the vehicle along the view, pulled in where a wall is. Writes the position; answers where the view starts. */
  camera(v, out, aimDir, zoom) {
    const fd = this.f.g.field, [d, h] = BACK[v.kind], seat = v.m.userData.seat?.position; pivot.set(v.pos.x, v.pos.y + Math.max(v.spec.h, seat?.y ?? 0) + .3, v.pos.z);
    const up = fd.ray(pivot, back.set(0, 1, 0), h + .4, .15); pivot.y += Math.max(0, Math.min(h, up - .4)); back.copy(aimDir).negate(); const far = d * (zoom ? .8 : 1), r = fd.ray(pivot, back, far + .5, .15); out.copy(pivot).addScaledVector(back, Math.max(0, Math.min(far, r - .5)));
    for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { back.set(x, 0, z); out.addScaledVector(back, fd.ray(out, back, .25, .05) - .25); } const low = fd.heightNear(out.x, out.z, out.y) + .35; if (low > out.y && low - out.y < 1.2) out.y = low; this.clear(v, out); return pivot;
  }
  /** Buildings that stand between the camera and the vehicle, or under the camera, are not drawn: otherwise a new vehicle starts behind the roof of its factory. A plane keeps its strip in sight. */
  clear(v, eye) {
    for (const y of this.f.yards) {
      const sn = Math.sin(y.yaw), cs = Math.cos(y.yaw), [w, h, l] = y.size; let hide = false; if (!(v.plane && y.type === 'airport') && Math.hypot(eye.x - y.x, eye.z - y.z) < 24) for (let i = 0; i <= 10 && !hide; i++) { const t = i / 10, x = eye.x + (v.pos.x - eye.x) * t - y.x, z = eye.z + (v.pos.z - eye.z) * t - y.z, up = eye.y + (v.pos.y + 1 - eye.y) * t - y.y; hide = Math.abs(x * cs - z * sn) < w / 2 + .5 && Math.abs(x * sn + z * cs) < l / 2 + .5 && up < h + 3.5; }
      y.model.visible = !hide;
    }
  }
  /** Circle where a bomb would land. */
  mark(v) { const on = !!(v?.spec.bombs && v.state !== 'roll'); this.ring.visible = on; if (!on) return; this.f.target(v, this.ring.position); this.ring.position.y = this.f.g.field.heightNear(this.ring.position.x, this.ring.position.z, this.ring.position.y + .5) + .12; const k = v.spec.bombs.radius * .6; this.ring.scale.set(k, 1, k); this.ring.material.opacity = v.bombs > 0 ? .85 : .3; }
  /** Texts for the HUD. */
  words(v) {
    const s = v.spec, w = v.guns[0], squad = !s.squad ? '' : v.squadT > 0 ? `Squad in ${Math.ceil(v.squadT)} s` : 'Squad ready: press F', main = s.bombs ? s.bombs.name : s.guns?.[0].name ?? 'Unarmed';
    return { hp: v.hp / s.hp, name: s.label, mag: s.bombs ? String(v.bombs) : !s.guns ? '–' : s.guns[0].shell && w.wait > 0 ? '··' : '∞', gun: s.guns?.[0].shell && w.wait > 0 ? 'Reloading' : main, squad,
      help: v.plane ? [['Mouse', 'Steer'], ['W S', 'Speed'], ['A D', 'Turn'], ['Space', 'Climb'], ...s.guns || s.bombs ? [['Left', s.bombs ? 'Drop bomb' : 'Fire']] : [], ...s.squad ? [['F', 'Drop squad']] : [], ['E', 'Bail out']] : [['WASD', 'Drive'], ['Left', s.guns[0].name], s.guns[1] ? ['Right', s.guns[1].name] : ['Right', 'Zoom'], ...s.squad ? [['F', 'Squad out']] : [], ['E', 'Get out']] };
  }
}
