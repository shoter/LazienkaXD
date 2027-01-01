// The hosted version of the game: one HTTPS port for the page, another one for the players' sockets, both with the same self-signed certificate. Every room runs in a thread of its own (room.js) and only while somebody is in it.
import { createServer } from 'node:https';
import { timingSafeEqual, createHash, randomInt } from 'node:crypto';
import { Worker } from 'node:worker_threads';
import path from 'node:path';
import { WebSocketServer } from 'ws';
import { config } from './config.js';
import { certificate } from './certificate.js';
import { loadFiles } from './files.js';
import { cleanName, cleanChat } from './names.js';
import { BOTS, TICKETS } from '../js/levels/index.js';
import { MAX_TEXT, MAX_BYTES, ROLES as roles, KINDS as kinds } from '../js/net/protocol.js';

const ROOT = path.resolve(import.meta.dirname, '..'), log = text => console.log(`${new Date().toISOString()} ${text}`), CERTS = path.join(path.resolve(config.data), 'https');
const ROLES = new Set(roles), KINDS = new Set(kinds);
const HELLO = 10000, STUCK = 15000, FULL = 256 * 1024, CLOSE_ROOM = 60000; // ms to say who you are; ms a line may be jammed; bytes waiting until it counts as jammed; ms until an empty room is given up
const site = loadFiles(ROOT, { chat: config.chat, password: !!config.password, admin: !!config.admin, port: config.gameAt }), hash = s => createHash('sha256').update(s).digest(), secret = hash(config.password), master = hash(config.admin);

// ---------------------------------------------------------------- limits
/** So many per second, and a few more at once. */
class Bucket { constructor(rate, most) { this.rate = rate; this.most = this.left = most; this.t = Date.now(); } take(n = 1) { const t = Date.now(); this.left = Math.min(this.most, this.left + (t - this.t) / 1000 * this.rate); this.t = t; if (this.left < n) return false; this.left -= n; return true; } get idle() { return Date.now() - this.t > 600000; } }
/** Everyone behind one address counts together; of IPv6, one line has a whole /64. */
const addressOf = s => { const a = (s.remoteAddress ?? '').replace(/^::ffff:/, ''); return a.includes(':') ? a.split(':').slice(0, 4).join(':') : a; };
const visitors = new Map(), visitor = a => { let v = visitors.get(a); if (!v) visitors.set(a, v = { lines: 0, players: 0, asks: new Bucket(100, 600), joins: new Bucket(.5, 20), guesses: new Bucket(1 / 60, 10) }); return v; };
setInterval(() => { for (const [a, v] of visitors) if (!v.lines && !v.players && v.asks.idle && v.joins.idle && v.guesses.idle) visitors.delete(a); }, 60000).unref();

// ---------------------------------------------------------------- rooms
/** Bots and tickets of a room; an admin may change them. An army keeps places free for players even where it has few bots. */
const setUp = (room, bots, tickets) => { const places = Math.max(bots, bots < room.size ? Math.ceil(config.roomPlayers / room.teams) : 0); return Object.assign(room, { bots, tickets, places, max: Math.min(config.roomPlayers, room.teams * places) }); };
const rooms = config.rooms.map(r => ({ ...setUp({ ...r }, r.size, config.tickets || r.tickets), worker: null, state: 'off', people: new Map(), stat: null, seen: 0, emptyT: 0, crashes: [] }));
function open(room) {
  if (room.worker) return; const w = room.worker = new Worker(new URL('./room.js', import.meta.url), { workerData: { id: room.id, level: room.level, tickets: room.tickets, bots: room.bots, places: room.places }, resourceLimits: { maxOldGenerationSizeMb: 512 } }); room.state = 'starting'; room.seen = Date.now(); log(`room ${room.id}: opening`);
  w.on('message', m => {
    if (room.worker !== w) return; const c = m.id === undefined || m.id === null ? null : room.people.get(m.id); room.seen = Date.now();
    if (m.t === 'bytes') c?.bytes(m.b); else if (m.t === 'text') { if (m.id === null) for (const p of room.people.values()) p.text(m.text); else c?.text(m.text); }
    else if (m.t === 'ready') { room.state = 'on'; room.points = m.points; room.yards = m.yards; for (const p of room.people.values()) p.enter(); }
    else if (m.t === 'stat') room.stat = m; else if (m.t === 'kick') c?.bye(m.why); else if (m.t === 'bad') c?.strike(); else if (m.t === 'token') { if (c) c.token = m.token; } else if (m.t === 'log') log(m.text);
  });
  w.on('error', e => log(`room ${room.id}: ${e.stack ?? e}`));
  w.on('exit', code => { if (room.worker !== w) return; room.worker = null; room.state = 'off'; room.stat = null; log(`room ${room.id}: closed (${code})`); for (const p of [...room.people.values()]) p.bye('room'); });
}
/** A new game: the room starts over with these numbers, and its players come along; with `all` those of the other rooms too, as many as fit. */
function renew(room, bots, tickets, all) {
  setUp(room, bots, tickets); const go = [...room.people.values(), ...all ? rooms.filter(r => r !== room).flatMap(r => [...r.people.values()]) : []].slice(0, room.max), m = JSON.stringify({ t: 'move', room: room.id, level: room.level });
  for (const l of go) { l.text(m); l.bye('move'); } for (const l of [...room.people.values()]) l.bye('full'); const w = room.worker; room.worker = null; room.stat = null; room.state = 'off'; room.emptyT = 0; w?.terminate(); log(`room ${room.id}: the admin starts a new game, ${bots} bots and ${tickets} tickets an army, ${go.length} players come along`); if (go.length) open(room); // else the first player opens it
}
function close(room) { const w = room.worker; room.worker = null; room.state = 'off'; room.stat = null; w?.terminate(); log(`room ${room.id}: closed, nobody there`); }
setInterval(() => { const now = Date.now(); for (const r of rooms) { if (!r.worker) continue; if (r.people.size) { r.emptyT = 0; if (now - r.seen > 30000) { log(`room ${r.id}: no sign of life, starting over`); const w = r.worker; r.seen = now; w.terminate(); } } else if (now - (r.emptyT ||= now) > CLOSE_ROOM) { r.emptyT = 0; close(r); } } }, 5000).unref();
setInterval(() => { for (const r of rooms) if (r.people.size && r.stat) log(`room ${r.id}: ${r.people.size} playing, step ${r.stat.avg} ms on average, ${r.stat.max} ms at most, ${r.stat.skipped} steps late`); }, 600000).unref();
const list = () => JSON.stringify({ rooms: rooms.map(r => ({ id: r.id, level: r.level, name: r.name, max: r.max, players: r.people.size, bots: r.bots, places: r.places, tickets: r.tickets, teams: r.stat?.teams ?? Array(r.teams).fill(0), state: r.state, time: r.people.size ? r.stat?.time ?? 0 : 0 })), version: site.version });

// ---------------------------------------------------------------- the page
const BASE = { 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer', 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Resource-Policy': 'same-origin', 'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()' }; // no Strict-Transport-Security: with a self-signed certificate it would lock visitors out
/** Whether our own page asks. */
const fromUs = (req, host) => req.headers.origin?.toLowerCase() === `https://${host}`.toLowerCase().replace(/:443$/, '');
/** The same for the game's port, where the page is a stranger: same machine, and the port of the page. */
const fromPage = req => { const host = hostOf(req).replace(/:\d+$/, '').toLowerCase(); return !!host && req.headers.origin?.toLowerCase() === `https://${host}${config.pageAt === 443 ? '' : `:${config.pageAt}`}`; };
const hostOf = req => /^[a-z0-9.-]{1,253}(:\d{1,5})?$|^\[[0-9a-f:]{2,45}\](:\d{1,5})?$/i.test(req.headers.host ?? '') ? req.headers.host : '';
function answer(req, res) {
  const say = (code, body = '', head = {}) => { res.writeHead(code, { ...BASE, 'Content-Type': 'text/plain; charset=utf-8', 'Content-Length': Buffer.byteLength(body), 'Cache-Control': 'no-store', ...head }); res.end(req.method === 'HEAD' ? undefined : body); };
  const who = visitor(addressOf(req.socket)); if (!who.asks.take()) { req.resume(); return say(429, 'Too many requests', { 'Retry-After': '5' }); } if (config.admin && req.method === 'POST' && req.url === '/admin') return order(req, who, say); req.resume(); if (req.method !== 'GET' && req.method !== 'HEAD') return say(405, 'Method not allowed', { Allow: 'GET, HEAD' });
  const where = (req.url ?? '').split('?', 1)[0]; if (where === '/health') { const ill = rooms.some(r => r.people.size && Date.now() - r.seen > 15000); return say(ill ? 503 : 200, ill ? 'a room does not answer' : 'ok'); }
  if (where === '/rooms.json') return say(200, list(), { 'Content-Type': 'application/json; charset=utf-8' }); const f = site.files.get(where); if (!f) return say(404, 'Not found');
  const head = { ...BASE, ETag: f.etag, 'Cache-Control': 'no-cache', Vary: 'Accept-Encoding' }; if (f.type.startsWith('text/html')) head['Content-Security-Policy'] = site.policy(hostOf(req).replace(/:\d+$/, ''), config.gameAt); if (req.headers['if-none-match'] === f.etag) { res.writeHead(304, head); return res.end(); }
  const can = req.headers['accept-encoding'] ?? '', how = /\bbr\b/.test(can) ? 'br' : /\bgzip\b/.test(can) ? 'gzip' : null, body = f[how ?? 'plain']; if (how) head['Content-Encoding'] = how; res.writeHead(200, { ...head, 'Content-Type': f.type, 'Content-Length': body.length }); res.end(req.method === 'HEAD' ? undefined : body);
}

/** What an admin asks for: { password } to log in, and with { room, bots, tickets, all } a new game. */
function order(req, who, say) {
  const host = hostOf(req); if (!host || !fromUs(req, host)) { req.resume(); return say(403, 'Forbidden'); } let text = '', gone = false; req.setEncoding('utf8'); req.on('error', () => {});
  req.on('data', d => { if (gone) return; text += d; if (text.length > MAX_TEXT) { gone = true; say(413, 'Too long', { Connection: 'close' }); } });
  req.on('end', () => {
    if (gone) return; let m; try { m = JSON.parse(text); } catch { return say(400, 'Not understood'); } if (!m || typeof m !== 'object') return say(400, 'Not understood');
    if (!who.guesses.take()) return say(429, 'Too many tries', { 'Retry-After': '60' }); if (typeof m.password !== 'string' || !timingSafeEqual(hash(m.password), master)) return setTimeout(() => say(403, 'Wrong password'), randomInt(300, 700)); who.guesses.left++;
    if (m.room === undefined) return say(200, 'ok'); const room = rooms.find(r => r.id === m.room), fits = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi; if (!room || !fits(m.bots, 0, BOTS.max) || !fits(m.tickets, TICKETS.min, TICKETS.max)) return say(400, 'Not possible');
    renew(room, m.bots, m.tickets, m.all === true); say(200, 'ok');
  });
}

/** All that the game's port says to a plain request. Somebody who opens it in the browser has accepted its certificate by then. */
function welcome(req, res) {
  req.resume(); const ok = visitor(addressOf(req.socket)).asks.take(), known = ok && (req.method === 'GET' || req.method === 'HEAD') && ['/', '/health'].includes(req.url), body = known ? req.url === '/' ? 'This browser now accepts the game server. Close this tab and go back to the game.' : 'ok' : ok ? 'Not found' : 'Too many requests';
  res.writeHead(known ? 200 : ok ? 404 : 429, { ...BASE, 'Cross-Origin-Resource-Policy': 'same-site', 'Content-Type': 'text/plain; charset=utf-8', 'Content-Length': Buffer.byteLength(body), 'Cache-Control': 'no-store' }); res.end(req.method === 'HEAD' ? undefined : body);
}

// ---------------------------------------------------------------- players
let lastId = 0; const lines = new Set();
const CODES = { version: 4001, password: 4003, full: 4004, name: 4005, away: 4006, rules: 4008, late: 4009, room: 4010, jammed: 4011, move: 4012, changed: 4013, restart: 1012 };
class Line {
  constructor(ws, who) { Object.assign(this, { id: ++lastId, ws, who, room: null, inside: false, left: false, jam: 0, strikes: 0, ping: 0, moves: new Bucket(75, 150), words: new Bucket(6, 16), load: new Bucket(32768, 65536), talk: new Bucket(.5, 3) }); who.players++; lines.add(this); this.helloT = setTimeout(() => this.bye('late'), HELLO); ws.on('message', (d, binary) => this.hear(d, binary)); ws.on('close', code => this.gone(code)); ws.on('error', () => {}); ws.on('pong', () => { if (this.pingT) { this.ping = Date.now() - this.pingT; this.pingT = 0; this.toRoom({ t: 'ping', ms: Math.min(9999, this.ping) }); } }); }
  toRoom(m, move) { if (this.inside) this.room.worker?.postMessage({ ...m, id: this.id }, move); }
  text(s) { if (this.ws.readyState === 1) this.ws.send(s); }
  bytes(b) { if (this.ws.readyState !== 1) return; this.ws.send(b); if (this.ws.bufferedAmount > FULL && !this.jam) { this.jam = Date.now(); this.toRoom({ t: 'slow', on: true }); this.wait(); } }
  /** A line that does not keep up gets nothing until it has caught up, and is cut when that takes too long. */
  wait() { setTimeout(() => { if (this.left) return; if (this.ws.bufferedAmount < FULL / 8) { this.jam = 0; this.toRoom({ t: 'slow', on: false }); } else if (Date.now() - this.jam > STUCK) this.ws.terminate(); else this.wait(); }, 200).unref(); }
  bye(why, lost = false) { if (this.left) return; this.text(JSON.stringify({ t: 'bye', why })); this.ws.close(CODES[why] ?? 1000, why); setTimeout(() => this.ws.terminate(), 2000).unref(); this.gone(lost ? 1006 : 4000); }
  /** Something no client of ours would send. */
  strike() { if (++this.strikes >= 3) this.bye('rules'); }
  gone(code) { if (this.left) return; this.left = true; clearTimeout(this.helloT); this.who.players--; lines.delete(this); const r = this.room; if (!r) return; if (this.inside) r.worker?.postMessage({ t: 'leave', id: this.id, lost: code !== 1000 && code !== 1001 && code !== 4000 }); r.people.delete(this.id); }
  hear(data, binary) {
    if (this.left) return; if (!this.load.take(data.length)) return this.bye('rules'); if (binary) { if (data.length > MAX_BYTES || !this.moves.take()) return this.strike(); if (!this.inside) return; const b = new Uint8Array(data).buffer; return this.toRoom({ t: 'moves', b }, [b]); }
    if (data.length > MAX_TEXT || !this.words.take()) return this.strike(); let m; try { m = JSON.parse(data.toString('utf8')); } catch { return this.strike(); } if (!m || typeof m !== 'object' || Array.isArray(m)) return this.strike();
    if (m.t === 'join') return this.join(m); if (!this.inside) return this.strike(); const whole = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
    if (m.t === 'deploy') { const ride = m.kind !== undefined; if (!ROLES.has(m.role) || ride && !KINDS.has(m.kind) || !whole(m.at, ride ? 0 : -1, (ride ? this.room.yards : this.room.points) - 1)) return this.strike(); return this.toRoom({ t: 'deploy', at: m.at, kind: ride ? m.kind : null, role: m.role }); }
    if (m.t === 'chat') { const s = cleanChat(m.text); if (!config.chat || !s) return; if (!this.talk.take()) return this.text('{"t":"say","text":"One moment before the next message"}'); return this.toRoom({ t: 'chat', text: s }); } this.strike();
  }
  join(m) {
    if (this.room) return this.strike(); if (m.version !== site.version) return this.bye('version'); if (config.password) { if (!this.who.guesses.take()) return this.bye('password'); if (typeof m.password !== 'string' || !timingSafeEqual(hash(m.password), secret)) return setTimeout(() => this.bye('password'), randomInt(300, 700)); this.who.guesses.left++; }
    const name = cleanName(m.name), room = rooms.find(r => r.id === m.room); if (!name) return this.bye('name'); if (!room || !Number.isInteger(m.team) || m.team < 0 || m.team >= room.teams) return this.strike(); if (typeof m.token === 'string') for (const l of room.people.values()) if (l.token === m.token) { l.bye('away', true); break; } // the same player over a new line, before the old one was found dead
    if (m.places !== undefined && m.places !== room.places) return this.bye('changed'); if (room.people.size >= room.max) return this.bye('full');
    clearTimeout(this.helloT); this.room = room; this.hello = { t: 'join', name, team: m.team, token: typeof m.token === 'string' && m.token.length < 64 ? m.token : null }; room.people.set(this.id, this); if (room.state === 'on') this.enter(); else { this.text('{"t":"opening"}'); open(room); }
  }
  enter() { if (this.inside || this.left) return; this.inside = true; this.toRoom({ ...this.hello, ping: this.ping }); }
}
setInterval(() => { for (const l of lines) { if (l.pingT && Date.now() - l.pingT > 20000) { l.ws.terminate(); continue; } if (!l.pingT) { l.pingT = Date.now(); l.ws.ping(); } } }, 3000).unref();

// ---------------------------------------------------------------- the ports
const held = certificate(CERTS, config.hosts, log), [server, arena] = [answer, welcome].map(fn => createServer({ key: held.key, cert: held.cert, minVersion: 'TLSv1.2', handshakeTimeout: 10000, headersTimeout: 10000, requestTimeout: 15000, keepAliveTimeout: 15000, maxHeaderSize: 8192, connectionsCheckingInterval: 5000 }, fn)), both = [server, arena]; // arena: where the sockets are
setInterval(() => { try { const c = certificate(CERTS, config.hosts, log); if (c.fresh) for (const s of both) s.setSecureContext({ key: c.key, cert: c.cert, minVersion: 'TLSv1.2' }); } catch (e) { log(`certificate: ${e.message}`); } }, 12 * 36e5).unref();
for (const port of both) {
port.maxConnections = config.connections * 4; port.maxRequestsPerSocket = 1000;
port.on('connection', s => { const v = visitor(addressOf(s)); if (v.lines >= Math.max(24, config.perAddress * 3)) return s.destroy(); v.lines++; s.once('close', () => v.lines--); });
port.on('tlsClientError', () => {}); port.on('clientError', (e, s) => { if (s.writable) s.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n'); else s.destroy(); });
}
const sockets = new WebSocketServer({ noServer: true, maxPayload: Math.max(MAX_TEXT, MAX_BYTES) * 2, perMessageDeflate: false, clientTracking: false });
arena.on('upgrade', (req, socket, head) => {
  const no = text => { socket.end(`HTTP/1.1 ${text}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`); }, v = visitor(addressOf(socket)); socket.on('error', () => {});
  if ((req.url ?? '').split('?', 1)[0] !== '/play') return no('404 Not Found'); if (!fromPage(req)) return no('403 Forbidden'); // only our own page may open a line
  if (lines.size >= config.connections || v.players >= config.perAddress || !v.joins.take()) return no('429 Too Many Requests'); socket.setNoDelay(true); sockets.handleUpgrade(req, socket, head, ws => new Line(ws, v));
});
arena.listen(config.gamePort, () => server.listen(config.port, () => log(`LazienkaXD ${site.version} listens on port ${config.port} for the page and ${config.gamePort} for the game, HTTPS only; browsers use ${config.pageAt} and ${config.gameAt}. Rooms: ${rooms.map(r => r.id).join(', ')}.${config.password ? ' A password is needed to join.' : ''}`)));
let ending = false; function end() { if (ending) return; ending = true; log('closing'); for (const l of [...lines]) l.bye('restart'); for (const s of both) s.close(); setTimeout(() => process.exit(0), 700); } process.on('SIGTERM', end); process.on('SIGINT', end);
