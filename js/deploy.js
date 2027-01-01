// The deploy screen: a map on which the player picks where the next soldier comes in. It only chooses; main.js opens and closes it.
import { teamOf } from './teams.js';
import { CLASSES } from './classes.js';

const $ = id => document.getElementById(id), BASE = '0';

export class DeployScreen {
  /** go(point or null, vehicle or undefined): called when the player is ready and the wait is over. */
  constructor(go) {
    this.go = go; this.game = null; $('dgo').onclick = () => this.confirm();
    this.role = 'rifleman'; try { const r = localStorage.getItem('lxd-class'); if (CLASSES[r]) this.role = r; } catch { /* private mode */ }
    this.roles = Object.entries(CLASSES).map(([id, c]) => { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = '<kbd></kbd><b></b><span></span>'; b.children[0].textContent = c.key; b.children[1].textContent = c.name; b.onclick = () => this.pickRole(id); b.ondblclick = () => this.confirm(); $('dclass').append(b); return { id, b }; });
    $('dmap').onpointerdown = () => $('dgo').focus({ preventScroll: true });
  }
  /** A new match: back to the base, and new buttons for the level's flags. */
  attach(game, map) {
    this.game = game; this.map = map; this.wish = this.choice = BASE; this.ready = false; this.sign = ''; $('dspots').replaceChildren(); $('dlist').replaceChildren();
    const h = game.home[game.me], spots = [{ id: BASE, name: 'Base', x: h.x, z: h.z, cell: h.cell, p: null }, ...game.points.map(p => ({ id: p.id, name: p.name, x: p.x, z: p.z, cell: p.cell, p }))];
    const small = this.small = spots.length > 17; $('dspots').classList.toggle('small', small);
    this.spots = spots.map(s => {
      const pin = document.createElement('button'), row = document.createElement('button'); pin.type = row.type = 'button'; pin.className = 'pin'; pin.innerHTML = '<span></span>'; pin.firstChild.textContent = s.p ? s.id : '⌂'; pin.tabIndex = -1; pin.title = s.name;
      row.innerHTML = '<kbd></kbd><b></b><i></i>'; row.children[0].textContent = s.id; row.children[1].textContent = s.name;
      for (const b of [pin, row]) { b.onclick = () => this.select(s.id); b.ondblclick = () => { this.select(s.id); this.confirm(); }; } $('dspots').append(pin); $('dlist').append(row); return { ...s, pin, row };
    });
    for (const { id, b } of this.roles) b.children[2].textContent = CLASSES[id].about.filter(t => game.fleet || !/vehicle/.test(t)).join('. '); this.attachRides(game.fleet); this.pickRole(this.role);
  }
  /** The class of the next soldier, also of one that comes in with a vehicle. Remembered. */
  pickRole(id) { this.role = id; try { localStorage.setItem('lxd-class', id); } catch { /* private mode */ } for (const r of this.roles) { r.b.classList.toggle('on', r.id === id); r.b.setAttribute('aria-pressed', r.id === id); } }
  // ---------------------------------------------------------------- vehicles, in levels that have them
  attachRides(fleet) {
    this.fleet = fleet; this.ride = null; this.yards = []; this.rides = []; $('drides').hidden = !fleet; $('drule').hidden = !fleet; $('drides').replaceChildren(); if (!fleet) return;
    // With many flags a building has no pin of its own: its sign sits on the flag that commands it.
    for (const y of fleet.yards) { y.sign = null; const s = this.small && y.point.yards === 1 && this.spots.find(q => q.p === y.point); if (!s) continue; const i = y.sign = document.createElement('i'); i.dataset.y = y.type; i.onclick = e => { e.stopPropagation(); this.pickYard(y); }; i.ondblclick = e => { e.stopPropagation(); this.pickYard(y); this.confirm(); }; s.pin.classList.add('has'); s.pin.append(i); }
    this.yards = fleet.yards.filter(y => !y.sign).map(y => { const pin = document.createElement('button'); pin.type = 'button'; pin.className = 'pin yard'; pin.tabIndex = -1; pin.innerHTML = '<span></span>'; pin.firstChild.dataset.y = y.type; pin.onclick = () => this.pickYard(y); pin.ondblclick = () => { this.pickYard(y); this.confirm(); }; $('dspots').append(pin); return { y, x: y.x, z: y.z, pin }; });
    this.rides = fleet.offers(fleet.g.me).map((o, i) => { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = '<kbd></kbd><b></b><i></i>'; b.children[0].textContent = i + 1; b.children[1].textContent = o.spec.label; b.onclick = () => this.pickRide(o.kind, true); b.ondblclick = () => { this.pickRide(o.kind); this.confirm(); }; $('drides').append(b); return { kind: o.kind, b }; });
  }
  offer(kind) { return this.fleet.offers(this.game.me).find(o => o.kind === kind); }
  /** Choose a type. next: asking again for the chosen one goes on to the next building. */
  pickRide(kind, next) {
    const o = this.offer(kind), what = o.spec.yard === 'airport' ? 'an airport' : 'a war factory'; if (!o.yards.length) { this.note(`No ${o.spec.noun} without ${what}. Take a flag that has one.`); return; }
    const at = o.yards.indexOf(this.ride?.yard); this.ride = { kind, yard: this.ride?.kind === kind && next ? o.yards[(at + 1) % o.yards.length] : at >= 0 ? o.yards[at] : o.yards[0] }; this.note(''); this.sign = ''; this.tick();
  }
  pickYard(y) { const all = this.fleet.offers(this.game.me), kinds = all.filter(o => o.yards.includes(y)); if (!kinds.length) { this.note(`The ${y.type === 'airport' ? 'airport' : 'war factory'} at ${y.point.name} is not ours.`); return; } this.ride = { kind: (kinds.find(o => o.kind === this.ride?.kind) ?? kinds[0]).kind, yard: y }; this.note(''); this.sign = ''; this.tick(); }
  /** The building of the chosen vehicle was lost: another one, or on foot. */
  checkRide() { const r = this.ride; if (!r || r.yard.point.owner === this.game.me) return; const o = this.offer(r.kind); if (o.yards.length) { r.yard = o.yards[0]; this.note(`That building was lost. Your ${o.spec.noun} waits at ${r.yard.point.name}.`); } else { this.ride = null; this.ready = false; this.note(`The last building for the ${o.spec.noun} was lost.`); } this.sign = ''; }
  drawRides() {
    if (!this.fleet) return; const all = this.fleet.offers(this.game.me);
    for (const { kind, b } of this.rides) { const o = all.find(q => q.kind === kind), on = this.ride?.kind === kind, no = !o.yards.length; b.classList.toggle('on', on); b.classList.toggle('no', no); b.setAttribute('aria-disabled', no); b.setAttribute('aria-pressed', on); b.children[2].textContent = `${o.n}/${o.spec.max}`; b.title = `${o.n} of ${o.spec.max} in the field, costs ${o.spec.cost} reinforcements when destroyed`; }
    for (const { y, pin } of this.yards) { const t = teamOf(y.point.owner), on = this.ride?.yard === y, no = y.point.owner !== this.game.me; pin.style.setProperty('--c', t.hud); pin.classList.toggle('on', on); pin.classList.toggle('no', no); pin.title = `${y.type === 'airport' ? 'Airport' : 'War factory'}, ${y.point.name}`; pin.setAttribute('aria-label', `${pin.title}, ${t.name}`); }
    const o = this.ride && all.find(q => q.kind === this.ride.kind); $('drule').textContent = !o ? 'Or go in with a vehicle: keys 1 to 6. It needs a war factory or an airport that we hold.' : o.n >= o.spec.max ? `All ${o.spec.max} are in the field: one that the computer drives makes room for yours, at no cost.` : `Costs ${o.spec.cost} reinforcements if it is destroyed. Press ${this.rides.findIndex(r => r.kind === o.kind) + 1} again for another building.`;
  }
  get(id) { return this.spots.find(s => s.id === id); }
  free(s) { return !s.p || this.game.canSpawn(s.p); }
  open(title, line) {
    this.ready = false; this.ride = null; this.note(''); this.choice = this.wish; $('dtitle').textContent = title; $('dline').textContent = line; this.sign = ''; const s = this.get(this.choice); if (!this.free(s)) this.fall(s); this.layout(); this.tick(); $('dgo').focus({ preventScroll: true });
  }
  note(text) { $('dnote').textContent = text; }
  select(id) { const s = this.get(id); if (!s) return; if (!this.free(s)) { this.note(s.p.owner === this.game.me ? `${s.name} is under attack.` : `${s.name} is not ours.`); return; } this.choice = this.wish = id; this.ride = null; this.note(''); this.sign = ''; this.tick(); }
  confirm() { this.ready = true; this.tick(); }
  /** The chosen flag is gone: take the open one nearest to it, or the base. */
  fall(s) {
    const d = q => s.p.flow.dist[q.cell] ?? 1e9, to = this.spots.filter(q => this.free(q)).sort((a, b) => d(a) - d(b))[0]; this.choice = to.id;
    this.lost = `${s.name} ${s.p.owner === this.game.me ? 'is under attack' : 'was lost'}. Going to ${to.p ? to.name : 'the base'} instead.`; this.note(this.lost);
  }
  key(e) {
    const c = e.code; if (c === 'Enter' || c === 'NumpadEnter' || c === 'Space') { e.preventDefault(); this.confirm(); return; }
    if (c === 'Digit0' || c === 'Numpad0') return this.select(BASE); const role = this.roles.find(r => c === 'Key' + CLASSES[r.id].key); if (role) return this.pickRole(role.id); if (this.fleet && /^(Digit|Numpad)[1-6]$/.test(c)) return this.pickRide(this.rides[c.at(-1) - 1].kind, true); if (/^Key[A-Z]$/.test(c) && this.get(c[3])) return this.select(c[3]);
    const dir = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[c]; if (!dir) return; e.preventDefault();
    const at = this.get(this.choice); let best = null, bv = Infinity; for (const s of this.spots) if (s !== at && this.free(s)) { const x = s.x - at.x, z = s.z - at.z, on = x * dir[0] + z * dir[1], off = Math.abs(x * dir[1]) + Math.abs(z * dir[0]); if (on > .01 && on + off * 2 < bv) { bv = on + off * 2; best = s; } } if (best) this.select(best.id);
  }
  layout() {
    const box = $('dframe'), W = box.clientWidth, H = box.clientHeight, a = this.map.aspect, w = Math.floor(Math.min(W, H * a)), h = Math.floor(w / a), q = Math.min(2, devicePixelRatio), c = $('dmap'); if (!w || !h) return;
    c.width = w * q; c.height = h * q; $('dsheet').style.width = w + 'px'; $('dsheet').style.height = h + 'px'; this.scale = q; const v = this.map.view(w, h);
    const pins = [...this.spots, ...this.yards], inX = x => Math.max(14, Math.min(w - 14, x)), inY = y => Math.max(14, Math.min(h - 14, y)), at = pins.map(s => [inX((s.x - v.x) * v.k), inY((s.z - v.z) * v.k)]);
    // Pins that would cover each other move apart: a base lies close to its first flag.
    const gap = this.small ? 32 : 31; for (let n = 0; n < (this.small ? 40 : 12); n++) for (let i = 0; i < at.length; i++) for (let j = i + 1; j < at.length; j++) { const a = at[i], b = at[j], x = b[0] - a[0], y = b[1] - a[1], d = Math.hypot(x, y); if (d < gap) { const k = (gap - d) / 2 / (d || 1), dx = d ? x * k : 8, dy = y * k; a[0] = inX(a[0] - dx); a[1] = inY(a[1] - dy); b[0] = inX(b[0] + dx); b[1] = inY(b[1] + dy); } }
    pins.forEach((s, i) => { s.pin.style.left = at[i][0] + 'px'; s.pin.style.top = at[i][1] + 'px'; });
  }
  /** Every frame while open. */
  tick() {
    const g = this.game, wait = Math.max(0, g.respawnIn), at = this.get(this.choice); if (!this.free(at)) { this.fall(at); this.sign = ''; } this.checkRide();
    if (this.ready && wait <= 0) { this.ready = false; const s = this.get(this.choice); this.go(s.p, this.ride ?? undefined); return; }
    const c = $('dmap'); this.map.draw(c.getContext('2d'), c.width, c.height, g, { m: this.scale, flags: false, names: true, yards: false });
    const n = Math.ceil(wait), sign = [this.ride?.kind, this.ride?.yard.n, ...this.fleet ? [...this.fleet.offers(g.me).map(o => o.n), ...this.fleet.yards.map(y => y.point.owner)] : [], this.choice, this.ready, n, ...this.spots.map(s => s.p ? s.p.owner + (this.free(s) ? 'f' : '') : '')].join(); if (sign === this.sign) return; this.sign = sign;
    for (const s of this.spots) {
      const t = teamOf(s.p ? s.p.owner : g.me), free = this.free(s), on = !this.ride && s.id === this.choice, rides = !!this.ride?.yard.sign && this.ride.yard.point === s.p; s.pin.firstChild.dataset.s = s.p ? t.shape : 'home'; s.pin.style.setProperty('--c', t.hud); s.row.hidden = !!s.p && s.p.owner !== g.me;
      for (const b of [s.pin, s.row]) { b.classList.toggle('on', on); b.classList.toggle('no', !free); b.setAttribute('aria-disabled', !free); b.setAttribute('aria-pressed', on); } s.pin.classList.toggle('on', on || rides); s.pin.setAttribute('aria-label', `${s.name}, ${!s.p ? 'always open' : t.name}`);
      s.row.children[2].textContent = on ? 'Chosen' : free ? '' : 'Under attack';
    }
    this.drawRides(); if (this.ride) { const l = this.offer(this.ride.kind).spec.noun; $('dgo').textContent = n > 0 ? this.ready ? `Your ${l} in ${n}…` : `Take the ${l} in ${n}` : `Take the ${l} at ${this.ride.yard.point.name}`; $('dgo').classList.toggle('set', this.ready); return; }
    const name = this.get(this.choice).p ? this.get(this.choice).name : 'the base'; $('dgo').textContent = n > 0 ? this.ready ? `Going in, ${n}…` : `Deploy in ${n}` : `Deploy at ${name}`; $('dgo').classList.toggle('set', this.ready);
  }
}
