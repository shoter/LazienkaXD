// The line to the server, and what the page shows about other players: the lobby on the start card, names over heads, the list of players, chat.
// main.js loads this only where the server marked the page; the version on GitHub Pages never asks for it.
import { Mirror, Hands } from './mirror.js';
import { S } from '../kit.js';
import { TEAMS } from '../teams.js';
import { LEVELS } from '../levels/index.js';
import { writeMoves, Writer, EVERY, TICK, NAME, CHAT, MAX_MOVES } from './protocol.js';

export { Mirror, Hands };
const $ = id => document.getElementById(id), el = (tag, cls = '', ...kids) => { const e = document.createElement(tag); e.className = cls; e.append(...kids); return e; }, about = JSON.parse($('online').content), ARENA = `${location.hostname}:${about.port}`; // the game has a port of its own
const keep = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { return null; } return null; }, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const GAP = EVERY * 1000 / TICK, FLUSH = 30, AGAIN = [500, 1500, 3000, 5000, 8000, 12000]; // ms: between two snapshots; between two messages with moves; before each try to come back

// ---------------------------------------------------------------- the line
const WHY = { version: 'The server has a newer version of the game. Reload the page.', password: 'That password is not right.', full: 'This room is full. Try another level, or wait a moment.', name: 'Pick a name of 2 to 16 letters or digits.', away: 'You were away for four minutes, so the computer took over your soldier.', rules: 'The server closed the connection because it got too many or broken messages.', late: 'The server did not get an answer in time.', changed: 'The game on the server has just changed. Press the button again.', room: 'Something went wrong in this room. It starts over; join again.', restart: 'The server is restarting. Try again in a minute.', lost: 'The connection to the server was lost.', none: 'The server does not answer. It may be busy; try again in a minute.' };
class Link {
  constructor(game, hello) { Object.assign(this, { game, hello, ws: null, open: false, seq: 1, acts: [], out: [], outT: 0, w: new Writer(1200), base: null, late: [], jitter: 0, shift: null, shown: 0, tries: 0, over: false, closed: false, token: null, ping: 0 }); }
  connect() {
    return new Promise((done, fail) => {
      const ws = this.ws = new WebSocket(`wss://${ARENA}/play`); let settled = false; ws.binaryType = 'arraybuffer'; this.why = null; const end = why => { if (!settled) { settled = true; fail(why); } };
      ws.onopen = () => ws.send(JSON.stringify({ t: 'join', version: about.version, ...this.hello, team: this.game.link === this ? this.game.me : this.hello.team, places: this.game.size, token: this.token }));
      ws.onmessage = e => {
        if (this.ws !== ws) return; if (typeof e.data !== 'string') { if (this.inside) { this.game.read(e.data); if (!settled) { settled = true; done(this.welcome); } } return; }
        const m = JSON.parse(e.data); if (m.t === 'bye') { this.why = m.why; return end(m.why); } if (m.t === 'opening') return lobby.busy('Opening the room…'); this.tell(m);
      };
      ws.onclose = () => { if (this.ws !== ws) return; this.open = false; end(this.why ?? 'none'); if (this.inside && settled && !this.closed) this.lost(); }; ws.onerror = () => {};
    });
  }
  tell(m) {
    const g = this.game;
    if (m.t === 'move') { // an admin has started another game: go there
      const { ready } = this; this.moved = true; if (link === this) link = null; this.close(); g.end(); players = []; lobby.prefer = m.room; ready?.(); setTimeout(() => { if (LEVELS.some(l => l.id === m.level)) { g.hooks.moved?.(m.level); notice('The admin started a new game'); setTimeout(notice, 3500, ''); } }); return;
    }
    if (m.t === 'welcome') { this.welcome = m; this.token = m.token; this.open = this.inside = true; this.seq = 1; this.acts = []; this.out = []; this.base = null; this.late = []; this.shift = null; g.begin(this, m); this.over = m.over; if (m.over) waitFor(m.wait); return; } if (!this.inside) return;
    if (m.t === 'say') say(m.text, m.cls); else if (m.t === 'chat') chat.show(m); else if (m.t === 'players') { players = m.list; g.names(m.list.map(p => [p[0], p[1]])); scores.draw(); }
    else if (m.t === 'no') g.hooks.refused?.(m.text); else if (m.t === 'over') this.finish(m); else if (m.t === 'match') { this.over = false; this.out = []; this.acts = []; g.again(); $('again').disabled = false; clearInterval(restT); if (!$('over').hidden) g.hooks.again?.(); this.ready?.(); }
    else if (m.t === 'seat') { const from = TEAMS[m.from].name; g.take(m.id, m.team); this.out = []; this.acts = []; g.hooks.drafted?.(`${from} is out of the war`, `You go on with the ${TEAMS[m.team].name} army.`); }
  }
  finish(m) {
    const g = this.game; this.over = true; for (const s of g.soldiers) s.kills = s.deaths = 0; for (const [id, k, d] of m.rows) { const s = g.men.get(id); if (s) { s.kills = k; s.deaths = d; } } m.outAt.forEach((t, i) => { g.outAt[i] = t ?? Infinity; g.live[i] = t === null; }); g.tickets = m.tickets; g.over = true; g.winner = m.winner; g.hooks.over?.(m.winner === g.me); waitFor(m.rest);
  }
  /** Come back to the same place; the server keeps it for a while. */
  async lost() {
    const g = this.game; notice('Connection lost. Coming back…'); while (this.tries < AGAIN.length && !this.closed) { await new Promise(r => setTimeout(r, AGAIN[this.tries++])); if (this.closed) return; try { await this.connect(); this.tries = 0; notice(''); if (!this.over) g.hooks.drafted?.('You are back', 'The connection was gone for a moment.'); return; } catch (why) { if (['version', 'password', 'name', 'changed'].includes(why)) { this.why = why; break; } this.why = why === 'none' ? 'lost' : why; } }
    if (!this.closed) { notice(''); lobby.error(WHY[this.why ?? 'lost']); g.hooks.dropped?.(); }
  }
  close() { this.closed = true; this.open = this.inside = false; notice(''); clearInterval(restT); $('again').disabled = false; this.ws?.close(1000); }
  say(m) { if (this.open && this.ws.readyState === 1) this.ws.send(JSON.stringify(m)); }
  deploy(p, ride) { const { game } = this, role = game.role; this.say(ride ? { t: 'deploy', at: ride.yard.n, kind: ride.kind, role } : { t: 'deploy', at: p ? game.points.indexOf(p) : -1, role }); }

  // Moves go out a few at a time.
  nextSeq() { return this.seq = this.seq + 1 >>> 0; } act(n) { if (this.acts.length < 4) this.acts.push(n); } takeAct() { return this.acts.shift() ?? 0; }
  send(m) { this.out.push(m); const t = performance.now(); if (t - this.outT < FLUSH && this.out.length < MAX_MOVES) return; this.outT = t; const list = this.out; this.out = []; if (this.open && this.ws.readyState === 1 && this.ws.bufferedAmount < 65536) this.ws.send(writeMoves(this.w, list[0].seq, Math.max(0, Math.round(this.shown)), list.map(q => q.wire))); }

  // ---------------------------------------------------------------- whose time it is
  /** A snapshot of server time t has arrived. The fastest of the last ones tells how the clocks differ, the others how unsteady the line is. */
  heard(t) { const now = performance.now(), d = t - now; this.late.push(d); if (this.late.length > 60) this.late.shift(); this.base = Math.max(...this.late); const spread = this.late.map(x => this.base - x).sort((a, b) => a - b); this.jitter = spread[Math.floor(spread.length * .95)]; }
  get delay() { return clamp(GAP * 1.35 + this.jitter, 80, 400); }
  /** The moment to show now: far enough back that the next snapshot is nearly always there. Runs a little faster or slower to get where it should be. */
  view(dt) { if (this.base === null) return this.shown; const want = this.base - this.delay; if (this.shift === null || Math.abs(want - this.shift) > 600) this.shift = want; else this.shift += clamp(want - this.shift, -dt * 60, dt * 60); return this.shown = Math.max(this.shown - 1000 > performance.now() + this.shift ? 0 : this.shown, performance.now() + this.shift); }
}

let link = null, players = [], restT = 0;
function say(text, cls = '') { const e = el('div', cls); e.textContent = text; $('log').prepend(e); while ($('log').children.length > 3) $('log').lastChild.remove(); setTimeout(() => e.remove(), 4200); }
function waitFor(s) { clearInterval(restT); const b = $('again'), until = performance.now() + s * 1000, tick = () => { const n = Math.max(1, Math.ceil((until - performance.now()) / 1000)); b.disabled = true; b.textContent = `Next battle in ${n}`; lobby.waiting(n); }; tick(); restT = setInterval(tick, 250); }

// ---------------------------------------------------------------- what main.js calls
/** The player presses the button on the start card, or wants to go on after a battle. Answers true once there is a battle to deploy into. */
export async function enlist(game, level, team) {
  $('again').textContent = 'Fight again'; if (!lobby.online) { game.reset(true, team); return true; }
  if (link?.inside && link.game === game) { const l = link; if (l.over) await new Promise(r => { l.ready = r; }); return !l.moved && game.link === l; }
  const name = lobby.name(); if (!name) { lobby.error(WHY.name); return false; } const room = lobby.room(level); if (!room) { lobby.error(WHY.full); return false; }
  const button = $('play'), text = button.textContent; $('menu').inert = true; button.disabled = true; lobby.error(''); lobby.busy('Joining…'); const l = link = new Link(game, { name, room: room.id, team, password: lobby.password() });
  try { await l.connect(); if (l.over) await new Promise(r => { l.ready = r; }); if (l.moved) return false; document.body.classList.add('linked'); return true; }
  catch (why) { if (l.moved) return false; link = null; l.close(); game.end(); if (typeof why !== 'string') console.error(why); game.reset(false); lobby.error(WHY[why] ?? WHY.none); return false; }
  finally { $('menu').inert = false; button.disabled = false; button.textContent = text; }
}
export function leave() { const l = link; link = null; players = []; document.body.classList.remove('linked'); $('again').textContent = 'Fight again'; chat.close(); scores.show(false); if (l) { l.close(); l.game.end(); } lobby.refresh(); }

/** main.js tells what the lobby may ask of it: { changed(), start(), level() }. */
let host = null; export function attend(h) { host = h; }
/** Ask the server for its rooms before joining one. */
export const fresh = () => lobby.online ? lobby.refresh() : null;
/** Bots, places and tickets of the game on the server, or null when the player plays alone. */
export const numbers = level => lobby.online ? lobby.numbers(level) : null, admin = () => lobby.admin;

// ---------------------------------------------------------------- the lobby
const lobby = (() => {
  const mode = el('div', 'diff'), both = [['1', 'With others'], ['', 'Alone']].map(([v, t]) => { const b = el('button', '', t); b.type = 'button'; b.onclick = () => set(v); return { v, b }; }); mode.id = 'olmode'; mode.setAttribute('role', 'group'); mode.setAttribute('aria-label', 'How to play'); mode.append(...both.map(o => o.b));
  const name = el('input'); name.type = 'text'; name.maxLength = NAME.max; name.autocomplete = 'nickname'; name.spellcheck = false; name.value = keep('lxd-name') ?? ''; const pass = el('input'); pass.type = 'password'; pass.maxLength = 100; pass.autocomplete = 'off';
  const who = el('div', '', el('label', '', 'Your name', name), ...about.password ? [el('label', '', 'Password', pass)] : []); who.id = 'olwho'; const wrong = el('p'); wrong.id = 'olwrong'; wrong.setAttribute('role', 'alert'); wrong.hidden = true;
  $('levels').before(mode, who); $('play').after(wrong); let online = keep('lxd-online') !== '', rooms = [], counts = {}; const KEY = 'lxd-online';
  function set(v) { online = !!v; keep(KEY, v); document.body.classList.toggle('online', online); for (const o of both) o.b.setAttribute('aria-pressed', o.v === v); error(''); draw(); host?.changed(); if (online) refresh(); }
  function error(text) { wrong.textContent = text; wrong.hidden = !text; }
  /** Browsers ask about the certificate of a page, but never about that of a socket. Where accepting the page's was not enough for the game's port, it has to be opened once. */
  const door = el('p', '', 'One more step: your browser does not accept the game server yet. ', Object.assign(el('a', '', `Open ${ARENA}`), { href: `https://${ARENA}/`, target: '_blank', rel: 'noopener' }), ', accept the certificate there too, then come back.'); door.id = 'oldoor'; door.hidden = true; wrong.after(door); let heard = false;
  async function knock() { if (heard) return; try { await fetch(`https://${ARENA}/health`, { mode: 'no-cors', cache: 'no-store' }); heard = true; } catch { /* not accepted, or not reachable */ } door.hidden = heard; }
  function draw() { for (const l of LEVELS) { const mine = rooms.filter(r => r.level === l.id), n = mine.reduce((a, r) => a + r.players, 0), card = $('levels').querySelector(`[value="${l.id}"]`)?.parentElement; if (!card) continue; const c = counts[l.id] ??= card.appendChild(el('small', 'olcount')); c.hidden = !online || !mine.length; c.textContent = n ? `${n} of ${mine.reduce((a, r) => a + r.max, 0)} playing` : 'Nobody here yet'; c.classList.toggle('some', n > 0); } }
  async function refresh() { if (!online || link || document.hidden) return; try { const r = await fetch('rooms.json', { cache: 'no-store' }), m = await r.json(); const was = JSON.stringify(rooms.map(setup)); rooms = m.rooms; if (was !== JSON.stringify(rooms.map(setup))) host?.changed(); if (m.version !== about.version) error(WHY.version); draw(); knock(); } catch { /* the next try is soon */ } }
  const setup = r => [r.id, r.bots, r.places, r.tickets], best = level => rooms.filter(r => r.level === level).sort((a, b) => (b.id === api.prefer) - (a.id === api.prefer) || (a.players >= a.max) - (b.players >= b.max) || b.players - a.players)[0];
  // The admin: logs in with a password and starts a new game with other numbers, or the same one again. The server checks the password every time.
  let secret = null; try { secret = sessionStorage.getItem('lxd-admin'); } catch { /* private mode */ }
  const plain = (text, fn) => { const b = el('button', '', text); b.type = 'button'; b.onclick = fn; return b; }, word = el('input'); word.type = 'password'; word.maxLength = 100; word.autocomplete = 'off'; const ask = el('form'), box = el('div'), all = el('input'); all.type = 'checkbox'; all.checked = true; box.id = 'oladmin';
  const out = el('div', 'olout', plain('Admin login', () => { entry.hidden = !entry.hidden; if (!entry.hidden) word.focus(); })), entry = el('div', 'olentry', el('label', '', 'Admin password ', word), plain('Log in', login)); entry.hidden = true; out.append(entry);
  const again = plain('Start new game', () => begin()), inn = el('div', 'olin', el('b', '', 'You are admin. Pick a level, set the numbers, then start.'), el('label', '', all, ' Bring players from other rooms too'), again, plain('Log out', () => { remember(null); })); again.className = 'olnew'; $('setup').after(box); if (about.admin) box.append(out, inn);
  word.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); login(); } };
  const restart = plain('Restart this game for everyone', () => begin(link)); restart.className = 'plain'; restart.id = 'olrestart'; $('resume').after(restart);
  function remember(s) { secret = s; try { if (s === null) sessionStorage.removeItem('lxd-admin'); else sessionStorage.setItem('lxd-admin', s); } catch { /* private mode */ } show(); host?.changed(); }
  function show() { out.hidden = secret !== null; inn.hidden = restart.hidden = secret === null; }
  async function tell(what) { let code = 0; try { code = (await fetch('admin', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(what) })).status; } catch { /* no answer */ } return code; }
  const fault = code => code === 403 ? 'That admin password is not right.' : code === 429 ? 'Too many tries. Wait a few minutes.' : code === 400 ? 'The server does not accept these numbers.' : WHY.none;
  async function login() { const s = word.value; if (!s) return; const code = await tell({ password: s }); if (code !== 200) { error(fault(code)); word.select(); return; } word.value = ''; entry.hidden = true; error(''); remember(s); }
  /** now: the line of a battle that should start again as it is; without it the card says what to play. */
  async function begin(now) {
    const level = host.level(), room = now ? rooms.find(r => r.id === now.hello.room) : best(level); if (!now && !($('bots').reportValidity() && $('tickets').reportValidity()) || !room) return; if (!now && !api.name()) return error(WHY.name);
    again.disabled = restart.disabled = true; const code = await tell({ password: secret, room: room.id, bots: now ? room.bots : +$('bots').value, tickets: now ? room.tickets : +$('tickets').value, all: !now && all.checked }); again.disabled = restart.disabled = false;
    if (code === 200) { error(''); if (!now) { api.prefer = room.id; host.start(); } return; } if (code === 403) remember(null); error(fault(code)); if (now) { notice(fault(code)); setTimeout(notice, 3500, ''); }
  }
  show();
  for (const [k, text] of [['Tab', 'List of players'], ...about.chat ? [['T', 'Write to everyone']] : []]) $('menu').querySelector('dl').append(el('div', 'olkey', el('dt', '', k), el('dd', '', text)));
  setInterval(refresh, 5000); name.onchange = () => keep('lxd-name', name.value.trim()); name.onkeydown = pass.onkeydown = e => e.stopPropagation(); queueMicrotask(() => set(online ? '1' : ''));
  const api = {
    prefer: null, get admin() { return secret !== null; }, numbers: level => { const r = best(level), { size = 12, tickets } = LEVELS.find(l => l.id === level); return r ? { bots: r.bots, places: r.places, tickets: r.tickets } : { bots: size, places: size, tickets }; },
    get online() { return online; }, error, refresh, password: () => pass.value, name: () => { const s = name.value.replace(/\s+/g, ' ').trim(); if ([...s].length < NAME.min) { name.focus(); return null; } keep('lxd-name', s); return s; }, busy: text => { $('play').textContent = text; }, waiting: n => { if (!$('menu').hidden) $('play').textContent = `The next battle starts in ${n}`; },
    /** The fullest room of a level that still has a place. */
    room: level => rooms.filter(r => r.level === level && r.players < r.max).sort((a, b) => (b.id === api.prefer) - (a.id === api.prefer) || b.players - a.players)[0] ?? (rooms.length ? null : { id: level }),
  }; return api;
})();

// ---------------------------------------------------------------- over the picture
const note = el('p'); note.id = 'olnote'; note.hidden = true; note.setAttribute('role', 'status'); document.body.append(note); function notice(text) { note.textContent = text; note.hidden = !text; }
let wide = innerWidth, high = innerHeight; addEventListener('resize', () => { wide = innerWidth; high = innerHeight; }); // asking each frame would make the browser lay the page out
const tags = el('div'); tags.id = 'oltags'; $('hud').append(tags); const pool = []; let at = null;
/** Names over the heads of players on the same side. */
export function draw(game, camera, state) {
  let n = 0; if (game.link && (state === 'play' || state === 'paused')) for (const [id, name, team] of players) {
    const s = game.men.get(id); if (!s || s.isPlayer || team !== game.me || !s.alive) continue; at ??= s.pos.clone(); at.set(s.pos.x, s.pos.y + (s.vehicle ? 4 : 2.75), s.pos.z); const far = at.distanceTo(camera.position); if (far > 7 * S) continue; at.project(camera); if (at.z > 1 || Math.abs(at.x) > 1 || Math.abs(at.y) > 1) continue;
    const t = pool[n] ??= tags.appendChild(el('span')); n++; if (t.textContent !== name) t.textContent = name; t.hidden = false; t.style.transform = `translate(${(at.x * .5 + .5) * wide}px,${(.5 - at.y * .5) * high}px) translate(-50%,-100%) scale(${clamp(1.1 - far / 220, .65, 1)})`;
  }
  for (; n < pool.length; n++) pool[n].hidden = true;
}
const scores = (() => {
  const box = el('section', 'card'), body = el('tbody'), head = el('tr'); box.id = 'olscores'; box.hidden = true; for (const t of ['Player', 'Kills', 'Deaths', 'Ping']) { const c = el('th'); c.textContent = t; head.append(c); } box.append(el('h2', '', 'Players'), el('table', '', el('thead', '', head), body)); document.body.append(box);
  const draw = () => { if (box.hidden) return; const me = link?.game.player.nid; body.replaceChildren(...[...players].sort((a, b) => a[2] - b[2] || b[3] - a[3]).map(p => { const r = el('tr', TEAMS[p[2]].key + (p[0] === me ? ' me' : '')), badge = el('span', 'emblem'), who = el('td', '', badge, ' ' + p[1]); badge.dataset.s = TEAMS[p[2]].shape; r.append(who, ...[p[3], p[4], `${p[5]} ms`].map(v => el('td', '', String(v)))); return r; })); };
  return { draw, show(on) { if (box.hidden !== on) return; box.hidden = !on; draw(); } };
})();
const chat = (() => {
  const list = el('div'), input = el('input'); list.id = 'olchat'; input.id = 'olsay'; input.type = 'text'; input.maxLength = CHAT; input.autocomplete = 'off'; input.hidden = true; input.setAttribute('aria-label', 'Message to everyone'); input.placeholder = 'Message to everyone, Enter sends'; document.body.append(list, input);
  const close = () => { input.hidden = true; input.value = ''; input.blur(); };
  input.addEventListener('keydown', e => { e.stopImmediatePropagation(); if (e.code === 'Enter' || e.code === 'NumpadEnter') { const t = input.value.trim(); if (t) link?.say({ t: 'chat', text: t }); close(); } else if (e.code === 'Escape') close(); }); input.addEventListener('blur', close);
  return { close, open() { if (!about.chat) return; input.hidden = false; input.focus(); }, show(m) { const r = el('div', '', el('b', TEAMS[m.team]?.key ?? '', m.name), ' ' + m.text); list.append(r); while (list.children.length > 5) list.firstChild.remove(); setTimeout(() => r.remove(), 12000); } };
})();
// Before main.js hears of a key.
addEventListener('keydown', e => {
  if (!link?.inside || e.target === $('olsay')) return; if (e.code === 'Tab' && !$('hud').hidden) { e.preventDefault(); e.stopImmediatePropagation(); scores.show(true); }
  else if (e.code === 'KeyT' && !e.repeat && document.body.classList.contains('playing')) { e.preventDefault(); e.stopImmediatePropagation(); dispatchEvent(new Event('blur')); chat.open(); }
}, true);
addEventListener('keyup', e => { if (e.code === 'Tab') scores.show(false); }, true); addEventListener('blur', () => scores.show(false)); addEventListener('pagehide', () => link?.ws?.close(1000));
