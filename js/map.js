// The level seen from above: the ground plan as a picture, and the flags and soldiers drawn over it.
import { S } from './kit.js';
import { KIT } from './classes.js';
import { TEAMS, teamOf, shapePath } from './teams.js';

const FOLLOW = 5.6 * S, WHOLE = 6.5 * S; // a level longer than WHOLE gets a small map that shows FOLLOW units around the player

export class LevelMap {
  constructor({ field, plan, puddles }) {
    this.field = field; this.plan = plan; this.puddles = puddles; const { w, d } = field, c = this.image = document.createElement('canvas'); c.width = w; c.height = d;
    const g = c.getContext('2d'), im = g.createImageData(w, d), mask = field.mask, near = 5;
    for (let i = 0; i < w * d; i++) {
      const y = field.top(i, Infinity); let v = y < .3 ? 62 : 92 + Math.min(110, y * 5.2), a = 235;
      if (mask && !mask[i]) { // wall: only its edge towards a room is drawn
        const x = i % w, z = i / w | 0; let edge = false; for (let b = -near; b <= near && !edge; b += near) for (let q = -near; q <= near; q += near) { const X = x + q, Z = z + b; if (X >= 0 && Z >= 0 && X < w && Z < d && mask[Z * w + X]) { edge = true; break; } } v = 226; a = edge ? 255 : 0;
      }
      im.data.set([v * .94, v, v * .96, a], i * 4);
    }
    g.putImageData(im, 0, 0); this.width = field.x1 - field.x0; this.depth = field.z1 - field.z0; this.aspect = this.width / this.depth; this.follows = Math.max(this.width, this.depth) > WHOLE;
  }
  /** The part to show: everything, or for a big level the surroundings of a point. */
  view(w, h, at) {
    const f = this.field; if (!at || !this.follows) return { x: f.x0, z: f.z0, k: Math.min(w / this.width, h / this.depth) };
    const k = h / FOLLOW, a = w / k, b = FOLLOW, put = (c, lo, hi, l) => hi - lo < l ? (lo + hi - l) / 2 : Math.max(lo, Math.min(hi - l, c - l / 2)); return { x: put(at.x, f.x0, f.x1, a), z: put(at.z, f.z0, f.z1, b), k };
  }
  /** m: marker size. Flags outside the view sit on its edge. */
  draw(g, w, h, game, { at = null, yaw = 0, m = 1, flags = true, names = false, yards = true } = {}) {
    const f = this.field, v = this.view(w, h, at), { k } = v, X = x => (x - v.x) * k, Z = z => (z - v.z) * k, dot = (shape, x, z, r, c) => { g.fillStyle = c; shapePath(g, shape, X(x), Z(z), r * m); g.fill(); };
    g.clearRect(0, 0, w, h); if (this.plan) { g.fillStyle = 'rgba(32,39,15,.62)'; g.fillRect(0, 0, w, h); } g.imageSmoothingEnabled = true; g.drawImage(this.image, X(f.x0), Z(f.z0), this.image.width * f.cell * k, this.image.height * f.cell * k);
    g.fillStyle = 'rgba(120,195,225,.55)'; for (const q of this.puddles) { g.beginPath(); g.arc(X(q.x), Z(q.z), q.r * k, 0, 7); g.fill(); }
    if (game.rover) { const r = game.rover; g.fillStyle = r.on ? '#ff5a4a' : 'rgba(240,240,240,.6)'; g.beginPath(); g.arc(X(r.x), Z(r.z), r.r * k, 0, 7); g.fill(); }
    g.textAlign = 'center'; g.textBaseline = 'middle';
    if (names && this.plan) { g.fillStyle = 'rgba(255,255,255,.5)'; g.font = `700 ${12 * m}px "Trebuchet MS",sans-serif`; for (const r of this.plan.rooms) if (r.name) { const b = r.rects.reduce((a, q) => (q[2] - q[0]) * (q[3] - q[1]) > (a[2] - a[0]) * (a[3] - a[1]) ? q : a); const x = X((b[0] + b[2]) / 2 * S), ends = [Z(b[1] * S) + 12 * m, Z(b[3] * S) - 11 * m], busy = y => Math.min(...[game.home[game.me], ...game.points].map(p => Math.hypot(X(p.x) - x, (Z(p.z) - y) * 1.6))); g.fillText(r.name, x, busy(ends[0]) >= busy(ends[1]) ? ends[0] : ends[1]); } }
    for (const q of game.kits) if (q.team === game.me) { const x = X(q.pos.x), z = Z(q.pos.z), e = 3.4 * m; g.fillStyle = TEAMS[q.team].hud; g.globalAlpha = .35; g.beginPath(); g.arc(x, z, Math.max(5 * m, KIT.r * k), 0, 7); g.fill(); g.globalAlpha = 1; g.fillStyle = '#fff'; if (q.ammo) for (const o of [-1, 0, 1]) g.fillRect(x + o * e * .7 - e * .22, z - e * .8, e * .44, e * 1.6); else { g.fillRect(x - e, z - e / 3, e * 2, e / 1.5); g.fillRect(x - e / 3, z - e, e / 1.5, e * 2); } }
    const many = game.points.length > 16, F = game.fleet; if (flags && many) this.crowded(g, game, X, Z, w, h, m); else if (flags) { g.font = `bold ${15 * m}px sans-serif`; for (const p of game.points) { const t = teamOf(p.owner), x = Math.max(13 * m, Math.min(w - 13 * m, X(p.x))), y = Math.max(13 * m, Math.min(h - 13 * m, Z(p.z))); badge(g, t, x, y, 11 * m); g.fillText(p.id, x, y + m); } }
    if (F && yards) for (const y of F.yards) { if (many && y.point.yards === 1) continue; const t = teamOf(y.point.owner), x = X(y.x), z = Z(y.z), r = 7 * m; if (x < -r || z < -r || x > w + r || z > h + r) continue; g.fillStyle = '#1b2212'; g.fillRect(x - r - m, z - r - m, (r + m) * 2, (r + m) * 2); g.fillStyle = t.hud; glyph(g, y.type, x, z, r * .82); }
    if (F) for (const v of F.list) if (v.team === game.me || game.time - (v.spot || -9) < 2) { g.save(); g.translate(X(v.pos.x), Z(v.pos.z)); g.rotate(-v.yaw); g.fillStyle = TEAMS[v.team].dot; g.strokeStyle = v.driver ? '#fff' : '#1b2212'; g.lineWidth = 1.3 * m; g.beginPath(); const q = m * (v.plane ? v.kind === 'fighter' ? 6 : 8 : v.kind === 'jeep' ? 5 : 6.5); if (v.plane) for (const [i, [a, b]] of [[0, 1], [.2, .3], [1, .1], [1, -.2], [.2, -.2], [.4, -.9], [-.4, -.9], [-.2, -.2], [-1, -.2], [-1, .1], [-.2, .3]].entries()) i ? g.lineTo(a * q, b * q) : g.moveTo(a * q, b * q); else g.rect(-q * .55, -q, q * 1.1, q * 2); g.closePath(); g.fill(); g.stroke(); g.restore(); }
    for (const s of game.soldiers) if (s.alive && !s.isPlayer && !s.vehicle && (s.team === game.me || game.time - (s.spot || -9) < 2)) dot(TEAMS[s.team].shape, s.pos.x, s.pos.z, s.team === game.me ? 3.4 : 3.1, s.follow && game.squad ? '#fff' : TEAMS[s.team].dot);
    const pl = game.player; if (!pl.alive || !pl.isPlayer) return;
    g.save(); g.translate(X(pl.pos.x), Z(pl.pos.z)); g.scale(m, m); g.rotate(-yaw); g.fillStyle = '#fff'; g.strokeStyle = '#1b2212'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, -10); g.lineTo(6.5, 7); g.lineTo(0, 3); g.lineTo(-6.5, 7); g.closePath(); g.fill(); g.stroke(); g.restore();
  }
  /** Many flags: smaller badges that move apart where they would cover each other, with the sign of their building. Those outside the view are only dots on its edge. */
  crowded(g, game, X, Z, w, h, m) {
    const r = 9 * m, d = 20 * m, F = game.fleet, all = game.points.map(p => ({ p, x: X(p.x), y: Z(p.z) })), near = all.filter(q => q.x > -r && q.y > -r && q.x < w + r && q.y < h + r), keep = q => { q.x = Math.max(r * 1.2, Math.min(w - r * 1.2, q.x)); q.y = Math.max(r * 1.2, Math.min(h - r * 1.2, q.y)); };
    for (const q of all) if (!near.includes(q)) { const t = teamOf(q.p.owner), x = Math.max(4 * m, Math.min(w - 4 * m, q.x)), y = Math.max(4 * m, Math.min(h - 4 * m, q.y)); g.fillStyle = t.hud; g.strokeStyle = '#1b2212'; g.lineWidth = m; g.beginPath(); g.arc(x, y, 3 * m, 0, 7); g.fill(); g.stroke(); }
    near.forEach(keep); for (let n = 0; n < 6; n++) for (let i = 0; i < near.length; i++) for (let j = i + 1; j < near.length; j++) { const a = near[i], b = near[j], x = b.x - a.x, y = b.y - a.y, l = Math.hypot(x, y); if (l >= d) continue; const k = (d - l) / 2 / (l || 1); a.x -= x * k; a.y -= y * k; b.x += x * k; b.y += y * k; keep(a); keep(b); }
    g.font = `bold ${12.5 * m}px sans-serif`; for (const { p, x, y } of near) { const t = teamOf(p.owner), b = p.yards === 1 && F?.yards.find(q => q.point === p); badge(g, t, x, y, r); g.fillText(p.id, x, y + m); if (b) { const X = x + r * .95, Y = y + r * .8, e = 5.5 * m; g.fillStyle = '#1b2212'; g.fillRect(X - e, Y - e, e * 2, e * 2); g.fillStyle = t.hud; glyph(g, b.type, X, Y, e * .78); } }
  }
}
/** Sign of a building: saw-tooth roof for a war factory, a plane for an airport. */
export function glyph(g, type, x, y, r) { const p = type === 'factory' ? [[-1, .9], [-1, -.8], [-.35, -.2], [-.35, -.8], [.3, -.2], [.3, -.8], [1, -.2], [1, .9]] : [[0, -1], [.2, -.3], [1, .15], [1, .4], [.2, .2], [.15, .65], [.45, .9], [-.45, .9], [-.15, .65], [-.2, .2], [-1, .4], [-1, .15], [-.2, -.3]]; g.beginPath(); p.forEach(([a, b], i) => i ? g.lineTo(x + a * r, y + b * r) : g.moveTo(x + a * r, y + b * r)); g.closePath(); g.fill(); }
/** A flag's marker: its side's shape, or a dark disc with a light rim when nobody holds it. Leaves the fill ready for its letter. */
function badge(g, team, x, y, r) {
  shapePath(g, team.shape, x, y, r); if (team.shape === 'ring') { g.fillStyle = '#1b2212'; g.fill(); g.strokeStyle = team.hud; g.lineWidth = r * .18; g.stroke(); g.fillStyle = team.hud; return; }
  g.fillStyle = team.hud; g.fill(); g.strokeStyle = '#1b2212'; g.lineWidth = r * .14; g.stroke(); g.fillStyle = '#1b2212';
}
