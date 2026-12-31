// The deploy screen: a map on which the player picks where the next soldier comes in. It only chooses; main.js opens and closes it.
import { teamOf } from './teams.js';

const $ = id => document.getElementById(id), BASE = '0';

export class DeployScreen {
  /** go(point or null): called when the player is ready and the wait is over. */
  constructor(go) {
    this.go = go; this.game = null; $('dgo').onclick = () => this.confirm();
    $('dmap').onpointerdown = () => $('dgo').focus({ preventScroll: true });
  }
  /** A new match: back to the base, and new buttons for the level's flags. */
  attach(game, map) {
    this.game = game; this.map = map; this.wish = this.choice = BASE; this.ready = false; this.sign = ''; $('dspots').replaceChildren(); $('dlist').replaceChildren();
    const h = game.home[game.me], spots = [{ id: BASE, name: 'Base', x: h.x, z: h.z, cell: h.cell, p: null }, ...game.points.map(p => ({ id: p.id, name: p.name, x: p.x, z: p.z, cell: p.cell, p }))];
    this.spots = spots.map(s => {
      const pin = document.createElement('button'), row = document.createElement('button'); pin.type = row.type = 'button'; pin.className = 'pin'; pin.innerHTML = '<span></span>'; pin.firstChild.textContent = s.p ? s.id : '⌂'; pin.tabIndex = -1; pin.title = s.name;
      row.innerHTML = '<kbd></kbd><b></b><i></i>'; row.children[0].textContent = s.id; row.children[1].textContent = s.name;
      for (const b of [pin, row]) { b.onclick = () => this.select(s.id); b.ondblclick = () => { this.select(s.id); this.confirm(); }; } $('dspots').append(pin); $('dlist').append(row); return { ...s, pin, row };
    });
  }
  get(id) { return this.spots.find(s => s.id === id); }
  free(s) { return !s.p || this.game.canSpawn(s.p); }
  open(title, line) {
    this.ready = false; this.note(''); this.choice = this.wish; $('dtitle').textContent = title; $('dline').textContent = line; this.sign = ''; const s = this.get(this.choice); if (!this.free(s)) this.fall(s); this.layout(); this.tick(); $('dgo').focus({ preventScroll: true });
  }
  note(text) { $('dnote').textContent = text; }
  select(id) { const s = this.get(id); if (!s) return; if (!this.free(s)) { this.note(s.p.owner === this.game.me ? `${s.name} is under attack.` : `${s.name} is not ours.`); return; } this.choice = this.wish = id; this.note(''); this.sign = ''; this.tick(); }
  confirm() { this.ready = true; this.tick(); }
  /** The chosen flag is gone: take the open one nearest to it, or the base. */
  fall(s) {
    const d = q => s.p.flow.dist[q.cell] ?? 1e9, to = this.spots.filter(q => this.free(q)).sort((a, b) => d(a) - d(b))[0]; this.choice = to.id;
    this.lost = `${s.name} ${s.p.owner === this.game.me ? 'is under attack' : 'was lost'}. Going to ${to.p ? to.name : 'the base'} instead.`; this.note(this.lost);
  }
  key(e) {
    const c = e.code; if (c === 'Enter' || c === 'NumpadEnter' || c === 'Space') { e.preventDefault(); this.confirm(); return; }
    if (c === 'Digit0' || c === 'Numpad0') return this.select(BASE); if (/^Key[A-Z]$/.test(c) && this.get(c[3])) return this.select(c[3]);
    const dir = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[c]; if (!dir) return; e.preventDefault();
    const at = this.get(this.choice); let best = null, bv = Infinity; for (const s of this.spots) if (s !== at && this.free(s)) { const x = s.x - at.x, z = s.z - at.z, on = x * dir[0] + z * dir[1], off = Math.abs(x * dir[1]) + Math.abs(z * dir[0]); if (on > .01 && on + off * 2 < bv) { bv = on + off * 2; best = s; } } if (best) this.select(best.id);
  }
  layout() {
    const box = $('dframe'), W = box.clientWidth, H = box.clientHeight, a = this.map.aspect, w = Math.floor(Math.min(W, H * a)), h = Math.floor(w / a), q = Math.min(2, devicePixelRatio), c = $('dmap'); if (!w || !h) return;
    c.width = w * q; c.height = h * q; $('dsheet').style.width = w + 'px'; $('dsheet').style.height = h + 'px'; this.scale = q; const v = this.map.view(w, h);
    for (const s of this.spots) { s.pin.style.left = Math.max(14, Math.min(w - 14, (s.x - v.x) * v.k)) + 'px'; s.pin.style.top = Math.max(14, Math.min(h - 14, (s.z - v.z) * v.k)) + 'px'; }
    // Pins that would cover each other move apart: a base lies close to its first flag.
    for (let n = 0; n < 12; n++) for (const [i, a] of this.spots.entries()) for (const b of this.spots.slice(i + 1)) { const x = parseFloat(b.pin.style.left) - parseFloat(a.pin.style.left), y = parseFloat(b.pin.style.top) - parseFloat(a.pin.style.top), d = Math.hypot(x, y); if (d < 31) { const k = (31 - d) / 2 / (d || 1), dx = d ? x * k : 8, dy = y * k; const put = (p, X, Y) => { p.style.left = Math.max(14, Math.min(w - 14, parseFloat(p.style.left) + X)) + 'px'; p.style.top = Math.max(14, Math.min(h - 14, parseFloat(p.style.top) + Y)) + 'px'; }; put(a.pin, -dx, -dy); put(b.pin, dx, dy); } }
  }
  /** Every frame while open. */
  tick() {
    const g = this.game, wait = Math.max(0, g.respawnIn), at = this.get(this.choice); if (!this.free(at)) { this.fall(at); this.sign = ''; }
    if (this.ready && wait <= 0) { this.ready = false; const s = this.get(this.choice); this.go(s.p); return; }
    const c = $('dmap'); this.map.draw(c.getContext('2d'), c.width, c.height, g, { m: this.scale, flags: false, names: true });
    const n = Math.ceil(wait), sign = [this.choice, this.ready, n, ...this.spots.map(s => s.p ? s.p.owner + (this.free(s) ? 'f' : '') : '')].join(); if (sign === this.sign) return; this.sign = sign;
    for (const s of this.spots) {
      const t = teamOf(s.p ? s.p.owner : g.me), free = this.free(s), on = s.id === this.choice; s.pin.firstChild.dataset.s = s.p ? t.shape : 'home'; s.pin.style.setProperty('--c', t.hud); s.row.hidden = !!s.p && s.p.owner !== g.me;
      for (const b of [s.pin, s.row]) { b.classList.toggle('on', on); b.classList.toggle('no', !free); b.setAttribute('aria-disabled', !free); b.setAttribute('aria-pressed', on); } s.pin.setAttribute('aria-label', `${s.name}, ${!s.p ? 'always open' : t.name}`);
      s.row.children[2].textContent = on ? 'Chosen' : free ? '' : 'Under attack';
    }
    const name = this.get(this.choice).p ? this.get(this.choice).name : 'the base'; $('dgo').textContent = n > 0 ? this.ready ? `Going in, ${n}…` : `Deploy in ${n}` : `Deploy at ${name}`; $('dgo').classList.toggle('set', this.ready);
  }
}
