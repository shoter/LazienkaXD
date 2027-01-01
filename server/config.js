// Settings, all from environment variables (see .env.example). Anything that makes no sense stops the server at once, with a word about why.
import { LEVELS } from '../js/levels/index.js';
import { hostList } from './certificate.js';

const env = name => (process.env[name] ?? '').trim();
const number = (name, def, lo, hi) => { const s = env(name); if (!s) return def; const n = Number(s); if (!Number.isInteger(n) || n < lo || n > hi) throw new Error(`${name} must be a whole number from ${lo} to ${hi}`); return n; };
const yes = (name, def) => { const s = env(name).toLowerCase(); if (!s) return def; if (['1', 'true', 'yes', 'on'].includes(s)) return true; if (['0', 'false', 'no', 'off'].includes(s)) return false; throw new Error(`${name} must be on or off`); };

function rooms() {
  const seen = {}, out = []; for (const part of (env('LXD_ROOMS') || LEVELS.map(l => l.id).join()).split(',').map(s => s.trim()).filter(Boolean)) {
    const [id, n = '1'] = part.split(':'), level = LEVELS.find(l => l.id === id); if (!level || !/^[1-9]$/.test(n)) throw new Error(`LXD_ROOMS: "${part}" is not a level with a number of rooms from 1 to 9. Levels: ${LEVELS.map(l => l.id).join(', ')}`);
    for (let i = 0; i < n; i++) { const k = seen[id] = (seen[id] ?? 0) + 1; out.push({ id: id + (k > 1 ? k : ''), level: id, name: level.name + (k > 1 ? ` ${k}` : ''), teams: level.sides ?? 2, size: level.size ?? 12, tickets: level.tickets }); }
  }
  return out;
}
/** port and gamePort: what this program listens on, for the page and for the players' sockets. pageAt and gameAt: the same two as browsers reach them, which Docker may map to others. */
function read() { const port = number('LXD_LISTEN', 8443, 1, 65535), gamePort = number('LXD_LISTEN_GAME', 8444, 1, 65535), pageAt = number('LXD_PORT', port, 1, 65535), gameAt = number('LXD_GAME_PORT', gamePort, 1, 65535); if (port === gamePort || pageAt === gameAt) throw new Error('the page and the game need two different ports'); return {
  port, gamePort, pageAt, gameAt, data: env('LXD_DATA') || './data', hosts: hostList(env('LXD_HOST_NAMES')), password: env('LXD_PASSWORD'), admin: env('LXD_ADMIN_PASSWORD'), rooms: rooms(), roomPlayers: number('LXD_ROOM_PLAYERS', 16, 1, 32),
  connections: number('LXD_MAX_CONNECTIONS', 64, 1, 1000), perAddress: number('LXD_MAX_PER_ADDRESS', 16, 1, 1000), chat: yes('LXD_CHAT', true), tickets: number('LXD_TICKETS', 0, 0, 20000),
}; }
let found; try { found = read(); } catch (e) { console.error(`Settings: ${e.message}`); process.exit(1); }
export const config = found;
