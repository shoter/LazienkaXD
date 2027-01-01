// Snapshots: what one player is told about the battle, as changes against what was sent to that player last.
import { Writer, PART, M, ST, C, EV, ARMS, ROLES, KINDS, Q, UP, cap, turn8, turn16, tilt8 } from '../js/net/protocol.js';
import { SPARE } from './host.js';

const F = 6, near2 = 60 * 60, view2 = 170 * 170, AHEAD = .5; // fields kept per soldier; everything this near, or ahead of the player, comes with every snapshot, the rest with every third
const STATES = ['roll', 'climb', 'fly', 'go'];

export class Wire {
  constructor(game) { this.g = game; this.w = new Writer(16384); this.n = 0; this.now = new Int32Array(game.numbers * F); this.have = new Uint8Array(game.numbers); this.base = game.teams * game.size; }
  /** What a new player has been told: nothing. */
  open(c) { c.sent = { men: new Int32Array(this.g.numbers * F), met: new Uint8Array(this.g.numbers), rides: new Map(), points: [], tickets: '', kits: new Set(), squads: new Set(), rover: -1, sounds: 0, styles: 0, clock: -99 }; }
  /** Once per snapshot, before the players' own ones: everybody in whole numbers. */
  prepare() {
    const { g, now, have } = this; this.n++; have.fill(0);
    for (const s of g.soldiers) {
      const k = s.nid * F, p = s.pos; have[s.nid] = 1; now[k] = cap(p.x * Q + 32768); now[k + 1] = cap((p.y + UP) * Q); now[k + 2] = cap(p.z * Q + 32768); now[k + 3] = turn8(s.yaw); now[k + 4] = tilt8(s.pitch);
      now[k + 5] = (s.alive ? ST.alive : 0) | (s.grounded ? ST.grounded : 0) | (s.downT > 0 ? ST.down : 0) | (s.vehicle ? ST.seated : 0) | (s.chute ? ST.chute : 0) | (s.backwards ? ST.back : 0) | (Math.max(s.healT ?? 0, s.isPlayer ? s.reloadT ?? 0 : 0) > 0 ? ST.busy : 0) | ((s.isPlayer ? (s.speed ?? 0) < 7.4 : s.target) ? ST.aims : 0) | (s.alive && (s.fixing || s.fixT !== s.fixWas) ? ST.works : 0) | ARMS.indexOf(s.isPlayer ? s.weapon ?? s.kind : s.kind) << 8 | ROLES.indexOf(s.role) << 12; s.fixWas = s.fixT; // the clock of the tool runs only while it works
    }
    this.rides = (g.fleet?.list ?? []).map(v => { const p = v.pos; return { v, id: v.nid, f: [cap(p.x * Q + 32768), cap((p.y + UP) * Q), cap(p.z * Q + 32768), turn16(v.yaw), tilt8(v.pitch), tilt8(v.roll), turn8(v.aimYaw), tilt8(v.aimPitch), Math.ceil(Math.max(0, v.hp) / v.spec.hp * 255), (v.crew === 'player' ? 2 : v.crew ? 1 : 0) | (v.out ? 4 : 0) | (v.drop ? 8 : 0) | (v.hurtT > g.time - .5 ? 16 : 0) | Math.max(0, STATES.indexOf(v.state)) << 6] }; });
  }
  /** The snapshot for one player. */
  write(c) {
    const { g, w, now, have } = this, { sent, s: me } = c, p = me.pos, team = me.team, yaw = c.yaw * Math.PI / 32768, dx = -Math.sin(yaw), dz = -Math.cos(yaw), third = id => (id + this.n) % 3 === 0;
    const often = (x, z) => { const a = x - p.x, b = z - p.z, d2 = a * a + b * b; return d2 < near2 || d2 < view2 && a * dx + b * dz > AHEAD * Math.sqrt(d2); };
    w.n = 0; w.u32(g.now); if (this.n - sent.clock >= 30) { sent.clock = this.n; w.u8(PART.clock); w.f32(g.time); }
    // Squad soldiers that came and went.
    const came = []; for (const s of g.soldiers) if (s.extra && !sent.squads.has(s.nid)) came.push(s); const went = [...sent.squads].filter(id => !have[id]);
    if (came.length || went.length) { w.u8(PART.squads); w.u8(went.length); for (const id of went) { w.u16(id); sent.squads.delete(id); sent.met[id] = 0; } w.u8(came.length); for (const s of came) { w.u16(s.nid); w.u8(s.team); w.u8(s.i); w.u8(ROLES.indexOf(s.role)); w.u8(s.line); w.u8(s.para ? 1 : 0); sent.squads.add(s.nid); sent.met[s.nid] = 0; } }
    // Soldiers.
    w.u8(PART.soldiers); const at = w.n; w.u16(0); let count = 0, last = -1; const { men, met } = sent, seen = g.seenBy, { time, teams } = g;
    for (let id = 0; id < g.numbers; id++) {
      if (!have[id]) continue; const k = id * F, far = !often((now[k] - 32768) / Q, (now[k + 2] - 32768) / Q); if (met[id] && far && !third(id) && !((now[k + 5] ^ men[k + 5]) & ST.alive)) continue;
      const state = now[k + 5] | (time - seen[id * teams + team] < 2 ? ST.spotted : 0) | (this.follows(id, c) ? ST.follow : 0), x = now[k] - men[k], y = now[k + 1] - men[k + 1], z = now[k + 2] - men[k + 2]; let m = 0;
      if (!met[id]) m = M.far | M.yFar | M.yaw | M.pitch | M.state; else { if (x || z) m |= Math.abs(x) < 128 && Math.abs(z) < 128 ? M.near : M.far; if (y) m |= Math.abs(y) < 128 ? M.yNear : M.yFar; if (now[k + 3] !== men[k + 3]) m |= M.yaw; if (now[k + 4] !== men[k + 4]) m |= M.pitch; if (state !== men[k + 5]) m |= M.state; }
      if (!m) continue; const gap = id - last - 1; if (gap < 255) w.u8(gap); else { w.u8(255); w.u16(gap); } last = id; count++; w.u8(m);
      if (m & M.near) { w.i8(x); w.i8(z); } if (m & M.far) { w.u16(now[k]); w.u16(now[k + 2]); } if (m & M.yNear) w.i8(y); if (m & M.yFar) w.u16(now[k + 1]); if (m & M.yaw) w.u8(now[k + 3]); if (m & M.pitch) w.i8(now[k + 4]); if (m & M.state) w.u16(state); for (let q = 0; q < 5; q++) men[k + q] = now[k + q]; men[k + 5] = state; met[id] = 1;
    }
    w.patch16(at, count);
    if (g.fleet) this.vehicles(c, often, third); this.field(c, team); this.own(c); this.events(c, p); w.u8(PART.end); return w.take();
  }
  follows(id, c) { return c.squad && id < this.base && this.g.soldiers[id].boss === c; } // the first ones are always in the order of their numbers
  vehicles(c, often, third) {
    const { w, rides, g } = this, { sent, s } = c, gone = [...sent.rides.keys()].filter(id => !rides.some(r => r.id === id)); if (gone.length) { w.u8(PART.gone); w.u8(gone.length); for (const id of gone) { w.u16(id); sent.rides.delete(id); } }
    w.u8(PART.vehicles); const at = w.n; w.u8(0); let count = 0;
    for (const { v, id, f } of rides) {
      const o = sent.rides.get(id), mine = s.vehicle === v; if (o && !mine && !often(v.pos.x, v.pos.z) && !third(id)) continue; let m = 0; f[9] = f[9] & ~32 | (g.spotted(v, s.team) ? 32 : 0);
      if (!o) m = C.fresh | C.far | C.yFar | C.yaw | C.tilt | C.aim | C.hp | C.state; else { const x = Math.abs(f[0] - o[0]), y = Math.abs(f[1] - o[1]), z = Math.abs(f[2] - o[2]); if (x || z) m |= x < 128 && z < 128 ? C.near : C.far; if (y) m |= y < 128 ? C.yNear : C.yFar; if (f[3] !== o[3]) m |= C.yaw; if (f[4] !== o[4] || f[5] !== o[5]) m |= C.tilt; if (f[6] !== o[6] || f[7] !== o[7]) m |= C.aim; if (f[8] !== o[8]) m |= C.hp; if (f[9] !== o[9]) m |= C.state; }
      if (!m) continue; count++; w.u16(id); w.u16(m); if (m & C.fresh) { w.u8(KINDS.indexOf(v.kind)); w.u8(v.team); w.u8(v.i & 255); } if (m & C.near) { w.i8(f[0] - o[0]); w.i8(f[2] - o[2]); } if (m & C.far) { w.u16(f[0]); w.u16(f[2]); } if (m & C.yNear) w.i8(f[1] - o[1]); if (m & C.yFar) w.u16(f[1]); if (m & C.yaw) w.u16(f[3]); if (m & C.tilt) { w.i8(f[4]); w.i8(f[5]); } if (m & C.aim) { w.u8(f[6]); w.i8(f[7]); } if (m & C.hp) w.u8(f[8]); if (m & C.state) w.u8(f[9]); sent.rides.set(id, [...f]);
    }
    w.patch8(at, count);
  }
  /** Flags, reinforcements, medkits, the machine on the floor. */
  field(c, team) {
    const { g, w } = this, { sent } = c, list = []; g.points.forEach((p, i) => { const v = [p.owner + 1 | p.side + 1 << 4, Math.round(p.cap * 255), ...p.count.map(n => Math.min(15, n))], key = v.join(); if (sent.points[i] !== key) { sent.points[i] = key; list.push([i, v]); } });
    if (list.length) { w.u8(PART.points); w.u8(list.length); for (const [i, v] of list) { w.u8(i); w.u8(v[0]); w.u8(v[1]); for (let t = 0; t < g.teams; t += 2) w.u8(v[2 + t] | (v[3 + t] ?? 0) << 4); } }
    const t = [...g.tickets, ...g.live].join(); if (t !== sent.tickets) { sent.tickets = t; w.u8(PART.tickets); for (const n of g.tickets) w.u16(Math.min(65535, Math.ceil(n))); w.u8(g.live.reduce((b, on, i) => b | (on ? 1 << i : 0), 0)); }
    const gone = [...sent.kits].filter(id => !g.kits.some(k => k.nid === id)), fresh = g.kits.filter(k => !sent.kits.has(k.nid)); if (gone.length || fresh.length) { w.u8(PART.kits); w.u8(gone.length); for (const id of gone) { w.u16(id); sent.kits.delete(id); } w.u8(fresh.length); for (const k of fresh) { w.u16(k.nid); w.u8(k.team | (k.ammo ? 16 : 0)); w.at(k.pos); w.u8(Math.round(k.t * 10)); sent.kits.add(k.nid); } }
    if (g.rover) { const v = g.rover, s = v.on ? cap(v.s * 16) | 0 : 0; if (v.on || sent.rover !== s) { sent.rover = s; w.u8(PART.rover); w.u8(v.on ? 1 : 0); w.u16(s); } }
  }
  /** The player's own soldier, exactly, as it was after the last move that arrived. */
  own(c) {
    const { g, w } = this, { s } = c, v = s.vehicle, t = g.time, list = ARMS.filter(a => s.ammo?.[a]); w.u8(PART.own); w.u32(c.seq); w.u8((s.alive ? 1 : 0) | (s.grounded ? 2 : 0) | (s.chute ? 4 : 0) | (c.squad ? 8 : 0) | (v ? 16 : 0) | (g.over ? 32 : 0));
    w.f32(s.pos.x); w.f32(s.pos.y); w.f32(s.pos.z); w.f32(s.vel.x); w.f32(s.vel.y); w.f32(s.vel.z); w.u8(Math.ceil(Math.max(0, s.hp))); w.u8(Math.min(255, Math.max(0, s.downT ?? 0) * 50)); w.u8(Math.min(255, Math.max(0, g.as(c, () => g.respawnIn)) * 50)); w.u8(Math.max(0, ROLES.indexOf(s.role)));
    w.u8(Math.max(0, ARMS.indexOf(s.weapon))); w.u8(s.nades ?? 0); w.u8(Math.min(255, Math.max(0, s.reloadT ?? 0) * 50)); w.u8(Math.min(255, Math.max(0, s.healT ?? 0) * 50)); w.u16(cap(Math.max(0, (s.kitAt ?? 0) - t) * 50)); w.u16(cap(Math.max(0, (s.selfAt ?? 0) - t) * 50)); w.u8(list.length); for (const a of list) { w.u8(ARMS.indexOf(a)); w.u8(s.ammo[a][0]); w.u8(s.ammo[a][1] === Infinity ? 255 : s.ammo[a][1]); }
    if (v) { w.u16(v.nid); for (const k of ['yaw', 'pitch', 'roll', 'speed', 'rate', 'aimYaw', 'aimPitch', 't', 'from']) w.f32(v[k] ?? 0); w.u8(Math.max(0, STATES.indexOf(v.state))); w.u8(Math.min(255, v.squadT * 4)); w.u8(v.bombs); w.u8(v.guns.length); for (const q of v.guns) w.u8(Math.min(255, Math.max(0, q.wait) * 50)); }
  }
  events(c, p) {
    const { g, w } = this, { sent } = c, j = g.journal, src = new Uint8Array(j.w.b); w.u8(PART.events); const at = w.n; w.u16(0); let n = 0, used = 0;
    for (; sent.sounds < j.sounds.length; sent.sounds++, n++) { w.u8(EV.newSound); w.u8(sent.sounds); w.str(j.sounds[sent.sounds]); } for (; sent.styles < j.styles.length; sent.styles++, n++) { const [a, color, ...f] = j.styles[sent.styles]; w.u8(EV.newStyle); w.u8(sent.styles); w.u8(a); w.u32(color); for (const x of f) w.f32(x); }
    for (const e of j.list) {
      if (e.only && e.only !== c || e.skip === c) continue; if (e.reach < Infinity) { const d = Math.min((e.x - p.x) ** 2 + (e.z - p.z) ** 2, e.also ? (e.also.x - p.x) ** 2 + (e.also.z - p.z) ** 2 : Infinity); if (d > e.reach * e.reach) continue; } if (!e.big && used > 2200) continue; // in the thick of it nobody misses a few sparks
      const l = e.to - e.from; w.room(l); new Uint8Array(w.b).set(src.subarray(e.from, e.to), w.n); w.n += l; n++; used += l;
    }
    w.patch16(at, n);
  }
}
export { SPARE };
