// The battle as a client of the hosted version sees it. It is the same Game with the same models, map and HUD, but while `link` is set nothing is decided here:
// soldiers and vehicles move between the server's snapshots, a little in the past, and only the player's own soldier runs ahead, corrected when the server says otherwise.
import * as THREE from 'three';
import { Game, RESPAWN } from '../game.js';
import { makeSoldier } from '../soldiers.js';
import { Control } from '../control.js';
import { Fleet } from '../vehicles/fleet.js';
import { CLASSES, PACK, arms } from '../classes.js';
import { TEAMS } from '../teams.js';
import { Reader, PART, M, ST, C, EV, ARMS, ROLES, KINDS, SHOTS, Q, UP, ACT, FIRE, CLICK, AIM, TICK, EVERY, cap, turn16, from8, from16, fromTilt, pitch16, fromPitch, bitsOf, keysOf } from './protocol.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), GAP = EVERY * 1000 / TICK, STATES = ['roll', 'climb', 'fly', 'go'], RIDE = ['yaw', 'pitch', 'roll', 'speed', 'rate', 'aimYaw', 'aimPitch', 't', 'from'];
const AWAY = { pos: V(), spec: {}, away: true }; // what somebody else's soldier sits in: only that it is nowhere to be seen counts
const turn = (a, b) => { const d = (b - a) % (Math.PI * 2); return d > Math.PI ? d - Math.PI * 2 : d < -Math.PI ? d + Math.PI * 2 : d; }, mix = (a, b, k) => a + (b - a) * k;
/** Where something was at time t: between two snapshots, or a moment past the last one. Forgets what is over. */
function between(h, t, out) {
  while (h.length > 1 && h[1].t <= t) h.shift(); const a = h[0], b = h[1]; out.at = a;
  if (b && t > a.t) { const k = (t - a.t) / (b.t - a.t), dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, jump = dx * dx + dy * dy + dz * dz > 49; out.k = jump ? 0 : k; out.next = jump ? a : b; out.v = jump ? 0 : 1000 / (b.t - a.t); return out; }
  out.k = 0; out.next = a; out.v = 0; return out;
}
const slot = {};

class MirrorFleet extends Fleet {
  constructor(game) { super(game); for (const part of [this.air, this.ground]) { const own = part.update; part.update = (v, dt) => { if (!this.g.link) own.call(part, v, dt); }; } }
  produce(dt) { if (!this.g.link) return super.produce(dt); this.own(); const ride = this.g.player.vehicle; for (const y of this.yards) { if (!ride) y.model.visible = true; this.stir(y, dt); } }
  shove(v, dt) { if (!this.g.link) super.shove(v, dt); }
  release(v, dt) { if (!this.g.link) super.release(v, dt); }
  hurt(v, amt, by, type) { if (!this.g.link) super.hurt(v, amt, by, type); }
  enter() { const { link, player: s } = this.g; if (!link) return super.enter(); if (!s.alive || s.vehicle || s.chute || !this.nearby(s)) return false; link.act(ACT.enter); return true; }
  leave() { const { link, player: s } = this.g; if (!link) return super.leave(); if (!s.vehicle) return false; link.act(ACT.leave); return true; }
  squad(v) { const { link } = this.g; if (!link) return super.squad(v); if (!this.ready(v)) return false; link.act(ACT.squad); return true; }
}

export class Mirror extends Game {
  constructor(scene, world, fx, hooks) { super(scene, world.Fleet ? Object.assign(world, { Fleet: MirrorFleet }) : world, fx, hooks); this.link = null; this.levelTickets = this.startTickets; this.levelBots = this.bots; }

  // ---------------------------------------------------------------- entering and leaving the server's battle
  /** hello: { id, team, tickets } from the server. */
  begin(link, hello) {
    this.link = null; this.bots = hello.bots; super.reset(false, hello.team); this.link = link; this.startTickets = hello.tickets || this.levelTickets; this.tickets.fill(this.startTickets); this.mute = false; this.first = true; this.queue = []; this.sounds = []; this.styles = []; this.rides = new Map(); this.men = new Map(); this.pending = []; this.done = null; this.fix = null; this.clock = null; this.told = null;
    this.soldiers.forEach((s, i) => { s.nid = i; s.bot = s.name; this.enrol(s); }); this.take(hello.id, hello.team);
  }
  enrol(s) { s.f = [0, 0, 0, 0, 0, 0]; s.past = []; s.alive = false; s.deadT = 99; s.hp = 100; s.fall = 0; s.fallDir = -1; s.target = s.goal = s.job = null; s.m.root.visible = false; this.men.set(s.nid, s); }
  /** From now on this is the player's soldier. */
  take(id, team) {
    const old = this.player; if (old) { old.isPlayer = false; old.name = old.bot ?? old.name; } const s = this.player = this.soldiers[id]; this.me = team; s.isPlayer = true; s.m.aim = s.m.work = undefined; s.name = 'You'; s.alive = false; s.deadT = 99; s.m.root.visible = false; s.past = []; s.ammo = null; s.weapon = s.kind; s.nades = 0; s.reloadT = s.healT = s.downT = 0; s.vehicle = s.chute = null; this.squad = false; this.pending = []; this.fix = null; this.done = null; this.told = null;
  }
  /** The next match on the same line. What was sent before still counts, so the numbers stay. */
  again() { const { link, me } = this, id = this.player.nid, numbers = new Map(this.soldiers.map(s => [s.nid, s.f])), { sounds, styles } = this; this.begin(link, { id, team: me, tickets: this.startTickets, bots: this.bots }); this.sounds = sounds; this.styles = styles; for (const s of this.soldiers) s.f = numbers.get(s.nid) ?? s.f; }
  end() { if (!this.link) return; this.link = null; this.startTickets = this.levelTickets; this.bots = this.levelBots; this.people = null; for (const s of this.soldiers) { s.follow = false; s.spot = -9; if (s.vehicle === AWAY) s.vehicle = null; if (s.bot) s.name = s.bot; } }
  /** list: [number, name] of everyone who plays. */
  names(list) { const by = new Map(list); this.people = by; this.soldiers.forEach(s => { if (!s.extra && !s.isPlayer && s.bot) s.name = by.get(s.nid) ?? s.bot; }); }

  // ---------------------------------------------------------------- what the offline game would decide
  damage(...a) { if (!this.link) super.damage(...a); }
  explode(...a) { if (!this.link) super.explode(...a); }
  sound(...a) { if (!this.mute) super.sound(...a); }
  slotOf(act) { return CLASSES[this.player.role].slots.filter(q => q.weapon !== 'tool' || this.fleet).findIndex(q => q.act === act); }
  putKit(s) { if (!this.link) return super.putKit(s); const pack = PACK[s.role]; if (!pack || !s.alive || s.vehicle || s.chute || this.time < s.kitAt) return false; this.link.act(ACT.slot + this.slotOf('kit')); s.kitAt = this.time + pack.wait; this.sound(s.role === 'medic' ? 'medkit' : 'reload', s.pos, 1); return true; }
  bandage(s) { const ok = super.bandage(s); if (ok && this.link) this.link.act(ACT.slot + this.slotOf('heal')); return ok; }
  toggleSquad() { if (!this.link) return super.toggleSquad(); this.link.act(ACT.follow); return this.squad = !this.squad; }

  // ---------------------------------------------------------------- snapshots
  /** Read one. Places go into each one's past, to be shown when their time comes; what concerns the player's own soldier counts at once. */
  read(buffer) {
    const r = new Reader(buffer), t = r.u32(), late = []; this.link.heard(t); let own = null;
    for (;;) {
      const part = r.u8(); if (part === PART.end) break;
      if (part === PART.clock) this.clock = { t, time: r.f32() };
      else if (part === PART.squads) { for (let n = r.u8(); n--;) this.lose(r.u16()); for (let n = r.u8(); n--;) this.gain(r.u16(), r.u8(), r.u8(), ROLES[r.u8()], r.u8(), r.u8()); }
      else if (part === PART.soldiers) this.readMen(r, t); else if (part === PART.vehicles) this.readRides(r, t);
      else if (part === PART.gone) for (let n = r.u8(); n--;) { const id = r.u16(); late.push(() => this.vanish(id)); }
      else if (part === PART.points) this.readPoints(r); else if (part === PART.tickets) { for (const s of this.sides) this.tickets[s] = r.u16(); const b = r.u8(); for (const s of this.sides) this.live[s] = !!(b >> s & 1); }
      else if (part === PART.kits) { for (let n = r.u8(); n--;) { const id = r.u16(), k = this.kits.find(k => k.nid === id); if (k) { this.props.remove(k.g); this.kits.splice(this.kits.indexOf(k), 1); } } for (let n = r.u8(); n--;) this.layKit(r.u16(), r.u8(), r.at(V()), r.u8() / 10); }
      else if (part === PART.rover) { const on = !!r.u8(), s = r.u16() / 16; (this.rover.past ??= []).push({ t, on, s }); }
      else if (part === PART.own) own = this.readOwn(r); else if (part === PART.events) this.readEvents(r, late); else throw new Error(`Unknown part ${part}`);
    }
    if (own) this.settle(own); if (late.length) this.queue.push({ t, late }); this.first = false;
  }
  note(o, t, more) { const { f, past } = o, last = past.at(-1); if (last && t - last.t > GAP * 1.5) past.push({ ...last, t: t - GAP }); past.push({ t, x: (f[0] - 32768) / Q, y: f[1] / Q - UP, z: (f[2] - 32768) / Q, ...more }); if (past.length > 40) past.splice(0, 20); } // nothing heard of it in between: it stood still
  readMen(r, t) {
    let id = -1; for (let n = r.u16(); n--;) {
      const gap = r.u8(); id += 1 + (gap === 255 ? r.u16() : gap); const s = this.men.get(id) ?? { f: [0, 0, 0, 0, 0, 0], past: [] }, { f } = s, m = r.u8();
      if (m & M.near) { f[0] += r.i8(); f[2] += r.i8(); } if (m & M.far) { f[0] = r.u16(); f[2] = r.u16(); } if (m & M.yNear) f[1] += r.i8(); if (m & M.yFar) f[1] = r.u16(); if (m & M.yaw) f[3] = r.u8(); if (m & M.pitch) f[4] = r.i8(); if (m & M.state) f[5] = r.u16(); this.note(s, t, { yaw: from8(f[3]), pitch: fromTilt(f[4]), state: f[5] });
    }
  }
  readRides(r, t) {
    for (let n = r.u8(); n--;) {
      const id = r.u16(), m = r.u16(); let v = this.rides.get(id); const fresh = m & C.fresh ? [KINDS[r.u8()], r.u8(), r.u8()] : null, f = v?.f ?? [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
      if (m & C.near) { f[0] += r.i8(); f[2] += r.i8(); } if (m & C.far) { f[0] = r.u16(); f[2] = r.u16(); } if (m & C.yNear) f[1] += r.i8(); if (m & C.yFar) f[1] = r.u16(); if (m & C.yaw) f[3] = r.u16(); if (m & C.tilt) { f[4] = r.i8(); f[5] = r.i8(); } if (m & C.aim) { f[6] = r.u8(); f[7] = r.i8(); } if (m & C.hp) f[8] = r.u8(); if (m & C.state) f[9] = r.u8();
      if (fresh) { v = this.fleet.make(fresh[0], fresh[1], { x: (f[0] - 32768) / Q, y: f[1] / Q - UP, z: (f[2] - 32768) / Q, yaw: from16(f[3]) }); v.nid = id; v.i = fresh[2]; v.f = f; v.past = []; v.spot = -9; this.rides.set(id, v); } if (!v) continue;
      this.note(v, t, { yaw: from16(f[3]), pitch: fromTilt(f[4]), roll: fromTilt(f[5]), aimYaw: from8(f[6]), aimPitch: fromTilt(f[7]), hp: f[8] / 255, state: f[9] });
    }
  }
  readPoints(r) {
    for (let n = r.u8(); n--;) { const p = this.points[r.u8()], o = r.u8(), prev = p.owner; p.owner = (o & 15) - 1; p.side = (o >> 4) - 1; p.cap = r.u8() / 255; for (let t = 0; t < this.teams; t += 2) { const b = r.u8(); p.count[t] = b & 15; if (t + 1 < this.teams) p.count[t + 1] = b >> 4; } if (p.owner !== prev) { this.paintFlag(p); if (!this.first) this.hooks.point?.(p, prev); } }
    this.own = this.sides.map(t => this.points.reduce((n, p) => n + (p.owner === t), 0));
  }
  gain(id, team, i, role, line, para) {
    const kind = arms(role)[0], m = makeSoldier(team, kind, role), s = { team, i, role, kind, kitAt: 0, selfAt: 0, name: `${para ? 'Para' : 'Trooper'} ${TEAMS[team].names[line]}`, extra: true, m, pos: V(), vel: V(), yaw: 0, pitch: 0, isPlayer: false, walk: 0, kills: 0, deaths: 0, gait: 0, nid: id }; this.soldiers.push(s); this.enrol(s);
  }
  lose(id) { const s = this.men.get(id); this.men.delete(id); if (s) this.soldiers = this.soldiers.filter(o => o !== s); }
  vanish(id) { const v = this.rides.get(id); this.rides.delete(id); if (v && this.fleet.list.includes(v)) { if (v.driver) this.unseat(); this.fleet.remove(v); } }
  /** what: the army, and 16 for an ammo box. */
  layKit(nid, what, pos, t) { const all = this.kits.length, who = { team: what & 15, role: what & 16 ? 'rifleman' : 'medic', alive: true, kitAt: 0, pos, yaw: nid, vehicle: null, chute: null }, was = this.mute; this.mute = true; super.putKit(who); this.mute = was; const k = this.kits[all]; if (k) { k.nid = nid; k.t = t; } }
  who(r) { const k = r.u8(); return !k ? null : k === 2 ? this.rides.get(r.u16()) ?? null : this.men.get(r.u16()) ?? { name: 'Somebody', team: 0, pos: V(1e6), gone: true }; }
  readEvents(r, late) {
    const mine = o => o === this.player || !!o && o === this.player.vehicle, h = this.hooks, do_ = (now, fn) => now ? fn() : late.push(fn);
    for (let n = r.u16(); n--;) {
      const e = r.u8();
      if (e === EV.tracer) { const a = r.at(V()), b = r.at(V()); late.push(() => { this.fx.tracer(a, b); this.recoil(a); }); }
      else if (e === EV.sound) { const k = this.sounds[r.u8()], p = r.at(V()), vol = r.u8() / 100; late.push(() => this.sound(k, p, vol)); }
      else if (e === EV.emit) { const k = this.styles[r.u8()], p = r.at(); late.push(() => this.fx.emit(p.x, p.y, p.z, ...k)); }
      else if (e === EV.blast) { const p = r.at(), q = r.u8() / 8; late.push(() => this.fx.blast(p.x, p.y, p.z, q)); }
      else if (e === EV.shot) { const type = SHOTS[r.u8()], by = this.who(r), at = r.at(V()), vel = V(r.i16() / 64, r.i16() / 64, r.i16() / 64); late.push(() => this.fly(type, by ?? { team: -1 }, at, vel)); }
      else if (e === EV.kill) { const by = this.who(r), v = this.who(r), head = !!r.u8(); if (v) do_(mine(v) || mine(by), () => h.kill?.(by, v, head)); }
      else if (e === EV.wreck) { const by = this.who(r), id = r.u16(), v = this.rides.get(id); if (v) do_(mine(v), () => { const { tickets } = this; this.tickets = [...tickets]; this.fleet.destroy(v, by?.gone ? null : by); this.tickets = tickets; this.rides.delete(id); }); }
      else if (e === EV.shake) { const p = r.at(V()); late.push(() => h.shake?.(p)); }
      else if (e === EV.hit) { const b = r.u8(); h.hit?.(!!(b & 1), !!(b & 2)); } else if (e === EV.hurt) h.hurt?.(this.who(r));
      else if (e === EV.squad) { const v = this.rides.get(r.u16()); if (v) h.squad?.(v); } else if (e === EV.out) { const t = r.u8(); this.outAt[t] = this.time; h.out?.(t); }
      else if (e === EV.built) { const y = this.fleet?.yards[r.u8()], k = KINDS[r.u8()]; if (y) { y.lift = 2.6; h.built?.(y, k); } }
      else if (e === EV.newSound) this.sounds[r.u8()] = r.str(); else if (e === EV.newStyle) this.styles[r.u8()] = [r.u8(), r.u32(), r.f32(), r.f32(), r.f32(), r.f32(), r.f32()]; else throw new Error(`Unknown event ${e}`);
    }
  }
  /** A tracer does not say whose it is; whoever stands behind its start gets the kick. */
  recoil(at) { let best = null, near = 2; for (const s of this.soldiers) { if (!s.alive || s.isPlayer || s.vehicle) continue; const d = (s.pos.x - at.x) ** 2 + (s.pos.y + 1.3 - at.y) ** 2 + (s.pos.z - at.z) ** 2; if (d < near) { near = d; best = s; } } best?.m.fire(); }
  /** A rocket, grenade, shell or bomb of somebody else. It flies here by the same rules; the server says where it goes off. */
  fly(type, by, at, vel) {
    if (type === 'rocket') { by.m?.fire?.(); this.rocket(by, at, vel.normalize(), 0); } else if (type === 'nade') this.grenade(by, at, vel); else this.fleet?.shot(type, at, vel, by, 0, 1);
  }

  // ---------------------------------------------------------------- the player's own soldier
  readOwn(r) {
    const o = { seq: r.u32(), b: r.u8(), pos: V(r.f32(), r.f32(), r.f32()), vel: V(r.f32(), r.f32(), r.f32()), hp: r.u8(), down: r.u8() / 50, back: r.u8() / 50, role: ROLES[r.u8()], weapon: ARMS[r.u8()], nades: r.u8(), reload: r.u8() / 50, heal: r.u8() / 50, kit: r.u16() / 50, self: r.u16() / 50, ammo: {}, ride: null };
    for (let n = r.u8(); n--;) { const a = ARMS[r.u8()], m = r.u8(), rest = r.u8(); o.ammo[a] = [m, rest === 255 ? Infinity : rest]; }
    if (o.b & 16) { const q = o.ride = { id: r.u16() }; for (const k of RIDE) q[k] = r.f32(); q.state = STATES[r.u8()]; q.squadT = r.u8() / 4; q.bombs = r.u8(); q.waits = Array.from({ length: r.u8() }, () => r.u8() / 50); } return o;
  }
  unseat() { const s = this.player, v = s.vehicle; if (!v) return null; s.vehicle = null; if (v.driver === s) v.driver = null; v.past = v.past?.slice(-1) ?? []; return v; }
  /** What the server says about the own soldier, as of move `seq`: take it over, and do again on top of it what it has not heard of yet. */
  settle(o) {
    const s = this.player, alive = !!(o.b & 1), h = this.hooks; while (this.pending.length && seqDone(this.pending[0].seq, o.seq)) this.done = this.pending.shift(); s.hp = o.hp; s.kitAt = this.time + o.kit; s.selfAt = this.time + o.self; this.squad = !!(o.b & 8); this.told = o;
    if (!alive) { if (s.alive) { s.alive = false; s.fall = Math.random() * 2 - 1; s.fallDir = Math.random() < .7 ? -1 : 1; s.m.root.visible = true; this.unseat(); s.m.setKind(s.weapon); s.pos.copy(o.pos); s.vel.copy(o.vel); s.fixing = false; } s.deadT = o.back > 0 ? RESPAWN - o.back : Math.max(s.deadT, RESPAWN); this.pending = []; this.fix = null; return; }
    const v = o.ride && this.rides.get(o.ride.id), entry = this.done?.seq === o.seq ? this.done : null, news = !s.alive;
    if (news) { // the next soldier goes in
      const m = s.m; this.pending = []; this.done = null; s.alive = true; s.deadT = 0; s.pos.copy(o.pos); s.vel.copy(o.vel); s.yaw = from8(s.f[3]); s.pitch = 0; s.role = o.role; s.kind = arms(o.role)[0]; s.weapon = o.weapon; s.ammo = o.ammo; s.refill = {}; s.nadeBack = 99; s.nades = o.nades; s.reloadT = o.reload; s.born = this.time; s.hurtT = -9; s.downT = 0; s.chute = s.vehicle = null; s.fixT = 0; s.grounded = true; m.setRole?.(o.role); m.setKind(o.weapon); m.root.visible = true; m.hide = false; m.tip = m.roll = m.lift = 0; m.wide = m.tall = 1; h.spawned?.(s);
    }
    if (v && s.vehicle !== v) { this.unseat(); this.pending = []; this.fleet.seat(s, v); v.team = s.team; } else if (!o.ride && s.vehicle) { const left = this.unseat(); this.pending = []; s.pos.copy(o.pos); s.m.root.visible = true; s.grounded = !left.plane; h.left?.(left); }
    if (!!(o.b & 4) !== !!s.chute) { if (s.chute) s.chute = null; else if (this.fleet) this.fleet.chute(s); }
    if (news) { h.arrived?.(!!v); return; }
    // Weapons: whatever the server counts otherwise than we did at that move is changed by the difference, here and in the moves that are still on their way.
    for (const a in o.ammo) { const mine = s.ammo[a] ??= [...o.ammo[a]], then = entry?.ammo[a] ?? (this.pending.length ? null : mine); if (!then) continue; for (const k of [0, 1]) { const d = o.ammo[a][k] - then[k]; if (!d || Number.isNaN(d)) continue; mine[k] = Math.max(0, mine[k] + d); for (const p of this.pending) if (p.ammo[a]) p.ammo[a][k] += d; } }
    const then = entry ?? (this.pending.length ? null : { nades: s.nades, weapon: s.weapon, reloadT: s.reloadT }); if (then) { const d = o.nades - then.nades; if (d) { s.nades = Math.max(0, s.nades + d); for (const p of this.pending) p.nades += d; } if (o.weapon !== then.weapon) { s.weapon = o.weapon; s.m.setKind(o.weapon); for (const p of this.pending) p.weapon = o.weapon; } if (Math.abs(o.reload - Math.max(0, then.reloadT)) > .12) { s.reloadT = o.reload; for (const p of this.pending) p.reloadT = o.reload; } }
    s.healT = o.heal; if (Math.abs(s.downT - o.down) > .1) s.downT = o.down; this.replay(o, v);
  }
  /** The server's state plus the moves it has not seen: that is where the soldier or vehicle should be by now. */
  replay(o, v) {
    const s = this.player, q = this.ghostQ ??= { keys: new Set(), yaw: 0, pitch: 0, aimPt: V(), fire: false, click: false, aim: false }, { emit, blast } = this.fx; this.mute = true; this.fx.emit = this.fx.blast = () => {};
    const use = m => { keysOf(m.bits, q.keys); q.yaw = m.yaw; q.pitch = m.pitch; q.aim = !!(m.bits & AIM); q.aimPt.copy(m.aimPt); q.fire = q.click = false; };
    try {
      if (!v) { const g = { ...s, pos: o.pos.clone(), vel: o.vel.clone(), grounded: !!(o.b & 2), m: { setKind() {} } }; if (o.down <= 0) for (const m of this.pending) { use(m); q.fire = !!(m.bits & FIRE); this.hands.walk(g, q, m.dt / 1000); } this.fix = { pos: g.pos.sub(s.pos), yaw: 0 }; s.vel.copy(g.vel); s.grounded = g.grounded; }
      else {
        const e = o.ride; v.squadT = e.squadT; v.bombs = e.bombs; if (v.out || e.state === 'roll' && v.plane) { v.state = e.state ?? v.state; this.fix = null; return; }
        const g = Object.assign(Object.create(v), { pos: o.pos.clone(), vel: V(), guns: v.guns.map(() => ({ wait: 9 })), bombs: 0, help: v.help, jam: 0, driver: s }); for (const k of RIDE) g[k] = e[k]; if (v.plane) g.state = e.state; const { list } = this.fleet, at = list.indexOf(v); list[at] = g;
        try { for (const m of this.pending) { use(m); this.fleet.cockpit.drive(g, q, m.dt / 1000); } } finally { list[at] = v; }
        this.fix = { pos: g.pos.clone().sub(v.pos), yaw: turn(v.yaw, g.yaw) }; v.speed = g.speed; v.pitch = g.pitch; v.roll = g.roll; v.rate = g.rate; v.aimYaw = g.aimYaw; v.aimPitch = g.aimPitch; v.t = e.t; v.from = e.from; if (v.plane) v.state = g.state;
      }
    } finally { this.mute = false; this.fx.emit = emit; this.fx.blast = blast; }
  }
  /** Go over to where the server wants us: at once when it is far, else within a few frames. */
  mend(dt) {
    const { fix, player: s } = this; if (!fix) return; const o = s.vehicle ?? s, far = fix.pos.length(); if (far < .004 && Math.abs(fix.yaw) < .002) { this.fix = null; return; } const k = far > (s.vehicle ? 12 : 4) ? 1 : 1 - Math.exp(-dt * (s.vehicle ? 8 : 14)); o.pos.addScaledVector(fix.pos, k); fix.pos.multiplyScalar(1 - k); if (s.vehicle) { o.yaw += fix.yaw * k; fix.yaw *= 1 - k; }
  }
  /** Whether the player's moves take effect here at once. Not while a plane rolls or a vehicle leaves its hall. */
  get predicted() { const s = this.player, v = s.vehicle; return s.alive && !(v && (v.out || v.plane && v.state === 'roll')); }

  // ---------------------------------------------------------------- a frame
  update(dt) {
    const { link } = this; if (!link) return super.update(dt); const t = link.view(dt); this.time = this.clock ? Math.max(0, this.clock.time + (t - this.clock.t) / 1000) : this.time + dt; if (this.crowd) this.sort();
    while (this.queue.length && this.queue[0].t <= t) { const q = this.queue.shift(); if (t - q.t < 1500) for (const fn of q.late) fn(); else for (const fn of q.late) { this.mute = true; fn(); this.mute = false; } }
    this.mend(dt); for (const s of this.soldiers) { if (s.isPlayer) { if (!s.alive) s.deadT += dt; else if (s.downT > 0) s.downT -= dt; if (!s.vehicle || !s.alive) this.animate(s, dt); } else this.show(s, t, dt); }
    if (this.fleet) { for (const v of this.fleet.list) this.place(v, t); this.fleet.update(dt); } this.updateShots(dt); this.tend(dt); for (const p of this.points) this.wave(p); this.moveRover(t, dt); this.leaks(dt);
  }
  /** Somebody else's soldier. */
  show(s, t, dt) {
    if (!s.past.length) { s.m.root.visible = false; return; } const { at, next, k, v } = between(s.past, t, slot), b = at.state, on = !!(b & ST.alive), kind = ARMS[b >> 8 & 7], role = ROLES[b >> 12 & 3];
    if (on && !s.alive) { const m = s.m; s.alive = true; s.deadT = 0; s.gait = 0; s.downT = 0; m.root.visible = true; m.hide = false; m.tip = m.roll = m.lift = 0; m.wide = m.tall = 1; } else if (!on && s.alive) { s.alive = false; s.deadT = 0; s.fall = Math.random() * 2 - 1; s.fallDir = Math.random() < .7 ? -1 : 1; s.vel.set(0, 0, 0); s.chute = null; }
    if (role && role !== s.role) { s.role = role; s.m.setRole?.(role); } if (kind && kind !== s.kind) { s.kind = kind; s.m.setKind(kind); } if (b & ST.spotted && s.team !== this.me) s.spot = this.time; s.follow = !!(b & ST.follow); s.reloadT = b & ST.busy ? .5 : 0; s.m.aim = !!(b & ST.aims); s.m.work = !!(b & ST.works);
    if (!on) { s.vehicle = null; s.deadT += dt; if (s.deadT < 5) this.animate(s, dt); else s.m.root.visible = false; return; }
    s.pos.set(mix(at.x, next.x, k), mix(at.y, next.y, k), mix(at.z, next.z, k)); s.yaw = at.yaw + turn(at.yaw, next.yaw) * k; s.pitch = mix(at.pitch, next.pitch, k); s.speed = Math.hypot(next.x - at.x, next.z - at.z) * v; s.backwards = !!(b & ST.back); s.grounded = !!(b & ST.grounded); s.downT = b & ST.down ? .5 : Math.max(0, s.downT - dt);
    if (b & ST.seated) { s.vehicle = AWAY; s.m.root.visible = false; } else if (s.vehicle) { s.vehicle = null; s.m.root.visible = true; } if (!!(b & ST.chute) !== !!s.chute) { if (s.chute) s.chute = null; else this.fleet?.chute(s); } this.animate(s, dt);
  }
  place(v, t) {
    if (!v.past?.length) return; const mine = v.driver && v === this.player.vehicle, { at, next, k, v: rate } = between(v.past, t, slot), b = (mine ? v.past.at(-1) : at).state; v.hp = (mine ? v.past.at(-1) : at).hp * v.spec.hp; v.out = b & 4 ? true : null; v.drop = b & 8 ? [] : null; if (b & 16) v.hurtT = v.shockT = this.time; if (b & 32 && v.team !== this.me) v.spot = this.time;
    if (mine && this.predicted) return; if (!mine) { v.crew = [null, 'ai', 'player'][b & 3]; if (v.plane) v.state = STATES[b >> 6]; } const x = (next.x - at.x) * rate, z = (next.z - at.z) * rate;
    v.pos.set(mix(at.x, next.x, k), mix(at.y, next.y, k), mix(at.z, next.z, k)); v.yaw = at.yaw + turn(at.yaw, next.yaw) * k; v.pitch = mix(at.pitch, next.pitch, k); v.roll = mix(at.roll, next.roll, k); v.aimYaw = at.aimYaw + turn(at.aimYaw, next.aimYaw) * k; v.aimPitch = mix(at.aimPitch, next.aimPitch, k); v.vel.set(x, (next.y - at.y) * rate, z); v.speed = x * Math.sin(v.yaw) + z * Math.cos(v.yaw);
  }
  moveRover(t, dt) { const v = this.rover; if (!v?.past?.length) return; while (v.past.length > 1 && v.past[1].t <= t) v.past.shift(); const a = v.past[0], b = v.past[1]; v.on = a.on; if (a.on) { v.s = b?.on && t > a.t ? mix(a.s, b.s, (t - a.t) / (b.t - a.t)) : a.s; if (v.mesh?.userData.spin) v.mesh.userData.spin.rotation.y += dt * 14; } this.placeRover(Math.min(1, dt * 6)); }
  /** Puddles grow as in the offline game; what there is to say about it comes from the server. */
  leaks(dt) { const all = this.level.leaks?.stages ?? [], n = this.leakStage = all.filter(g => this.time > g.after).length; for (const w of this.world.puddles) { const want = w.base * (all[n - 1]?.spread ?? 1); w.r += (want - w.r) * Math.min(1, dt * .3); w.mesh.scale.setScalar(w.r); } }
}
const seqDone = (a, b) => (b - a | 0) >= 0;

/** The player's hands: in a battle on the server every step is also written down and sent. */
export class Hands extends Control {
  constructor(game, on) { super(game, on); game.hands = this; this.rest = 0; this.sent = { keys: new Set(), yaw: 0, pitch: 0, aimPt: V(), fire: false, click: false, aim: false }; }
  press(s, what, arg) { const { game } = this, { link } = game; if (link && s.alive && !s.vehicle) { const n = what === 'weapon' ? CLASSES[s.role].slots.filter(q => q.weapon !== 'tool' || game.fleet).findIndex(q => q.weapon === arg) : -1; if (what !== 'weapon') link.act(what === 'nade' ? ACT.nade : ACT.reload); else if (n >= 0 && s.weapon !== arg) link.act(ACT.slot + n); } super.press(s, what, arg); }
  step(s, q, dt) {
    const g = this.game, { link } = g; if (!link) return super.step(s, q, dt); if (!s.alive) return; this.rest += dt * 1000; const ms = Math.min(50, Math.round(this.rest)); if (ms < 1) return; this.rest = Math.min(50, this.rest - ms);
    const bits = bitsOf(q.keys) | (q.fire ? FIRE : 0) | (q.click ? CLICK : 0) | (q.aim ? AIM : 0), yaw = turn16(q.yaw), pitch = pitch16(q.pitch), aim = q.fire || q.click || s.vehicle ? { x: q.aimPt.x, y: q.aimPt.y, z: q.aimPt.z } : null, e = this.sent;
    // Do exactly what the server will do with the rounded numbers.
    keysOf(bits, e.keys); e.yaw = from16(yaw); e.pitch = fromPitch(pitch); e.fire = q.fire; e.click = q.click; e.aim = q.aim; if (aim) e.aimPt.set((cap(aim.x * Q + 32768) - 32768) / Q, cap((aim.y + UP) * Q) / Q - UP, (cap(aim.z * Q + 32768) - 32768) / Q); else e.aimPt.copy(q.aimPt);
    const m = { seq: link.nextSeq(), dt: ms, bits, yaw: e.yaw, pitch: e.pitch, aimPt: e.aimPt.clone(), wire: { dt: ms, bits, yaw, pitch, act: link.takeAct(), aim } }; if (g.predicted) { const y = e.yaw, p = e.pitch; super.step(s, e, ms / 1000); if (s.vehicle) { q.yaw += e.yaw - y; q.pitch += e.pitch - p; } }
    m.ammo = {}; for (const a in s.ammo) m.ammo[a] = [...s.ammo[a]]; m.nades = s.nades; m.weapon = s.weapon; m.reloadT = s.reloadT; g.pending.push(m); if (g.pending.length > 400) g.pending.shift(); link.send(m);
  }
}
