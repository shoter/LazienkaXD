// Vehicles and planes of all sides: who builds what and when, damage, squads, and getting in and out. Driving is in ground.js, flying in air.js.
import * as THREE from 'three';
import { S, STEP, BODY } from '../kit.js';
import { asleep } from '../rooms.js';
import { TEAMS } from '../teams.js';
import { arms, FIX } from '../classes.js';
import { SQUADS } from '../game.js';
import { makeSoldier } from '../soldiers.js';
import { makeVehicle, makeParachute, makeWreck, warm, samples } from './models.js';
import { SPECS, KINDS, SQUAD, BASES, BY_HAND, FOOT, ANTI } from './specs.js';
import { buildDrive } from './drive.js';
import { buildSky } from './sky.js';
import { Ground } from './ground.js';
import { Air } from './air.js';
import { Cockpit } from './cockpit.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rand = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.random() * a.length | 0], tmp = V(), tmp2 = V(), G = 24;
export const turnTo = (a, b) => { const d = (b - a) % (Math.PI * 2); return d > Math.PI ? d - Math.PI * 2 : d < -Math.PI ? d + Math.PI * 2 : d; };

export class Fleet {
  constructor(game) {
    const { level, world, field, nav } = game; this.g = game; this.def = { ...BASES, ...level.bases }; this.group = new THREE.Group(); game.troops.add(this.group);
    this.specs = Object.fromEntries(KINDS.map(k => [k, { ...SPECS[k], max: this.def.limits?.[k] ?? SPECS[k].max, cost: this.def.costs?.[k] ?? SPECS[k].cost }])); warm(game.sides);
    let wide = 0; for (const k of KINDS) { const m = makeVehicle(k, 0), s = this.specs[k], [w, h, l] = m.userData.size; Object.assign(s, { w: w / 2, h, l: l / 2 }); if (!s.plane) wide = Math.max(wide, s.w); m.userData.dispose?.(); }
    this.drive = buildDrive(field, nav, wide + .2); this.sky = buildSky(field, Math.max(...KINDS.filter(k => SPECS[k].plane).map(k => this.specs[k].w)) + .7);
    this.yards = world.bases.map((b, i) => ({ ...b, n: i, point: game.points.find(p => p.id === b.flag), owner: -2, timer: 0, lift: 0, hold: 0 }));
    for (const y of this.yards) if (!y.point) throw new Error(`A building for the unknown flag ${y.flag}`);
    for (const p of game.points) { p.yards = this.yards.filter(y => y.point === p).length; let c = this.drive.cellAt(p.x, p.z, p.y, 24, true); if (c >= 0 && (Math.abs(this.drive.Y(c) - p.y) > 2.5 || Math.hypot(this.drive.X(c) - p.x, this.drive.Z(c) - p.z) > p.r + .8)) c = -1; p.road = this.drive.flowFrom(c); // -1: up on furniture, for soldiers only
      p.air = this.sky.flowTo(p.x, p.z); }
    this.list = []; this.shots = []; this.wrecks = []; this.chutes = []; this.ground = new Ground(this); this.air = new Air(this); this.cockpit = new Cockpit(this); this.stats = { made: 0, lost: 0, gaveUp: 0, bumps: 0, squads: 0, inWall: 0 }; this.humT = 0;
  }
  reset() {
    for (const v of this.list) this.group.remove(v.m); for (const s of this.shots) this.group.remove(s.mesh); for (const w of this.wrecks) this.group.remove(w.m); for (const c of this.chutes) this.group.remove(c.m);
    this.list = []; this.shots = []; this.wrecks = []; this.chutes = []; this.cockpit.ring.visible = false; const g = this.g; g.soldiers = g.soldiers.filter(s => { s.vehicle = null; s.chute = null; return !s.extra; });
    for (const y of this.yards) { y.owner = -2; y.lift = y.hold = 0; } this.own();
  }
  /** For whoever places buildings: what is wrong with each site, and which flags vehicles cannot reach. Lengths in metres. */
  report() {
    const d = this.drive, f = this.g.field, out = []; for (const y of this.yards) {
      const u = y.model.userData, at = (u.exit ?? u.start).getWorldPosition(V()), sn = Math.sin(y.yaw), cs = Math.cos(y.yaw), bad = [];
      if (y.type === 'factory') { if (d.cellAt(at.x, at.z, at.y, 3, true) < 0) bad.push('exit is cut off from the driving network'); for (const k of KINDS) if (this.specs[k].yard === 'factory' && !d.hull(at.x, at.z, at.y, y.yaw, this.specs[k].w, this.specs[k].l)) bad.push(`no room for the ${k} at the exit`); }
      else { let free = 0; for (let v = 6; v < 40; v += 1) { const h = at.y + 1 + Math.min(24, (v - 6) * .75); if ([-4, 0, 4].some(w => f.solid(at.x + cs * w + sn * v, h, at.z - sn * w + cs * v))) break; free = v; } if (free < 26) bad.push(`take-off is blocked after ${(free / S).toFixed(2)} m`); if (this.sky.cellAt(at.x, at.z, 24) < 0) bad.push('no way into the sky'); }
      out.push(`${y.flag} ${y.type}: ${bad.join(', ') || 'ok'}`);
    }
    for (const p of this.g.points) { const c = p.road.goal, q = c < 0 ? Infinity : Math.hypot(d.X(c) - p.x, d.Z(c) - p.z); const lost = this.g.sides.filter(t => !(p.flow.dist[this.g.home[t].cell] < this.g.nav.INF)); if (lost.length) out.push(`flag ${p.id}: soldiers of ${lost.map(t => TEAMS[t].name).join(', ')} cannot walk there`); if (c < 0) out.push(`flag ${p.id}: soldiers only`); else if (q > p.r) out.push(`flag ${p.id}: vehicles stop ${(q / S).toFixed(2)} m away`); if (p.air.goal < 0) out.push(`flag ${p.id}: planes cannot get there`); } return out;
  }
  samples() { return samples(this.g.sides); }
  dispose() { for (const o of this.group.children) o.userData.dispose?.(); }

  // ---------------------------------------------------------------- buildings
  /** A building belongs to whoever holds its flag; its clock starts again when it changes hands. */
  own() { for (const y of this.yards) if (y.owner !== y.point.owner) { y.owner = y.point.owner; y.timer = this.def.interval; y.model.userData.setSide(y.owner); } }
  count(side, kind) { let n = 0; for (const v of this.list) if (v.team === side && v.kind === kind) n++; return n; }
  /** Types a building could make now. */
  wanted(y) { return KINDS.filter(k => this.specs[k].yard === y.type && this.count(y.owner, k) < this.specs[k].max); }
  /** Place in front of a factory, or the start of a strip, that is free for this type; null when everything is taken. */
  gate(y, kind, tries = 14) {
    const s = this.specs[kind], u = y.model.userData, at = (u.exit ?? u.start).getWorldPosition(V()), sn = Math.sin(y.yaw), cs = Math.cos(y.yaw), d = this.drive; if (s.plane) return { x: at.x, y: at.y, z: at.z, yaw: y.yaw };
    for (let i = 0; i < tries; i++) { const f = (i % 5) * 1.6 - .8, q = [0, -.35, .35, -.7, .7][i / 5 | 0] ?? 0, yaw = y.yaw + q, x = at.x + sn * f, z = at.z + cs * f, h = d.hull(x, z, at.y, yaw, s.w, s.l); if (h && !this.ground.crowd(null, x, z, yaw, s)) return { x, y: h.y, z, yaw }; }
    let best = null, bd = 60; for (let k = 0; k < 120; k++) { const c = d.random(); if (c < 0) break; const x = d.X(c), z = d.Z(c), e = Math.hypot(x - at.x, z - at.z); if (e >= bd) continue; const yaw = rand(-Math.PI, Math.PI), h = d.hull(x, z, d.Y(c), yaw, s.w, s.l); if (h && !this.ground.crowd(null, x, z, yaw, s)) { best = { x, y: h.y, z, yaw }; bd = e; } } return best;
  }
  make(kind, team, at, crew = 'ai') {
    const spec = this.specs[kind], m = asleep(makeVehicle(kind, team)), first = this.def.first; this.group.add(m);
    const v = { veh: true, kind, spec, team, m, pos: V(at.x, at.y, at.z), yaw: at.yaw, pitch: 0, roll: 0, speed: 0, vel: V(), hp: spec.hp, alive: true, crew, driver: null, name: `${TEAMS[team].name} ${spec.noun}`, kills: 0, deaths: 0, plane: !!spec.plane, aimYaw: at.yaw, aimPitch: 0, guns: (spec.guns ?? []).map(() => ({ wait: 0, left: 0 })), bombs: spec.bombs?.count ?? 0, bombT: 0, squadT: first, due: 0, men: [], born: this.g.time, think: rand(0, .4), spin: 0, i: this.stats.made };
    if (v.plane) this.air.start(v); else this.ground.start(v); this.list.push(v); this.stats.made++; this.pose(v); return v;
  }
  /** Take a vehicle off the field without a fight and without costs. */
  remove(v) { v.alive = false; this.group.remove(v.m); this.list.splice(this.list.indexOf(v), 1); this.g.fx.emit(v.pos.x, v.pos.y + 1, v.pos.z, 14, TEAMS[v.team].flag, 6, .16, .7); }
  /** The regular output of the buildings. */
  produce(dt) {
    this.own(); const ride = this.g.player.vehicle;
    for (const y of this.yards) {
      if (!ride) y.model.visible = true; // cockpit.clear() may have hidden it
      this.stir(y, dt);
      if (y.owner < 0 || !this.g.bots || !this.g.live[y.owner] || (y.timer -= dt) > 0) continue; const kinds = this.wanted(y); if (!kinds.length) { y.timer = 5; continue; }
      const kind = pick(kinds), at = this.gate(y, kind, 5); if (!at || this.specs[kind].plane && this.list.some(v => v.pos.distanceTo(tmp.set(at.x, at.y, at.z)) < 9)) { y.timer = 1.5; continue; } // something stands in the way: soon again
      y.timer = this.def.interval; this.roll(y, this.make(kind, y.owner, at)); this.g.hooks.built?.(y, kind);
    }
  }
  /** What moves about a building: door, fans, crane. */
  stir(y, dt) {
    y.lift = Math.max(0, y.lift - dt); if (y.door) { const want = y.lift > .3 ? y.model.userData.lift ?? 3 : 0; y.up = (y.up ?? 0) + (want - (y.up ?? 0)) * Math.min(1, dt * 5); y.door.position.y = y.shut + y.up; }
    for (const s of y.model.userData.spin ?? []) if (y.owner >= 0) s.rotation.y += dt * 1.5; const crane = y.model.userData.crane; if (crane && y.owner >= 0) crane.rotation.y = Math.sin(this.g.time * .35 + y.n) * .7;
  }
  /** Comes out of the hall, or runs down the strip. */
  roll(y, v) {
    y.lift = 2.6; const inside = y.model.userData.inside; if (v.plane || !inside || Math.abs(turnTo(v.yaw, y.yaw)) > .01) return; const p = inside.getWorldPosition(V()); v.out = { x: v.pos.x, z: v.pos.z, y: v.pos.y, t: 0, fx: p.x, fz: p.z }; v.pos.x = p.x; v.pos.z = p.z; this.pose(v);
  }

  // ---------------------------------------------------------------- the player
  /** For the deploy screen: what a side could take, with numbers. */
  offers(side) { return KINDS.map(kind => ({ kind, spec: this.specs[kind], n: this.count(side, kind), yards: this.yards.filter(y => y.type === this.specs[kind].yard && y.point.owner === side) })); }
  /** The player comes in with a vehicle of their own. One too many: a random one of that type that the computer drives goes. */
  deploy(kind, y) {
    const g = this.g, s = g.player; if (s.alive || g.over || y.point.owner !== g.me || y.type !== this.specs[kind].yard) return false;
    if (this.count(g.me, kind) >= this.specs[kind].max) { const spare = this.list.filter(v => v.team === g.me && v.kind === kind && !v.driver); if (!spare.length) return false; this.remove(pick(spare)); }
    const at = this.gate(y, kind); if (!at) return false; const v = this.make(kind, g.me, at, 'player'); y.lift = 2.6; g.spawn(s, true); this.seat(s, v); return true;
  }
  seat(s, v) { s.vehicle = v; s.chute = null; v.driver = s; v.crew = 'player'; v.out = null; s.m.root.visible = false; s.pos.copy(v.pos); s.vel.set(0, 0, 0); if (!v.plane) v.speed = Math.min(v.speed, 4); this.g.hooks.seated?.(v); }
  /** An empty vehicle of the own side within reach. */
  nearby(s) { let best = null, bd = 3.2; for (const v of this.list) if (v.team === s.team && !v.crew && v.alive) { const d = this.gap(v, tmp.set(s.pos.x, s.pos.y + .8, s.pos.z)); if (d < bd) { bd = d; best = v; } } return best; }
  enter() { const s = this.g.player, v = s.alive && !s.vehicle && !s.chute && this.nearby(s); if (!v) return false; this.seat(s, v); return true; }
  leave() {
    const g = this.g, s = g.player, v = s.vehicle; if (!v) return false; const f = g.field, sn = Math.sin(v.yaw), cs = Math.cos(v.yaw); let at = null;
    if (v.plane) at = V(v.pos.x, Math.max(v.pos.y - 1.2, f.heightNear(v.pos.x, v.pos.z, v.pos.y + 1)), v.pos.z); // not into the strip or the bed below it
    else for (const [a, b] of [[1, 0], [-1, 0], [1, -.7], [-1, -.7], [1, .7], [-1, .7], [0, -1], [0, 1]]) { const w = a * (v.spec.w + .9), l = a ? b * v.spec.l : b * (v.spec.l + .9), x = v.pos.x + cs * w + sn * l, z = v.pos.z - sn * w + cs * l, y = f.height(x, z, v.pos.y + 1); if (!at && Math.abs(y - v.pos.y) < 1.4 && f.headroom(x, z, y + STEP) - y > BODY && !f.solid(x, y + 1, z)) at = V(x, y, z); }
    if (!at) { const c = g.nav.cellAt(v.pos.x, v.pos.z, v.pos.y); if (c < 0) return false; at = V(g.nav.cellX(c), g.nav.cellY(c), g.nav.cellZ(c)); }
    s.vehicle = null; v.driver = null; v.crew = v.plane ? 'ai' : null; v.idle = 0; s.pos.copy(at); s.vel.set(0, 0, 0); s.m.root.visible = true; s.grounded = !v.plane; if (v.plane) { this.chute(s); v.state = 'climb'; } g.hooks.left?.(v); return true;
  }

  // ---------------------------------------------------------------- squads
  ready(v) { return v.spec.squad && v.squadT <= 0; }
  /** Five more soldiers, unless the side has SQUADS of them already: then it waits for losses. */
  squad(v) {
    if (!this.ready(v)) return false; const n = SQUAD.length; if (this.extras(v.team) + n > SQUADS) { v.squadT = 2; return false; }
    const spots = v.plane ? this.air.landing(v, n) : this.ground.doorstep(v, n); if (spots.length < n) { v.squadT = 1; return false; }
    v.squadT = v.plane ? this.def.drop : this.def.squad; v.men = []; v.drop = spots.map((at, i) => ({ at, role: SQUAD[i], t: i * (v.plane ? .3 : .16) })); this.stats.squads++; this.g.hooks.squad?.(v); return true;
  }
  extras(team) { let n = 0; for (const s of this.g.soldiers) if (s.extra && s.alive && s.team === team) n++; for (const v of this.list) if (v.team === team && v.drop) n += v.drop.length; return n; }
  release(v, dt) { for (const d of v.drop) d.t -= dt; while (v.drop[0]?.t <= 0) { const d = v.drop.shift(); this.man(v, d); } if (!v.drop.length) v.drop = null; }
  man(v, { at, role }) {
    const g = this.g, i = v.men.length, kind = arms(role)[0], m = makeSoldier(v.team, kind, role);
    const s = { team: v.team, i, role, kind, kitAt: 0, selfAt: 0, name: `${v.plane ? 'Para' : 'Trooper'} ${TEAMS[v.team].names[(v.i * 5 + i) % 12]}`, extra: true, m, pos: V(), vel: V(), yaw: v.yaw, pitch: 0, hp: 100, alive: false, isPlayer: false, walk: 0, kills: 0, deaths: 0, gait: 0 }; g.soldiers.push(s); g.spawn(s, true); v.men.push(s);
    if (v.plane) { s.pos.set(v.pos.x, v.pos.y - .8, v.pos.z); s.land = at; this.chute(s); } else s.pos.set(at.x, at.y, at.z); s.born = g.time - 1; g.animate(s, 0);
  }
  /** Hang a soldier on a parachute. */
  chute(s) { const m = makeParachute(s.team); this.group.add(m); s.chute = { m, t: 0 }; s.grounded = false; this.chutes.push(s.chute); s.chute.s = s; }
  glide(s, dt) {
    let vx = 0, vz = 0; if (s.land) { const dx = s.land.x - s.pos.x, dz = s.land.z - s.pos.z, left = Math.max(.3, (s.pos.y - s.land.y) / 5.2); vx = dx / left; vz = dz / left; const l = Math.hypot(vx, vz); if (l > 8) { vx *= 8 / l; vz *= 8 / l; } }
    this.g.move(s, vx, vz, dt); s.speed = 0; if (s.grounded) { s.land = null; s.chute = null; }
  }
  /** Vehicle a soldier steps aside for: adds to the way it wants to walk. */
  dodge(s, out) {
    const p = s.pos; for (const v of this.list) { if (v.plane) continue; const x = p.x - v.pos.x, z = p.z - v.pos.z; if (x * x + z * z > 100 || Math.abs(p.y - v.pos.y) > 2.5) continue; const sn = Math.sin(v.yaw), cs = Math.cos(v.yaw), f = (x * sn + z * cs) * (v.speed < -.5 ? -1 : 1), w = x * cs - z * sn, sp = Math.abs(v.speed);
      if (sp > 1 && f > 0 && f < v.spec.l + 1.5 + sp * .7 && Math.abs(w) < v.spec.w + .8) { const k = 1.6 * Math.sign(w || 1); out.x += cs * k; out.z -= sn * k; } else if (Math.abs(f) < v.spec.l + .8 && Math.abs(w) < v.spec.w + .7) { out.x += cs * Math.sign(w || 1) * .8; out.z -= sn * Math.sign(w || 1) * .8; } }
  }
  /** Nobody stands inside a hull, and an enemy that a moving one catches gets hurt and thrown aside. */
  shove(v, dt) {
    const sn = Math.sin(v.yaw), cs = Math.cos(v.yaw), g = this.g, W = v.spec.w + .4, L = v.spec.l + .4;
    for (const s of [...g.around(v.pos.x, v.pos.z, Math.hypot(W, L))]) {
      if (!s.alive || s.vehicle || s.chute || s.pos.y > v.pos.y + v.spec.h || s.pos.y < v.pos.y - 1.5) continue; const x = s.pos.x - v.pos.x, z = s.pos.z - v.pos.z, f = x * sn + z * cs, w = x * cs - z * sn; if (Math.abs(f) > L || Math.abs(w) > W) continue;
      const side = Math.sign(w || (s.i % 2 ? 1 : -1)), a = W - Math.abs(w), b = L - Math.abs(f), out = Math.abs(v.speed) > 1 || a < b, k = Math.min(9, (out ? a : b) / dt); g.move(s, (out ? cs * side : sn * Math.sign(f)) * k, (out ? -sn * side : cs * Math.sign(f)) * k, dt);
      if (s.team !== v.team && Math.abs(v.speed) > 3.2 && f * v.speed > 0 && !(g.time < s.safeT)) { s.safeT = g.time + 1.4; s.downT = .8; s.kx = cs * side * 8 + sn * v.speed * .5; s.kz = -sn * side * 8 + cs * v.speed * .5; s.vel.y = 6; s.grounded = false; g.sound('hurt', s.pos, 1); g.damage(s, 22 + Math.abs(v.speed) * 5, v.driver ?? v); }
    }
  }

  // ---------------------------------------------------------------- shooting and damage
  /** Nearest hull of another side on a ray before `max`. */
  ray(o, d, max, team) {
    let best = null, bt = max;
    for (const v of this.list) {
      if (!v.alive || v.team === team) continue; const x = o.x - v.pos.x, y = o.y - v.pos.y, z = o.z - v.pos.z, { w, h, l } = v.spec, near = -(x * d.x + y * d.y + z * d.z); if (near < -l - 2 || near > bt + l + 2) continue;
      const sn = Math.sin(v.yaw), cs = Math.cos(v.yaw); let t0 = 0, t1 = bt; const cut = (p, q, lo, hi) => { if (Math.abs(q) < 1e-6) { if (p < lo || p > hi) t1 = -1; return; } const a = (lo - p) / q, b = (hi - p) / q; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); };
      cut(x * cs - z * sn, d.x * cs - d.z * sn, -w, w); cut(x * sn + z * cs, d.x * sn + d.z * cs, -l, l); cut(y, d.y, v.plane ? -.3 : 0, h); if (t0 <= t1 && t0 < bt) { bt = t0; best = { v, t: t0 }; }
    }
    return best;
  }
  /** Distance from a point to a hull; 0 inside. */
  gap(v, p) { const x = p.x - v.pos.x, z = p.z - v.pos.z, sn = Math.sin(v.yaw), cs = Math.cos(v.yaw); return Math.hypot(Math.max(0, Math.abs(x * cs - z * sn) - v.spec.w), Math.max(0, Math.abs(x * sn + z * cs) - v.spec.l), Math.max(0, p.y - v.pos.y - v.spec.h, v.pos.y - p.y)); }
  hurt(v, amt, by, type, heavy = false) { // heavy: counts the same from everybody, as ANTI says
    const g = this.g; if (!v.alive || g.over || by && by.team === v.team || g.time - v.born < 1.5) return; amt *= (type ? v.spec.armour[type] : 1) * (heavy || !by || by.veh || by.vehicle ? 1 : by.isPlayer ? BY_HAND / (type === 'blast' ? 1 : 3) : FOOT); if (v.driver && by) amt *= g.diff.dmg; v.hp -= amt; v.hurtT = g.time; v.sting = Math.max(0, (v.sting ?? 0) - (g.time - (v.stingT ?? 0)) * v.spec.hp * FIX.sting) + amt; v.stingT = g.time; if (v.sting > v.spec.hp * FIX.sting) v.shockT = g.time; v.foe = by?.vehicle ?? by;
    if (Math.random() < Math.min(1, amt / 12)) g.fx.emit(v.pos.x + rand(-1, 1), v.pos.y + v.spec.h * .7, v.pos.z + rand(-1, 1), 3, 0xffd36b, 5, .06, .3); if (v.driver) g.hooks.hurt?.(by); if (by?.isPlayer) g.hooks.hit?.(v.hp <= 0); if (v.hp <= 0) this.destroy(v, by);
  }
  blast(p, by, dmg, R, anti) { dmg *= anti ?? 1; for (const v of [...this.list]) { if (by && v.team === by.team) continue; const d = this.gap(v, p); if (d < R * .8) { if (d > .5 && g_blocked(this.g.field, p, v)) continue; this.hurt(v, dmg * Math.min(1, 1.15 - d / R), by, 'blast', !!anti); } } }
  destroy(v, by) {
    const g = this.g, p = v.pos; if (!v.alive) return; v.alive = false; v.hp = 0; this.list.splice(this.list.indexOf(v), 1); this.group.remove(v.m); this.stats.lost++; g.tickets[v.team] = Math.max(0, g.tickets[v.team] - v.spec.cost); if (by) by.kills = (by.kills ?? 0) + 1;
    g.fx.blast(p.x, p.y + 1, p.z, 4.2); g.fx.emit(p.x, p.y + 1, p.z, 20, TEAMS[v.team].flag, 9, .2, 1.1); g.sound('boom', p, 1.3); g.hooks.shake?.(p); const m = makeWreck(v.kind); m.position.copy(p); m.rotation.y = v.yaw; this.group.add(m); this.wrecks.push({ m, t: 0, vy: 0, vx: v.plane ? Math.sin(v.yaw) * 6 : 0, vz: v.plane ? Math.cos(v.yaw) * 6 : 0 });
    g.hooks.wreck?.(by, v); const s = v.driver; if (s) { v.driver = null; s.vehicle = null; s.born = -9; s.pos.copy(p); s.m.root.visible = true; g.damage(s, 1e6, by ?? null); }
  }
  /** A side is out of the war. */
  retire(t) { for (const v of [...this.list]) if (v.team === t) this.remove(v); }
  /** Which way a gun points and where its barrel ends. */
  muzzle(v, k = 0, out = V()) { const l = v.m.userData.muzzles; return l ? l[k % l.length].getWorldPosition(out) : out.set(v.pos.x, v.pos.y + 1, v.pos.z); }
  /** One shot of gun n towards a direction. */
  fire(v, n, dir, by) {
    const gun = v.spec.guns[n], from = this.muzzle(v, v.kind === 'tank' ? 0 : v.shotN = (v.shotN ?? 0) + 1), dmg = by.isPlayer ? gun.mine : gun.dmg, g = this.g, vol = by.isPlayer ? 1 : .6;
    if (gun.shell) { this.shot('shell', from, dir.clone().multiplyScalar(gun.shell), by, dmg, gun.radius); g.fx.emit(from.x, from.y, from.z, 8, 0xffd36b, 5, .14, .25, 0); g.fx.emit(from.x, from.y, from.z, 6, 0xb8b4a8, 3, .25, .6, .3, -1); v.kick = 1; } else g.hitscan(by, from, dir, dmg, gun.range + 30, gun.type);
    g.sound(gun.sound, from, vol);
  }
  shot(type, at, vel, by, dmg, R) { const m = new THREE.Mesh(Fleet.ball ||= mark(new THREE.CapsuleGeometry(.17, .5, 3, 8).rotateX(Math.PI / 2)), Fleet.dark ||= mark(new THREE.MeshStandardMaterial({ color: 0x33352e, roughness: .5 }))); m.position.copy(at); m.scale.setScalar(type === 'bomb' ? 1.5 : .8); m.castShadow = true; m.quaternion.setFromUnitVectors(tmp.set(0, 0, 1), tmp2.copy(vel).normalize()); this.group.add(m); this.shots.push({ type, mesh: m, vel, by, team: by.team, dmg, R, life: 5 }); }
  bomb(v, by) { const b = v.spec.bombs; if (v.bombs <= 0 || v.gapT > 0) return false; v.bombs--; v.gapT = b.gap; if (!(v.bombT > 0)) v.bombT = b.refill; this.shot('bomb', V(v.pos.x, v.pos.y - .3, v.pos.z), V(v.vel.x * .9, -2, v.vel.z * .9), by, b.dmg, b.radius); this.g.sound('bomb', v.pos, by.isPlayer ? .9 : .6); return true; }
  /** Where a bomb let go now would land. */
  target(v, out = V()) { const vel = tmp2.set(v.vel.x * .9, -2, v.vel.z * .9); out.set(v.pos.x, v.pos.y - .3, v.pos.z); for (let i = 0; i < 90; i++) { vel.y -= G * .033; const x = out.x + vel.x * .033, y = out.y + vel.y * .033, z = out.z + vel.z * .033; if (this.g.field.solid(x, y, z)) break; out.set(x, y, z); } return out; }
  updateShots(dt) {
    const f = this.g.field; for (const s of [...this.shots]) {
      s.life -= dt; const p = s.mesh.position; if (s.type === 'bomb') { s.vel.y -= G * dt; s.mesh.quaternion.setFromUnitVectors(tmp.set(0, 0, 1), tmp2.copy(s.vel).normalize()); } const sp = s.vel.length(), d = tmp2.copy(s.vel).divideScalar(sp), far = sp * dt + .15, w = f.ray(p, d, far, .3); const a = this.ray(p, d, w, s.team), h = this.g.raySoldiers(p, d, a ? a.t : w, s.team), t = h ? h.t : a ? a.t : w;
      if (h || a || w < far || s.life <= 0) { p.addScaledVector(d, Math.min(t, far)); this.group.remove(s.mesh); this.shots.splice(this.shots.indexOf(s), 1); this.g.explode(p, s.by, s.dmg, s.R, ANTI[s.type]); } else p.addScaledVector(s.vel, dt);
    }
  }
  /** What a crew may shoot at with gun n: nearest visible first, with a taste for what the gun is good at. */
  seek(v, range, score) { const c = []; for (const e of this.g.soldiers) if (e.alive && e.team !== v.team && !e.vehicle) { const d = e.pos.distanceTo(v.pos); if (d < range) c.push([score(e, d), e]); } for (const e of this.list) if (e.team !== v.team) { const d = e.pos.distanceTo(v.pos); if (d < range) c.push([score(e, d), e]); } c.sort((a, b) => a[0] - b[0]); for (let i = 0; i < Math.min(5, c.length); i++) if (c[i][0] < 1e3 && this.sees(v, c[i][1])) return c[i][1]; return null; }
  sees(v, e) { const o = tmp.set(v.pos.x, v.pos.y + (v.plane ? .6 : v.spec.h), v.pos.z), d = V(e.pos.x, e.pos.y + 1.1, e.pos.z).sub(o), l = d.length(); d.divideScalar(l || 1); return this.g.field.ray(o, d, l, .5) >= l - .01; }

  // ---------------------------------------------------------------- tick
  update(dt) {
    const g = this.g; this.produce(dt); let near = null, nd = 40;
    for (const v of [...this.list]) {
      if (!v.alive) continue; v.squadT = Math.max(0, v.squadT - dt); v.due = v.squadT > 0 ? 0 : v.due + dt; v.gapT = Math.max(0, (v.gapT ?? 0) - dt); if (v.spec.bombs && v.bombs < v.spec.bombs.count && (v.bombT -= dt) <= 0) { v.bombs++; v.bombT = v.spec.bombs.refill; } if (v.drop) this.release(v, dt); for (const q of v.guns) q.wait -= dt; v.kick = Math.max(0, (v.kick ?? 0) - dt * 5);
      if (!v.crew && this.g.bots && (v.idle += dt) > this.def.idle) v.crew = 'ai';
      if (v.plane) this.air.update(v, dt); else this.ground.update(v, dt); if (!v.alive) continue; if (v.driver) v.driver.pos.copy(v.pos); if (!v.plane && !v.out) this.shove(v, dt); this.pose(v, dt);
      if (v.hp < v.spec.hp * .4 && Math.random() < dt * 9) g.fx.emit(v.pos.x, v.pos.y + v.spec.h * .8, v.pos.z, 1, 0x4c4a46, 1, .3, 1, 1, -4);
      if (v.crew) { const d = v.pos.distanceTo(g.listener); if (d < nd) { nd = d; near = v; } }
    }
    if (near && (this.humT -= dt) <= 0) { this.humT = .26; g.sound(near.plane ? 'prop' : 'motor', near.pos, near.driver ? .5 : .8, .8 + .5 * Math.min(1, Math.abs(near.speed) / near.spec.speed)); }
    this.updateShots(dt);
    for (const w of [...this.wrecks]) { w.t += dt; const p = w.m.position; w.vy -= G * dt; const x = p.x + w.vx * dt, z = p.z + w.vz * dt; if (!g.field.solid(x, p.y + .5, z)) { p.x = x; p.z = z; } const y = g.field.heightNear(p.x, p.z, p.y + .5); p.y = Math.max(y, p.y + w.vy * dt); if (p.y <= y) w.vy = w.vx = w.vz = 0; if (w.t < 3.5 && Math.random() < dt * 8) g.fx.emit(p.x, p.y + .8, p.z, 1, 0x3c3a37, 1.5, .4, 1.2, 1, -5); if (w.t > 6) { w.m.scale.y = Math.max(.02, 1 - (w.t - 6) / 1.5); if (w.t > 7.5) { this.group.remove(w.m); this.wrecks.splice(this.wrecks.indexOf(w), 1); } } }
    for (const c of [...this.chutes]) { const s = c.s; c.t += dt; if (s.isPlayer && s.grounded && c.t > .3 && s.chute === c) s.chute = null; if (s.chute === c && s.alive) { c.m.position.set(s.pos.x, s.pos.y + 1.2, s.pos.z); const k = Math.min(1, c.t * 3); c.m.scale.set(k, k, k); } else { c.gone = (c.gone ?? 0) + dt; c.m.scale.set(1, Math.max(.02, 1 - c.gone * 1.6), 1); if (c.gone > .8) { this.group.remove(c.m); this.chutes.splice(this.chutes.indexOf(c), 1); if (s.chute === c) s.chute = null; } } }
    if (g.soldiers.some(s => s.extra && !s.alive && s.deadT > 4.6)) g.soldiers = g.soldiers.filter(s => { if (s.extra && !s.alive && s.deadT > 4.6) return false; return true; });
  }
  /** Bring the model where the vehicle is. */
  pose(v, dt = 0) {
    const m = v.m, u = m.userData; m.position.copy(v.pos); m.rotation.set(-v.pitch, v.yaw, v.roll, 'YXZ'); if (u.turret) u.turret.rotation.y = turnTo(v.yaw, v.aimYaw); if (u.barrel) { u.barrel.rotation.x = -(v.aimPitch - v.pitch * Math.cos(turnTo(v.yaw, v.aimYaw))); }
    v.spin += v.speed * dt * 2; for (const w of u.wheels ?? []) w.rotation.x = v.spin; for (const p of u.props ?? []) p.rotation.z += dt * 26;
    if (u.ramp) u.ramp.rotation.x += ((v.drop ? u.rampOpen : 0) - u.ramp.rotation.x) * Math.min(1, dt * 9); if (u.gear) { v.gear = Math.max(0, Math.min(1, (v.gear ?? 1) + (v.state === 'roll' ? dt : -dt * 1.6))); u.gear.scale.setScalar(Math.max(.001, v.gear)); }
  }
}
const mark = o => { o.userData.keep = true; return o; };
/** Something solid between an explosion and a hull. */
function g_blocked(field, p, v) { const d = tmp.set(v.pos.x, v.pos.y + 1.4, v.pos.z).sub(p), l = d.length(); if (l < 1) return false; d.divideScalar(l); const o = tmp2.copy(p); o.y += .3; return field.ray(o, d, l, .4) < l - v.spec.l; }
