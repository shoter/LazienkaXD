// Driving: how a hull moves over floors and ramps without going through anything, and how the computer drives and shoots.
import * as THREE from 'three';
import { turnTo } from './fleet.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rand = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.15;

export class Ground {
  constructor(fleet) { this.f = fleet; }
  start(v) { v.goal = null; v.goalT = 0; v.stuckT = 0; v.back = 0; v.fails = 0; v.mark = v.pos.clone(); v.markT = 0; }
  /** Whether a hull at x, z would touch another vehicle. One that already touches may move away. */
  crowd(v, x, z, yaw, s = v.spec) {
    const sn = Math.sin(yaw), cs = Math.cos(yaw), a = s.l - s.w; for (const o of this.f.list) {
      if (o === v || o.plane && o.pos.y > (v?.pos.y ?? 0) + 4) continue; const q = o.plane ? { l: 2.6, w: 1.4 } : o.spec, far = s.l + q.l; if (Math.abs(o.pos.x - x) > far || Math.abs(o.pos.z - z) > far || v && Math.abs(o.pos.y - v.pos.y) > 3) continue;
      const b = q.l - q.w, os = Math.sin(o.yaw), oc = Math.cos(o.yaw), near = s.w + q.w; let now = 9, was = 9;
      for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) { const ox = o.pos.x + os * b * j, oz = o.pos.z + oc * b * j; now = Math.min(now, Math.hypot(x + sn * a * i - ox, z + cs * a * i - oz)); if (v) was = Math.min(was, Math.hypot(v.pos.x + Math.sin(v.yaw) * a * i - ox, v.pos.z + Math.cos(v.yaw) * a * i - oz)); }
      if (now < near && (!v || now < was - 1e-4)) return o;
    }
    return null;
  }
  /** gas and wheel from -1 to 1; wheel 1 turns towards larger yaw. */
  move(v, gas, wheel, dt) {
    const s = v.spec, d = this.f.drive, want = gas * (gas < 0 ? s.speed * .55 : s.speed) * this.f.g.slowAt(v.pos), k = Math.abs(want) < Math.abs(v.speed) || want * v.speed < 0 ? 26 : 13; v.speed += clamp(want - v.speed, -k * dt, k * dt);
    const grip = s.pivot ? 1 : Math.min(1, Math.abs(v.speed) / 4 + .3), turn = wheel * s.turn * grip * dt * (v.speed < -.3 && !s.pivot ? -1 : 1), go = v.speed * dt; v.bump = null;
    const test = (step, yaw, slip = 0) => { const x = v.pos.x + Math.sin(yaw) * step + Math.cos(yaw) * slip, z = v.pos.z + Math.cos(yaw) * step - Math.sin(yaw) * slip, h = d.hull(x, z, v.pos.y, yaw, s.w, s.l); if (!h) return false; const o = this.crowd(v, x, z, yaw); if (o) { v.bump = o; return false; } v.pos.x = x; v.pos.z = z; v.yaw = yaw; v.level = h; return true; };
    const slip = Math.min(.12, Math.abs(go) * .6), yaw = v.yaw + turn; let ok = true;
    if (go || turn) if (!test(go, yaw)) { ok = turn && test(go, v.yaw) || go && (test(go * .7, yaw, slip) || test(go * .7, yaw, -slip) || test(go * .5, v.yaw + .03, slip) || test(go * .5, v.yaw - .03, -slip)); if (!ok) { if (turn) test(0, yaw); v.speed *= Math.max(0, 1 - dt * 14); } }
    v.blocked = ok ? 0 : (v.blocked ?? 0) + dt; const h = v.level; if (h) { v.pos.y += (h.y - v.pos.y) * Math.min(1, dt * 14); const p = Math.atan2(h.a - h.b, s.l * 2); v.pitch += (p - v.pitch) * Math.min(1, dt * 10); } v.vel.set(Math.sin(v.yaw) * v.speed, 0, Math.cos(v.yaw) * v.speed); return ok;
  }
  /** Turn turret and barrel towards a direction, as fast as the vehicle can. Answers the angle that is left. */
  aim(v, yaw, pitch, dt) { const k = v.spec.slew * dt, a = turnTo(v.aimYaw, yaw), b = clamp(pitch, -.35, 1.15) - v.aimPitch; v.aimYaw += clamp(a, -k, k); v.aimPitch += clamp(b, -k, k); return Math.hypot(turnTo(v.aimYaw, yaw), clamp(pitch, -.35, 1.15) - v.aimPitch); }
  /** Places beside and behind a carrier where a squad can stand. */
  doorstep(v, n) {
    const g = this.f.g, r = [], sn = Math.sin(v.yaw), cs = Math.cos(v.yaw), f = g.field; for (const [a, b] of [[0, -1], [.6, -1], [-.6, -1], [0, -1.35], [.6, -1.35], [1.5, -.5], [-1.5, -.5], [1.5, .1], [-1.5, .1], [1.5, .6], [-1.5, .6]]) { if (r.length >= n) break; const w = a * (v.spec.w + .5), l = b * (v.spec.l + .7), x = v.pos.x + cs * w + sn * l, z = v.pos.z - sn * w + cs * l, y = f.height(x, z, v.pos.y + .8); if (Math.abs(y - v.pos.y) < .9 && f.headroom(x, z, y + .55) - y > 1.9 && !f.solid(x, y + 1, z) && g.nav.cellAt(x, z, y) >= 0) r.push({ x, y, z }); }
    while (r.length && r.length < n) r.push(r[r.length % 3 % r.length]); return r;
  }

  // ---------------------------------------------------------------- the computer
  update(v, dt) {
    if (v.out) { // driving out of the hall: straight, whatever stands in the way waits or steps aside
      const o = v.out; o.t = Math.min(1, o.t + dt / 1.1); v.speed = 4; v.pos.set(o.fx + (o.x - o.fx) * o.t, o.y, o.fz + (o.z - o.fz) * o.t); if (o.t >= 1) { v.out = null; v.mark.copy(v.pos); } return;
    }
    if (v.driver) return; if (!v.crew) { this.move(v, 0, 0, dt); return; }
    const g = this.f.g; if (g.over) { this.move(v, 0, 0, dt); return; } if ((v.think -= dt) <= 0) { v.think = rand(.3, .45); this.plan(v); }
    // Wait for an engineer who works on it or is on his way, but not for ever.
    const work = v.tended > g.time - .6, wait = v.hp < v.spec.hp && (!v.target || v.hp < v.spec.hp * .7) && (work || v.hail > g.time - .6); v.held = Math.max(0, (v.held ?? 0) + (wait ? dt : -dt * .3)); if (wait && v.held < (work ? 32 : 10)) { v.want = false; this.move(v, 0, 0, dt); } else this.steer(v, dt);
    this.shoot(v, dt); this.check(v, dt);
    if (this.f.ready(v) && (v.target || v.goal && this.left(v) < 14 + v.due * 4)) this.f.squad(v);
  }
  left(v) { const c = v.cell ?? -1; return v.goal && c >= 0 ? v.goal.road.dist[c] : 1e9; }
  plan(v) {
    const f = this.f, g = f.g, d = f.drive; v.cell = d.cellAt(v.pos.x, v.pos.z, v.pos.y, 5, true); v.goalT -= .37;
    const armour = v.kind === 'tank'; v.target = f.seek(v, v.spec.guns[0].range, (e, q) => e.veh ? e.plane ? armour ? 2e3 : q * .8 : q * (armour ? .45 : e.kind === 'tank' ? 1.8 : .8) : q + (e === v.target ? -4 : 0));
    v.second = armour ? f.seek(v, 30, (e, q) => e.veh ? q * (e.plane || e.kind === 'jeep' ? 1.2 : 9) : q) : null;
    const done = v.goal && v.goal.owner === v.team && v.goal.cap > .95 && !g.foes(v.goal, v.team); if (v.goal && v.goalT > 0 && !(done && Math.random() < .08)) return; v.goalT = rand(22, 36); let best = null, bv = 1e9; if (v.cell < 0) return;
    for (const p of g.points) { const q = p.road.dist[v.cell]; if (q > 1e8 || p === v.shun) continue; let w = q * .45 + rand(0, 45); const foe = g.foes(p, v.team); w += p.owner !== v.team ? -28 : foe || p.cap < .95 ? -34 : 30; if (p.owner >= 0 && p.owner !== v.team) w -= g.lead(p.owner) * 10; for (const o of f.list) if (o !== v && o.team === v.team && o.goal === p) w += 26; if (w < bv) { bv = w; best = p; } } v.goal = best;
  }
  steer(v, dt) {
    const f = this.f, d = f.drive, { goal, target } = v; let gas = 0, wheel = 0; v.want = false;
    if (v.back > 0) { v.back -= dt; this.move(v, -.7, v.backWheel, dt); return; }
    const c = v.cell ?? -1; if (c >= 0 && goal) {
      const rest = goal.road.dist[c], halt = target && rest < 60 && (v.kind === 'tank' ? target.pos.distanceTo(v.pos) < 34 && target.pos.distanceTo(v.pos) > 5 : target.veh && !target.plane && target.pos.distanceTo(v.pos) < 14), room = v.kind === 'tank' ? 5 : 2.5 + (v.i % 3) * 2;
      if (rest > room && !halt) {
        let n = goal.road.next[c], tx = d.X(n >= 0 ? n : c), tz = d.Z(n >= 0 ? n : c); for (let k = 0, m = n; k < 7 && m >= 0; k++) { m = goal.road.next[m]; if (m < 0 || !d.lane(v.pos.x, v.pos.z, v.pos.y, d.X(m), d.Z(m))) break; tx = d.X(m); tz = d.Z(m); }
        const a = turnTo(v.yaw, Math.atan2(tx - v.pos.x, tz - v.pos.z)); wheel = clamp(a * 2.4, -1, 1); gas = Math.abs(a) > 1.1 ? (v.spec.pivot ? 0 : .3) : Math.abs(a) > .5 ? .45 : target && !target.plane ? .7 : 1; v.want = true;
      }
    }
    // Behind another vehicle: slow down before touching it.
    if (gas > 0) for (const o of f.list) if (o !== v && !o.plane) { const x = o.pos.x - v.pos.x, z = o.pos.z - v.pos.z, l = x * Math.sin(v.yaw) + z * Math.cos(v.yaw), w = x * Math.cos(v.yaw) - z * Math.sin(v.yaw); if (l > 0 && l < v.spec.l + o.spec.l + 2.5 && Math.abs(w) < v.spec.w + o.spec.w + .3) gas = Math.min(gas, Math.cos(o.yaw - v.yaw) > 0 && o.speed > 1 ? .4 : .25); }
    this.move(v, gas, wheel, dt);
  }
  /** Getting nowhere: back out, then look for something else to do, and in the end start over at the building. */
  check(v, dt) {
    if (!v.want) { v.markT = 0; v.mark.copy(v.pos); return; } if ((v.markT += dt) < 1.6) return; const went = v.mark.distanceTo(v.pos), turned = Math.abs(turnTo(v.markYaw ?? v.yaw, v.yaw)); v.markT = 0; v.mark.copy(v.pos); v.markYaw = v.yaw; if (went > 2) { v.fails = Math.max(0, v.fails - 1); return; } if (turned > .9 && v.fails < 3) { v.fails += .5; return; }
    v.fails++; v.back = rand(.5, 1.3); v.backWheel = rand(-1, 1); const o = v.bump; if (o && !o.driver && o.team === v.team && o.i > v.i && v.fails < 4) { v.back = 0; if (!(o.back > 0) && o.crew) { o.back = 1.6; o.backWheel = rand(-1, 1); } } if (v.fails === 4) { v.shun = v.goal; v.goalT = 0; } if (v.fails < 9) return;
    this.f.stats.gaveUp++; (this.f.stats.where ||= []).push([v.kind, +(v.pos.x / 20).toFixed(2), +(v.pos.z / 20).toFixed(2), v.goal?.id, o ? 'vehicle' : 'wall'].join(' ')); const y = this.f.yards.find(y => y.owner === v.team && y.type === v.spec.yard), at = y && this.f.gate(y, v.kind); this.f.remove(v); if (at) this.f.make(v.kind, v.team, at).hp = v.hp;
  }
  shoot(v, dt) {
    const f = this.f, g = f.g, main = v.target, t = main ?? v.second; if (!t?.alive || t.vehicle) { this.aim(v, v.yaw, 0, dt); return; }
    const from = V(v.pos.x, v.pos.y + v.spec.h * .8, v.pos.z), at = V(t.pos.x, t.pos.y + (t.plane ? .9 : 1), t.pos.z), gun = v.spec.guns[0], far = from.distanceTo(at); if (gun.shell || t.plane) at.addScaledVector(t.vel, gun.shell ? far / gun.shell : .08); const dir = at.sub(from), yaw = Math.atan2(dir.x, dir.z), pitch = Math.atan2(dir.y, Math.hypot(dir.x, dir.z)), off = this.aim(v, yaw, pitch, dt); if (off > .1) return;
    v.spec.guns.forEach((q, n) => {
      const w = v.guns[n], e = n ? v.second : main; if (!e || n && Math.abs(turnTo(v.aimYaw, Math.atan2(e.pos.x - v.pos.x, e.pos.z - v.pos.z))) > .12 || w.wait > 0 || q.shell && far < q.radius + 1) return; if (w.left <= 0) w.left = q.burst; w.left--; w.wait = w.left > 0 ? q.rate : q.pause * rand(.8, 1.3);
      const m = f.muzzle(v), err = q.err * (g.player.isPlayer && v.team !== g.me ? g.diff.err : 1.1), to = V(e.pos.x, e.pos.y + (q.shell && !e.veh ? .5 : 1), e.pos.z); if (q.shell) to.addScaledVector(e.vel ?? V(), far / q.shell); const a = to.sub(m).normalize(); a.x += gauss() * err; a.y += gauss() * err * .7; a.z += gauss() * err; f.fire(v, n, a.normalize(), v);
    });
  }
}
