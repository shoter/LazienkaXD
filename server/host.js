// The game as the server plays it: the same Game and Fleet as in the browser, with any number of players in it instead of one, and with everything that
// would be drawn or heard written down for the clients instead. wire.js turns the state into snapshots.
import * as THREE from 'three';
import { Game } from '../js/game.js';
import { Fleet } from '../js/vehicles/fleet.js';
import { Control } from '../js/control.js';
import { CLASSES, arms } from '../js/classes.js';
import { TEAMS } from '../js/teams.js';
import { Writer, ACT, FIRE, CLICK, AIM, EV, SHOTS, TICK, KINDS, keysOf, from16, fromPitch } from '../js/net/protocol.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), DT = 1 / TICK, PAST = 16; // PAST: steps that are remembered
const BACK = .35 * TICK; // how far back in time a shot may hit, in steps: pictures on a slow line are that old at most
const IDLE = .25, CREDIT = .5, BEHIND = 1; // seconds: without moves until the soldier just stands; most time a burst of moves may use at once; moves older than that are given up
/** Stands in for the player in everything that the game does by itself. */
const NOBODY = { isPlayer: false, alive: false, vehicle: null, team: -1, pos: V(1e6, 1e6, 1e6), vel: V(), deadT: 0, hp: 0, m: { root: {} } };
export const SPARE = 400; // numbers for squad soldiers, who come and go

/** Effects and sounds of one snapshot, written once and copied to everyone they concern. */
class Journal {
  constructor() { this.w = new Writer(8192); this.list = []; this.sounds = []; this.styles = []; this.byStyle = new Map(); this.hush = 0; this.skip = null; }
  clear() { this.w.n = 0; this.list.length = 0; }
  /** where: null for everyone. reach: how near one has to be. only: for this player alone. */
  note(where, reach, write, { only = null, big = false, also = null } = {}) { const from = this.w.n; write(this.w); this.list.push({ from, to: this.w.n, x: where?.x ?? 0, y: where?.y ?? 0, z: where?.z ?? 0, also, reach: where ? reach : Infinity, only, skip: only ? null : this.skip, big }); }
  // What js/fx.js offers.
  emit(x, y, z, n, color, speed, size, life, up = .5, grav = 16) {
    if (this.hush || n < 2) return; const key = [n, color, speed, size, life, up, grav].join(); let k = this.byStyle.get(key); // single puffs are smoke and trails, which clients make themselves
    if (k === undefined) { if (this.styles.length > 250) return; this.byStyle.set(key, k = this.styles.push([n, color, speed, size, life, up, grav]) - 1); } this.note({ x, y, z }, 60, w => { w.u8(EV.emit); w.u8(k); w.at({ x, y, z }); });
  }
  tracer(a, b) { if (!this.hush) this.note(a, 100, w => { w.u8(EV.tracer); w.at(a); w.at(b); }, { also: { x: b.x, z: b.z } }); }
  blast(x, y, z, r) { if (!this.hush) this.note({ x, y, z }, 150, w => { w.u8(EV.blast); w.at({ x, y, z }); w.u8(Math.min(255, r * 8)); }, { big: true }); }
  sound(name, p, vol) { if (this.hush || vol <= .02) return; let k = this.sounds.indexOf(name); if (k < 0) { if (this.sounds.length > 250) return; k = this.sounds.push(name) - 1; } this.note(p, Math.sqrt((vol / .02 - 1) / .006), w => { w.u8(EV.sound); w.u8(k); w.at(p); w.u8(Math.min(255, vol * 100)); }); }
}

/** A soldier, a vehicle or nobody, in an event. */
export function ref(w, o) { if (!o) { w.u8(0); return; } w.u8(o.veh ? 2 : 1); w.u16(o.nid ?? 0); }

class HostFleet extends Fleet {
  make(...a) { const v = super.make(...a), g = this.g; do g.lastV = g.lastV % 65000 + 1; while (this.list.some(o => o.nid === g.lastV)); v.nid = g.lastV; v.seenBy = g.sides.map(() => -9); v.past = new Float32Array(PAST * 4); g.remember(v, true); return v; }
  man(v, d) { super.man(v, d); const s = this.g.soldiers.at(-1); this.g.number(s); s.para = v.plane; s.line = (v.i * 5 + s.i) % 12; }
  ray(o, d, max, team) { const g = this.g; if (!g.back) return super.ray(o, d, max, team); g.rewind(this.list, team); try { return super.ray(o, d, max, team); } finally { g.restore(); } }
  hurt(v, amt, by, type) {
    const g = this.g, was = v.hp, rider = v.driver?.who, j = g.journal, { hush, skip } = j; j.hush = 0; j.skip = null; try { super.hurt(v, amt, by, type); } finally { j.hush = hush; j.skip = skip; } if (v.hp === was) return; if (by?.who) g.struck(by.who, v.hp <= 0, false); if (rider) g.stung(rider, by);
  }
  destroy(v, by) { const j = this.g.journal; if (!v.alive) return; j.note(null, 0, w => { w.u8(EV.wreck); ref(w, by); w.u16(v.nid); }, { big: true }); j.hush++; try { super.destroy(v, by); } finally { j.hush--; } }
  shot(type, at, vel, by, dmg, R) { super.shot(type, at, vel, by, dmg, R); this.g.launched(SHOTS.indexOf(type), at, vel, by); }
}

/** What the server knows about a player. box: how to reach them. */
export class Client {
  constructor(id, name, box) { Object.assign(this, { id, name, box, s: null, moves: [], waiting: 0, credit: CREDIT, seq: 0, quiet: 0, want: null, squad: false, flow: null, flowT: 0, view: 0, yaw: 0, aimed: V(), kills: 0, deaths: 0, role: 'rifleman', ping: 0, awayT: 0, late: 0 }); this.q = { keys: new Set(), yaw: 0, pitch: 0, aimPt: V(), fire: false, click: false, aim: false }; }
}

export class Host extends Game {
  /** tell(client or null for all, message): sends JSON. */
  constructor(world, tell) {
    const journal = new Journal(), hooks = {
      kill: (by, v, head) => this.journal.note(by?.who || v.who ? null : v.pos, 50, w => { w.u8(EV.kill); ref(w, by); ref(w, v); w.u8(head ? 1 : 0); }, { big: true }),
      shake: p => journal.note(p, 30, w => { w.u8(EV.shake); w.at(p); }),
      squad: v => journal.note(null, 0, w => { w.u8(EV.squad); w.u16(v.nid); }), built: (y, kind) => journal.note(null, 0, w => { w.u8(EV.built); w.u8(y.n); w.u8(KINDS.indexOf(kind)); }),
      out: t => { journal.note(null, 0, w => { w.u8(EV.out); w.u8(t); }, { big: true }); this.fallen.push(t); }, leak: text => this.tell(null, { t: 'say', text, cls: 'wet' }), over: () => { this.endT = 0; },
    };
    super(world.scene, world.Fleet ? Object.assign(world, { Fleet: HostFleet }) : world, journal, hooks);
    Object.assign(this, { journal, tell, clients: new Set(), back: 0, moved: [], step: 0, fallen: [], endT: 0, looker: 0, lastV: this.lastV ?? 0 }); this.numbers = this.teams * this.size + SPARE; this.seenBy = new Float64Array(this.numbers * this.teams).fill(-9);
    this.soldiers.forEach((s, i) => { s.nid = i; s.past = new Float32Array(PAST * 4); }); this.listener.set(1e6, 1e6, 1e6); this.player = NOBODY; this.me = -1; // the listener is far away: clients make the noise of engines themselves
  }
  get now() { return Math.round(this.step * 1000 / TICK); }
  /** Let something happen in the name of one player: what the game does for "the player" it then does for this one. */
  as(c, fn) { const { player, me, role } = this; this.player = c.s; this.me = c.s.team; this.role = c.role; try { return fn(); } finally { this.player = player; this.me = me; this.role = role; } }

  // ---------------------------------------------------------------- players
  /** A player takes the place of a computer soldier: a fallen one, or else one with no enemy in view. */
  seat(c, team) {
    const open = this.soldiers.filter(s => s.team === team && !s.extra && !s.who), bots = open.filter(s => s.i < this.bots), free = bots.length ? bots : open; if (!free.length) return false;
    const s = free.find(s => !s.alive) ?? free.find(s => !s.target) ?? free[0]; if (s.alive) { this.journal.emit(s.pos.x, s.pos.y + 1, s.pos.z, 8, TEAMS[team].flag, 5, .1, .9); s.alive = false; }
    c.s = s; this.enrol(c); return true;
  }
  enrol(c) { const s = c.s; s.who = c; s.bot ??= { name: s.name, role: s.role }; Object.assign(s, { isPlayer: true, name: c.name, role: c.role, boss: null, follow: false, alive: false, deadT: 99, downT: 0, fall: 0, fallDir: -1, kills: c.kills, deaths: c.deaths }); s.m.root.visible = false; c.moves = []; c.waiting = 0; c.want = null; c.squad = false; c.control = new Control(this, { play: (name, vol) => this.sound(name, s.pos, vol), kick() {} }); }
  /** The computer goes on with this player's soldier. */
  release(c) {
    const s = c.s; if (!s) return; c.kills = s.kills; c.deaths = s.deaths; this.follow(c, false);
    if (s.vehicle) { const v = s.vehicle; if (!this.as(c, () => this.fleet.leave())) { v.driver = null; v.crew = 'ai'; s.vehicle = null; s.alive = false; s.deadT = 9; } }
    s.isPlayer = false; s.who = null; s.name = s.bot.name; s.bot = null; s.fixing = false; s.kind = arms(s.role)[0]; s.m.setKind(s.kind); s.target = s.goal = s.job = null; s.think = 0; c.s = null; if (this.benched(s)) this.bench(s);
  }
  join(c, team) { if (!this.seat(c, team)) return false; this.clients.add(c); return true; }
  leave(c) { this.release(c); this.clients.delete(c); }
  /** What a player asked for on the deploy screen. */
  tryDeploy(c) {
    const { want, s } = c; if (!want || (want.t -= DT) <= 0) { c.want = null; return; } if (s.alive || this.over) { c.want = null; return; } if (this.as(c, () => this.respawnIn) > 0) return; // a moment too early: wait for it
    c.want = null; c.role = want.role; const yard = want.kind && this.fleet?.yards[want.at], ok = this.as(c, () => want.kind ? !!yard && this.fleet.deploy(want.kind, yard) : this.deploy(want.at < 0 ? null : this.points[want.at]));
    if (ok) { c.control.reset(); c.moves = []; c.waiting = 0; } else this.tell(c, { t: 'no', text: want.kind ? 'Something blocks that building. Try again or pick another.' : 'That place is not open any more. Pick another.' });
  }

  // ---------------------------------------------------------------- moves
  receive(c, list, view) { c.view = view; for (const m of list) { m.view = view; c.moves.push(m); c.waiting += m.dt / 1000; } while (c.waiting > BEHIND && c.moves.length) { const m = c.moves.shift(); c.waiting -= m.dt / 1000; c.seq = m.seq; c.late++; } }
  /** Do what a player asked for, but never more than the time that has really passed: nobody gets faster by sending more. */
  playMoves(c) {
    const s = c.s; c.credit = Math.min(CREDIT, c.credit + DT * 1.02); c.awayT += DT; let any = false; const j = this.journal;
    while (c.moves.length && c.credit >= c.moves[0].dt / 1000) { const m = c.moves.shift(), dt = m.dt / 1000; c.waiting = Math.max(0, c.waiting - dt); c.credit -= dt; c.seq = m.seq; any = true; if (m.bits || m.act || m.yaw !== c.yaw) c.awayT = 0; c.yaw = m.yaw; if (s.alive) this.playMove(c, s, m, dt); }
    if (any) { c.quiet = 0; return; } if ((c.quiet += DT) < IDLE || !s.alive || s.vehicle?.plane && s.vehicle.state === 'roll') return;
    const q = c.q; q.keys.clear(); q.fire = q.click = q.aim = false; c.credit = Math.max(0, c.credit - DT); j.skip = null; this.as(c, () => c.control.step(s, q, DT)); // nothing heard: the soldier stands still, but falls if it was in the air
  }
  playMove(c, s, m, dt) {
    const { q, control } = c, j = this.journal; keysOf(m.bits, q.keys); q.yaw = from16(m.yaw); q.pitch = Math.max(-1.35, Math.min(1.35, fromPitch(m.pitch))); q.fire = !!(m.bits & FIRE); q.click = !!(m.bits & CLICK); q.aim = !!(m.bits & AIM);
    const dir = control.look(q); q.aimPt.copy(s.pos).addScaledVector(dir, 80); q.aimPt.y += 1.6;
    if (m.aim) { const to = c.aimed.set(m.aim.x - s.pos.x, m.aim.y - s.pos.y - 1.6, m.aim.z - s.pos.z), l = to.length(); if (s.vehicle || l < 7 || to.dot(dir) > l * .8) q.aimPt.set(m.aim.x, m.aim.y, m.aim.z); } // nobody shoots where they do not look
    this.back = Math.max(0, Math.min(BACK, this.step - m.view * TICK / 1000)); j.skip = c; // the player's own picture shows these effects already
    try { this.as(c, () => { if (m.act) this.act(c, s, m.act); if (s.alive) control.step(s, q, dt); }); } finally { this.back = 0; j.skip = null; }
  }
  act(c, s, n) {
    const f = this.fleet; if (n === ACT.enter) return f?.enter(); if (n === ACT.leave) return f?.leave(); if (s.vehicle) { if (n === ACT.squad && s.vehicle.spec.squad) { this.journal.skip = null; f.squad(s.vehicle); } return; } if (s.downT > 0 && n < ACT.reload) return;
    if (n === ACT.reload) c.control.press(s, 'reload'); else if (n === ACT.nade) c.control.press(s, 'nade'); else if (n === ACT.follow) this.follow(c, !c.squad);
    else { const slot = CLASSES[s.role].slots.filter(o => o.weapon !== 'tool' || f)[n - ACT.slot]; if (!slot) return; if (slot.weapon) c.control.press(s, 'weapon', slot.weapon); else if (slot.act === 'kit') this.putKit(s); else if (this.bandage(s)) s.reloadT = 0; }
  }
  /** Each player can call four soldiers of their own. */
  follow(c, on) {
    c.squad = on; for (const s of this.soldiers) if (s.boss === c) { s.boss = null; s.follow = false; } if (!on) return; c.flowT = 0;
    this.soldiers.filter(s => s.team === c.s.team && s.alive && !s.isPlayer && !s.boss && !s.chute).sort((a, b) => a.pos.distanceTo(c.s.pos) - b.pos.distanceTo(c.s.pos)).slice(0, 4).forEach(s => { s.boss = c; s.follow = true; });
  }
  ai(s, dt) {
    const c = s.boss; if (!c) return super.ai(s, dt); const { player, me } = this; this.squad = true; this.player = c.s; this.me = c.s.team; this.followFlow = c.flow; try { super.ai(s, dt); } finally { this.squad = false; this.player = player; this.me = me; this.followFlow = null; }
  }
  restock(_, dt) { for (const c of this.clients ?? []) super.restock(c.s, dt); }

  // ---------------------------------------------------------------- what others get to see
  number(s) { const used = new Set(this.soldiers.map(o => o.nid)); let n = this.lastS ?? 0; do n = (n + 1) % SPARE; while (used.has(this.teams * this.size + n)); this.lastS = n; s.nid = this.teams * this.size + n; s.past = new Float32Array(PAST * 4); for (let t = 0; t < this.teams; t++) this.seenBy[s.nid * this.teams + t] = -9; this.remember(s, true); }
  spawn(s, first, at) { super.spawn(s, first, at); if (s.past) this.remember(s, true); }
  wave() {} // nobody looks at the flags here
  animate(s, dt) { if (!s.alive && s.deadT < 4.6) super.animate(s, dt); } // nor at how somebody walks; only the fall of the dead moves them
  sound(name, p, vol = 1) { this.journal?.sound(name, p, vol); }
  struck(c, kill, head) { this.journal.note(null, 0, w => { w.u8(EV.hit); w.u8((kill ? 1 : 0) | (head ? 2 : 0)); }, { only: c, big: true }); }
  stung(c, by) { this.journal.note(null, 0, w => { w.u8(EV.hurt); ref(w, by); }, { only: c, big: true }); }
  damage(s, amt, by, dir, head) {
    const was = s.hp, { alive } = s, j = this.journal, { hush, skip } = j; j.hush = 0; j.skip = null; try { super.damage(s, amt, by, dir, head); } finally { j.hush = hush; j.skip = skip; }
    if (!alive || s.hp === was) return; if (s.who) this.stung(s.who, by); if (by?.who) this.struck(by.who, s.hp <= 0, head);
  }
  launched(type, at, vel, by) { const { x, y, z } = vel; this.journal.note(at, 150, w => { w.u8(EV.shot); w.u8(type); ref(w, by); w.at(at); w.i16(x * 64); w.i16(y * 64); w.i16(z * 64); }, { big: true }); }
  rocket(s, from, dir, dmg) { this.journal.hush++; super.rocket(s, from, dir, dmg); this.journal.hush--; this.launched(0, from, this.shots.at(-1).vel, s); } // clients make the sound with the rocket
  grenade(s, from, vel) { super.grenade(s, from, vel); this.launched(1, from, vel, s); }
  putKit(s) { if (!super.putKit(s)) return false; this.kits.at(-1).nid = this.lastK = (this.lastK ?? 0) % 65000 + 1; return true; }

  // ---------------------------------------------------------------- shots hit what the shooter saw
  remember(o, all) { const { past, pos } = o; if (!past) return; for (let k = all ? 0 : this.step % PAST, e = all ? PAST : k + 1; k < e; k++) { past[k * 4] = pos.x; past[k * 4 + 1] = pos.y; past[k * 4 + 2] = pos.z; past[k * 4 + 3] = o.yaw; } }
  /** Put everybody of other sides where they were `back` steps ago. */
  rewind(list, team) {
    const at = Math.max(0, this.step - this.back), a = Math.floor(at), f = at - a, i = a % PAST * 4, j = (a + 1 > this.step ? a : a + 1) % PAST * 4, { moved } = this; moved.length = 0;
    for (const o of list) { if (o.team === team || !o.alive || !o.past) continue; const p = o.past; moved.push(o, o.pos.x, o.pos.y, o.pos.z, o.yaw); o.pos.set(p[i] + (p[j] - p[i]) * f, p[i + 1] + (p[j + 1] - p[i + 1]) * f, p[i + 2] + (p[j + 2] - p[i + 2]) * f); if (o.veh) { const d = p[j + 3] - p[i + 3]; o.yaw = p[i + 3] + Math.atan2(Math.sin(d), Math.cos(d)) * f; } }
  }
  restore() { const { moved } = this; for (let i = 0; i < moved.length; i += 5) { const o = moved[i]; o.pos.set(moved[i + 1], moved[i + 2], moved[i + 3]); o.yaw = moved[i + 4]; } moved.length = 0; }
  raySoldiers(o, d, max, team) { if (!this.back) return super.raySoldiers(o, d, max, team); this.rewind(this.soldiers, team); try { return super.raySoldiers(o, d, max, team); } finally { this.restore(); } }

  // ---------------------------------------------------------------- time
  /** One step of 1 / TICK seconds. */
  advance() {
    for (const c of this.clients) { this.tryDeploy(c); this.playMoves(c); if (c.squad && c.s.alive && (c.flowT -= DT) <= 0) { c.flowT = 1; const p = c.s.pos; c.flow = this.nav.flowTo(p.x, p.z, p.y, c.flow, 90); } }
    this.step++; this.update(DT); for (const s of this.soldiers) this.remember(s); if (this.fleet) for (const v of this.fleet.list) this.remember(v); this.watch();
    if (this.fallen.length && !this.over) this.transfer(); this.fallen.length = 0; if (this.over) this.endT += DT;
  }
  /** Players of an army that is out go on with another: the one with the fewest players, then the one worst off. */
  transfer() {
    for (const c of this.clients) { if (this.live[c.s.team]) continue; const n = t => [...this.clients].filter(o => o.s?.team === t).length, from = c.s.team, to = this.sides.filter(t => this.live[t]).sort((a, b) => n(a) - n(b) || this.tickets[a] - this.tickets[b]); this.release(c); if (!to.some(t => this.seat(c, t))) { this.clients.delete(c); this.drop?.(c); continue; } this.tell(c, { t: 'seat', id: c.s.nid, team: c.s.team, from }); }
  }
  /** Who is seen by which side, for the maps. */
  watch() {
    const t = this.time, see = (e, team) => { if (e.veh) e.seenBy[team] = t; else this.seenBy[e.nid * this.teams + team] = t; }; for (const s of this.soldiers) if (s.alive && s.target?.alive) see(s.target, s.team);
    const list = this.fleet?.list ?? []; for (const v of list) if (v.target?.alive) see(v.target, v.team);
    for (const c of this.clients) { const s = c.s; if (!s.alive) continue; for (let k = 0; k < 4; k++) { const n = this.soldiers.length + list.length, i = c.look = ((c.look ?? 0) + 1) % n, e = this.soldiers[i] ?? list[i - this.soldiers.length]; if (e && e.alive && e.team !== s.team && !e.vehicle && e.pos.distanceTo(s.pos) < 55 && (s.vehicle ? this.fleet.sees(s.vehicle, e) : this.sees(s, e))) see(e, s.team); } }
  }
  spotted(e, team) { return this.time - (e.veh ? e.seenBy[team] : this.seenBy[e.nid * this.teams + team]) < 2; }
  /** A new match with the same players. Each chooses again where to come in. */
  reset() {
    const all = [...this.clients ?? []]; for (const c of all) { c.s.who = null; c.s.bot = null; } super.reset(false, 0); this.player = NOBODY; this.me = -1; this.seenBy?.fill(-9); this.fallen = []; this.endT = 0; for (const s of this.soldiers) { s.boss = null; s.follow = false; }
    for (const c of all) { c.kills = c.deaths = 0; this.enrol(c); }
  }
}
