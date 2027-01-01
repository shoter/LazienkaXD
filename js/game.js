// Simulation: soldiers, weapons, AI, capture points, tickets. Rendering-agnostic apart from the models it moves.
import * as THREE from 'three';
import { S, STEP, BODY } from './kit.js';
import { asleep } from './rooms.js';
import { buildNav } from './nav.js';
import { keep, Troops, makeSoldier, makeMedkit, makeAmmoBox } from './soldiers.js';
import { WEAPONS, AIW, NADES, ROCKETS, KIT, AMMO, PACK, SELF, FIX, MIX, arms } from './classes.js';
import { ANTI } from './vehicles/specs.js';
import { TEAMS, teamOf, shapePath } from './teams.js';
import { play, crowded, setRoom } from './audio.js';

export const TEAM_SIZE = 12, MAX_SIZE = 50, SQUADS = 30, START_TICKETS = 250, EYE = 1.6, RESPAWN = 4; // RESPAWN: seconds the player waits; SQUADS: most squad soldiers of one side alive at a time
const G = 24, HIT_R = .4, POINT_R = .23; // POINT_R: default capture radius in metres
export const DIFF = { easy: { err: 1.6, dmg: .45, edge: .08 }, normal: { err: 1.1, dmg: .7, edge: 0 }, hard: { err: .8, dmg: 1.0, edge: -.08 } };

const CIRCLES = 180; // most medkits and ammo boxes that are drawn with one
const PLAIN = { err: 1.1 }; // aim of the player's own side, and of everyone while the computer plays by itself

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rand = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.random() * a.length | 0];
const RANKS = ['Pvt.', 'Cpl.', 'Sgt.', 'Spc.', 'Lt.'];
const INF = 1e6, gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.15;
const kitM = new THREE.Matrix4(), tint = new THREE.Color();
const tmp = V(), tmp2 = V(), step = { x: 0, z: 0 };

const ECHO = { bathroom: 'tiles', bath: 'tiles', attic: 'wood', hall: 'wood', stairs: 'wood' }; // by level, or by room on a level with a floor plan
export class Game {
  /** world: what buildStage() returns. Everything about the room comes from there. */
  constructor(scene, world, fx, hooks) {
    const { level, field } = world, nav = buildNav(field), { cellsWhere } = nav, teams = this.teams = Math.max(2, Math.min(TEAMS.length, level.teams ?? 2)), size = this.size = Math.min(MAX_SIZE, level.teamSize ?? TEAM_SIZE);
    /** A battle too big for everybody to look at everybody: other ways of choosing targets, flags and places to come in. */
    this.crowd = teams * size > 60; crowded(this.crowd);
    Object.assign(this, { scene, world, fx, hooks, field, nav, level }); this.startTickets = level.tickets ?? START_TICKETS; this.bots = level.bots ?? size; /* the computer fills each army up to this many; places beyond that are for players only */ this.sides = Array.from({ length: teams }, (_, t) => t);
    this.troops = new THREE.Group(); this.props = new THREE.Group(); scene.add(this.troops, this.props);
    // A flag's `side` has raised it by `cap` (0..1); `owner` holds it once cap has reached 1, until it is back at 0.
    this.points = level.points.map(p => {
      const x = p.x * S, z = p.z * S, y = field.height(x, z, p.y === undefined ? Infinity : p.y * S + STEP);
      return { ...p, x, y, z, r: (p.radius ?? POINT_R) * S, side: p.owner, cap: p.owner < 0 ? 0 : 1, start: p.owner, flow: nav.flowTo(x, z, y), cell: nav.cellAt(x, z, y), count: this.sides.map(() => 0) };
    });
    // AI walks to within `hold` of a flag and wanders over `cells` around it. `near`: where the player can come back.
    for (const p of this.points) {
      p.hold = Math.min(4.2, p.r + .1); const reach = Math.min(5.2, p.r + 1.1); p.cells = cellsWhere((x, z, y, i) => Math.hypot(x - p.x, z - p.z) < reach && Math.abs(y - p.y) < 2 && p.flow.dist[i] < 14);
      p.near = cellsWhere((x, z, y, i) => Math.hypot(x - p.x, z - p.z) < 9 && Math.abs(y - p.y) < 2 && p.flow.dist[i] < 18);
    }
    const sides = this.sides.map(t => level.spawns[TEAMS[t].key]), inside = (r, x, y, z) => x > (r.x0 ?? -INF) * S && x < (r.x1 ?? INF) * S && z > (r.z0 ?? -INF) * S && z < (r.z1 ?? INF) * S && Math.abs(y - (r.y ?? 0) * S) < 1;
    // Only cells with a way out: a region may also cover low clutter nobody can step off.
    this.base = sides.map(b => cellsWhere((x, z, y, i) => this.points.some(p => p.flow.dist[i] < 1e8) && b.regions.some(r => inside(r, x, y, z))));
    this.facing = sides.map(b => Math.atan2(...b.facing));
    /** Middle of each base, on a cell of it, for the map. */
    this.home = this.base.map(b => { const m = b.reduce((m, c) => [m[0] + nav.cellX(c) / b.length, m[1] + nav.cellZ(c) / b.length], [0, 0]), far = c => Math.hypot(nav.cellX(c) - m[0], nav.cellZ(c) - m[1]), c = b.reduce((a, c) => a < 0 || far(c) < far(a) ? c : a, -1); return { mx: m[0], mz: m[1], cell: c, x: c < 0 ? 0 : nav.cellX(c), y: c < 0 ? 0 : nav.cellY(c), z: c < 0 ? 0 : nav.cellZ(c) }; });
    // How far forward each flag lies, seen from either base; with two sides, reinforcements prefer the front.
    const [h0, h1] = this.home, ax = h1.mx - h0.mx, az = h1.mz - h0.mz; for (const p of this.points) p.forward = p.x * ax + p.z * az;
    this.followFlow = null; this.followT = 0;
    this.me = 0; // the player's side
    this.role = 'rifleman'; // the player's class, from the deploy screen; counts from the next soldier on
    this.soldiers = []; this.shots = []; this.kits = []; this.diff = DIFF.normal; this.listener = V();
    for (const t of this.sides) for (let i = 0; i < size; i++) {
      const role = MIX[i % MIX.length], kind = arms(role)[0], m = makeSoldier(t, kind, role);
      this.soldiers.push({ team: t, i, role, kind, name: '', m, pos: V(), vel: V(), yaw: 0, pitch: 0, hp: 100, alive: false, isPlayer: false, walk: 0, kills: 0, deaths: 0, gait: 0 });
    }
    this.ranks = new Troops(this.troops, teams * (size + (world.Fleet ? SQUADS + 5 : 0)));
    this.rover = this.makeRover(); this.player = this.soldiers[0]; this.flags(); this.circles(); this.fleet = world.Fleet ? new world.Fleet(this) : null; this.reset(false);
  }
  /** withPlayer: the first soldier of side `team` becomes the player's and stays out of the battle until deploy() puts it in. */
  reset(withPlayer, team = this.me) {
    this.fleet?.reset(); // first: squads leave the list of soldiers
    this.me = team; this.player = this.soldiers[team * this.size];
    const zero = () => this.sides.map(() => 0); this.tickets = this.sides.map(() => this.startTickets); this.live = this.sides.map(() => true); this.own = zero(); this.bleed = zero(); this.winner = -1; this.outAt = this.sides.map(() => Infinity);
    this.time = 0; this.over = false; this.leakStage = 0; this.squad = false; this.hurtT = 0; this.order = []; this.orderT = 20;
    for (const p of this.points) { p.owner = p.side = p.start; p.cap = p.start < 0 ? 0 : 1; p.count = zero(); if (p.start >= 0) this.own[p.start]++; this.paintFlag(p); }
    for (const s of this.shots) this.troops.remove(s.mesh); this.shots = [];
    for (const k of this.kits) this.props.remove(k.g); this.kits = []; this.care = this.sides.map(() => ({ kits: 0, boxes: 0, healed: 0, self: 0, fixed: 0, rockets: 0 })); // care: what medics and engineers did, for tests and balance
    if (this.rover) { Object.assign(this.rover, { s: 0, wait: this.rover.first, on: false }); this.placeRover(1); }
    for (const p of this.world.puddles) p.r = p.base;
    for (const s of this.soldiers) { s.isPlayer = withPlayer && s === this.player; s.name = s.isPlayer ? 'You' : RANKS[s.i / 12 | 0] + ' ' + TEAMS[s.team].names[s.i % 12]; s.role = s.isPlayer ? this.role : MIX[s.i % MIX.length]; s.kitAt = s.selfAt = 0; s.m.hide = false; s.kills = s.deaths = 0; this.spawn(s, true); }
    if (this.crowd) this.parade(); for (const s of this.soldiers) if (this.benched(s)) this.bench(s);
    if (withPlayer) { const s = this.player; s.alive = false; s.deadT = 99; s.fall = 0; s.fallDir = -1; s.m.root.visible = false; }
  }

  /** A place that stays empty until a player takes it. */
  benched(s) { return s.i >= this.bots && !s.isPlayer && !s.extra; }
  bench(s) { s.alive = false; s.deadT = 99; s.m.root.visible = false; }

  // ---------------------------------------------------------------- props
  flags() {
    const pole = new THREE.CylinderGeometry(.07, .07, 6, 8), cloth = new THREE.PlaneGeometry(2.4, 1.4, 8, 1), rg = new THREE.RingGeometry(POINT_R * S - .25, POINT_R * S, 64); rg.rotateX(-Math.PI / 2);
    for (const p of this.points) {
      const g = new THREE.Group(), a = new THREE.Mesh(pole, new THREE.MeshStandardMaterial({ color: 0xe5c792, roughness: .7 })); a.position.y = 3; a.castShadow = true;
      p.cloth = new THREE.Mesh(cloth.clone(), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .8, map: this.emblem(-1) })); p.cloth.position.set(1.25, 5.2, 0); p.cloth.castShadow = true;
      p.ring = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ transparent: true, opacity: .55, depthWrite: false })); p.ring.position.y = .32; const k = p.r / (POINT_R * S); p.ring.scale.set(k, 1, k);
      p.mast = asleep(g); g.add(a, p.cloth, p.ring); g.position.set(p.x, p.y, p.z); this.props.add(g); this.paintFlag(p);
    }
  }
  /** A flag carries its side's shape as well as the colour; nobody's flag is plain. */
  emblem(t) {
    const all = this.emblems ||= {}; if (all[t]) return all[t]; const c = document.createElement('canvas'), team = teamOf(t); c.width = 240; c.height = 140; const g = c.getContext('2d'), css = '#' + team.flag.toString(16).padStart(6, '0'); g.fillStyle = css; g.fillRect(0, 0, 240, 140);
    if (t >= 0) { g.fillStyle = '#fffbe8'; shapePath(g, team.shape, 120, 70, 38); g.fill(); g.fillStyle = css; shapePath(g, team.shape, 120, 70, 21); g.fill(); }
    const tex = all[t] = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; return tex;
  }
  paintFlag(p) { p.cloth.material.map = this.emblem(p.owner); p.ring.material.color.setHex(teamOf(p.owner).flag); }

  // ---------------------------------------------------------------- lifecycle
  /** Enemies of a side standing at a flag. */
  foes(p, team) { let n = 0; for (const t of this.sides) if (t !== team) n += p.count[t]; return n; }
  /** Whether a side can bring soldiers in at a flag: it holds it and nobody is taking it. */
  canSpawn(p, team = this.me) { return p.owner === team && !this.foes(p, team); }
  /** Cells to come in at: a few tries for one that no enemy looks at and nobody stands on, or else the least bad. */
  cover(cells, team) {
    if (this.crowd) return this.nook(cells, team);
    let best = -1, bv = Infinity; const { cellX, cellY, cellZ } = this.nav, p = V(), foes = this.soldiers.filter(e => e.alive && e.team !== team);
    for (let k = 0; k < 14 && bv > 0; k++) {
      const c = pick(cells); p.set(cellX(c), cellY(c), cellZ(c)); let v = 0; for (const o of this.soldiers) if (o.alive && o.team === team && o.pos.distanceTo(p) < 1.2) v += .5;
      for (const e of foes) { const d = e.pos.distanceTo(p); if (d < 45 && this.sees(e, { pos: p })) v += 2 + 20 / (d + 2); } if (v < bv) { bv = v; best = c; }
    }
    return best;
  }
  /** The same for a big battle: looks at the nearest few enemies only. */
  nook(cells, team) {
    const { cellX, cellY, cellZ } = this.nav, p = V(); let best = -1, bv = Infinity;
    for (let k = 0; k < 10 && bv > 0; k++) {
      const c = pick(cells); p.set(cellX(c), cellY(c), cellZ(c)); let v = 0; const near = [];
      for (const o of this.soldiers) { if (!o.alive) continue; const d = o.pos.distanceTo(p); if (o.team === team) { if (d < 1.2) v += .5; } else if (d < 40) near.push([d, o]); }
      if (v < bv) for (const [d, e] of near.sort((a, b) => a[0] - b[0]).slice(0, 5)) if (this.sees(e, { pos: p })) v += 2 + 20 / (d + 2); if (v < bv) { bv = v; best = c; }
    }
    return best;
  }
  /** First wave of a big battle: everyone on a spot of their own, as far apart as the base allows. */
  parade() {
    const { cellX, cellY, cellZ } = this.nav;
    for (const t of this.sides) { const taken = [], cells = [...this.base[t]], own = this.soldiers.filter(s => s.team === t); for (const s of own) { let best = cells[0], bd = -1; for (let k = 0; k < 24 && bd < 1.35; k++) { const c = pick(cells), d = taken.reduce((m, q) => Math.min(m, Math.hypot(cellX(c) - cellX(q), cellZ(c) - cellZ(q))), 9); if (d > bd) { bd = d; best = c; } } taken.push(best); s.pos.set(cellX(best), cellY(best), cellZ(best)); } }
  }
  /** Pictures on the flags that are not in use right now would be missed when the scene is cleared. */
  dispose() { for (const t of Object.values(this.emblems || {})) t.dispose(); this.fleet?.dispose(); }
  /** Where the computer brings a soldier back. */
  reinforce(s) {
    const own = this.points.filter(p => this.canSpawn(p, s.team) && !this.soldiers.some(e => e.alive && e.team !== s.team && Math.hypot(e.pos.x - p.x, e.pos.z - p.z) < 12)); if (!own.length || Math.random() >= .75) return null;
    if (this.teams === 2) own.sort((a, b) => (s.team ? 1 : -1) * (a.forward - b.forward));
    else { const front = p => { let d = INF; for (const q of this.points) if (q.owner !== s.team) d = Math.min(d, q.flow.dist[p.cell]); return d; }; for (const p of own) p.front = front(p); own.sort((a, b) => a.front - b.front); }
    if (this.crowd) { const front = own.filter(p => !p.quiet).slice(0, 4); return Math.random() < .7 && front.length ? pick(front) : pick(own); } // not fifty at one flag
    return Math.random() < .6 ? own.find(p => !p.quiet) ?? null : pick(own);
  }
  /** Seconds until the player may come back. */
  get respawnIn() { return this.player.alive ? 0 : RESPAWN - this.player.deadT; }
  /** The player's choice: a flag, or null for the base. Answers false when that flag cannot be used. */
  deploy(p) { const s = this.player; if (s.alive || this.over || p && !this.canSpawn(p)) return false; this.spawn(s, !p, p); return true; }
  spawn(s, first, at) {
    at ??= first ? null : this.reinforce(s); let cells = (s.isPlayer ? at?.near : at?.cells) ?? this.base[s.team]; if (!cells.length) cells = this.base[s.team];
    const c = s.isPlayer || this.teams > 2 && !first ? this.cover(cells, s.team) : pick(cells), { cellX, cellY, cellZ } = this.nav, f = this.field; const inside = (v, lo, hi) => Math.max(.5 + lo, Math.min(hi - .5, v + rand(-.3, .3))); s.pos.set(inside(cellX(c), f.x0, f.x1), cellY(c), inside(cellZ(c), f.z0, f.z1)); s.pos.y = f.height(s.pos.x, s.pos.z, cellY(c) + STEP); s.vel.set(0, 0, 0);
    s.hp = 100; s.alive = true; s.downT = s.safeT = 0; s.yaw = at && s.isPlayer ? this.outlook(c, s.team) ?? this.facing[s.team] : this.facing[s.team]; s.pitch = 0; s.grounded = true; s.born = this.time; s.hurtT = -9;
    s.target = null; s.goal = null; s.think = rand(0, .4); s.shotT = 0; s.burst = 0; s.goalT = 0; s.strafe = 0; s.strafeT = 0; s.stuck = 0; s.sideT = 0; s.escN = -1; s.escT = 0; s.nadeT = rand(6, 16); s.wander = null; s.seen = 0; s.vehicle = s.chute = null; s.job = null; s.jobOff = 0; s.healT = 0; s.fixT = 0; s.rockets = ROCKETS.max; s.rocketT = ROCKETS.refill;
    const m = s.m; m.root.visible = true; m.tip = m.roll = m.lift = 0; m.wide = m.tall = 1;
    if (s.isPlayer) s.role = this.role; s.kind = arms(s.role)[0]; m.setRole(s.role); m.setKind(s.kind);
    if (s.isPlayer) { s.weapon = s.kind; s.ammo = {}; s.refill = {}; for (const k in WEAPONS) { s.ammo[k] = [WEAPONS[k].mag, WEAPONS[k].reserve]; s.refill[k] = WEAPONS[k].refill; } s.nades = NADES.max; s.nadeBack = NADES.refill; s.reloadT = 0; this.hooks.spawned?.(s); }
  }
  /** Direction from a cell along the way to the nearest flag the side does not hold. */
  outlook(c, team) {
    const { cellX, cellZ } = this.nav; let flow = null, d = 1e8; for (const p of this.points) if (p.owner !== team && p.flow.dist[c] < d) { d = p.flow.dist[c]; flow = p.flow; } if (!flow) return null;
    let n = c; for (let k = 0; k < 7 && flow.next[n] >= 0; k++) n = flow.next[n]; return n === c ? null : Math.atan2(cellX(n) - cellX(c), cellZ(n) - cellZ(c));
  }
  sound(name, p, vol = 1, rate) { const d = p.distanceTo(this.listener), r = this.listenRight, me = this.player, own = me.alive && p.distanceToSquared(me.pos) < (me.vehicle ? 36 : 5); play(name, vol / (1 + d * d * .006), r ? tmp.copy(p).sub(this.listener).dot(r) / (d + 2) : 0, own ? undefined : d, rate); } // what the player does itself is not muffled
  /** The echo of the room the listener is in; in a doorway and in a wall the last one stays. */
  echo() { const { plan, level } = this.world, r = plan?.roomAt(this.listener.x, this.listener.z); if (plan && !r) return; setRoom(ECHO[plan ? r.id : level.id] ?? 'room'); }
  damage(s, amt, by, dir, head) {
    if (!s.alive || this.over || s.vehicle) return;
    if (s.isPlayer) amt *= this.diff.dmg; if (this.time - s.born < 1.5) return;
    s.hp -= amt; s.hurtT = this.time; this.fx.emit(s.pos.x, s.pos.y + 1.1, s.pos.z, 4, TEAMS[s.team].flag, 4, .07, .5);
    if (s.isPlayer) this.hooks.hurt?.(by); if (by?.isPlayer) this.hooks.hit?.(s.hp <= 0, head);
    if (!s.isPlayer && by && by.team !== s.team && !s.target) { s.target = by.vehicle ?? by; s.seen = 0; }
    if (s.hp > 0) return;
    s.alive = false; s.deadT = 0; s.deaths++; s.fall = rand(-1, 1); s.fallDir = Math.random() < .7 ? -1 : 1; this.sound('fall', s.pos, .5);
    if (by && by !== s && by.team !== s.team) by.kills++;
    if (!s.extra) this.tickets[s.team] = Math.max(0, this.tickets[s.team] - 1);
    this.fx.emit(s.pos.x, s.pos.y + 1, s.pos.z, 12, TEAMS[s.team].flag, 6, .11, .9); if (s.isPlayer) s.m.setKind(s.weapon);
    this.hooks.kill?.(by, s, head);
  }

  // ---------------------------------------------------------------- movement
  slowAt(p) { let k = 1; for (const w of this.world.wet) if (w.slow < k && Math.abs(p.y - w.y) < .5 && Math.hypot(p.x - w.x, p.z - w.z) < w.r) k = w.slow; return k; }
  move(s, vx, vz, dt) {
    const p = s.pos, rest = !vx && !vz && s.grounded && !s.chute && s.vel.y === 0, { x: x0, y: y0, z: z0 } = p; if (rest && s.restX === x0 && s.restY === y0 && s.restZ === z0) return false; // stood here before, and nothing came of it
    let slid = false; const f = this.field, top = p.y + STEP, height = (x, z) => f.height(x, z, top);
    const blocked = (x, z) => { if (x < f.x0 + .45 || x > f.x1 - .45 || z < f.z0 + .45 || z > f.z1 - .45) return true; const g = height(x, z); return g > top || f.headroom(x, z, top) - Math.max(g, p.y) < BODY; };
    let hit = false;
    const nx = p.x + vx * dt, nz = p.z + vz * dt, ox = Math.sign(vx) * .38, oz = Math.sign(vz) * .38;
    if (vx) { if (!blocked(nx, p.z) && !blocked(nx + ox, p.z)) p.x = nx; else hit = true; }
    if (vz) { if (!blocked(p.x, nz) && !blocked(p.x, nz + oz)) p.z = nz; else hit = true; }
    const g = height(p.x, p.z); s.vel.y -= G * dt; if (s.chute) s.vel.y = Math.max(s.vel.y, -5.2); p.y += s.vel.y * dt;
    if (s.vel.y > 0) { const c = f.headroom(p.x, p.z, top) - BODY; if (p.y > c) { p.y = Math.max(g, c); s.vel.y = 0; } } // bumped the head
    if (p.y <= g || (s.grounded && s.vel.y <= 0 && p.y - g < .5)) {
      if (s.vel.y < -9) this.sound('step', p, 1); p.y = p.y < g - .3 ? Math.min(g, p.y + 9 * dt + .05) : g; s.vel.y = 0; s.grounded = true;
      const gx = (height(p.x + .3, p.z) - height(p.x - .3, p.z)) / .6, gz = (height(p.x, p.z + .3) - height(p.x, p.z - .3)) / .6, l = Math.hypot(gx, gz);
      if (l > 1.25 && l < 6) { slid = true; const sx = -gx / l * 5 * dt, sz = -gz / l * 5 * dt; if (!blocked(p.x + sx, p.z)) p.x += sx; if (!blocked(p.x, p.z + sz)) p.z += sz; }
    } else s.grounded = false;
    if (rest && !slid && s.grounded && p.x === x0 && p.y === y0 && p.z === z0) { s.restX = x0; s.restY = y0; s.restZ = z0; }
    return hit;
  }

  // ---------------------------------------------------------------- shooting
  muzzle(s, out = V()) { const side = (s.isPlayer ? s.weapon : s.kind) === 'bazooka' ? .2 : .06, sy = Math.sin(s.yaw), cy = Math.cos(s.yaw); return out.set(s.pos.x + sy * .8 - cy * side, s.pos.y + 1.3 + Math.sin(s.pitch) * .8, s.pos.z + cy * .8 + sy * side); }
  eye(s, out) { return out.set(s.pos.x, s.pos.y + EYE - .1, s.pos.z); }
  sees(a, b) { const o = this.eye(a, V()), d = V(b.pos.x, b.pos.y + 1.2, b.pos.z).sub(o), l = d.length(); d.divideScalar(l || 1); return this.rayRover(o, d, l) >= l && this.field.ray(o, d, l, .4) >= l - .01; }
  /** Nearest enemy of `team` hit by the ray before `max`. */
  raySoldiers(o, d, max, team) {
    let best = null, bt = max;
    for (const s of this.soldiers) {
      if (!s.alive || s.team === team || s.vehicle) continue;
      const rx = s.pos.x - o.x, rz = s.pos.z - o.z, hh = d.x * d.x + d.z * d.z; const t = hh > 1e-5 ? (rx * d.x + rz * d.z) / hh : 0; if (t < 0 || t > bt + .5) continue;
      const mx = o.x + d.x * t - s.pos.x, mz = o.z + d.z * t - s.pos.z, y = o.y + d.y * t - s.pos.y; if (y < 0 || y > 1.85) continue;
      const r = y > 1.42 ? .24 : HIT_R; if (mx * mx + mz * mz > r * r) continue; if (t < bt) { bt = t; best = { s, t, head: y > 1.42 }; }
    }
    return best;
  }
  /** type: what it does to armour, see js/vehicles/specs.js. */
  hitscan(s, from, dir, dmg, range, type = 'bullet') {
    const w = this.field.ray(from, dir, this.rayRover(from, dir, range)), h0 = this.raySoldiers(from, dir, w, s.team), hull = this.fleet?.ray(from, dir, h0 ? h0.t : w, s.team), h = hull ? null : h0, t = hull ? hull.t : h ? h.t : w, end = from.clone().addScaledVector(dir, t);
    this.fx.tracer(from, end); if (hull) this.fleet.hurt(hull.v, dmg, s, type); else if (h) this.damage(h.s, dmg * (h.head ? 2 : 1), s, dir, h.head); else if (w < range) this.fx.emit(end.x, end.y, end.z, 3, 0xd8dcd8, 3, .06, .35);
  }
  rocket(s, from, dir, dmg) {
    const mesh = new THREE.Mesh(Game.rg ||= keep(new THREE.ConeGeometry(.12, .6, 10).rotateX(Math.PI / 2)), Game.rm ||= keep(new THREE.MeshStandardMaterial({ color: 0x4b5030, roughness: .5 }))); mesh.position.copy(from); mesh.quaternion.setFromUnitVectors(V(0, 0, 1), dir); this.troops.add(mesh);
    this.shots.push({ type: 'rocket', mesh, vel: dir.clone().multiplyScalar(38), life: 4, by: s, dmg }); this.sound('rocket', from);
  }
  grenade(s, from, vel) {
    const mesh = new THREE.Mesh(Game.gg ||= keep(new THREE.SphereGeometry(.16, 12, 10).scale(1, 1.25, 1)), Game.rm ||= keep(new THREE.MeshStandardMaterial({ color: 0x4b5030, roughness: .5 }))); mesh.position.copy(from); mesh.castShadow = true; this.troops.add(mesh);
    this.shots.push({ type: 'nade', mesh, vel, life: 2.1, by: s, dmg: 105 });
  }
  explode(p, by, dmg, R = 5, anti) {
    this.fx.blast(p.x, p.y, p.z, R * .7); this.sound('boom', p, 1.4); this.hooks.shake?.(p); this.fleet?.blast(p, by, dmg, R, anti);
    for (const s of this.soldiers) {
      if (!s.alive || s.vehicle || (s.team === by.team && s !== by)) continue; tmp2.set(s.pos.x, s.pos.y + .9, s.pos.z); const d = tmp2.distanceTo(p); if (d > R || this.field.slabBetween(p, tmp2)) continue; // a tabletop shields what is under it
      this.damage(s, dmg * Math.min(1, 1.25 - d / R) * (s === by ? .5 : 1), by, null); s.vel.y = Math.max(s.vel.y, 6 * (1 - d / R)); s.grounded = false;
    }
  }
  updateShots(dt) {
    const f = this.field;
    for (const s of [...this.shots]) {
      s.life -= dt; const p = s.mesh.position, sp = s.vel.length(); let boom = s.life <= 0;
      if (s.type === 'rocket') {
        tmp.copy(s.vel).divideScalar(sp); const o = p.clone(), d = tmp.clone(), w = this.field.ray(o, d, this.rayRover(o, d, sp * dt + .2), .1), h = this.raySoldiers(o, d, w, s.by.team) ?? this.fleet?.ray(o, d, w, s.by.team);
        if (this.fleet && !h) for (const v of this.fleet.list) if (v.plane && v.team !== s.by.team && this.fleet.gap(v, p) < 1.5) boom = true; // goes off beside a plane
        if (h || w < sp * dt + .2) { p.addScaledVector(d, h ? h.t : w); boom = true; } else p.addScaledVector(s.vel, dt); this.fx.emit(p.x, p.y, p.z, 1, 0xd8d4c8, .6, .14, .5, .3, -1);
      } else {
        s.vel.y -= G * .8 * dt; const n = p.clone().addScaledVector(s.vel, dt);
        if (n.x < f.x0 + .2 || n.x > f.x1 - .2) { s.vel.x *= -.4; n.x = p.x; } if (n.z < f.z0 + .2 || n.z > f.z1 - .2) { s.vel.z *= -.4; n.z = p.z; }
        const c = f.headroom(n.x, n.z, p.y) - .18; if (n.y > c && s.vel.y > 0) { s.vel.y *= -.35; n.y = Math.min(p.y, c); }
        const g = f.heightNear(n.x, n.z, p.y) + .18; if (n.y < g) { if (g - p.y > .5) { s.vel.x *= -.4; s.vel.z *= -.4; n.x = p.x; n.z = p.z; } else { n.y = g; s.vel.y = Math.abs(s.vel.y) * .35; s.vel.x *= .65; s.vel.z *= .65; } }
        p.copy(n); s.mesh.rotation.x += dt * 9;
      }
      if (boom) { this.explode(p, s.by, s.dmg, 5, s.type === 'rocket' ? ANTI.rocket : undefined); this.troops.remove(s.mesh); this.shots.splice(this.shots.indexOf(s), 1); }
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
      if (!s.alive || s.vehicle || s.pos.y > v.height - .3) continue; const x = s.pos.x - v.x, z = s.pos.z - v.z, d = Math.hypot(x, z) || 1, gap = v.r + HIT_R - d; if (gap <= 0) continue;
      this.move(s, x / d * gap / dt, z / d * gap / dt, dt); if (!v.on || this.time < s.safeT) continue; // parked, or just after a hit, it only pushes
      const side = Math.sign(x * -v.dz + z * v.dx) || 1; s.downT = 1.1; s.safeT = this.time + 3; s.kx = v.dx * 3 - v.dz * side * 11; s.kz = v.dz * 3 + v.dx * side * 11; // off to the side, clear of its path
      s.vel.y = 8; s.grounded = false; this.sound('hurt', s.pos, 1.2); if (s.isPlayer) this.hooks.shake?.(s.pos); this.damage(s, v.damage, null);
    }
  }

  // ---------------------------------------------------------------- AI
  chooseGoal(s) {
    let best = null, bv = 1e9; const c = this.nav.cellAt(s.pos.x, s.pos.z, s.pos.y); if (c < 0) return this.points[this.points.length >> 1];
    for (const p of this.points) {
      let v = Math.min(this.teams > 2 ? 400 : 200, p.flow.dist[c]) * (this.level.farsight ?? .8) + rand(0, 42); const foe = this.foes(p, s.team);
      if (p.owner !== s.team) v -= 26; else if (foe || p.cap < .95) v -= 30; else v += 34;
      if (this.teams > 2 && p.owner >= 0 && p.owner !== s.team) v -= this.lead(p.owner) * (this.level.grudge ?? 14); // rather trouble the strong than finish off the weak
      if (!this.crowd && this.order[s.team] === p && s.i % 3) v -= 70;
      if (this.crowd) { if (this.squadOrder(s) === p) v -= 60; if (p.yards && p.owner !== s.team) v -= this.level.covet ?? 16; } // without buildings there are no vehicles
      const mates = this.soldiers.reduce((n, a) => n + (a !== s && a.alive && a.team === s.team && a.goal === p), 0); v += mates * (this.crowd ? 5 : 9);
      if (v < bv) { bv = v; best = p; }
    }
    return best;
  }
  /** Seconds a computer soldier stays away. With more than two sides, the further one is ahead the longer its new soldiers take: whoever sits in a quiet corner would run away with the match. */
  delay(s) { return (this.crowd && this.level.wave ? this.nextWave(s) : 5) + s.i % 12 * .25 + (this.teams > 2 ? Math.max(0, this.lead(s.team)) * (this.level.handicap ?? 2) : 0) + (this.crowd && this.level.thrift ? this.sparing(s.team) : 0); }
  /** Levels with `wave` (seconds), big battles only: the fallen of a side come back together that often, the sides in turn. One by one they only feed the fight at the nearest door. */
  nextWave(s) { const W = this.level.wave, at = s.team * W / this.teams, fell = this.time - s.deadT; return (Math.floor((fell + at) / W) + 1) * W - at - fell; }
  /** Levels with `thrift` (seconds), big battles only: a side with fewer tickets than the others on average sends its men in up to that much later, and so loses fewer. */
  sparing(t) { return Math.max(0, Math.min(this.level.thrift, -this.ahead(t) * 1000)); }
  /** How far a side's tickets are above the average of those still in, as a share of it. One man counts for little among 200, so the difficulty moves the mark for the player's side; a level may move it for a side in a worse corner (`edges`). */
  ahead(t) { const on = this.sides.filter(i => this.live[i]), mean = on.reduce((a, i) => a + this.tickets[i], 0) / on.length; return (this.tickets[t] - mean) / Math.max(100, mean) - (this.level.edges?.[t] ?? 0) - (this.player.isPlayer && t === this.me ? this.diff.edge : 0); }
  /** Flags a side holds beyond an equal share of all that are held. */
  lead(t) { const n = this.live.filter(Boolean).length; return this.own[t] - this.own.reduce((a, b) => a + b, 0) / n + (this.crowd && this.level.envy ? this.ahead(t) * this.level.envy : 0); }
  /** In a big battle a side storms three flags at a time with most of its soldiers, two fifths for the first; a fifth chooses for itself. */
  squadOrder(s) { return s.extra ? null : this.order[s.team]?.[[0, 0, 1, 2][s.i % 5]]; }
  /** Levels with `push` (seconds): that often each side picks a flag it does not hold, and two soldiers in three go for it together. */
  orders(dt) {
    if (!this.level.push || (this.orderT -= dt) > 0) return; this.orderT = this.level.push * rand(.8, 1.2);
    this.order = this.sides.map(t => {
      const open = this.points.filter(p => p.owner !== t); if (this.teams === 2) return pick(open) ?? null;
      const from = [this.home[t].cell, ...this.points.filter(p => p.owner === t).map(p => p.cell)], v = p => Math.min(...from.map(c => p.flow.dist[c])) - (p.owner < 0 ? 0 : this.lead(p.owner) * (this.level.grudge ?? 14) * 2) + rand(0, 60);
      const all = open.map(p => [v(p) - (this.crowd && p.yards ? 25 : 0), p]).sort((a, b) => a[0] - b[0]); return this.crowd ? all.slice(0, 3).map(a => a[1]) : all[0]?.[1] ?? null;
    });
    for (const s of this.soldiers) if (this.crowd ? this.squadOrder(s) : s.i % 3 && this.order[s.team]) s.goalT = Math.min(s.goalT, rand(0, 3));
  }
  /** Sort the living on foot into squares of 2 units, so that whoever needs its neighbours does not ask all. Good for one step: nobody walks further than a few tenths in that time. */
  sort() {
    const f = this.field, g = this.grid ??= { w: Math.ceil((f.x1 - f.x0) / 2) + 1, d: Math.ceil((f.z1 - f.z0) / 2) + 1, out: [] }; g.head ??= new Int32Array(g.w * g.d); g.head.fill(-1); if (!g.next || g.next.length < this.soldiers.length) g.next = new Int32Array(this.soldiers.length + 60); g.of = this.soldiers.slice();
    for (let i = g.of.length - 1; i >= 0; i--) { const s = g.of[i]; if (!s.alive || s.vehicle) continue; const c = Math.max(0, Math.min(g.w - 1, (s.pos.x - f.x0) / 2 | 0)) + Math.max(0, Math.min(g.d - 1, (s.pos.z - f.z0) / 2 | 0)) * g.w; g.next[i] = g.head[c]; g.head[c] = i; }
  }
  /** Everyone who may be within r of a place, and some who are not; all soldiers in a small battle. The list is used again by the next call. */
  around(x, z, r) {
    const g = this.grid; if (!g) return this.soldiers; const f = this.field, { out } = g; out.length = 0; r += .5; const x1 = Math.min(g.w - 1, (x + r - f.x0) / 2 | 0), z1 = Math.min(g.d - 1, (z + r - f.z0) / 2 | 0);
    for (let j = Math.max(0, (z - r - f.z0) / 2 | 0); j <= z1; j++) for (let i = Math.max(0, (x - r - f.x0) / 2 | 0); i <= x1; i++) for (let k = g.head[i + j * g.w]; k >= 0; k = g.next[k]) out.push(g.of[k]); return out;
  }
  /**
   * Nearest enemy in view. In a crowd the nearest ones are often behind a wall, so those in other rooms come later in the queue, whoever
   * a mate close by shoots at comes earlier, and each look goes on where the last one gave up. Nobody stands blind in front of an enemy for long.
   */
  lookout(s, range) {
    const p = s.pos, plan = this.world.plan, room = plan?.at(p.x, p.z), c = [], r2 = range * range;
    for (const e of this.soldiers) { if (!e.alive || e.team === s.team || e.vehicle) continue; const x = e.pos.x - p.x, y = e.pos.y - p.y, z = e.pos.z - p.z, d2 = x * x + y * y + z * z; if (d2 < r2) c.push([Math.sqrt(d2) + (e === s.target ? -4 : 0) + (plan && plan.at(e.pos.x, e.pos.z) !== room ? 14 : 0), e]); }
    c.sort((a, b) => a[0] - b[0]); const n = c.length; for (let i = 0; i < Math.min(7, n); i++) if (this.sees(s, c[i][1])) return c[i][1];
    if (n > 7) for (let k = 0, m = n - 7; k < Math.min(5, m); k++) { s.look = ((s.look ?? 0) + 1) % m; const e = c[7 + s.look][1]; if (this.sees(s, e)) return e; } return null;
  }
  ai(s, dt) {
    const w = AIW[s.kind] ?? AIW.sniper, cfg = this.player.isPlayer && s.team !== this.me ? this.diff : PLAIN, p = s.pos, { cellAt, cellX, cellZ } = this.nav;
    s.think -= dt; s.goalT -= dt; s.shotT -= dt; const fed = this.supplied(s); s.nadeT -= fed ? dt * 2 : dt; if (s.rockets < ROCKETS.max && (s.rocketT -= fed ? dt * AMMO.speed : dt) <= 0) { s.rockets++; s.rocketT = ROCKETS.refill; }
    if (s.think <= 0) {
      s.think = rand(.22, .42);
      const range = AIW[arms(s.role)[0]].range; let t = null; if (this.crowd) t = this.lookout(s, range); else {
      const c = []; for (const e of this.soldiers) if (e.alive && e.team !== s.team && !e.vehicle) { const d = e.pos.distanceTo(p); if (d < range) c.push([d + (e === s.target ? -4 : 0), e]); }
      c.sort((a, b) => a[0] - b[0]); for (let i = 0; i < Math.min(this.teams > 2 ? 6 : 4, c.length); i++) if (this.sees(s, c[i][1])) { t = c[i][1]; break; } }
      if (this.fleet) t = this.armour(s, t, range);
      if (t !== s.target) { s.target = t; s.seen = 0; } this.duty(s); this.arm(s);
      const done = s.goal && s.goal.owner === s.team && s.goal.cap > .95 && !this.foes(s.goal, s.team);
      if (!s.goal || s.goalT <= 0 || (done && Math.random() < .12)) { s.goal = this.chooseGoal(s); s.goalT = rand(14, 26); s.wander = null; }
    }
    let mx = 0, mz = 0, speed = 5.2; const t = s.target?.alive && !s.target.vehicle ? s.target : null;
    const follow = s.follow && this.squad && this.followFlow && this.followFlow.dist[cellAt(p.x, p.z, p.y)] < this.nav.INF, inPoint = s.goal && Math.hypot(p.x - s.goal.x, p.z - s.goal.z) < s.goal.hold && Math.abs(p.y - s.goal.y) < 2.5;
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
      const c = cellAt(p.x, p.z, p.y); let n = c >= 0 ? flow.next[c] : -1, leap = false;
      // On something no ramp serves: keep to one way off for a moment, or the nearest node would change at the edge and turn the soldier back.
      if (c >= 0 && n < 0 && c !== flow.goal) { if (s.escN < 0 || c === s.escN || this.time > s.escT) { s.escN = this.nav.escape[c]; s.escC = c; s.escT = this.time + .7; } n = s.escN; leap = n >= 0 && this.nav.cellY(n) < p.y - .5; }
      if (n >= 0) { const n2 = flow.next[n]; const off = Math.hypot(cellX(c) - p.x, cellZ(c) - p.z); let tx = cellX(n), tz = cellZ(n); if (leap) { const ex = tx - cellX(s.escC), ez = tz - cellZ(s.escC), k = 1.2 / (Math.hypot(ex, ez) || 1); tx += ex * k; tz += ez * k; } // straight over the edge and a little on: the spot below can still be under it
        else if (off > .95) { tx = cellX(c); tz = cellZ(c); } else if (n2 >= 0) { tx = tx * .6 + cellX(n2) * .4; tz = tz * .6 + cellZ(n2) * .4; } const dx = tx - p.x, dz = tz - p.z, l = Math.hypot(dx, dz) || 1; mx = dx / l; mz = dz / l; }
      else if (c < 0) { s.stuck += dt; }
    }
    // An errand nearby: to somebody hurt, a medkit or a broken vehicle, straight there.
    const job = s.healT > 0 ? null : (!t || s.job?.v) && s.job; let face = null, going = false; if (s.healT > 0 && !t) { travel = false; mx = mz = 0; }
    if (job) {
      travel = false; mx = mz = 0; const v = job.v, q = v ? v.pos : job, dx = q.x - p.x, dz = q.z - p.z, l = Math.hypot(dx, dz) || 1;
      if (v && this.fleet.gap(v, tmp.set(p.x, p.y + .8, p.z)) < FIX.reach - .5) { face = Math.atan2(dx, dz); this.repair(s, v, dt); } else if (v || l > job.r) { mx = dx / l; mz = dz / l; going = true; }
    }
    const v = this.rover; // out of the way of the machine, mostly
    if (v?.on && p.y < v.height) { const x = p.x - v.x, z = p.z - v.z, ahead = x * v.dx + z * v.dz, off = x * -v.dz + z * v.dx; if (ahead > -1 && ahead < 8 && Math.abs(off) < v.r + 1) { const q = Math.sign(off || 1) * 1.3; mx = mx * .4 - v.dz * q; mz = mz * .4 + v.dx * q; } }
    // Separation keeps squads from merging into one blob.
    for (const o of this.around(p.x, p.z, 1.1)) if (o !== s && o.alive) { const dx = p.x - o.pos.x, dz = p.z - o.pos.z, d2 = dx * dx + dz * dz; if (d2 < 1.2 && d2 > 1e-4 && Math.abs(o.pos.y - p.y) < 1.5) { const k = .55 / Math.sqrt(d2); mx += dx * k; mz += dz * k; } }
    if (this.fleet) { step.x = mx; step.z = mz; this.fleet.dodge(s, step); mx = step.x; mz = step.z; }
    if (s.sideT > 0) { s.sideT -= dt; const a = s.sideDir; const ox = mx; mx = mx * .3 - mz * a; mz = mz * .3 + ox * a; }
    const l = Math.hypot(mx, mz); if (l > 1) { mx /= l; mz /= l; } speed *= this.slowAt(p);
    const bx = p.x, bz = p.z; this.move(s, mx * speed, mz * speed, dt); const went = Math.hypot(p.x - bx, p.z - bz);
    if (going && s.stuck > 1.2) { s.job = null; s.jobOff = this.time + 7; }
    if ((travel || going) && went < speed * dt * .25) s.stuck += dt; else s.stuck = Math.max(0, s.stuck - dt * (travel ? .5 : 2));
    if (s.stuck > .5 && s.sideT <= 0) { s.sideT = .5; s.sideDir = pick([-1, 1]); if (s.grounded) { s.vel.y = 8; s.grounded = false; } }
    if (s.stuck > 6) { this.spawn(s, true); return; } // hopelessly wedged: quietly redeploy
    s.speed = went / dt; s.backwards = false;
    // Aim.
    let wantYaw = face !== null ? face : l > .1 ? Math.atan2(mx, mz) : s.yaw, wantPitch = 0;
    if (t && !job) { const dx = t.pos.x - p.x, dz = t.pos.z - p.z, dy = t.pos.y - p.y - .1; wantYaw = Math.atan2(dx, dz); wantPitch = Math.atan2(dy, Math.hypot(dx, dz)); }
    let da = (wantYaw - s.yaw) % (Math.PI * 2); if (da > Math.PI) da -= Math.PI * 2; if (da < -Math.PI) da += Math.PI * 2; s.yaw += da * Math.min(1, dt * 9); s.pitch += (wantPitch - s.pitch) * Math.min(1, dt * 9);
    if (!t || job || s.healT > 0 || s.seen < .45 || Math.abs(da) > .35) return;
    const d = p.distanceTo(t.pos);
    if (s.nadeT <= 0 && !t.plane && d > 7 && d < 19 && t.pos.y - p.y < 4) {
      s.nadeT = rand(16, 30); const T = .95, from = this.eye(s, V()); this.grenade(s, from, V((t.pos.x - from.x) / T + gauss(), (t.pos.y - from.y) / T + G * .4 * T, (t.pos.z - from.z) / T + gauss())); return;
    }
    if (s.shotT <= 0) {
      if (w.rocket && d < 6.5) { s.shotT = .5; return; }
      if (w.rocket && t.veh) { if (this.time < t.rocketAt) { s.target = null; s.shotT = .5; return; } t.rocketAt = this.time + ROCKETS.turn; } // engineers take turns
      if (s.burst <= 0) s.burst = w.burst; s.burst--; s.shotT = s.burst > 0 ? w.rate : w.pause * rand(.7, 1.4);
      const from = this.muzzle(s), e = w.err * cfg.err * (t.isPlayer && t.speed > 4 ? 1.35 : 1), dir = V(t.pos.x, t.pos.y + (w.rocket ? .5 : 1.05), t.pos.z); if (t.veh && w.rocket) dir.addScaledVector(t.vel, d / 38); dir.sub(from).normalize(); dir.x += gauss() * e; dir.y += gauss() * e * .7; dir.z += gauss() * e; dir.normalize(); s.m.fire();
      if (w.rocket) { s.rockets--; this.care[s.team].rockets++; s.target = null; s.think = .8; this.rocket(s, from, dir, w.dmg); } else { this.hitscan(s, from, dir, w.dmg, 70); this.sound(w.sound, p, .55); }
    }
  }

  /** Whether a soldier would rather shoot at a vehicle: rockets are for those, and the others take on soft ones when nobody is about. */
  armour(s, t, range) {
    const rocket = s.role === 'engineer' && s.rockets > 0; if (t && !rocket && !(s.role === 'rifleman' && s.i % 3 === 0 && Math.random() < .3)) return t; const c = [];
    for (const v of this.fleet.list) { if (v.team === s.team) continue; const d = v.pos.distanceTo(s.pos), soft = v.spec.armour.bullet > .15; if (d < (rocket ? 46 : range) && (rocket ? d > 6 && !(this.time < v.rocketAt) : soft)) c.push([d * (v === s.target ? .6 : 1), v]); } c.sort((a, b) => a[0] - b[0]);
    for (let i = 0; i < Math.min(3, c.length); i++) if (this.sees(s, c[i][1])) return c[i][1]; return t;
  }
  /** What a computer soldier holds: an engineer takes the launcher for vehicles and groups, the tool for repairs and the rifle for the rest. */
  arm(s) {
    const t = s.target; let k = arms(s.role)[0];
    if (s.role === 'engineer') { if (s.job?.v) k = 'tool'; else if (t && s.rockets > 0) { const d = t.pos.distanceTo(s.pos); if (t.veh ? d > 6 : d > 8 && d < 36 && (s.rockets > 1 || !this.fleet) && this.pack(t, s.team) >= 3) k = 'bazooka'; } }
    if (k !== s.kind) { s.kind = k; s.m.setKind(k); s.shotT = Math.max(s.shotT, .5); s.burst = 0; }
  }
  /** Enemies standing together where t is. */
  pack(t, team) { let n = 0; for (const e of this.around(t.pos.x, t.pos.z, 4)) if (e.alive && e.team !== team && !e.vehicle && e.pos.distanceTo(t.pos) < 4) n++; return n; }

  // ---------------------------------------------------------------- medics and engineers
  /** What a computer soldier does besides fighting. Everything is close by and in sight, so it costs the battle little. */
  duty(s) {
    const p = s.pos, now = this.time, calm = !s.target && now - s.hurtT > 1.2; s.job = null; if (s.healT > 0 || s.chute) return;
    const reach = (q, far) => Math.abs(q.y - p.y) < 2 && Math.hypot(q.x - p.x, q.z - p.z) < far && this.sees(s, { pos: q });
    if (s.role === 'medic') {
      if (calm && s.hp < 55 && this.bandage(s)) return;
      if (now >= s.kitAt) {
        let n = s.hp < 60 ? 1 : 0, far = null, fd = 15; for (const o of this.around(p.x, p.z, 15)) if (o !== s && o.alive && o.team === s.team && !o.vehicle && o.hp < 75 && Math.abs(o.pos.y - p.y) < 2) { const d = Math.hypot(o.pos.x - p.x, o.pos.z - p.z); if (d < KIT.r - .6) n += o.hp < 45 ? 2 : 1; else if (d < fd && !this.kitAt(s.team, o.pos)) { fd = d; far = o; } }
        if (n >= (calm ? 1 : 2) && !this.kitAt(s.team, p, 1.4)) this.putKit(s); else if (far && calm && now > s.jobOff && reach(far.pos, 15)) { s.job = { x: far.pos.x, z: far.pos.z, r: 2 }; return; }
      }
    }
    if (s.role === 'rifleman' && now >= s.kitAt) {
      let n = 0; for (const o of this.around(p.x, p.z, AMMO.r - .6)) if (o.alive && o.team === s.team && !o.vehicle && Math.abs(o.pos.y - p.y) < 2 && this.short(o)) n += o.isPlayer ? 2 : 1;
      if (n >= (calm ? 2 : 1) && !this.kitAt(s.team, p, 1.4, true)) this.putKit(s);
    }
    // Repairs come before far targets: with a rifle that reaches through the whole room there is always one.
    if (s.role === 'engineer' && this.fleet && now > s.jobOff && now - s.hurtT > 2 && !(s.target && s.target.pos.distanceTo(p) < 22)) { let best = null, bd = 24; for (const v of this.fleet.list) if (v.team === s.team && v.hp < v.spec.hp * (v.tended > now - 1 ? .99 : .85) && (!v.plane || v.speed < 1) && now - (v.shockT ?? -9) > FIX.pause) { const d = v.pos.distanceTo(p); if (d < bd && reach(v.pos, 24)) { bd = d; best = v; } } if (best) { s.job = { v: best }; best.hail = now; return; } }
    if (!calm || now < s.jobOff) return;
    if (s.hp < 60 || s.hp < 92 && this.kitAt(s.team, p)) { let best = null, bd = 13; for (const k of this.kits) if (k.team === s.team && !k.ammo && k.t > 3) { const d = Math.hypot(k.pos.x - p.x, k.pos.z - p.z); if (d < bd && reach(k.pos, 13)) { bd = d; best = k; } } if (best) { s.job = { x: best.pos.x, z: best.pos.z, r: KIT.r * .65 }; } }
    else if (s.role === 'engineer' && s.rockets < (this.supplied(s) ? ROCKETS.max : 1)) { const k = this.kits.find(k => k.ammo && k.team === s.team && k.t > 3 && reach(k.pos, 13)); if (k) s.job = { x: k.pos.x, z: k.pos.z, r: AMMO.r * .65 }; }
  }
  /** Whether an ammo box would do this soldier any good, and whether one does so now. */
  short(s) { return s.isPlayer ? s.nades < NADES.max || arms(s.role).some(k => WEAPONS[k].refill && s.ammo?.[k]?.[1] < WEAPONS[k].reserve) : s.role === 'engineer' && s.rockets < ROCKETS.max; }
  supplied(s) { return Math.abs(this.time - (s.ammoF ?? -9)) < .1; }
  /** A side's medkit, or ammo box, that reaches a place. */
  kitAt(team, p, k = 1, ammo = false) { return this.kits.find(q => q.team === team && q.ammo === ammo && Math.abs(q.pos.y - p.y) < 2 && Math.hypot(q.pos.x - p.x, q.pos.z - p.z) < KIT.r * k); }
  /** Put a medkit or an ammo box down, whatever the class has. Answers false while the last one is too recent. */
  putKit(s) {
    const pack = PACK[s.role], ammo = pack === AMMO; if (!pack || !s.alive || s.vehicle || s.chute || this.time < s.kitAt) return false; s.kitAt = this.time + pack.wait; const f = this.field, at = k => { const x = s.pos.x + Math.sin(s.yaw) * k, z = s.pos.z + Math.cos(s.yaw) * k; return V(x, f.height(x, z, s.pos.y + STEP), z); }; let pos = at(1); if (Math.abs(pos.y - s.pos.y) > .5 || f.solid(pos.x, pos.y + .7, pos.z)) pos = at(0); /* in front, or at the feet by a wall or an edge */ const g = ammo ? makeAmmoBox(s.team) : makeMedkit(s.team); g.position.copy(pos); g.rotation.y = s.yaw; this.props.add(g);
    this.kits.push({ g, pos, team: s.team, ammo, t: pack.time }); this.care[s.team][ammo ? 'boxes' : 'kits']++; this.sound(ammo ? 'reload' : 'medkit', pos, s.isPlayer ? 1 : .7); return true;
  }
  /** A medic's own bandage. */
  bandage(s) { if (s.role !== 'medic' || !s.alive || s.vehicle || s.chute || s.healT > 0 || s.hp >= 100 || this.time < s.selfAt) return false; s.selfAt = this.time + SELF.wait; s.healT = SELF.time; this.care[s.team].self++; this.sound('heal', s.pos, s.isPlayer ? 1 : .5); return true; }
  /** A vehicle of the own side that s can work on from here: the nearest, and for the player in front. */
  broken(s, yaw) { let best = null, bd = FIX.reach; if (this.fleet && s.alive && !s.vehicle) for (const v of this.fleet.list) { if (v.team !== s.team || v.hp >= v.spec.hp) continue; const d = this.fleet.gap(v, tmp.set(s.pos.x, s.pos.y + .8, s.pos.z)); if (d < bd && (v.pos.x - s.pos.x) * Math.sin(yaw) + (v.pos.z - s.pos.z) * Math.cos(yaw) > 0) { bd = d; best = v; } } return best; }
  /** One step of work on a vehicle. Answers false when it does nothing: whole, or hit hard a moment ago. */
  repair(s, v, dt) {
    if (s.role !== 'engineer' || !v.alive || v.team !== s.team || v.hp >= v.spec.hp) return false; v.tended = this.time; if (this.time - (v.shockT ?? -9) < FIX.pause) return false;
    if (v.fixF !== this.time) { v.fixF = this.time; v.fixN = 0; } const k = [1, FIX.second][v.fixN++] ?? 0, add = Math.min(v.spec.hp - v.hp, v.spec.hp * FIX.rate * k * dt); v.hp += add; this.care[s.team].fixed += add / v.spec.hp;
    if ((s.fixT -= dt) <= 0) { s.fixT = .38; const a = this.muzzle(s, tmp2); this.fx.emit(a.x, a.y - .2, a.z, 5, 0xffe08a, 4, .06, .3); this.sound('repair', s.pos, s.isPlayer ? .8 : .5); } return true;
  }
  /** Circles of all medkits and ammo boxes in one draw call. */
  circles() {
    const ring = new THREE.RingGeometry(KIT.r - .28, KIT.r, 48).rotateX(-Math.PI / 2); this.rings = new THREE.InstancedMesh(ring, new THREE.MeshBasicMaterial({ transparent: true, opacity: .8, depthWrite: false, toneMapped: false }), CIRCLES); this.glows = new THREE.InstancedMesh(new THREE.CircleGeometry(KIT.r - .28, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: .16, depthWrite: false, toneMapped: false }), CIRCLES);
    for (const m of [this.rings, this.glows]) { m.setColorAt(0, new THREE.Color()); m.frustumCulled = false; m.count = 0; m.visible = false; this.props.add(m); }
  }
  /** Everything that heals or comes back by itself. */
  tend(dt) {
    const now = this.time, { plan } = this.world, beat = Math.floor(now * 2) !== Math.floor((now - dt) * 2);
    for (const s of this.soldiers) if (s.alive && s.healT > 0) { s.healT -= dt; s.hp = Math.min(100, s.hp + SELF.hp / SELF.time * dt); if (beat) this.fx.emit(s.pos.x, s.pos.y + 1.2, s.pos.z, 3, 0x9dff9a, 1.6, .09, .7, .8, -2); }
    let n = 0; for (const k of [...this.kits]) {
      k.t -= dt; if (k.t <= 0) { this.props.remove(k.g); this.kits.splice(this.kits.indexOf(k), 1); continue; } const shown = !plan || plan.shows(k.pos.x, k.pos.z); k.g.visible = shown; if (shown && n < CIRCLES) { const a = Math.min(1, (KIT.time - k.t) * 4) * Math.min(1, k.t * 1.2), c = tint.set(TEAMS[k.team].hud); for (const m of [this.rings, this.glows]) { if (k.ammo && m === this.glows) c.set(0xffb020); m.setMatrixAt(n, kitM.makeScale(a, 1, a).setPosition(k.pos.x, k.pos.y + .14, k.pos.z)); m.setColorAt(n, c); } n++; }
      if (k.ammo) { for (const s of this.around(k.pos.x, k.pos.z, AMMO.r)) if (s.alive && s.team === k.team && !s.vehicle && Math.abs(s.pos.y - k.pos.y) < 2 && Math.hypot(s.pos.x - k.pos.x, s.pos.z - k.pos.z) < AMMO.r) { s.ammoF = now; if (beat && shown && this.short(s)) this.fx.emit(s.pos.x, s.pos.y + 1.2, s.pos.z, 2, 0xffd060, 1.6, .09, .7, .8, -2); } continue; }
      for (const s of this.around(k.pos.x, k.pos.z, KIT.r)) if (s.alive && s.team === k.team && !s.vehicle && s.hp < 100 && s.kitF !== now && Math.abs(s.pos.y - k.pos.y) < 2 && Math.hypot(s.pos.x - k.pos.x, s.pos.z - k.pos.z) < KIT.r) { s.kitF = now; const add = Math.min(100 - s.hp, KIT.heal * dt); s.hp += add; this.care[k.team].healed += add; if (beat && shown) this.fx.emit(s.pos.x, s.pos.y + 1.2, s.pos.z, 2, 0x9dff9a, 1.6, .09, .7, .8, -2); }
    }
    for (const m of [this.rings, this.glows]) { m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; } this.rings.material.opacity = .7 + Math.sin(now * 4) * .2;
    this.restock(this.player, dt);
  }
  /** A player's spare rounds and grenades come back. */
  restock(pl, dt) {
    if (!pl.isPlayer || !pl.alive) return; if (this.supplied(pl)) dt *= AMMO.speed; for (const k in pl.refill) if (pl.refill[k]) { const a = pl.ammo[k], w = WEAPONS[k]; if (a[1] >= w.reserve) pl.refill[k] = w.refill; else if ((pl.refill[k] -= dt) <= 0) { a[1]++; pl.refill[k] = w.refill; } }
    if (pl.nades >= NADES.max) pl.nadeBack = NADES.refill; else if ((pl.nadeBack -= dt) <= 0) { pl.nades++; pl.nadeBack = NADES.refill; }
  }
  toggleSquad() {
    this.squad = !this.squad; for (const s of this.soldiers) s.follow = false;
    if (this.squad) this.soldiers.filter(s => s.team === this.me && s.alive && !s.isPlayer && !s.chute).sort((a, b) => a.pos.distanceTo(this.player.pos) - b.pos.distanceTo(this.player.pos)).slice(0, 4).forEach(s => s.follow = true);
    this.followT = 0; return this.squad;
  }

  // ---------------------------------------------------------------- tick
  update(dt) {
    this.time += dt; const pl = this.player; if (this.crowd) this.sort();
    if (this.squad && pl.alive && (this.followT -= dt) <= 0) { this.followT = .6; this.followFlow = this.nav.flowTo(pl.pos.x, pl.pos.z, pl.pos.y, this.followFlow, 160); }
    for (const s of this.soldiers) {
      const down = s.alive && s.downT > 0; if (down) { s.downT -= dt; const k = Math.max(0, s.downT); this.move(s, s.kx * k, s.kz * k, dt); s.speed = 0; } // knocked over
      if (s.alive) { if (s.chute && !s.isPlayer) this.fleet.glide(s, dt); else if (!s.isPlayer) { if (!down) this.ai(s, dt); } else if (this.time - s.hurtT > 5 && s.hp < 100) s.hp = Math.min(100, s.hp + 9 * dt); }
      else { if (s.deadT < 2.4 && s.deadT + dt >= 2.4) this.sound('melt', s.pos, .4); s.deadT += dt; if (!s.isPlayer && !s.extra && s.i < this.bots && !this.over && this.live[s.team] && s.deadT > this.delay(s)) this.spawn(s); } // the player comes back through deploy()
      this.animate(s, dt);
    }
    this.orders(dt); this.updateRover(dt); this.updateShots(dt); if (!this.over) this.fleet?.update(dt); this.updatePoints(dt);
    this.tend(dt);
    // Leaks get worse in stages, which drip faster and spread the puddles.
    const stages = this.level.leaks?.stages || [], stage = stages.filter(g => this.time > g.after).length; if (stage > this.leakStage) { this.leakStage = stage; this.hooks.leak?.(stages[stage - 1].text); }
    for (const w of this.world.puddles) { const want = w.base * (stages[stage - 1]?.spread ?? 1); w.r += (want - w.r) * Math.min(1, dt * .3); w.mesh.scale.setScalar(w.r); }
    if ((this.hurtT -= dt) <= 0) { this.hurtT = .5; for (const w of this.world.wet) if (w.dps) for (const s of this.soldiers) if (s.alive && Math.abs(s.pos.y - w.y) < .5 && Math.hypot(s.pos.x - w.x, s.pos.z - w.z) < w.r) this.damage(s, w.dps * .5, null); }
  }
  animate(s, dt) {
    const m = s.m, root = m.root; root.position.copy(s.pos); // turning and tipping over are numbers for Troops.draw()
    if (!s.alive) { // stiff plastic: topple over, then melt
      const k = Math.min(1, s.deadT / .45), melt = Math.max(0, Math.min(1, (s.deadT - 2.4) / 2)); s.vel.y -= G * dt; s.pos.y = Math.max(this.field.height(s.pos.x, s.pos.z, s.pos.y + STEP), s.pos.y + s.vel.y * dt);
      m.tip = s.fallDir * k * k * Math.PI / 2; m.roll = s.fall * k * .4; m.lift = k * .2 * (1 - melt); m.wide = 1 + melt * .4; m.tall = Math.max(.03, 1 - melt); if (s.deadT > 4.6) m.root.visible = false; return;
    }
    m.tip = s.downT > 0 ? -Math.min(1, s.downT * 3) * Math.PI / 2 : 0; m.roll = m.lift = 0; m.wide = m.tall = 1;
  }
  updatePoints(dt) {
    const own = this.sides.map(() => 0);
    for (const p of this.points) {
      p.count.fill(0); for (const s of this.around(p.x, p.z, p.r)) if (s.alive && !s.vehicle && Math.hypot(s.pos.x - p.x, s.pos.z - p.z) < p.r && Math.abs(s.pos.y - p.y) < 3) p.count[s.team]++;
      if (this.fleet) for (const v of this.fleet.list) if (v.crew && !v.plane && Math.hypot(v.pos.x - p.x, v.pos.z - p.z) < p.r + 1 && Math.abs(v.pos.y - p.y) < 3) p.count[v.team]++; // a crew counts as one soldier
      let lead = 0, all = 0; for (const t of this.sides) { all += p.count[t]; if (p.count[t] > p.count[lead]) lead = t; }
      // The largest group works the flag with what it has over all others together; otherwise it is contested and stays as it is.
      const d = Math.min(3, 2 * p.count[lead] - all), k = d * .055 * 1.5 * dt;
      if (d > 0) { if (p.side === lead) p.cap = Math.min(1, p.cap + k); else if ((p.cap -= k * (p.owner >= 0 ? 1.6 : 1)) < 0) { p.side = lead; p.cap = Math.min(1, -p.cap); } }
      else if (p.owner >= 0 && !all) p.cap = Math.min(1, p.cap + .08 * dt);
      let o = p.owner; if (p.cap >= 1) o = p.side; else if (o >= 0 && (p.side !== o || p.cap <= 0)) o = -1;
      if (o !== p.owner) { const prev = p.owner; p.owner = o; this.paintFlag(p); this.hooks.point?.(p, prev); if (o >= 0) for (const s of this.soldiers) if (s.goal === p) s.goalT = Math.min(s.goalT, rand(1, 6)); }
      if (p.owner >= 0) own[p.owner]++;
      this.wave(p);
    }
    this.own = own; if (this.over) return;
    // Every side with fewer flags than the one with the most loses reinforcements, the faster the more it lacks.
    const most = Math.max(...own), drain = this.level.drain ?? 4.5;
    for (const t of this.sides) if (this.live[t] && own[t] < most) { this.bleed[t] += (most - own[t]) * dt / drain; if (this.bleed[t] >= 1) { this.bleed[t]--; this.tickets[t] = Math.max(0, this.tickets[t] - 1); } }
    const out = this.sides.filter(t => this.live[t] && this.tickets[t] <= 0); if (!out.length) return;
    for (const t of out) { this.live[t] = false; this.outAt[t] = this.time; }
    const left = this.sides.filter(t => this.live[t]);
    if (left.length < 2 || this.player.isPlayer && !this.live[this.me]) { this.over = true; this.winner = left.sort((a, b) => this.tickets[b] - this.tickets[a] || own[b] - own[a])[0] ?? -1; this.hooks.over?.(this.winner === this.me); return; }
    for (const t of out) this.retire(t);
  }
  /** A flag's cloth in the wind. */
  wave(p) {
    if (this.world.plan && !this.world.plan.shows(p.x, p.z)) return;
    const pos = p.cloth.geometry.attributes.position; for (let i = 0; i < pos.count; i++) { const x = pos.getX(i) + 1.2; pos.setZ(i, Math.sin(x * 2.6 - this.time * 5) * .13 * x); } pos.needsUpdate = true; p.cloth.geometry.computeVertexNormals();
  }
  /** A side without reinforcements is out: its soldiers melt where they stand and its flags fall. */
  retire(t) {
    for (const s of this.soldiers) if (s.team === t && s.alive) { s.alive = false; s.deadT = 0; s.downT = 0; s.fall = rand(-1, 1); s.fallDir = pick([-1, 1]); this.fx.emit(s.pos.x, s.pos.y + 1, s.pos.z, 8, TEAMS[t].flag, 5, .1, .9); }
    for (const p of this.points) { if (p.owner === t) { p.owner = -1; this.paintFlag(p); } if (p.side === t) { p.side = -1; p.cap = 0; } }
    this.fleet?.retire(t); this.hooks.out?.(t);
  }
}
