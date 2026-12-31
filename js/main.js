import * as THREE from 'three';
import { RoomEnvironment } from '../vendor/addons/RoomEnvironment.js';
import { S } from './kit.js';
import { LEVELS } from './levels/index.js';
import { buildStage, fetchLevel } from './stage.js';
import { Game, WEAPONS, DIFF, TEAM_SIZE } from './game.js';
import { FX } from './fx.js';
import { initAudio, play, toggleMute } from './audio.js';

const $ = id => document.getElementById(id), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' }); }
catch (e) { $('boot').textContent = 'This game needs WebGL, and this browser could not start it. Turn on hardware acceleration and reload.'; throw e; }
let ratio = Math.min(devicePixelRatio, 1.75);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping;
const camera = new THREE.PerspectiveCamera(70, 1, .1, 220);
const pm = new THREE.PMREMGenerator(renderer), environment = pm.fromScene(new RoomEnvironment(), .04).texture; pm.dispose();
/** The loaded level. world is null until the first one is ready, and between two levels. */
let world = null, field, game, pl, fx;
function resize() { renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

// ---------------------------------------------------------------- HUD hooks
let state = 'menu', shake = 0, hitT = 0, hurtT = 0, killT = 0, hurtFrom = null, diffName = 'normal';
let sens = 1; try { sens = clamp(+localStorage.getItem('lxd-sens') || 1, .2, 3); } catch { /* private mode */ }
const TEAM = ['green', 'tan'];
function say(text, cls = '') { const e = document.createElement('div'); e.className = cls; e.textContent = text; $('log').prepend(e); while ($('log').children.length > 3) $('log').lastChild.remove(); setTimeout(() => e.remove(), 4200); }
const hooks = {
  kill(by, v, head) {
    if (state === 'menu') return;
    const r = document.createElement('div'), a = document.createElement('b'), b = document.createElement('b'), m = document.createElement('i');
    a.className = TEAM[by?.team ?? v.team]; a.textContent = by && by !== v ? by.name : ''; b.className = TEAM[v.team]; b.textContent = v.name; m.textContent = head ? 'headshot' : 'melted'; if (!by || by === v) r.append(b, m); else r.append(a, m, b);
    if (by?.isPlayer || v.isPlayer) r.className = 'mine'; $('feed').prepend(r); while ($('feed').children.length > 5) $('feed').lastChild.remove(); setTimeout(() => r.remove(), 5000);
    if (by?.isPlayer && v !== by) { play('kill', .9); killT = .35; }
    if (v.isPlayer) { $('deadby').textContent = !by ? 'You melted' : by !== v ? `${by.name} got you` : 'You blew yourself up'; aiming = firing = false; }
  },
  hit(kill) { hitT = .14; if (!kill) play('hit', .7); }, hurt(by) { hurtT = .5; hurtFrom = by; play('hurt', .8); },
  shake(p) { shake = Math.max(shake, clamp(1.1 - p.distanceTo(camera.position) / 26, 0, 1)); },
  point(p, prev) { if (state === 'menu') return; if (p.owner >= 0) { say(p.owner ? `Tan took the ${p.name}` : `${p.name} is ours`, TEAM[p.owner]); play(p.owner ? 'bad' : 'good', .7); } else if (prev === 0) say(`Losing the ${p.name}`, 'tan'); },
  leak(text) { if (state !== 'menu') say(text, 'wet'); },
  pickup(t) { say(t === 'health' ? 'Patched up' : 'Rockets, sniper rounds and grenades restocked'); },
  spawned(s) { yaw = s.yaw - Math.PI; pitch = -.06; }, over(win) { const g = game; setTimeout(() => { if (g === game) finish(win); }, 1200); },
};

// ---------------------------------------------------------------- input
const keys = new Set(); let yaw = 0, pitch = 0, firing = false, clicked = false, aiming = false, fireT = 0, recoil = 0, fov = 70, stepD = 0;
const locked = () => document.pointerLockElement === $('view');
function lock() { try { const r = $('view').requestPointerLock(); r?.catch?.(() => {}); } catch { /* the resume card stays available */ } }
document.addEventListener('pointerlockchange', () => { if (!locked() && state === 'play') pause(); });
// Browsers refuse the mouse for about a second after Escape gave it back.
document.addEventListener('pointerlockerror', () => { if (state === 'play') say('Click to aim with the mouse'); });
document.addEventListener('mousemove', e => { if (state !== 'play' || !locked()) return; const k = .0022 * sens * fov / 70; yaw -= clamp(e.movementX, -300, 300) * k; pitch = clamp(pitch - clamp(e.movementY, -300, 300) * k, -1.35, 1.3); });
$('view').addEventListener('mousedown', e => { if (state !== 'play') return; if (!locked()) { lock(); return; } if (e.button === 0) { firing = true; clicked = true; } if (e.button === 2) aiming = true; });
addEventListener('mouseup', e => { if (e.button === 0) firing = false; if (e.button === 2) aiming = false; });
addEventListener('contextmenu', e => e.preventDefault()); addEventListener('blur', () => { keys.clear(); firing = aiming = false; });
addEventListener('wheel', e => { if (state === 'play' && pl.alive) { const k = Object.keys(WEAPONS); swap(k[(k.indexOf(pl.weapon) + (e.deltaY > 0 ? 1 : k.length - 1)) % k.length]); } }, { passive: true });
addEventListener('keydown', e => {
  if (e.repeat) return; keys.add(e.code);
  if (e.code === 'KeyM') say(toggleMute() ? 'Sound off' : 'Sound on');
  if (state !== 'play') return; if (['Space', 'Tab'].includes(e.code)) e.preventDefault(); if (e.code === 'Escape' && !locked()) { pause(); return; } if (!pl.alive) return;
  if (e.code === 'Digit1') swap('rifle'); if (e.code === 'Digit2') swap('sniper'); if (e.code === 'Digit3') swap('bazooka'); if (e.code === 'KeyR') reload(); if (e.code === 'KeyG') nade();
  if (e.code === 'KeyF') { say(game.toggleSquad() ? 'Squad: on me!' : 'Squad: take the objectives', 'green'); play('click'); }
});
addEventListener('keyup', e => keys.delete(e.code));
function swap(w) { if (pl.weapon === w) return; pl.weapon = w; pl.reloadT = 0; fireT = .3; pl.m.setKind(w); play('click', .7); if (!pl.ammo[w][0]) reload(); }
function reload() { const w = WEAPONS[pl.weapon], a = pl.ammo[pl.weapon]; if (pl.reloadT > 0 || a[0] >= w.mag || a[1] <= 0) return; pl.reloadT = w.reload; play('reload', .8); }
const aimDir = V(), aimPt = V(), camPos = V();
function nade() { if (pl.nades <= 0) return; pl.nades--; const from = V(pl.pos.x, pl.pos.y + 1.7, pl.pos.z); game.grenade(pl, from, aimDir.clone().multiplyScalar(19).add(V(0, 5.5, 0))); play('click', .8); }
function shoot() {
  const w = WEAPONS[pl.weapon], a = pl.ammo[pl.weapon];
  if (pl.reloadT > 0 || fireT > 0) return; if (a[0] <= 0) { play('click', .6); fireT = .25; reload(); return; }
  a[0]--; fireT = w.rate; const from = game.muzzle(pl);
  // Something solid between muzzle and target point: fire from the head instead of into cover.
  const d = aimPt.clone().sub(from), l = d.length(); if (l < 1.5) d.copy(aimDir); else { d.divideScalar(l); if (field.ray(from, d, Math.min(l - .4, 3), .15) < Math.min(l - .4, 3)) { from.set(pl.pos.x, pl.pos.y + 1.75, pl.pos.z); d.copy(aimPt).sub(from).normalize(); } }
  const sp = (aiming ? (w.zoomSpread ?? w.spread * .4) : w.spread) * (pl.speed > 1 ? 1.5 : 1); d.x += (Math.random() - .5) * 2 * sp; d.y += (Math.random() - .5) * 2 * sp; d.z += (Math.random() - .5) * 2 * sp; d.normalize();
  if (w.rocket) game.rocket(pl, from, d, w.dmg); else { game.hitscan(pl, from, d, w.dmg, 130); play(w.sound, .8); fx.emit(from.x, from.y, from.z, 2, 0xffd36b, 2, .08, .08, .2, 0); }
  recoil += w.recoil; shake = Math.max(shake, w.recoil * 5); if (a[0] <= 0) reload();
}

function updatePlayer(dt) {
  if (!pl.alive || pl.downT > 0) { clicked = false; return; } const run = keys.has('ShiftLeft') && !aiming && !firing;
  let f = (keys.has('KeyW') || keys.has('ArrowUp')) - (keys.has('KeyS') || keys.has('ArrowDown')), r = (keys.has('KeyD') || keys.has('ArrowRight')) - (keys.has('KeyA') || keys.has('ArrowLeft'));
  const l = Math.hypot(f, r) || 1, sp = (run && f > 0 ? 9 : aiming ? 3.4 : 6.2) * game.slowAt(pl.pos); f /= l; r /= l;
  const vx = (-Math.sin(yaw) * f + Math.cos(yaw) * r) * sp, vz = (-Math.cos(yaw) * f - Math.sin(yaw) * r) * sp, k = Math.min(1, dt * (pl.grounded ? 14 : 4)); pl.vel.x += (vx - pl.vel.x) * k; pl.vel.z += (vz - pl.vel.z) * k;
  if (keys.has('Space') && pl.grounded) { pl.vel.y = 9; pl.grounded = false; }
  const x = pl.pos.x, z = pl.pos.z; game.move(pl, pl.vel.x, pl.vel.z, dt); pl.speed = Math.hypot(pl.pos.x - x, pl.pos.z - z) / dt; pl.backwards = f < 0;
  if (pl.grounded) { stepD += pl.speed * dt; if (stepD > 2.4) { stepD = 0; const wet = game.slowAt(pl.pos) < 1; play(wet ? 'drip' : 'step', wet ? .25 : .5); if (wet) fx.emit(pl.pos.x, .1, pl.pos.z, 5, 0xbfe3ef, 3, .07, .4, .9); } }
  pl.yaw = yaw + Math.PI; pl.pitch = pitch; recoil *= Math.exp(-dt * 9); fireT -= dt;
  if (pl.reloadT > 0 && (pl.reloadT -= dt) <= 0) { const w = WEAPONS[pl.weapon], a = pl.ammo[pl.weapon], n = Math.min(w.mag - a[0], a[1]); a[0] += n; a[1] -= n; }
  if (firing && WEAPONS[pl.weapon].auto || clicked) shoot(); clicked = false;
}

const right = V(), head = V(), want = V(), look = V(), SIDES = [V(1), V(-1), V(0, 0, 1), V(0, 0, -1)];
function updateCamera(dt, t) {
  if (state === 'menu' || state === 'over') {
    const c = world.level.menuCamera(t), p = camera.position.set(...c.position).multiplyScalar(S); camera.fov = c.fov; camera.updateProjectionMatrix(); camera.lookAt(look.set(...c.lookAt).multiplyScalar(S));
    p.y = Math.max(p.y, field.heightNear(p.x, p.z, p.y) + 1.5); pl.m.up.visible = true; pl.m.legs.forEach(l => l.visible = true); right.set(1, 0, 0); return;
  }
  const scope = aiming && pl.weapon === 'sniper' && pl.alive && pl.reloadT <= 0, wantF = aiming && pl.alive ? WEAPONS[pl.weapon].zoom : keys.has('ShiftLeft') && pl.speed > 7 ? 76 : 70; fov += (wantF - fov) * Math.min(1, dt * 14); camera.fov = fov; camera.updateProjectionMatrix();
  const pt = clamp(pitch + recoil, -1.4, 1.4); aimDir.set(-Math.sin(yaw) * Math.cos(pt), Math.sin(pt), -Math.cos(yaw) * Math.cos(pt)); right.set(Math.cos(yaw), 0, -Math.sin(yaw));
  head.set(pl.pos.x, pl.pos.y + 1.85, pl.pos.z); let dist = pl.alive ? (aiming ? 2.3 : 4) : 6; const side = aiming ? .65 : .85;
  if (scope) camPos.copy(head).addScaledVector(aimDir, .3);
  else {
    want.copy(right).multiplyScalar(side); const sl = field.ray(head, right, side + .3, .1); camPos.copy(head).addScaledVector(right, Math.max(0, Math.min(side, sl - .3)));
    look.copy(aimDir).negate(); const b = field.ray(camPos, look, dist + .4, .1); camPos.addScaledVector(look, Math.max(0, Math.min(dist, b - .35)));
    for (const d of SIDES) camPos.addScaledVector(d, field.ray(camPos, d, .2, .05) - .2); // or the corners of the picture would cut into a wall beside it
    const low = field.height(camPos.x, camPos.z, camPos.y) + .3; if (low - camPos.y < 1) camPos.y = Math.max(camPos.y, low);
  }
  camera.position.copy(camPos); const near = camPos.distanceTo(head) < 1.3 && pl.alive; pl.m.up.visible = !near; pl.m.legs.forEach(l => l.visible = !near);
  camera.rotation.set(pt + (Math.random() - .5) * shake * .05, yaw + (Math.random() - .5) * shake * .05, 0, 'YXZ'); $('scope').hidden = !scope; $('cross').hidden = scope;
  // What the crosshair is on, ignoring anything between camera and player.
  const start = camPos.clone().addScaledVector(aimDir, scope ? .1 : Math.max(.1, camPos.distanceTo(head))), w = field.ray(start, aimDir, 150, .15), h = game.raySoldiers(start, aimDir, w, 0); aimPt.copy(start).addScaledVector(aimDir, h ? h.t : w); $('cross').classList.toggle('foe', !!h);
}

// ---------------------------------------------------------------- dripping leaks
const dropGeo = new THREE.SphereGeometry(.22, 12, 10).scale(1, 1.5, 1), dropMat = new THREE.MeshStandardMaterial({ color: 0xbfe3ef, roughness: .02, metalness: .3, transparent: true, opacity: .8 });
let drops = [];
function updateDrops(dt) {
  for (const d of drops) {
    if (d.wait > 0) { d.wait -= dt; if (d.wait <= 0) { d.m.position.set(d.l.x + (Math.random() - .5) * .8, d.l.top, d.l.z + (Math.random() - .5) * .8); d.v = 0; d.m.visible = true; } continue; }
    d.v += 30 * dt; const p = d.m.position; p.y -= d.v * dt; const under = state === 'play' && pl.alive && Math.hypot(pl.pos.x - p.x, pl.pos.z - p.z) < .7 && p.y < pl.pos.y + 1.8;
    if (p.y <= d.l.floor || under) { d.m.visible = false; d.wait = (.7 + Math.random() * 1.4) / (1 + game.leakStage); fx.emit(p.x, Math.max(p.y, d.l.floor) + .1, p.z, 14, 0xc9e8f2, 6, .1, .6, 1.1); game.sound('drip', p, 1.1); if (under) { game.damage(pl, 10, null); shake = .7; } }
  }
}

// ---------------------------------------------------------------- HUD drawing
const map = $('map'), mg = map.getContext('2d'), COL = ['#7fd05a', '#f0bd66', '#f4f1e6'];
let base, marks = [], mk = 1, mx, mz; // mk: map pixels per field cell, chosen so that markers look the same size in every room
function setupHud() {
  const { w, d, cell, hx, hz } = field, ar = w / d; base = document.createElement('canvas'); base.width = w; base.height = d;
  const g = base.getContext('2d'), im = g.createImageData(w, d); for (let i = 0; i < w * d; i++) { const y = field.top(i, Infinity), v = y < .3 ? 62 : 92 + Math.min(110, y * 5.2); im.data.set([v * .94, v, v * .96, 235], i * 4); } g.putImageData(im, 0, 0);
  map.height = Math.round(Math.min(327, 279 / ar)); map.width = Math.round(map.height * ar); mk = map.height / d; mx = x => (x + hx) / cell * mk; mz = z => (z + hz) / cell * mk; $('hud').style.setProperty('--ar', ar.toFixed(4));
  $('marks').replaceChildren(); $('points').replaceChildren();
  marks = game.points.map(p => { const a = document.createElement('div'), b = document.createElement('div'); a.className = 'mark'; b.className = 'pt'; a.innerHTML = b.innerHTML = `<span>${p.id}</span>`; $('marks').append(a); $('points').append(b); b.title = p.name; return { p, a, b }; });
}
const proj = V();
function drawHud() {
  const w = WEAPONS[pl.weapon], a = pl.ammo?.[pl.weapon]; if (!a) return;
  $('hp').style.transform = `scaleX(${clamp(pl.hp, 0, 100) / 100})`; $('hpn').textContent = Math.max(0, Math.ceil(pl.hp)); $('hud').classList.toggle('low', pl.hp < 35 && pl.alive);
  $('mag').textContent = pl.reloadT > 0 ? '··' : a[0]; $('res').textContent = a[1] === Infinity ? '∞' : a[1]; $('wname').textContent = pl.reloadT > 0 ? 'Reloading' : w.label; $('nades').textContent = pl.nades;
  document.querySelectorAll('#slots span').forEach(e => e.classList.toggle('on', e.dataset.w === pl.weapon));
  for (const t of [0, 1]) { $('t' + t).textContent = game.tickets[t]; $('b' + t).style.transform = `scaleX(${game.tickets[t] / game.startTickets})`; }
  $('cross').classList.toggle('hit', hitT > 0); $('cross').classList.toggle('kill', killT > 0); $('hurt').style.opacity = clamp(hurtT * 1.6, 0, .8);
  if (hurtT > 0 && hurtFrom) { const an = Math.atan2(hurtFrom.pos.x - pl.pos.x, hurtFrom.pos.z - pl.pos.z) - (yaw + Math.PI); $('hdir').style.transform = `rotate(${-an}rad)`; $('hdir').style.opacity = hurtT * 2; } else $('hdir').style.opacity = 0;
  $('dead').hidden = pl.alive; if (!pl.alive) $('respawn').textContent = `New soldier in ${Math.max(1, Math.ceil(4 - pl.deadT))}`; $('squad').hidden = !game.squad;
  for (const { p, a, b } of marks) {
    const c = p.owner < 0 ? COL[2] : COL[p.owner], k = Math.abs(p.cap) * 100, kc = p.cap > 0 ? COL[0] : COL[1]; for (const e of [a, b]) { e.style.setProperty('--c', c); e.style.setProperty('--k', k + '%'); e.style.setProperty('--kc', kc); e.classList.toggle('hot', p.count[0] > 0 && p.count[1] > 0); }
    proj.set(p.x, p.y + 7, p.z).project(camera); const vis = proj.z < 1 && Math.abs(proj.x) < .97 && Math.abs(proj.y) < .95; a.style.display = vis ? '' : 'none'; if (vis) a.style.transform = `translate(${(proj.x * .5 + .5) * innerWidth}px,${(.5 - proj.y * .5) * innerHeight}px) translate(-50%,-50%)`;
  }
  mg.clearRect(0, 0, map.width, map.height); mg.drawImage(base, 0, 0, map.width, map.height); mg.fillStyle = 'rgba(120,195,225,.55)'; for (const q of world.puddles) { mg.beginPath(); mg.arc(mx(q.x), mz(q.z), q.r / field.cell * mk, 0, 7); mg.fill(); }
  if (game.rover) { const v = game.rover; mg.fillStyle = v.on ? '#ff5a4a' : 'rgba(240,240,240,.6)'; mg.beginPath(); mg.arc(mx(v.x), mz(v.z), v.r / field.cell * mk, 0, 7); mg.fill(); }
  mg.textAlign = 'center'; mg.textBaseline = 'middle'; mg.font = 'bold 15px sans-serif';
  for (const p of game.points) { mg.fillStyle = p.owner < 0 ? COL[2] : COL[p.owner]; mg.beginPath(); mg.arc(mx(p.x), mz(p.z), 11, 0, 7); mg.fill(); mg.fillStyle = '#1b2212'; mg.fillText(p.id, mx(p.x), mz(p.z) + 1); }
  for (const s of game.soldiers) if (s.alive && !s.isPlayer && (s.team === 0 || game.time - (s.spot || -9) < 2)) { mg.fillStyle = s.team ? '#ff9b2e' : s.follow && game.squad ? '#fff' : '#a6f07c'; mg.beginPath(); mg.arc(mx(s.pos.x), mz(s.pos.z), 3.4, 0, 7); mg.fill(); }
  mg.save(); mg.translate(mx(pl.pos.x), mz(pl.pos.z)); mg.rotate(-yaw); mg.fillStyle = '#fff'; mg.strokeStyle = '#1b2212'; mg.lineWidth = 1.5; mg.beginPath(); mg.moveTo(0, -10); mg.lineTo(6.5, 7); mg.lineTo(0, 3); mg.lineTo(-6.5, 7); mg.closePath(); mg.fill(); mg.stroke(); mg.restore();
}
let spotI = 0; // Enemies in anyone's view show on the map; check one per frame.
function spot() { const e = game.soldiers[TEAM_SIZE + (spotI = (spotI + 1) % TEAM_SIZE)]; if (e.alive && game.soldiers.some(s => s.team === 0 && s.alive && (s.target === e || s.isPlayer && s.pos.distanceTo(e.pos) < 45 && game.sees(s, e)))) e.spot = game.time; }

// ---------------------------------------------------------------- screens
function show(name) { for (const s of ['menu', 'pause', 'over']) $(s).hidden = s !== name; $('hud').hidden = !!name && name !== 'pause'; document.body.classList.toggle('playing', !name); }
async function start() {
  initAudio(); clearTimeout(pickT); if (!await loadLevel(picked) || state === 'play') return;
  game.diff = DIFF[diffName]; $('feed').replaceChildren(); $('log').replaceChildren(); game.reset(true); keys.clear(); firing = clicked = aiming = false; fireT = .3; hurtT = shake = 0; state = 'play'; show(null); lock(); say('Hold the flags. Drain the Tan army’s reinforcements', 'green');
}
function pause() { state = 'paused'; keys.clear(); firing = aiming = false; show('pause'); }
function resume() { initAudio(); state = 'play'; show(null); lock(); }
function finish(win) {
  if (game.over && state === 'menu') game.reset(false); // the battle behind the menu starts over
  if (!game.over || (state !== 'play' && state !== 'paused')) return; // left the battle in the meantime
  state = 'over'; if (locked()) document.exitPointerLock(); $('scope').hidden = true; show('over'); [$('result').textContent, $('resline').textContent] = world.level.text[win ? 'win' : 'lose']; play(win ? 'good' : 'bad');
  const top = [...game.soldiers].sort((a, b) => b.kills - a.kills || a.deaths - b.deaths), rows = top.slice(0, 6); if (!rows.includes(pl)) rows.push(pl);
  $('score').replaceChildren(...rows.map(s => { const r = document.createElement('tr'); r.className = TEAM[s.team] + (s.isPlayer ? ' me' : ''); for (const v of [top.indexOf(s) + 1, s.name, s.kills, s.deaths]) { const c = document.createElement('td'); c.textContent = v; r.append(c); } return r; }));
}
$('menu').onsubmit = e => { e.preventDefault(); start(); };
$('again').onclick = start; $('resume').onclick = resume; $('quit').onclick = $('tomenu').onclick = () => { game.reset(false); state = 'menu'; $('scope').hidden = true; show('menu'); $('levels').querySelector(':checked')?.focus(); };
for (const b of document.querySelectorAll('[data-diff]')) b.onclick = () => { diffName = b.dataset.diff; document.querySelectorAll('[data-diff]').forEach(o => o.setAttribute('aria-pressed', o === b)); };
$('sens').value = sens; $('sens').oninput = e => { sens = +e.target.value; try { localStorage.setItem('lxd-sens', sens); } catch { /* private mode */ } };
if (matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches) $('touch').hidden = false;

// ---------------------------------------------------------------- choosing and loading levels
let picked = LEVELS[0].id, pickT, wanted = 0, photo = null;
try { const id = localStorage.getItem('lxd-level'); if (LEVELS.some(l => l.id === id)) picked = id; } catch { /* private mode */ }
const thumbs = {};
for (const l of LEVELS) {
  const e = document.createElement('label'), i = document.createElement('input'), c = thumbs[l.id] = document.createElement('canvas'), n = document.createElement('strong'), t = document.createElement('span');
  i.type = 'radio'; i.name = 'level'; i.value = l.id; i.checked = l.id === picked; c.width = 480; c.height = 200; l.draw(c.getContext('2d'), c.width, c.height); n.textContent = l.name; t.textContent = l.tagline;
  i.onchange = () => pick(l.id); e.append(i, c, n, t); $('levels').append(e);
}
function pick(id) { picked = id; try { localStorage.setItem('lxd-level', id); } catch { /* private mode */ } $('hint').textContent = LEVELS.find(l => l.id === id).hint; clearTimeout(pickT); pickT = setTimeout(() => loadLevel(id), 180); } // arrow keys can run through the cards
/** Make this the loaded level. Resolves to false when it failed or another level was asked for meanwhile. */
async function loadLevel(id) {
  const n = ++wanted; $('trouble').hidden = true; if (world?.level.id === id) { busy(false); return true; }
  busy(true);
  try {
    const level = await fetchLevel(id); await new Promise(r => setTimeout(r, 30)); // let the button repaint before the build blocks the page
    if (n !== wanted) return false;
    unload(); const w = buildStage(level, environment); field = w.field; fx = new FX(w.scene, field); game = new Game(w.scene, w, fx, hooks); pl = game.player; world = w;
    renderer.toneMappingExposure = level.lighting.exposure; camera.far = (level.far ?? 11) * S; camera.updateProjectionMatrix();
    drops = w.drips.map((l, i) => { const m = new THREE.Mesh(dropGeo, dropMat); m.visible = false; w.scene.add(m); return { l, m, wait: 1 + i * .7, v: 0 }; });
    setupHud(); aiming = firing = false; hurtFrom = null; state = 'menu'; photo = id; busy(false); return true;
  } catch (e) { console.error(e); if (n === wanted) { busy(false); $('trouble').hidden = false; } return false; }
}
function unload() { if (!world) return; world.dispose(); renderer.renderLists.dispose(); world = game = pl = fx = field = null; drops = []; marks = []; }
function busy(on) { $('play').disabled = on; $('play').textContent = on ? 'Setting up the room…' : 'Join the Green army'; }
/** Once a level is up, its card shows a real picture of it. */
function takePhoto() {
  const c = world.level.thumbCamera, t = thumbs[photo], g = t.getContext('2d'), v = renderer.domElement, ar = t.width / t.height; photo = null;
  const cam = new THREE.PerspectiveCamera(c.fov, ar, .1, camera.far); cam.position.set(...c.position).multiplyScalar(S); cam.lookAt(look.set(...c.lookAt).multiplyScalar(S));
  const w = Math.min(v.width, v.height * ar), h = w / ar; renderer.setViewport(0, 0, w / ratio, h / ratio); renderer.render(world.scene, cam); g.imageSmoothingQuality = 'high'; g.drawImage(v, 0, v.height - h, w, h, 0, 0, t.width, t.height); renderer.setViewport(0, 0, innerWidth, innerHeight);
}

// ---------------------------------------------------------------- loop
let last = performance.now(), slow = 0, clock = 0;
let free = null; // debug camera
function frame(now) {
  requestAnimationFrame(frame); const raw = (now - last) / 1000, dt = clamp(raw, .001, .05); last = now; if (!world) return;
  if (state !== 'paused') {
    clock += dt; if (state === 'play') updatePlayer(dt); game.listener.copy(camera.position); game.listenRight = right; game.update(dt); world.update?.(dt, clock); updateDrops(dt); fx.update(dt); updateCamera(dt, clock); if (state === 'play') { spot(); drawHud(); }
    hitT -= dt; hurtT -= dt; killT -= dt; shake = Math.max(0, shake - dt * 2.4);
    // Drop resolution on slow machines.
    slow = raw > .026 && raw < .2 ? slow + 1 : Math.max(0, slow - 2); if (slow > 90 && ratio > .8) { ratio = Math.max(.75, ratio * .8); slow = 0; resize(); }
  }
  if (free || state !== 'paused') world.aimSun(!free && state === 'play' ? pl.pos : null);
  if (photo) takePhoto();
  if (free) { camera.position.copy(free.position); camera.quaternion.copy(free.quaternion); camera.fov = free.fov; camera.updateProjectionMatrix(); }
  renderer.render(world.scene, camera);
}
/** Debug camera in metres: {position:[x,y,z], lookAt:[x,y,z] or quaternion:[x,y,z,w], fov: vertical degrees}. null gives the game its camera back. */
function freeCam(o) {
  if (!o) { free = null; return; } const c = new THREE.PerspectiveCamera(); c.position.set(...o.position).multiplyScalar(S);
  if (o.quaternion) c.quaternion.set(...o.quaternion).normalize(); else c.lookAt(V(...o.lookAt).multiplyScalar(S)); free = { position: c.position, quaternion: c.quaternion, fov: o.fov ?? 60 };
}
$('hint').textContent = LEVELS.find(l => l.id === picked).hint; show('menu'); $('boot').remove(); requestAnimationFrame(frame); loadLevel(picked);
if (new URLSearchParams(location.search).has('debug')) window.__game = {
  get game() { return game; }, get world() { return world; }, get scene() { return world?.scene; }, get field() { return field; }, get state() { return state; }, set state(v) { state = v; }, get wanted() { return picked; },
  camera, keys, renderer, start, S, height: (x, z, y) => field.height(x, z, y), look(y, p) { yaw = y; pitch = p; }, set fire(v) { firing = v; clicked = v; }, set aim(v) { aiming = v; }, updatePlayer,
  /** Load a level by id, as picking its card does. */
  load(id) { picked = id; const i = $('levels').querySelector(`[value="${id}"]`); if (i) i.checked = true; show('menu'); state = 'menu'; $('hint').textContent = LEVELS.find(l => l.id === id)?.hint ?? ''; return loadLevel(id); },
  freeCam, hideSoldiers(on) { game.troops.visible = fx.group.visible = !on; }, hideProps(on) { game.props.visible = !on; }, hideHud(on) { document.body.classList.toggle('bare', on); },
  /** Distance from each base to each flag, in units; null means no way there. */
  routes() { return game.points.map(p => ({ id: p.id, y: +(p.y / S).toFixed(2), room: p.cells.length, from: game.base.map(b => { const d = b.map(c => p.flow.dist[c]); return !d.length || Math.max(...d) > 1e8 ? null : Math.round(Math.min(...d)); }) })); },
};
