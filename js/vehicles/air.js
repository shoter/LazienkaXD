// Flying: a plane holds itself in the air and turns towards where it is told to go; walls push it away. The computer follows the sky's flow fields and makes attack runs.
import * as THREE from 'three';
import { turnTo } from './fleet.js';
import { CRUISE } from './sky.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rand = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.15, d0 = V(), o0 = V();
const YAWS = [0, .3, -.3, .65, -.65, 1.05, -1.05, 1.6, -1.6, 2.3, -2.3, 3.1];

export class Air {
  constructor(fleet) { this.f = fleet; }
  start(v) { v.state = 'roll'; v.from = v.pos.y; v.t = 0; v.goal = null; v.goalT = 0; v.hitT = 0; v.wantYaw = v.yaw; v.wantPitch = 0; v.avoidT = 0; v.awayT = 0; v.goY = CRUISE; }
  /** Free way ahead for the whole width of the plane. */
  way(v, yaw, pitch, far) { const f = this.f.g.field, c = Math.cos(pitch); d0.set(Math.sin(yaw) * c, Math.sin(pitch), Math.cos(yaw) * c); let r = far; const w = v.spec.w * .85; for (const k of [0, 1, -1]) { o0.set(v.pos.x + Math.cos(yaw) * w * k, v.pos.y + 1, v.pos.z - Math.sin(yaw) * w * k); r = Math.min(r, f.ray(o0, d0, r, .8)); if (r < 1.5) break; } return r; }
  fits(v, x, y, z, yaw) { const f = this.f.g.field, sn = Math.sin(yaw), cs = Math.cos(yaw), { w, l } = v.spec; for (const [a, b] of [[0, 1], [0, -1], [1, .1], [-1, .1], [.5, .1], [-.5, .1], [0, 0]]) if (f.solid(x + cs * w * a + sn * l * b, y + 1, z - sn * w * a + cs * l * b)) return false; return !f.solid(x, y + .1, z) && !f.solid(x, y + 2, z); }
  /** Turn towards a direction and fly on. gas: 0.6 to 1.3. */
  fly(v, yaw, pitch, gas, dt) {
    const s = v.spec, a = turnTo(v.yaw, yaw), rate = clamp(a * 3, -s.turn, s.turn), k = Math.min(1, dt * 4), g = this.f.g; v.rate = (v.rate ?? 0) + (rate - (v.rate ?? 0)) * Math.min(1, dt * 6); v.yaw += v.rate * dt; v.pitch += (clamp(pitch, -1, .8) - v.pitch) * k; v.roll += (clamp(-v.rate * .5, -.95, .95) - v.roll) * k; v.speed += clamp(gas * s.speed - v.speed, -9 * dt, 9 * dt);
    const c = Math.cos(v.pitch); v.vel.set(Math.sin(v.yaw) * c, Math.sin(v.pitch), Math.cos(v.yaw) * c).multiplyScalar(v.speed); const x = v.pos.x + v.vel.x * dt, z = v.pos.z + v.vel.z * dt; let y = v.pos.y + v.vel.y * dt; v.hitT -= dt;
    for (const o of this.f.list) if (o !== v && o.plane) { const a = v.pos.x - o.pos.x, b = v.pos.z - o.pos.z, d = Math.hypot(a, b), R = s.w + o.spec.w; if (d < R && Math.abs(v.pos.y - o.pos.y) < 3.2) y += (v.pos.y > o.pos.y || v.pos.y === o.pos.y && v.i > o.i ? 7 : -7) * dt; } // planes that meet pass above and below each other
    // Floor, tables and ceiling only carry it along; a wall hurts.
    const low = g.field.heightNear(x, z, v.pos.y + 1) + 1.2, high = g.field.headroom(x, z, v.pos.y + 1) - 3; if (y < low && low - y < 2.5) { y = Math.min(low, v.pos.y + 14 * dt); if (v.pitch < .05) v.pitch += dt * 3; } if (y > high && high > low) { y = Math.max(high, v.pos.y - 14 * dt); if (v.pitch > -.05) v.pitch -= dt * 3; }
    if (this.fits(v, x, y, z, v.yaw)) { v.pos.set(x, y, z); return true; } this.bounce(v, dt); return false;
  }
  /** Against a wall: turn to the side with the most room, lose some health, never get stuck. */
  bounce(v, dt) {
    let best = v.yaw, bv = -1; for (const q of YAWS) { const w = this.way(v, v.yaw + q, .05, 26) - Math.abs(q) * 2; if (w > bv) { bv = w; best = v.yaw + q; } } const before = v.yaw; v.yaw += clamp(turnTo(v.yaw, best), -7 * dt, 7 * dt); v.rate = 0; v.pitch *= .9; v.wantYaw = best; v.avoidT = .8; if (v.driver) this.f.g.hooks.turned?.(turnTo(before, v.yaw)); v.speed = Math.max(v.speed * (1 - dt * 3), v.spec.speed * .5);
    const p = v.pos, n = V(); for (let a = 0; a < 8; a++) { const x = Math.cos(a * Math.PI / 4), z = Math.sin(a * Math.PI / 4); for (const r of [2, v.spec.w + .4]) if (this.f.g.field.solid(p.x + x * r, p.y + 1, p.z + z * r)) { n.x -= x / r; n.z -= z / r; } } if (n.lengthSq() < 1e-4) n.set(Math.sin(best), 0, Math.cos(best)); n.normalize().multiplyScalar(9 * dt); for (const [a, b, c] of [[n.x, 0, n.z], [n.x, 0, 0], [0, 0, n.z], [0, 6 * dt, 0], [0, -6 * dt, 0]]) if (!this.f.g.field.solid(p.x + a, p.y + 1 + b, p.z + c)) { p.x += a; p.y += b; p.z += c; break; }
    v.jam = (v.jam ?? 0) + dt; if (v.hitT > 0) { if (v.jam > 4) this.rescue(v); return; } v.hitT = 1.2; if (v.jam < 5) v.jam = 0; this.f.stats.bumps++; if (v.state === 'roll' || v.state === 'climb') return; this.f.g.sound('hit', p, 1); this.f.g.fx.emit(p.x, p.y + 1, p.z, 6, 0xffd36b, 5, .08, .4); this.f.hurt(v, v.spec.hp * (v.driver ? .06 : .03), null, null);
  }
  rescue(v) { const s = this.f.sky, c = s.cellAt(v.pos.x, v.pos.z); v.jam = 0; if (c < 0) return; this.f.stats.gaveUp++; v.pos.set(s.X(c), CRUISE, s.Z(c)); v.pitch = 0; }
  /** Choose the way that comes closest to the wanted one and is free. */
  avoid(v, yaw, pitch) { const far = 6 + v.speed * .9, w = this.way(v, yaw, pitch, far); if (w >= far - .1) return [yaw, pitch]; let best = [yaw, pitch], bv = w * 1.4; for (const q of YAWS) for (const p of [pitch, 0, .45]) { const r = this.way(v, yaw + q, p, far), k = r * 1.4 - Math.abs(q) * 3.2 - Math.abs(turnTo(v.yaw, yaw + q)) * 1.6 - Math.abs(p - pitch) * 3; if (k > bv) { bv = k; best = [yaw + q, p]; } } return best; }
  /** Landing places for parachutes near a plane: on the walk network and under open air. */
  landing(v, n) {
    const g = this.f.g, { nav, field } = g, r = [], main = g.points[0].flow.dist; for (let k = 0; k < 90 && r.length < n; k++) {
      const a = rand(0, 6.283), q = rand(1, 13), x = v.pos.x + v.vel.x * .7 + Math.cos(a) * q, z = v.pos.z + v.vel.z * .7 + Math.sin(a) * q, y = field.heightNear(x, z, v.pos.y); if (field.solid(x, v.pos.y, z) || y > v.pos.y - 6) continue; const c = nav.cellAt(x, z, y); if (c < 0 || main[c] > 1e8 || Math.abs(nav.cellY(c) - y) > .8 || Math.hypot(nav.cellX(c) - x, nav.cellZ(c) - z) > 1.2) continue;
      const o = V(nav.cellX(c), nav.cellY(c) + 1, nav.cellZ(c)), d = V(v.pos.x, v.pos.y - .5, v.pos.z).sub(o), l = d.length(); if (field.ray(o, d.divideScalar(l), l, .5) < l - .1 || r.some(p => Math.hypot(p.x - o.x, p.z - o.z) < 1.3)) continue; r.push({ x: o.x, y: o.y - 1, z: o.z });
    } return r;
  }

  // ---------------------------------------------------------------- the computer
  update(v, dt) {
    v.t += dt;
    if (v.state === 'roll') { v.speed = Math.min(v.spec.speed * .8, v.speed + 13 * dt); const d = v.speed * dt; v.vel.set(Math.sin(v.yaw), 0, Math.cos(v.yaw)).multiplyScalar(v.speed); const x = v.pos.x + v.vel.x * dt, z = v.pos.z + v.vel.z * dt; if (this.fits(v, x, v.pos.y + .3, z, v.yaw)) { v.pos.x = x; v.pos.z = z; } v.rolled = (v.rolled ?? 0) + d; if (v.rolled > 8.5 || v.t > 1.6) { v.state = 'climb'; v.wantYaw = v.yaw; } return; }
    if (v.driver) { if (v.pos.y > Math.max(14, (v.from ?? 0) + 9) || v.t > 5) v.state = 'fly'; return; }
    v.avoidT -= dt; if ((v.think -= dt) <= 0) { v.think = rand(.25, .4); this.plan(v); }
    if (v.avoidT <= 0) { v.avoidT = .1; const [y, p] = this.course(v), [a, b] = this.avoid(v, y, p); v.wantYaw = a; v.wantPitch = b; v.sharp = Math.abs(turnTo(v.yaw, a)) > .7; }
    this.fly(v, v.wantYaw, v.wantPitch, v.state === 'climb' ? .8 : v.sharp ? .7 : 1, dt); this.shoot(v, dt);
  }
  course(v) {
    if (v.state === 'climb') { if (v.pos.y > 20) v.state = 'go'; return [v.wantYaw, .7]; }
    const up = y => clamp((y - v.pos.y) / 9, -.6, .6), t = v.target; if (v.awayT > 0) { v.awayT -= .1; return [v.wantYaw, up(CRUISE)]; }
    if (v.kind === 'fighter' && t?.alive && !t.vehicle) { const d = V(t.pos.x, t.pos.y + 1, t.pos.z).addScaledVector(t.vel ?? d0.set(0, 0, 0), .15).sub(o0.set(v.pos.x, v.pos.y + 1, v.pos.z)), l = Math.hypot(d.x, d.z); if (d.length() < 9 || !t.plane && v.pos.y < 6) { v.awayT = rand(1.2, 1.9); return [v.yaw, .5]; } if (t.plane || l > 6) return [Math.atan2(d.x, d.z), clamp(Math.atan2(d.y, l), -.85, .6)]; }
    const s = this.f.sky, c = s.cellAt(v.pos.x, v.pos.z); if (c < 0 || !v.goal) return [v.yaw + .3, up(CRUISE)]; const air = v.goal.air; if (air.dist[c] > 1e8) return [v.yaw + .3, up(CRUISE)]; if (air.dist[c] < (v.goal.air.tight ? 16 : 5)) { v.over = true; v.goalT = 0; // on to the next one, no circles in a small room
      return [v.yaw + (v.i % 2 ? .5 : -.5), up(CRUISE)]; }
    let n = air.next[c], x = s.X(n >= 0 ? n : c), z = s.Z(n >= 0 ? n : c); for (let k = 0; k < 14 && n >= 0; k++) { n = air.next[n]; if (n < 0 || k > 2 && !s.lane(v.pos.x, v.pos.z, s.X(n), s.Z(n))) break; x = s.X(n); z = s.Z(n); } return [Math.atan2(x - v.pos.x, z - v.pos.z), up(CRUISE)];
  }
  plan(v) {
    const f = this.f, g = f.g; if (v.kind === 'fighter') v.target = f.seek(v, 60, (e, q) => e.veh ? e.plane ? q * .4 : q * (e.kind === 'tank' ? 3 : 1.1) : q + (e === v.target ? -8 : 6));
    if (v.kind === 'transport' && f.ready(v) && v.goal && Math.hypot(v.goal.x - v.pos.x, v.goal.z - v.pos.z) < 15 + v.due * 6 && v.state === 'go') { if (f.squad(v)) v.goalT = 0; }
    v.goalT -= .33; if (v.goal && v.goalT > 0) return; v.goalT = rand(16, 26); const c = f.sky.cellAt(v.pos.x, v.pos.z); let best = null, bv = 1e9; if (c < 0) return;
    for (const p of g.points) { const q = p.air.dist[c]; if (q > 1e8 || p === v.goal && g.points.length > 1) continue; const foe = g.foes(p, v.team); let w = q * .5 + rand(0, 40); if (v.kind === 'bomber') w -= foe * 14 + (p.owner >= 0 && p.owner !== v.team ? 12 : 0) - p.count[v.team] * 8; else if (v.kind === 'transport') w += p.owner !== v.team ? -30 - (p.yards ? (g.level.raid ?? 0) - foe * 5 : 0) : foe ? -20 : 25; else w -= foe * 6 + (p.owner !== v.team ? 10 : 0); if (p.owner >= 0 && p.owner !== v.team) w -= g.lead(p.owner) * 8; if (w < bv) { bv = w; best = p; } } v.goal = best;
  }
  shoot(v, dt) {
    const f = this.f, g = f.g; if (v.state === 'climb') return;
    if (v.spec.bombs) { if (v.bombs <= 0 || v.gapT > 0 || (v.lookT = (v.lookT ?? 0) - dt) > 0) return; v.lookT = .12; const p = f.target(v), R = v.spec.bombs.radius; let n = 0; for (const s of g.soldiers) if (s.alive && !s.vehicle) { const d = s.pos.distanceTo(p); if (s.team === v.team ? d < R * .7 : d < R * .75) n += s.team === v.team ? -.7 : 1; } for (const e of f.list) if (!e.plane && e.team !== v.team && f.gap(e, p) < 2.5) n += 2.5; if (n >= (v.bombs > 2 ? 1 : 2)) f.bomb(v, v); return; }
    const t = v.target, q = v.spec.guns?.[0], w = v.guns[0]; if (!q || !t?.alive || t.vehicle || w.wait > 0) return; const m = f.muzzle(v, v.i), d = V(t.pos.x, t.pos.y + 1, t.pos.z).addScaledVector(t.vel ?? d0.set(0, 0, 0), .05).sub(m), l = d.length(); if (l > q.range) return; d.divideScalar(l); const c = Math.cos(v.pitch); if (d.x * Math.sin(v.yaw) * c + d.y * Math.sin(v.pitch) + d.z * Math.cos(v.yaw) * c < .955 || !f.sees(v, t)) return;
    if (w.left <= 0) w.left = q.burst; w.left--; w.wait = w.left > 0 ? q.rate : q.pause; const e = q.err * (g.player.isPlayer && v.team !== g.me ? g.diff.err : 1.1); d.x += gauss() * e; d.y += gauss() * e; d.z += gauss() * e; f.fire(v, 0, d.normalize(), v);
  }
}
