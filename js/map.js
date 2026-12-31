// The level seen from above: the ground plan as a picture, and the flags and soldiers drawn over it.
import { S } from './kit.js';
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
  draw(g, w, h, game, { at = null, yaw = 0, m = 1, flags = true, names = false } = {}) {
    const f = this.field, v = this.view(w, h, at), { k } = v, X = x => (x - v.x) * k, Z = z => (z - v.z) * k, dot = (shape, x, z, r, c) => { g.fillStyle = c; shapePath(g, shape, X(x), Z(z), r * m); g.fill(); };
    g.clearRect(0, 0, w, h); if (this.plan) { g.fillStyle = 'rgba(32,39,15,.62)'; g.fillRect(0, 0, w, h); } g.imageSmoothingEnabled = true; g.drawImage(this.image, X(f.x0), Z(f.z0), this.image.width * f.cell * k, this.image.height * f.cell * k);
    g.fillStyle = 'rgba(120,195,225,.55)'; for (const q of this.puddles) { g.beginPath(); g.arc(X(q.x), Z(q.z), q.r * k, 0, 7); g.fill(); }
    if (game.rover) { const r = game.rover; g.fillStyle = r.on ? '#ff5a4a' : 'rgba(240,240,240,.6)'; g.beginPath(); g.arc(X(r.x), Z(r.z), r.r * k, 0, 7); g.fill(); }
    g.textAlign = 'center'; g.textBaseline = 'middle';
    if (names && this.plan) { g.fillStyle = 'rgba(255,255,255,.5)'; g.font = `700 ${12 * m}px "Trebuchet MS",sans-serif`; for (const r of this.plan.rooms) if (r.name) { const b = r.rects.reduce((a, q) => (q[2] - q[0]) * (q[3] - q[1]) > (a[2] - a[0]) * (a[3] - a[1]) ? q : a); const x = X((b[0] + b[2]) / 2 * S), ends = [Z(b[1] * S) + 12 * m, Z(b[3] * S) - 11 * m], busy = y => Math.min(...[game.home[game.me], ...game.points].map(p => Math.hypot(X(p.x) - x, (Z(p.z) - y) * 1.6))); g.fillText(r.name, x, busy(ends[0]) >= busy(ends[1]) ? ends[0] : ends[1]); } }
    if (flags) { g.font = `bold ${15 * m}px sans-serif`; for (const p of game.points) { const t = teamOf(p.owner), x = Math.max(13 * m, Math.min(w - 13 * m, X(p.x))), y = Math.max(13 * m, Math.min(h - 13 * m, Z(p.z))); badge(g, t, x, y, 11 * m); g.fillText(p.id, x, y + m); } }
    for (const s of game.soldiers) if (s.alive && !s.isPlayer && (s.team === game.me || game.time - (s.spot || -9) < 2)) dot(TEAMS[s.team].shape, s.pos.x, s.pos.z, s.team === game.me ? 3.4 : 3.1, s.follow && game.squad ? '#fff' : TEAMS[s.team].dot);
    const pl = game.player; if (!pl.alive || !pl.isPlayer) return;
    g.save(); g.translate(X(pl.pos.x), Z(pl.pos.z)); g.scale(m, m); g.rotate(-yaw); g.fillStyle = '#fff'; g.strokeStyle = '#1b2212'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, -10); g.lineTo(6.5, 7); g.lineTo(0, 3); g.lineTo(-6.5, 7); g.closePath(); g.fill(); g.stroke(); g.restore();
  }
}
/** A flag's marker: its side's shape, or a dark disc with a light rim when nobody holds it. Leaves the fill ready for its letter. */
function badge(g, team, x, y, r) {
  shapePath(g, team.shape, x, y, r); if (team.shape === 'ring') { g.fillStyle = '#1b2212'; g.fill(); g.strokeStyle = team.hud; g.lineWidth = r * .18; g.stroke(); g.fillStyle = team.hud; return; }
  g.fillStyle = team.hud; g.fill(); g.strokeStyle = '#1b2212'; g.lineWidth = r * .14; g.stroke(); g.fillStyle = '#1b2212';
}
