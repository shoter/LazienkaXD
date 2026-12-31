// Simulation: soldiers, weapons, AI, capture points, tickets. Rendering-agnostic apart from the models it moves.
import * as THREE from 'three';
import { S, STEP, BODY } from './kit.js';
import { buildNav } from './nav.js';
import { makeSoldier, TEAM_COLOR } from './soldiers.js';
import { play } from './audio.js';

export const TEAM_SIZE = 12, START_TICKETS = 250, EYE = 1.6;
const G = 24, HIT_R = .4, POINT_R = .23; // POINT_R: default capture radius in metres
const NAMES = [['Sprue', 'Flash', 'Moss', 'Pickle', 'Basil', 'Fern', 'Lime', 'Olive', 'Clover', 'Sage', 'Kiwi', 'Mint'], ['Biscuit', 'Dusty', 'Toffee', 'Crumb', 'Latte', 'Sandy', 'Waffle', 'Peanut', 'Caramel', 'Cork', 'Mustard', 'Rusk']];
const KINDS = ['rifle', 'rifle', 'mg', 'rifle', 'bazooka', 'sniper', 'rifle', 'mg', 'rifle', 'rifle', 'bazooka', 'sniper'];
export const WEAPONS = {
  rifle: { label: 'M16', dmg: 20, rate: .11, mag: 30, reserve: Infinity, reload: 1.5, spread: .012, auto: true, recoil: .006, sound: 'rifle', zoom: 46 },
  sniper: { label: 'Sniper', dmg: 95, rate: 1.0, mag: 5, reserve: 20, reload: 2.2, spread: .03, zoomSpread: .0004, recoil: .03, sound: 'sniper', zoom: 14 },
  bazooka: { label: 'Bazooka', dmg: 110, rate: .4, mag: 1, reserve: 5, reload: 1.9, spread: .004, recoil: .04, rocket: true, zoom: 46 },
};
const AIW = {
  rifle: { dmg: 11, rate: .13, burst: 4, pause: 1.0, err: .035, range: 34, sound: 'rifle' }, mg: { dmg: 8, rate: .085, burst: 12, pause: 1.6, err: .05, range: 32, sound: 'mg' },
  sniper: { dmg: 60, rate: 1, burst: 1, pause: 2.6, err: .012, range: 60, sound: 'sniper' }, bazooka: { dmg: 90, rate: 1, burst: 1, pause: 4.6, err: .03, range: 36, rocket: true },
};
export const DIFF = { easy: { err: 1.6, dmg: .45 }, normal: { err: 1.1, dmg: .7 }, hard: { err: .8, dmg: 1.0 } };

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rand = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.random() * a.length | 0];
const INF = 1e6, gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.15;
const tmp = V(), tmp2 = V();

export class Game {
  /** world: what buildStage() returns. Everything about the room comes from there. */
  constructor(scene, world, fx, hooks) {
    const { level, field } = world, nav = buildNav(field), { cellsWhere } = nav;
    Object.assign(this, { scene, world, fx, hooks, field, nav, level }); this.startTickets = level.tickets ?? START_TICKETS;
    this.troops = new THREE.Group(); this.props = new THREE.Group(); scene.add(this.troops, this.props);
    this.points = level.points.map(p => {
      const x = p.x * S, z = p.z * S, y = field.height(x, z, p.y === undefined ? Infinity : p.y * S + STEP);
      return { ...p, x, y, z, r: (p.radius ?? POINT_R) * S, cap: p.owner === 0 ? 1 : p.owner === 1 ? -1 : 0, start: p.owner, flow: nav.flowTo(x, z, y), cell: nav.cellAt(x, z, y), count: [0, 0] };
    });
    // AI walks to within `hold` of a flag and wanders over `cells` around it.
    for (const p of this.points) { p.hold = Math.min(4.2, p.r + .1); const reach = Math.min(5.2, p.r + 1.1); p.cells = cellsWhere((x, z, y, i) => Math.hypot(x - p.x, z - p.z) < reach && Math.abs(y - p.y) < 2 && p.flow.dist[i] < 14); }
    const sides = [level.spawns.green, level.spawns.tan], inside = (r, x, y, z) => x > (r.x0 ?? -INF) * S && x < (r.x1 ?? INF) * S && z > (r.z0 ?? -INF) * S && z < (r.z1 ?? INF) * S && Math.abs(y - (r.y ?? 0) * S) < 1;
    // Only cells with a way out: a region may also cover low clutter nobody can step off.
    this.base = sides.map(b => cellsWhere((x, z, y, i) => this.points.some(p => p.flow.dist[i] < 1e8) && b.regions.some(r => inside(r, x, y, z))));
    this.facing = sides.map(b => Math.atan2(...b.facing));
    // How far forward each flag lies, seen from either base; reinforcements prefer the front.
    const mid = this.base.map(b => b.reduce((m, c) => [m[0] + nav.cellX(c) / b.length, m[1] + nav.cellZ(c) / b.length], [0, 0])), ax = mid[1][0] - mid[0][0], az = mid[1][1] - mid[0][1];
    for (const p of this.points) p.forward = p.x * ax + p.z * az;
    this.followFlow = null; this.followT = 0;
    this.soldiers = []; this.shots = []; this.pickups = []; this.diff = DIFF.normal; this.listener = V();
    for (let t = 0; t < 2; t++) for (let i = 0; i < TEAM_SIZE; i++) {
      const kind = KINDS[i], m = makeSoldier(t, kind); this.troops.add(m.root);
      this.soldiers.push({ team: t, i, kind, name: `Pvt. ${NAMES[t][i]}`, m, pos: V(), vel: V(), yaw: 0, pitch: 0, hp: 100, alive: false, isPlayer: false, walk: 0, kills: 0, deaths: 0, gait: 0 });
    }
    this.rover = this.makeRover(); this.player = this.soldiers[0]; this.flags(); this.makePickups(); this.reset(false);
  }
  reset(withPlayer) {
    this.tickets = [this.startTickets, this.startTickets]; this.time = 0; this.bleed = 0; this.over = false; this.leakStage = 0; this.squad = false; this.hurtT = 0; this.order = []; this.orderT = 20;
    for (const p of this.points) { p.owner = p.start; p.cap = p.start === 0 ? 1 : p.start === 1 ? -1 : 0; this.paintFlag(p); }
    for (const s of this.shots) this.troops.remove(s.mesh); this.shots = [];
    for (const p of this.pickups) p.wait = 0;
    if (this.rover) { Object.assign(this.rover, { s: 0, wait: this.rover.first, on: false }); this.placeRover(1); }
    for (const p of this.world.puddles) p.r = p.base;
    for (const s of this.soldiers) { s.isPlayer = withPlayer && s === this.player; s.kills = s.deaths = 0; this.spawn(s, true); }
    this.player.name = withPlayer ? 'You' : 'Pvt. ' + NAMES[0][0];
  }

  // ---------------------------------------------------------------- props
  flags() {
    const pole = new THREE.CylinderGeometry(.07, .07, 6, 8), cloth = new THREE.PlaneGeometry(2.4, 1.4, 8, 1), rg = new THREE.RingGeometry(POINT_R * S - .25, POINT_R * S, 64); rg.rotateX(-Math.PI / 2);
    for (const p of this.points) {
      const g = new THREE.Group(), a = new THREE.Mesh(pole, new THREE.MeshStandardMaterial({ color: 0xe5c792, roughness: .7 })); a.position.y = 3; a.castShadow = true;
      p.cloth = new THREE.Mesh(cloth.clone(), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .8 })); p.cloth.position.set(1.25, 5.2, 0); p.cloth.castShadow = true;
      p.ring = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ transparent: true, opacity: .55, depthWrite: false })); p.ring.position.y = .32; const k = p.r / (POINT_R * S); p.ring.scale.set(k, 1, k);
      g.add(a, p.cloth, p.ring); g.position.set(p.x, p.y, p.z); this.props.add(g); this.paintFlag(p);
    }
  }
  paintFlag(p) { const c = p.owner < 0 ? 0xe9e6dc : TEAM_COLOR[p.owner]; p.cloth.material.color.setHex(c); p.ring.material.color.setHex(c); }
  makePickups() {
    const red = new THREE.MeshStandardMaterial({ color: 0xd43a2c, roughness: .4 }), white = new THREE.MeshStandardMaterial({ color: 0xf5f3ec, roughness: .5 }), olive = new THREE.MeshStandardMaterial({ color: 0x4d5a2b, roughness: .5 }), gold = new THREE.MeshStandardMaterial({ color: 0xe9b93a, roughness: .3, metalness: .6 });
    const b = (w, h, d, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = true; return o; };
    for (const { type, ...at } of this.level.pickups) {
      const g = new THREE.Group();
      if (type === 'health') g.add(b(.9, .6, .6, white), b(.5, .15, .62, red), b(.15, .5, .625, red)); else { g.add(b(.95, .55, .6, olive)); for (let i = -1; i < 2; i++) g.add(b(.12, .45, .12, gold, i * .25, .4)); }
      const x = at.x * S, z = at.z * S, y = this.field.height(x, z, at.y === undefined ? Infinity : at.y * S + STEP); g.position.set(x, y + .8, z); this.props.add(g); this.pickups.push({ type, x, y, z, g, wait: 0 });
    }
  }

  // ---------------------------------------------------------------- lifecycle
  spawn(s, first) {
    let cells = this.base[s.team];
    if (!first) {
      const own = this.points.filter(p => p.owner === s.team && !p.count[1 - s.team] && !this.soldiers.some(e => e.alive && e.team !== s.team && Math.hypot(e.pos.x - p.x, e.pos.z - p.z) < 12));
      if (own.length && Math.random() < .75) { own.sort((a, b) => (s.team ? 1 : -1) * (a.forward - b.forward)); cells = (s.isPlayer || Math.random() < .6 ? own.find(p => !p.quiet) : pick(own))?.cells ?? cells; }
    }
    if (!cells.length) cells = this.base[s.team];
    const c = pick(cells), { cellX, cellY, cellZ } = this.nav; const inside = (v, half) => Math.max(.5 - half, Math.min(half - .5, v + rand(-.3, .3))); s.pos.set(inside(cellX(c), this.field.hx), cellY(c), inside(cellZ(c), this.field.hz)); s.pos.y = this.field.height(s.pos.x, s.pos.z, cellY(c) + STEP); s.vel.set(0, 0, 0);
    s.hp = 100; s.alive = true; s.downT = s.safeT = 0; s.yaw = this.facing[s.team]; s.pitch = 0; s.grounded = true; s.born = this.time; s.hurtT = -9;
    s.target = null; s.goal = null; s.think = rand(0, .4); s.shotT = 0; s.burst = 0; s.goalT = 0; s.strafe = 0; s.strafeT = 0; s.stuck = 0; s.sideT = 0; s.nadeT = rand(6, 16); s.wander = null; s.seen = 0;
    const m = s.m; m.root.visible = true; m.body.rotation.set(0, 0, 0); m.body.position.set(0, 0, 0); m.body.scale.set(1, 1, 1);
    if (s.isPlayer) { s.weapon = 'rifle'; s.ammo = {}; for (const k in WEAPONS) s.ammo[k] = [WEAPONS[k].mag, WEAPONS[k].reserve]; s.nades = 3; s.reloadT = 0; m.setKind('rifle'); this.hooks.spawned?.(s); } else m.setKind(s.kind);
  }
  sound(name, p, vol = 1) { const d = p.distanceTo(this.listener); const r = this.listenRight; play(name, vol / (1 + d * d * .006), r ? tmp.copy(p).sub(this.listener).dot(r) / (d + 2) : 0); }
  damage(s, amt, by, dir, head) {
    if (!s.alive || this.over) return;
    if (s.isPlayer) amt *= this.diff.dmg; if (this.time - s.born < 1.5) return;
    s.hp -= amt; s.hurtT = this.time; this.fx.emit(s.pos.x, s.pos.y + 1.1, s.pos.z, 4, TEAM_COLOR[s.team], 4, .07, .5);
    if (s.isPlayer) this.hooks.hurt?.(by); if (by?.isPlayer) this.hooks.hit?.(s.hp <= 0, head);
    if (!s.isPlayer && by && by.team !== s.team && !s.target) { s.target = by; s.seen = 0; }
    if (s.hp > 0) return;
    s.alive = false; s.deadT = 0; s.deaths++; s.fall = rand(-1, 1); s.fallDir = Math.random() < .7 ? -1 : 1;
    if (by && by !== s && by.team !== s.team) by.kills++;
    this.tickets[s.team] = Math.max(0, this.tickets[s.team] - 1);
    this.fx.emit(s.pos.x, s.pos.y + 1, s.pos.z, 12, TEAM_COLOR[s.team], 6, .11, .9); if (s.isPlayer) s.m.setKind(s.weapon);
    this.hooks.kill?.(by, s, head);
  }

  // ---------------------------------------------------------------- movement
  slowAt(p) { let k = 1; for (const w of this.world.wet) if (w.slow < k && Math.abs(p.y - w.y) < .5 && Math.hypot(p.x - w.x, p.z - w.z) < w.r) k = w.slow; return k; }
  move(s, vx, vz, dt) {
    const f = this.field, p = s.pos, top = p.y + STEP, height = (x, z) => f.height(x, z, top);
    const blocked = (x, z) => { if (Math.abs(x) > f.hx - .45 || Math.abs(z) > f.hz - .45) return true; const g = height(x, z); return g > top || f.headroom(x, z, top) - Math.max(g, p.y) < BODY; };
    let hit = false;
    const nx = p.x + vx * dt, nz = p.z + vz * dt, ox = Math.sign(vx) * .38, oz = Math.sign(vz) * .38;
    if (vx) { if (!blocked(nx, p.z) && !blocked(nx + ox, p.z)) p.x = nx; else hit = true; }
    if (vz) { if (!blocked(p.x, nz) && !blocked(p.x, nz + oz)) p.z = nz; else hit = true; }
    const g = height(p.x, p.z); s.vel.y -= G * dt; p.y += s.vel.y * dt;
    if (s.vel.y > 0) { const c = f.headroom(p.x, p.z, top) - BODY; if (p.y > c) { p.y = Math.max(g, c); s.vel.y = 0; } } // bumped the head
    if (p.y <= g || (s.grounded && s.vel.y <= 0 && p.y - g < .5)) {
      if (s.vel.y < -9) this.sound('step', p, 1); p.y = p.y < g - .3 ? Math.min(g, p.y + 9 * dt + .05) : g; s.vel.y = 0; s.grounded = true;
      const gx = (height(p.x + .3, p.z) - height(p.x - .3, p.z)) / .6, gz = (height(p.x, p.z + .3) - height(p.x, p.z - .3)) / .6, l = Math.hypot(gx, gz);
      if (l > 1.25 && l < 6) { const sx = -gx / l * 5 * dt, sz = -gz / l * 5 * dt; if (!blocked(p.x + sx, p.z)) p.x += sx; if (!blocked(p.x, p.z + sz)) p.z += sz; }
    } else s.grounded = false;
    return hit;
  }

  // ---------------------------------------------------------------- shooting
  muzzle(s, out = V()) { const side = s.kind === 'bazooka' && !s.isPlayer || s.isPlayer && s.weapon === 'bazooka' ? .2 : .06, sy = Math.sin(s.yaw), cy = Math.cos(s.yaw); return out.set(s.pos.x + sy * .8 - cy * side, s.pos.y + 1.3 + Math.sin(s.pitch) * .8, s.pos.z + cy * .8 + sy * side); }
  eye(s, out) { return out.set(s.pos.x, s.pos.y + EYE - .1, s.pos.z); }
  sees(a, b) { const o = this.eye(a, V()), d = V(b.pos.x, b.pos.y + 1.2, b.pos.z).sub(o), l = d.length(); d.divideScalar(l || 1); return this.rayRover(o, d, l) >= l && this.field.ray(o, d, l, .4) >= l - .01; }
  /** Nearest enemy of `team` hit by the ray before `max`. */
  raySoldiers(o, d, max, team) {
    let best = null, bt = max;
    for (const s of this.soldiers) {
      if (!s.alive || s.team === team) continue;
      const rx = s.pos.x - o.x, rz = s.pos.z - o.z, hh = d.x * d.x + d.z * d.z; const t = hh > 1e-5 ? (rx * d.x + rz * d.z) / hh : 0; if (t < 0 || t > bt + .5) continue;
      const mx = o.x + d.x * t - s.pos.x, mz = o.z + d.z * t - s.pos.z, y = o.y + d.y * t - s.pos.y; if (y < 0 || y > 1.85) continue;
      const r = y > 1.42 ? .24 : HIT_R; if (mx * mx + mz * mz > r * r) continue; if (t < bt) { bt = t; best = { s, t, head: y > 1.42 }; }
    }
    return best;
  }
  hitscan(s, from, dir, dmg, range) {
    const w = this.field.ray(from, dir, this.rayRover(from, dir, range)), h = this.raySoldiers(from, dir, w, s.team), t = h ? h.t : w, end = from.clone().addScaledVector(dir, t);
    this.fx.tracer(from, end); if (h) this.damage(h.s, dmg * (h.head ? 2 : 1), s, dir, h.head); else if (w < range) this.fx.emit(end.x, end.y, end.z, 3, 0xd8dcd8, 3, .06, .35);
  }
  rocket(s, from, dir, dmg) {
    const mesh = new THREE.Mesh(Game.rg ||= new THREE.ConeGeometry(.12, .6, 10).rotateX(Math.PI / 2), Game.rm ||= new THREE.MeshStandardMaterial({ color: 0x4b5030, roughness: .5 })); mesh.position.copy(from); mesh.quaternion.setFromUnitVectors(V(0, 0, 1), dir); this.troops.add(mesh);
    this.shots.push({ type: 'rocket', mesh, vel: dir.clone().multiplyScalar(38), life: 4, by: s, dmg }); this.sound('rocket', from);
  }
  grenade(s, from, vel) {
    const mesh = new THREE.Mesh(Game.gg ||= new THREE.SphereGeometry(.16, 12, 10).scale(1, 1.25, 1), Game.rm ||= new THREE.MeshStandardMaterial({ color: 0x4b5030, roughness: .5 })); mesh.position.copy(from); mesh.castShadow = true; this.troops.add(mesh);
    this.shots.push({ type: 'nade', mesh, vel, life: 2.1, by: s, dmg: 105 });
  }
  explode(p, by, dmg) {
    const R = 5; this.fx.blast(p.x, p.y, p.z, R * .7); this.sound('boom', p, 1.4); this.hooks.shake?.(p);
    for (const s of this.soldiers) {
      if (!s.alive || (s.team === by.team && s !== by)) continue; tmp2.set(s.pos.x, s.pos.y + .9, s.pos.z); const d = tmp2.distanceTo(p); if (d > R || this.field.slabBetween(p, tmp2)) continue; // a tabletop shields what is under it
      this.damage(s, dmg * Math.min(1, 1.25 - d / R) * (s === by ? .5 : 1), by, null); s.vel.y = Math.max(s.vel.y, 6 * (1 - d / R)); s.grounded = false;
    }
  }
  updateShots(dt) {
    const f = this.field;
    for (const s of [...this.shots]) {
      s.life -= dt; const p = s.mesh.position, sp = s.vel.length(); let boom = s.life <= 0;
      if (s.type === 'rocket') {
        tmp.copy(s.vel).divideScalar(sp); const o = p.clone(), d = tmp.clone(), w = this.field.ray(o, d, this.rayRover(o, d, sp * dt + .2), .1), h = this.raySoldiers(o, d, w, s.by.team);
        if (h || w < sp * dt + .2) { p.addScaledVector(d, h ? h.t : w); boom = true; } else p.addScaledVector(s.vel, dt); this.fx.emit(p.x, p.y, p.z, 1, 0xd8d4c8, .6, .14, .5, .3, -1);
      } else {
        s.vel.y -= G * .8 * dt; const n = p.clone().addScaledVector(s.vel, dt);
        if (Math.abs(n.x) > f.hx - .2) { s.vel.x *= -.4; n.x = p.x; } if (Math.abs(n.z) > f.hz - .2) { s.vel.z *= -.4; n.z = p.z; }
        const c = f.headroom(n.x, n.z, p.y) - .18; if (n.y > c && s.vel.y > 0) { s.vel.y *= -.35; n.y = Math.min(p.y, c); }
        const g = f.heightNear(n.x, n.z, p.y) + .18; if (n.y < g) { if (g - p.y > .5) { s.vel.x *= -.4; s.vel.z *= -.4; n.x = p.x; n.z = p.z; } else { n.y = g; s.vel.y = Math.abs(s.vel.y) * .35; s.vel.x *= .65; s.vel.z *= .65; } }
        p.copy(n); s.mesh.rotation.x += dt * 9;
      }
      if (boom) { this.explode(p, s.by, s.dmg); this.troops.remove(s.mesh); this.shots.splice(this.shots.indexOf(s), 1); }
    }
  }

  // ---------------------------------------------------------------- rover: a machine that drives across the floor and bowls soldiers over
  makeRover() {
    const v = this.level.rover; if (!v) return null; const path = v.path.map(([x, z]) => [x * S, z * S]), at = [0];
    for (let i = 1; i < path.length; i++) at.push(at[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
    return { ...v, path, at, length: at[at.length - 1], r: v.r * S, height: v.height * S, speed: v.speed * S, mesh: this.world.rover, x: 0, z: 0, dx: 0, dz: 1 };
  }
  /** Put the rover where its distance s says: out along the path, then back. k: how much of the turn it makes at once. */
  placeRover(k) {
    const v = this.rover, back = v.s > v.length, d = back ? 2 * v.length - v.s : v.s; let i = 1; while (i < v.at.length - 1 && v.at[i] < d) i++;
    const a = v.path[i - 1], b = v.path[i], l = v.at[i] - v.at[i - 1], f = (d - v.at[i - 1]) / l, q = back ? -1 : 1; v.x = a[0] + (b[0] - a[0]) * f; v.z = a[1] + (b[1] - a[1]) * f; v.dx = (b[0] - a[0]) / l * q; v.dz = (b[1] - a[1]) / l * q;
    if (v.mesh) { v.mesh.position.set(v.x, 0, v.z); const w = Math.atan2(v.dx, v.dz) - v.mesh.rotation.y; v.mesh.rotation.y += Math.atan2(Math.sin(w), Math.cos(w)) * k; }
  }
  /** Distance to the rover's body along a ray, or max. */
  rayRover(o, d, max) {
    const v = this.rover; if (!v) return max; const x = o.x - v.x, z = o.z - v.z, a = d.x * d.x + d.z * d.z, b = x * d.x + z * d.z, q = b * b - a * (x * x + z * z - v.r * v.r); if (q < 0 || a < 1e-6) return max;
    const t = (-b - Math.sqrt(q)) / a, y = o.y + d.y * t; return t > 0 && t < max && y > 0 && y < v.height ? t : max;
  }
  updateRover(dt) {
    const v = this.rover; if (!v) return;
    if (v.on) {
      v.s += v.speed * dt; if (v.s >= 2 * v.length) { v.s = 0; v.on = false; v.wait = v.every; } this.placeRover(Math.min(1, dt * 6)); if (v.mesh?.userData.spin) v.mesh.userData.spin.rotation.y += dt * 14;
      if ((v.humT = (v.humT || 0) - dt) <= 0) { v.humT = .3; this.sound('hum', tmp2.set(v.x, 1, v.z)); }
    } else if (!this.over && (v.wait -= dt) <= 0) { v.on = true; this.hooks.leak?.(v.text); }
    for (const s of this.soldiers) {
      if (!s.alive || s.pos.y > v.height - .3) continue; const x = s.pos.x - v.x, z = s.pos.z - v.z, d = Math.hypot(x, z) || 1, gap = v.r + HIT_R - d; if (gap <= 0) continue;
      this.move(s, x / d * gap / dt, z / d * gap / dt, dt); if (!v.on || this.time < s.safeT) continue; // parked, or just after a hit, it only pushes
      const side = Math.sign(x * -v.dz + z * v.dx) || 1; s.downT = 1.1; s.safeT = this.time + 3; s.kx = v.dx * 3 - v.dz * side * 11; s.kz = v.dz * 3 + v.dx * side * 11; // off to the side, clear of its path
      s.vel.y = 8; s.grounded = false; this.sound('hurt', s.pos, 1.2); if (s.isPlayer) this.hooks.shake?.(s.pos); this.damage(s, v.damage, null);
    }
  }

  // ---------------------------------------------------------------- AI
  chooseGoal(s) {
    let best = null, bv = 1e9; const c = this.nav.cellAt(s.pos.x, s.pos.z, s.pos.y); if (c < 0) return this.points[this.points.length >> 1];
    for (const p of this.points) {
      let v = Math.min(200, p.flow.dist[c]) * (this.level.farsight ?? .8) + rand(0, 42); const foe = p.count[1 - s.team];
      if (p.owner !== s.team) v -= 26; else if (foe || Math.abs(p.cap) < .95) v -= 30; else v += 34;
      if (this.order[s.team] === p && s.i % 3) v -= 70;
      const mates = this.soldiers.reduce((n, a) => n + (a !== s && a.alive && a.team === s.team && a.goal === p), 0); v += mates * 9;
      if (v < bv) { bv = v; best = p; }
    }
    return best;
  }
  /** Levels with `push` (seconds): that often each side picks a flag it does not hold, and two soldiers in three go for it together. */
  orders(dt) {
    if (!this.level.push || (this.orderT -= dt) > 0) return; this.orderT = this.level.push * rand(.8, 1.2);
    this.order = [0, 1].map(t => pick(this.points.filter(p => p.owner !== t)) ?? null);
    for (const s of this.soldiers) if (s.i % 3 && this.order[s.team]) s.goalT = Math.min(s.goalT, rand(0, 3));
  }
  ai(s, dt) {
    const w = AIW[s.kind], cfg = s.team ? this.diff : { err: 1.1 }, p = s.pos, { cellAt, cellX, cellZ } = this.nav;
    s.think -= dt; s.goalT -= dt; s.shotT -= dt; s.nadeT -= dt;
    if (s.think <= 0) {
      s.think = rand(.22, .42);
      const c = []; for (const e of this.soldiers) if (e.alive && e.team !== s.team) { const d = e.pos.distanceTo(p); if (d < w.range) c.push([d + (e === s.target ? -4 : 0), e]); }
      c.sort((a, b) => a[0] - b[0]); let t = null; for (let i = 0; i < Math.min(4, c.length); i++) if (this.sees(s, c[i][1])) { t = c[i][1]; break; }
      if (t !== s.target) { s.target = t; s.seen = 0; }
      const done = s.goal && s.goal.owner === s.team && Math.abs(s.goal.cap) > .95 && !s.goal.count[1 - s.team];
      if (!s.goal || s.goalT <= 0 || (done && Math.random() < .12)) { s.goal = this.chooseGoal(s); s.goalT = rand(14, 26); s.wander = null; }
    }
    let mx = 0, mz = 0, speed = 5.2; const t = s.target?.alive ? s.target : null;
    const follow = s.follow && this.squad && this.followFlow, inPoint = s.goal && Math.hypot(p.x - s.goal.x, p.z - s.goal.z) < s.goal.hold && Math.abs(p.y - s.goal.y) < 2.5;
    const flow = follow ? this.followFlow : s.goal?.flow; let travel = true;
    if (follow && p.distanceTo(this.player.pos) < 4.5) travel = false;
    if (t) {
      s.seen += dt; const d = p.distanceTo(t.pos);
      s.strafeT -= dt; if (s.strafeT <= 0) { s.strafeT = rand(.7, 1.7); s.strafe = pick([-1, 0, 0, 1]); s.push = Math.random() < (inPoint ? .15 : .55); }
      if (!s.push || d < 6 || inPoint) { travel = false; speed = 3.2; const dx = (t.pos.x - p.x) / d, dz = (t.pos.z - p.z) / d; mx = -dz * s.strafe; mz = dx * s.strafe; if (d < 4) { mx -= dx * .7; mz -= dz * .7; } } else speed = 4;
    } else if (inPoint && !follow) {
      travel = false; if (!s.wander || Math.random() < dt * .25) s.wander = pick(s.goal.cells); const dx = cellX(s.wander) - p.x, dz = cellZ(s.wander) - p.z, l = Math.hypot(dx, dz); if (l > .6) { mx = dx / l; mz = dz / l; speed = 2.6; }
    }
    if (travel && flow) {
      const c = cellAt(p.x, p.z, p.y); let n = c >= 0 ? flow.next[c] : -1; if (c >= 0 && n < 0 && c !== flow.goal) n = this.nav.escape[c];
      if (n >= 0) { const n2 = flow.next[n]; const off = Math.hypot(cellX(c) - p.x, cellZ(c) - p.z); let tx = cellX(n), tz = cellZ(n); if (off > .95) { tx = cellX(c); tz = cellZ(c); } else if (n2 >= 0) { tx = tx * .6 + cellX(n2) * .4; tz = tz * .6 + cellZ(n2) * .4; } const dx = tx - p.x, dz = tz - p.z, l = Math.hypot(dx, dz) || 1; mx = dx / l; mz = dz / l; }
      else if (c < 0) { s.stuck += dt; }
    }
    const v = this.rover; // out of the way of the machine, mostly
    if (v?.on && p.y < v.height) { const x = p.x - v.x, z = p.z - v.z, ahead = x * v.dx + z * v.dz, off = x * -v.dz + z * v.dx; if (ahead > -1 && ahead < 8 && Math.abs(off) < v.r + 1) { const q = Math.sign(off || 1) * 1.3; mx = mx * .4 - v.dz * q; mz = mz * .4 + v.dx * q; } }
    // Separation keeps squads from merging into one blob.
    for (const o of this.soldiers) if (o !== s && o.alive) { const dx = p.x - o.pos.x, dz = p.z - o.pos.z, d2 = dx * dx + dz * dz; if (d2 < 1.2 && d2 > 1e-4 && Math.abs(o.pos.y - p.y) < 1.5) { const k = .55 / Math.sqrt(d2); mx += dx * k; mz += dz * k; } }
    if (s.sideT > 0) { s.sideT -= dt; const a = s.sideDir; const ox = mx; mx = mx * .3 - mz * a; mz = mz * .3 + ox * a; }
    const l = Math.hypot(mx, mz); if (l > 1) { mx /= l; mz /= l; } speed *= this.slowAt(p);
    const bx = p.x, bz = p.z; this.move(s, mx * speed, mz * speed, dt); const went = Math.hypot(p.x - bx, p.z - bz);
    if (travel && went < speed * dt * .25) s.stuck += dt; else s.stuck = Math.max(0, s.stuck - dt * (travel ? .5 : 2));
    if (s.stuck > .5 && s.sideT <= 0) { s.sideT = .5; s.sideDir = pick([-1, 1]); if (s.grounded) { s.vel.y = 8; s.grounded = false; } }
    if (s.stuck > 6) { this.spawn(s, true); return; } // hopelessly wedged: quietly redeploy
    s.speed = went / dt; s.backwards = false;
    // Aim.
    let wantYaw = l > .1 ? Math.atan2(mx, mz) : s.yaw, wantPitch = 0;
    if (t) { const dx = t.pos.x - p.x, dz = t.pos.z - p.z, dy = t.pos.y - p.y - .1; wantYaw = Math.atan2(dx, dz); wantPitch = Math.atan2(dy, Math.hypot(dx, dz)); }
    let da = (wantYaw - s.yaw) % (Math.PI * 2); if (da > Math.PI) da -= Math.PI * 2; if (da < -Math.PI) da += Math.PI * 2; s.yaw += da * Math.min(1, dt * 9); s.pitch += (wantPitch - s.pitch) * Math.min(1, dt * 9);
    if (!t || s.seen < .45 || Math.abs(da) > .35) return;
    const d = p.distanceTo(t.pos);
    if (s.nadeT <= 0 && d > 7 && d < 19 && t.pos.y - p.y < 4) {
      s.nadeT = rand(16, 30); const T = .95, from = this.eye(s, V()); this.grenade(s, from, V((t.pos.x - from.x) / T + gauss(), (t.pos.y - from.y) / T + G * .4 * T, (t.pos.z - from.z) / T + gauss())); return;
    }
    if (s.shotT <= 0) {
      if (w.rocket && d < 6.5) { s.shotT = .5; return; }
      if (s.burst <= 0) s.burst = w.burst; s.burst--; s.shotT = s.burst > 0 ? w.rate : w.pause * rand(.7, 1.4);
      const from = this.muzzle(s), e = w.err * cfg.err * (t.isPlayer && t.speed > 4 ? 1.35 : 1), dir = V(t.pos.x, t.pos.y + (w.rocket ? .5 : 1.05), t.pos.z).sub(from).normalize(); dir.x += gauss() * e; dir.y += gauss() * e * .7; dir.z += gauss() * e; dir.normalize();
      if (w.rocket) this.rocket(s, from, dir, w.dmg); else { this.hitscan(s, from, dir, w.dmg, 70); this.sound(w.sound, p, .55); }
    }
  }

  toggleSquad() {
    this.squad = !this.squad; for (const s of this.soldiers) s.follow = false;
    if (this.squad) this.soldiers.filter(s => s.team === 0 && s.alive && !s.isPlayer).sort((a, b) => a.pos.distanceTo(this.player.pos) - b.pos.distanceTo(this.player.pos)).slice(0, 4).forEach(s => s.follow = true);
    this.followT = 0; return this.squad;
  }

  // ---------------------------------------------------------------- tick
  update(dt) {
    this.time += dt; const pl = this.player;
    if (this.squad && pl.alive && (this.followT -= dt) <= 0) { this.followT = .6; this.followFlow = this.nav.flowTo(pl.pos.x, pl.pos.z, pl.pos.y, this.followFlow); }
    for (const s of this.soldiers) {
      const down = s.alive && s.downT > 0; if (down) { s.downT -= dt; const k = Math.max(0, s.downT); this.move(s, s.kx * k, s.kz * k, dt); s.speed = 0; } // knocked over
      if (s.alive) { if (!s.isPlayer) { if (!down) this.ai(s, dt); } else if (this.time - s.hurtT > 5 && s.hp < 100) s.hp = Math.min(100, s.hp + 9 * dt); }
      else { s.deadT += dt; if (s.deadT > (s.isPlayer ? 4 : 5 + s.i * .25) && !this.over) this.spawn(s); }
      this.animate(s, dt);
    }
    this.orders(dt); this.updateRover(dt); this.updateShots(dt); this.updatePoints(dt);
    for (const p of this.pickups) {
      if (p.wait > 0) { p.wait -= dt; p.g.visible = p.wait <= 0; continue; } p.g.visible = true; p.g.rotation.y += dt * 1.5; p.g.position.y = p.y + .8 + Math.sin(this.time * 2.5) * .12;
      if (pl.isPlayer && pl.alive && Math.hypot(pl.pos.x - p.x, pl.pos.z - p.z) < 1.3 && Math.abs(pl.pos.y - p.y) < 2) {
        if (p.type === 'health') { if (pl.hp >= 100) continue; pl.hp = 100; } else { const a = pl.ammo; if (pl.nades >= 4 && a.sniper[1] >= 20 && a.bazooka[1] >= 5) continue; pl.nades = 4; a.sniper[1] = 20; a.bazooka[1] = 5; }
        p.wait = 25; play('pickup', .8); this.hooks.pickup?.(p.type);
      }
    }
    // Leaks get worse in stages, which drip faster and spread the puddles.
    const stages = this.level.leaks?.stages || [], stage = stages.filter(g => this.time > g.after).length; if (stage > this.leakStage) { this.leakStage = stage; this.hooks.leak?.(stages[stage - 1].text); }
    for (const w of this.world.puddles) { const want = w.base * (stages[stage - 1]?.spread ?? 1); w.r += (want - w.r) * Math.min(1, dt * .3); w.mesh.scale.setScalar(w.r); }
    if ((this.hurtT -= dt) <= 0) { this.hurtT = .5; for (const w of this.world.wet) if (w.dps) for (const s of this.soldiers) if (s.alive && Math.abs(s.pos.y - w.y) < .5 && Math.hypot(s.pos.x - w.x, s.pos.z - w.z) < w.r) this.damage(s, w.dps * .5, null); }
  }
  animate(s, dt) {
    const m = s.m; m.root.position.copy(s.pos); m.root.rotation.y = s.yaw;
    if (!s.alive) { // stiff plastic: topple over, then melt
      const k = Math.min(1, s.deadT / .45), melt = Math.max(0, Math.min(1, (s.deadT - 2.4) / 2)); s.vel.y -= G * dt; s.pos.y = Math.max(this.field.height(s.pos.x, s.pos.z, s.pos.y + STEP), s.pos.y + s.vel.y * dt);
      m.body.rotation.x = s.fallDir * k * k * Math.PI / 2; m.body.rotation.z = s.fall * k * .4; m.body.position.y = k * .2 * (1 - melt); m.root.scale.set(1 + melt * .4, Math.max(.03, 1 - melt), 1 + melt * .4); if (s.deadT > 4.6) m.root.visible = false; return;
    }
    m.body.rotation.x = -Math.min(1, Math.max(0, s.downT) * 3) * Math.PI / 2; m.root.scale.set(1, 1, 1); const sp = s.grounded ? Math.min(1, (s.speed || 0) / 5) : 0; s.gait += (sp - s.gait) * Math.min(1, dt * 12); s.walk += dt * (s.speed || 0) * 2.1 * (s.backwards ? -1 : 1);
    const a = Math.sin(s.walk) * .75 * s.gait; m.legs[0].rotation.x = a + (s.grounded ? 0 : .5); m.legs[1].rotation.x = -a - (s.grounded ? 0 : .3); m.up.rotation.x = -s.pitch * .85 + s.gait * .08; m.body.position.y = Math.abs(Math.cos(s.walk)) * .06 * s.gait; m.up.rotation.y = Math.sin(s.walk) * .05 * s.gait;
  }
  updatePoints(dt) {
    let own = [0, 0];
    for (const p of this.points) {
      p.count = [0, 0]; for (const s of this.soldiers) if (s.alive && Math.hypot(s.pos.x - p.x, s.pos.z - p.z) < p.r && Math.abs(s.pos.y - p.y) < 3) p.count[s.team]++;
      const d = Math.max(-3, Math.min(3, p.count[0] - p.count[1])); if (d) p.cap = Math.max(-1, Math.min(1, p.cap + d * .055 * dt * (Math.sign(d) !== Math.sign(p.cap) && p.owner >= 0 ? 1.6 : 1) * 1.5));
      else if (p.owner >= 0 && !p.count[0]) p.cap += Math.sign((p.owner ? -1 : 1) - p.cap) * Math.min(.08 * dt, Math.abs((p.owner ? -1 : 1) - p.cap));
      let o = p.owner; if (p.cap >= 1) o = 0; else if (p.cap <= -1) o = 1; else if (p.owner === 0 && p.cap <= 0 || p.owner === 1 && p.cap >= 0) o = -1;
      if (o !== p.owner) { const prev = p.owner; p.owner = o; this.paintFlag(p); this.hooks.point?.(p, prev); if (o >= 0) for (const s of this.soldiers) if (s.goal === p) s.goalT = Math.min(s.goalT, rand(1, 6)); }
      if (p.owner >= 0) own[p.owner]++;
      const pos = p.cloth.geometry.attributes.position; for (let i = 0; i < pos.count; i++) { const x = pos.getX(i) + 1.2; pos.setZ(i, Math.sin(x * 2.6 - this.time * 5) * .13 * x); } pos.needsUpdate = true; p.cloth.geometry.computeVertexNormals();
    }
    this.own = own; const diff = own[0] - own[1];
    if (diff && !this.over) { this.bleed += Math.abs(diff) * dt / 4.5; if (this.bleed >= 1) { this.bleed--; const l = diff > 0 ? 1 : 0; this.tickets[l] = Math.max(0, this.tickets[l] - 1); } }
    if (!this.over && (this.tickets[0] <= 0 || this.tickets[1] <= 0)) { this.over = true; this.hooks.over?.(this.tickets[0] > this.tickets[1]); }
  }
}
