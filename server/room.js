// One room: a level with its battle, in a thread of its own. It talks to main.js only by messages and never sees a socket.
import { parentPort, workerData } from 'node:worker_threads';
import { randomBytes } from 'node:crypto';
import './headless.js';

const { id, level: levelId, tickets, bots, places } = workerData, say = (m, move) => parentPort.postMessage(m, move), log = text => say({ t: 'log', text });
const { buildStage, fetchLevel } = await import('../js/stage.js'), { Host, Client } = await import('./host.js'), { Wire } = await import('./wire.js'), { TICK, EVERY, readMoves } = await import('../js/net/protocol.js'), { ownName } = await import('./names.js');
const REST = 15, KEEP = 45, AWAY = 240, STEP = 1000 / TICK; // seconds: between two matches, that a lost player's place is remembered, until somebody who does nothing has to go; ms per step

const began = performance.now(), world = await buildStage({ ...await fetchLevel(levelId), teamSize: places, bots, tickets }, null), people = new Map(), kept = new Map();
const text = (c, m) => say({ t: 'text', id: c ? c.id : null, text: JSON.stringify(m) }), game = new Host(world, text), wire = new Wire(game);
game.drop = c => say({ t: 'kick', id: c.id, why: 'full' }); strip(world.scene); log(`${id}: ready after ${Math.round(performance.now() - began)} ms, ${game.soldiers.length} soldiers`);

/** Shapes and pictures served to work out what is solid; nobody draws them here. */
function strip(scene) {
  const flags = new Set(game.points.map(p => p.cloth)), bare = g => { for (const k of Object.keys(g.attributes)) g.deleteAttribute(k); g.index = null; };
  scene.traverse(o => { if (o.geometry && !flags.has(o)) bare(o.geometry); for (const m of [o.material ?? []].flat()) for (const k of ['map', 'alphaMap', 'normalMap', 'emissiveMap', 'roughnessMap']) if (m[k]) m[k] = null; });
}

// ---------------------------------------------------------------- the clock
let timer = null, next = 0, resting = false, stale = false, rosterKey = '', slowT = 0; const load = { n: 0, sum: 0, max: 0, skipped: 0, bytes: 0 };
function run() { if (timer || !people.size) return; if (stale) { game.reset(); resting = false; } stale = true; next = performance.now(); timer = setTimeout(beat, 0); }
function beat() {
  timer = null; if (!people.size) { resting = false; return; } let n = 0;
  while (performance.now() >= next && n < 4) { next += STEP; n++; const a = performance.now(); step(); const ms = performance.now() - a; load.n++; load.sum += ms; load.max = Math.max(load.max, ms); }
  const late = performance.now() - next; if (late > STEP * 4) { const k = Math.floor(late / STEP); next += k * STEP; load.skipped += k; } // the machine is too slow: the battle slows down with it
  timer = setTimeout(beat, Math.max(0, next - performance.now()));
}
function step() {
  game.advance(); if (game.over && !resting) finish(); if (resting && game.endT > REST) { resting = false; game.reset(); text(null, { t: 'match' }); }
  if (game.step % EVERY) return; wire.prepare(); for (const c of game.clients) { if (c.slow) continue; const b = wire.write(c); load.bytes += b.byteLength; say({ t: 'bytes', id: c.id, b }, [b]); } game.journal.clear();
  if (game.step % (TICK * 2) === 0) { for (const c of [...game.clients]) if (c.awayT > AWAY) say({ t: 'kick', id: c.id, why: 'away' }); roster(); stat(); for (const [k, v] of kept) if (v.until < Date.now()) kept.delete(k); }
}
function finish() {
  resting = true; const top = [...game.soldiers].filter(s => !s.extra && (s.who || !game.benched(s))).sort((a, b) => b.kills - a.kills || a.deaths - b.deaths), rows = top.filter((s, i) => i < 12 || s.who);
  text(null, { t: 'over', winner: game.winner, rest: REST, tickets: game.tickets, outAt: game.outAt.map(v => v === Infinity ? null : Math.round(v)), rows: rows.map(s => [s.nid, s.kills, s.deaths]) });
}
function roster(force) { const list = [...game.clients].map(c => [c.s.nid, c.name, c.s.team, c.s.kills, c.s.deaths, c.ping]), key = JSON.stringify(list); if (key === rosterKey && !force) return; rosterKey = key; text(null, { t: 'players', list }); }
function stat() {
  const teams = game.sides.map(t => [...game.clients].filter(c => c.s.team === t).length), m = process.memoryUsage(); say({ t: 'stat', teams, tickets: game.tickets, time: Math.round(game.time), over: game.over, avg: +(load.sum / Math.max(1, load.n)).toFixed(3), max: +load.max.toFixed(1), skipped: load.skipped, bytes: load.bytes, steps: load.n, heap: m.heapUsed, buffers: m.arrayBuffers }); Object.assign(load, { n: 0, sum: 0, max: 0, skipped: 0, bytes: 0 });
}

// ---------------------------------------------------------------- players come and go
function join({ id, name, team, token, ping }) {
  const old = token && kept.get(token); if (old) kept.delete(token); if (!game.sides.includes(team)) team = 0; if (old && game.live[old.team]) team = old.team; if (!people.size) run0(); else if (!game.live[team]) team = game.sides.find(t => game.live[t]) ?? team;
  const c = new Client(id, ownName(name, new Set([...people.values()].map(o => o.name.toLowerCase()))), null); c.ping = ping ?? 0; if (old) { c.kills = old.kills; c.deaths = old.deaths; }
  const order = [team, ...game.sides.filter(t => t !== team && game.live[t])]; if (!order.some(t => game.join(c, t))) { say({ t: 'kick', id, why: 'full' }); return; }
  people.set(id, c); wire.open(c); c.token = randomBytes(18).toString('base64url'); say({ t: 'token', id, token: c.token }); text(c, { t: 'welcome', id: c.s.nid, team: c.s.team, name: c.name, token: c.token, back: !!old, tickets, bots, over: game.over, wait: game.over ? Math.max(1, Math.ceil(REST - game.endT)) : 0 });
  text(null, { t: 'say', text: `${c.name} joined the ${NAMES[c.s.team]} army` }); roster(true); run(); stat();
}
/** The first one in finds a fresh battle. */
function run0() { if (stale) { game.reset(); stale = false; } resting = false; }
const NAMES = (await import('../js/teams.js')).TEAMS.map(t => t.name);
function leave({ id, lost }) { const c = people.get(id); if (!c) return; people.delete(id); const team = c.s?.team ?? 0; game.leave(c); if (lost) kept.set(c.token, { team, kills: c.kills, deaths: c.deaths, until: Date.now() + KEEP * 1000 }); if (people.size) { text(null, { t: 'say', text: `${c.name} left` }); roster(true); } else { clearTimeout(timer); timer = null; } stat(); }

parentPort.on('message', m => {
  if (m.t === 'join') return join(m); if (m.t === 'leave') return leave(m); const c = people.get(m.id); if (!c?.s) return;
  if (m.t === 'moves') { const r = readMoves(m.b); if (r) game.receive(c, r.moves, r.view); else say({ t: 'bad', id: m.id }); }
  else if (m.t === 'deploy') c.want = { at: m.at, kind: m.kind, role: m.role, t: 1 };
  else if (m.t === 'chat') text(null, { t: 'chat', name: c.name, team: c.s.team, text: m.text });
  else if (m.t === 'slow') c.slow = m.on; else if (m.t === 'ping') c.ping = m.ms;
});
say({ t: 'ready', teams: game.teams, size: game.size, points: game.points.length, yards: game.fleet?.yards.length ?? 0 });
