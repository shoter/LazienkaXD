// What a player's soldier does with keys and mouse: walking, weapons, driving. The same code runs for the player of the offline game and,
// in the hosted version, on the server for everyone and on each client ahead of the server's answer. So nothing in here may ask for the camera or the page.
import * as THREE from 'three';
import { WEAPONS } from './classes.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class Control {
  /** on.play(name, vol): a sound of the player's own; on.kick(weapon): a shot was fired. */
  constructor(game, on) { this.game = game; this.on = on; this.fireT = .3; this.recoil = 0; this.walked = 0; this.dir = V(); }
  /** Ready for the next soldier. */
  reset() { this.fireT = .3; this.recoil = 0; }
  /** Something done once at the press of a key: 'weapon' (with its name), 'reload' or 'nade'. */
  press(s, what, arg) { if (what === 'weapon') this.swap(s, arg); else if (what === 'reload') this.reload(s); else if (what === 'nade') this.nade(s); }
  swap(s, w) { if (s.weapon === w) return; s.weapon = w; s.reloadT = 0; this.fireT = .3; s.m.setKind(w); this.on.play('click', .7); if (!s.ammo[w][0]) this.reload(s); } // the tool has nothing to load
  reload(s) { const w = WEAPONS[s.weapon], a = s.ammo[s.weapon]; if (s.reloadT > 0 || a[0] >= w.mag || a[1] <= 0) return; s.reloadT = w.reload; this.on.play('reload', .8); }
  nade(s) { if (s.nades <= 0) return; s.nades--; this.game.grenade(s, V(s.pos.x, s.pos.y + 1.7, s.pos.z), this.dir.clone().multiplyScalar(19).add(V(0, 5.5, 0))); this.on.play('click', .8); }
  /** Where the view points, recoil included. */
  look(q) { const p = clamp(q.pitch + this.recoil, -1.4, 1.4); return this.dir.set(-Math.sin(q.yaw) * Math.cos(p), Math.sin(p), -Math.cos(q.yaw) * Math.cos(p)); }
  /**
   * One step. q: keys (a Set of key codes), yaw and pitch of the view, aimPt (what the crosshair is on), fire (held), click (pressed since the last step), aim.
   * A vehicle may turn the view: q.yaw and q.pitch change then.
   */
  step(s, q, dt) {
    if (s.vehicle) { q.fire = q.fire || q.click; this.game.fleet.cockpit.drive(s.vehicle, q, dt); s.speed = 0; return; }
    if (!s.alive || s.downT > 0) return; this.look(q); this.walk(s, q, dt); this.work(s, q, dt);
  }
  walk(s, q, dt) {
    const g = this.game, { keys, yaw } = q, run = keys.has('ShiftLeft') && !q.aim && !q.fire;
    let f = (keys.has('KeyW') || keys.has('ArrowUp')) - (keys.has('KeyS') || keys.has('ArrowDown')), r = (keys.has('KeyD') || keys.has('ArrowRight')) - (keys.has('KeyA') || keys.has('ArrowLeft'));
    const l = Math.hypot(f, r) || 1, sp = (run && f > 0 ? 9 : q.aim ? 3.4 : 6.2) * g.slowAt(s.pos); f /= l; r /= l;
    const vx = (-Math.sin(yaw) * f + Math.cos(yaw) * r) * sp, vz = (-Math.cos(yaw) * f - Math.sin(yaw) * r) * sp, k = Math.min(1, dt * (s.grounded ? 14 : 4)); s.vel.x += (vx - s.vel.x) * k; s.vel.z += (vz - s.vel.z) * k;
    if (keys.has('Space') && s.grounded) { s.vel.y = 9; s.grounded = false; }
    const x = s.pos.x, z = s.pos.z; g.move(s, s.vel.x, s.vel.z, dt); s.speed = Math.hypot(s.pos.x - x, s.pos.z - z) / dt; s.backwards = f < 0; s.yaw = yaw + Math.PI; s.pitch = q.pitch;
  }
  work(s, q, dt) {
    const g = this.game, { on } = this;
    if (s.grounded) { this.walked += s.speed * dt; if (this.walked > 2.4) { this.walked = 0; const wet = g.slowAt(s.pos) < 1; on.play(wet ? 'splash' : 'step', wet ? .4 : .5); if (wet) g.fx.emit(s.pos.x, s.pos.y + .1, s.pos.z, 5, 0xbfe3ef, 3, .07, .4, .9); } }
    this.recoil *= Math.exp(-dt * 9); this.fireT -= dt;
    if (s.reloadT > 0 && (s.reloadT -= dt) <= 0) { const w = WEAPONS[s.weapon], a = s.ammo[s.weapon], n = Math.min(w.mag - a[0], a[1]); a[0] += n; a[1] -= n; }
    s.fixing = false; if (s.healT > 0) return; const w = WEAPONS[s.weapon];
    if (w.tool) { const v = q.fire && g.broken(s, s.yaw); s.fixing = !!v && g.repair(s, v, dt); } else if (q.fire && w.auto || q.click) this.shoot(s, q);
  }
  shoot(s, q) {
    const g = this.game, { on } = this, w = WEAPONS[s.weapon], a = s.ammo[s.weapon];
    if (s.reloadT > 0 || this.fireT > 0) return; if (a[0] <= 0) { on.play('click', .6); this.fireT = .25; this.reload(s); return; }
    a[0]--; this.fireT = w.rate; s.m.fire(); const from = g.muzzle(s);
    // Something solid between muzzle and target point: fire from the head instead of into cover.
    const d = q.aimPt.clone().sub(from), l = d.length(); if (l < 1.5) d.copy(this.dir); else { d.divideScalar(l); if (g.field.ray(from, d, Math.min(l - .4, 3), .15) < Math.min(l - .4, 3)) { from.set(s.pos.x, s.pos.y + 1.75, s.pos.z); d.copy(q.aimPt).sub(from).normalize(); } }
    const sp = (q.aim ? (w.zoomSpread ?? w.spread * .4) : w.spread) * (s.speed > 1 ? 1.5 : 1); d.x += (Math.random() - .5) * 2 * sp; d.y += (Math.random() - .5) * 2 * sp; d.z += (Math.random() - .5) * 2 * sp; d.normalize();
    if (w.rocket) g.rocket(s, from, d, w.dmg); else { g.hitscan(s, from, d, w.dmg, 130); on.play(w.sound, .8); g.fx.emit(from.x, from.y, from.z, 2, 0xffd36b, 2, .08, .08, .2, 0); }
    this.recoil += w.recoil; on.kick(w); if (a[0] <= 0) this.reload(s);
  }
}
