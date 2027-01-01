import * as THREE from 'three';
import { RoomEnvironment } from '../vendor/addons/RoomEnvironment.js';
import { S } from './kit.js';
import { LEVELS, BOTS, TICKETS } from './levels/index.js';
import { buildStage, fetchLevel } from './stage.js';
import { CLASSES, WEAPONS, PACK, SELF, FIX, arms } from './classes.js';
import { Game, DIFF, SQUADS } from './game.js';
import { warmUp } from './warmup.js';
import { Quality } from './quality.js';
import { splitShadows } from './shadows.js';
import { TEAMS, teamOf, fill } from './teams.js';
import { LevelMap } from './map.js';
import { DeployScreen } from './deploy.js';
import { Control } from './control.js';
import { FX } from './fx.js';
import { keep } from './soldiers.js';
import { initAudio, play, toggleMute } from './audio.js';

const $ = id => document.getElementById(id), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** The hosted version marks its page. Only there anything of multiplayer is loaded; game.link is set while the player is in a battle on the server. */
const net = $('online') ? await import('./net/client.js') : null;
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' }); }
catch (e) { $('boot').textContent = 'This game needs WebGL, and this browser could not start it. Turn on hardware acceleration and reload.'; throw e; }
renderer.debug.checkShaderErrors = false; // asking for errors makes the page wait for every shader
const quality = new Quality(tune); let ratio = 1, wide = innerWidth, high = innerHeight;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping;
const camera = new THREE.PerspectiveCamera(70, 1, .1, 220);
const surroundings = () => { const pm = new THREE.PMREMGenerator(renderer), t = pm.fromScene(new RoomEnvironment(), .04).texture; pm.dispose(); return t; }; let environment = surroundings();
/** The loaded level. world is null until the first one is ready, and between two levels. */
let world = null, field, game, pl, fx, chart, hands; splitShadows(renderer, () => world?.shadow);
// The driver was reset, or the browser took the graphics card away: three.js sends shapes and textures again by itself, the rest is made anew.
$('view').addEventListener('webglcontextrestored', () => { splitShadows(renderer, () => world?.shadow); environment = surroundings(); if (world) { world.scene.environment = environment; world.shadow.forget(); tune(); } });
/** Bring sharpness, shadows and soldiers in line with a step of quality.js. */
function tune(q = quality.now) { resize(); if (!world) return; const n = q.shadow ?? 2048; const sh = world.sun.shadow; sh.mapSize.set(n, n); sh.bias = -.0004 * 2048 / n; sh.normalBias = .05 * 2048 / n; /* coarser shadows need more room */ game.ranks.near = q.near ?? 1; }
function resize() { wide = innerWidth; high = innerHeight; ratio = Math.min(devicePixelRatio, 1.75) * quality.now.scale; renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', () => { resize(); if (state === 'deploy') { deploy.sign = ''; deploy.layout(); } }); resize();

// ---------------------------------------------------------------- HUD hooks
let state = 'menu', shake = 0, hitT = 0, hurtT = 0, killT = 0, hurtFrom = null, diffName = 'normal';
let sens = 1; try { sens = clamp(+localStorage.getItem('lxd-sens') || 1, .2, 3); } catch { /* private mode */ }
// menu: the computer plays by itself. deploy: choosing where to come in. The battle also stands still while `opening`, before the first soldier.
let fed = 0, opening = false, back = 'play', deadT = 0; const live = () => state === 'play' || state === 'deploy';
function line(box, max, e, ms) { $(box).prepend(e); while ($(box).children.length > max) $(box).lastChild.remove(); setTimeout(() => e.remove(), ms); }
function say(text, cls = '') { const e = document.createElement('div'); e.className = cls; e.textContent = text; line('log', 3, e, 4200); }
const hooks = {
  kill(by, v, head) {
    if (state === 'menu') return;
    if (game.crowd && !by?.isPlayer && !v.isPlayer) { if (v.pos.distanceTo(camera.position) > 45 || game.time - fed < 1.2) return; fed = game.time; } // 200 soldiers would fill the list ten times a second
    const r = document.createElement('div'), a = document.createElement('b'), b = document.createElement('b'), m = document.createElement('i');
    a.className = teamOf(by?.team ?? v.team).key; a.textContent = by && by !== v ? by.name : ''; b.className = teamOf(v.team).key; b.textContent = v.name; m.textContent = head ? 'headshot' : 'melted'; if (!by || by === v) r.append(b, m); else r.append(a, m, b);
    if (by?.isPlayer || v.isPlayer) r.className = 'mine'; line('feed', 5, r, 5000);
    if (by?.isPlayer && v !== by) { play('kill', .9); killT = .35; }
    if (v.isPlayer) { $('deadby').textContent = !by ? 'You melted' : by !== v ? `${by.name} got you` : 'You blew yourself up'; aiming = firing = false; deadT = 0; }
  },
  hit(kill) { hitT = .14; if (!kill) play('hit', .7); }, hurt(by) { hurtT = .5; hurtFrom = by; play('hurt', .8); },
  shake(p) { shake = Math.max(shake, clamp(1.1 - p.distanceTo(camera.position) / 26, 0, 1)); },
  point(p, prev) {
    if (state === 'menu') return; const t = teamOf(p.owner);
    if (p.owner === game.me) { say(`${p.name} is ours`, TEAMS[game.me].key); play('good', .7); return; } if (prev === game.me) { say(p.owner < 0 ? `Losing the ${p.name}` : `${t.name} took the ${p.name}`, p.owner < 0 ? TEAMS[p.side]?.key ?? 'tan' : t.key); play('bad', .7); return; }
    if (p.owner < 0) return; if (game.teams === 2) { say(`${t.name} took the ${p.name}`, t.key); play('bad', .7); return; }
    const r = document.createElement('div'), n = document.createElement('b'), m = document.createElement('i'); n.className = t.key; n.textContent = t.name; m.textContent = `took the ${p.name}`; r.append(n, m); line('feed', 5, r, 5000); // other people's business
  },
  out(t) { if (state === 'menu') return; say(`The ${TEAMS[t].name} army is out of the war`, TEAMS[t].key); play('good', .8); },
  leak(text) { if (state !== 'menu') say(text, 'wet'); },
  seated(v) { yaw = v.yaw - Math.PI; pitch = -.12; firing = clicked = aiming = false; say(v.plane ? `You fly the ${v.spec.noun}` : `You drive the ${v.spec.noun}`); },
  left(v) { yaw = v.yaw - Math.PI; pitch = -.06; firing = clicked = aiming = false; if (v.plane) say('Parachute open'); },
  squad(v) { if (v.driver) say('Squad is going in', TEAMS[game.me].key); },
  wreck(by, v) {
    if (state === 'menu') return; const r = el('div', by?.isPlayer || v.driver ? 'mine' : ''), a = el('b', teamOf(by?.team ?? v.team).key, by?.name ?? ''), b = el('b', teamOf(v.team).key, v.name), m = el('i', '', 'destroyed'); r.append(...by ? [a, m, b] : [b, m]); line('feed', 5, r, 5000);
    if (by?.isPlayer) { play('kill', 1); killT = .5; say(`${v.spec.label} destroyed: the ${TEAMS[v.team].name} army loses ${v.spec.cost}`); } else if (v.team === game.me && (v.driver || live())) say(`We lost a ${v.spec.noun}: ${v.spec.cost} reinforcements`);
  },
  spawned(s) { yaw = s.yaw - Math.PI; pitch = -.06; }, arrived: ride => arrive(ride), refused: text => deploy.note(text), again: () => start(), dropped: () => leave(), moved: to => { leave(); choosePlace(to); start(); },
  drafted(title, text) { pl = game.player; takeSides(); deploy.attach(game, chart); opening = false; choose(title, text); },
  over(win) { const g = game; setTimeout(() => { if (g === game) finish(win); }, 1200); },
};

// ---------------------------------------------------------------- input
const keys = new Set(); let yaw = 0, pitch = 0, firing = false, clicked = false, aiming = false, fov = 70;
const locked = () => document.pointerLockElement === $('view');
function lock() { try { const r = $('view').requestPointerLock(); r?.catch?.(() => {}); } catch { /* the resume card stays available */ } }
document.addEventListener('pointerlockchange', () => { if (!locked() && state === 'play') pause(); });
// Browsers refuse the mouse for about a second after Escape gave it back.
document.addEventListener('pointerlockerror', () => { if (state === 'play') say('Click to aim with the mouse'); });
document.addEventListener('mousemove', e => { if (state !== 'play' || !locked()) return; const k = .0022 * sens * fov / 70; yaw -= clamp(e.movementX, -300, 300) * k; pitch = clamp(pitch - clamp(e.movementY, -300, 300) * k, -1.35, 1.3); });
$('view').addEventListener('mousedown', e => { if (state !== 'play') return; if (!locked()) { lock(); return; } if (e.button === 0) { firing = true; clicked = true; } if (e.button === 2) aiming = true; });
addEventListener('mouseup', e => { if (e.button === 0) firing = false; if (e.button === 2) aiming = false; });
addEventListener('contextmenu', e => e.preventDefault()); addEventListener('blur', () => { keys.clear(); firing = aiming = false; });
addEventListener('wheel', e => { if (state === 'play' && pl.alive && !pl.vehicle) { const k = arms(pl.role).filter(w => w !== 'tool' || game.fleet); swap(k[(k.indexOf(pl.weapon) + (e.deltaY > 0 ? 1 : k.length - 1)) % k.length]); } }, { passive: true });
const deploy = new DeployScreen(enter);
addEventListener('keydown', e => {
  if (e.repeat) return; keys.add(e.code);
  if (e.code === 'KeyM' && !(state === 'deploy' && deploy.get('M'))) say(toggleMute() ? 'Sound off' : 'Sound on');
  if (state === 'deploy') { if (e.code === 'Escape') pause(); else deploy.key(e); return; }
  if (state !== 'play') return; if (['Space', 'Tab'].includes(e.code)) e.preventDefault(); if (e.code === 'Escape' && !locked()) { pause(); return; } if (!pl.alive) return;
  if (e.code === 'KeyE' && game.fleet) { if (pl.vehicle) game.fleet.leave(); else game.fleet.enter(); return; }
  if (pl.vehicle) { if (e.code === 'KeyF' && pl.vehicle.spec.squad && !game.fleet.squad(pl.vehicle)) say(pl.vehicle.squadT > 3 ? `The next squad needs ${Math.ceil(pl.vehicle.squadT)} more seconds` : pl.vehicle.plane ? 'No room to land here' : 'No room for a squad here'); return; }
  if (/^Digit[1-3]$/.test(e.code)) use(slots(pl.role)[e.code[5] - 1]); if (e.code === 'KeyR') reload(); if (e.code === 'KeyG') nade();
  if (e.code === 'KeyF') { say(game.toggleSquad() ? 'Squad: on me!' : 'Squad: take the objectives', TEAMS[game.me].key); play('click'); }
});
addEventListener('keyup', e => keys.delete(e.code));
/** Keys 1 to 3 of a class. Without vehicles in the level there is nothing to repair. */
const slots = role => CLASSES[role].slots.filter(q => q.weapon !== 'tool' || game.fleet);
function use(q) {
  if (!q) return; if (q.weapon) return swap(q.weapon);
  if (q.act === 'kit') { const ammo = pl.role === 'rifleman'; if (game.putKit(pl)) say(ammo ? 'Ammo box down: rockets, sniper rounds and grenades come back fast in the circle' : 'Medkit down: it heals everyone in the circle', TEAMS[game.me].key); else if (game.time < pl.kitAt) say(`The next ${ammo ? 'ammo box' : 'medkit'} needs ${Math.ceil(pl.kitAt - game.time)} more seconds`); return; }
  if (pl.hp >= 100) say('You are not hurt'); else if (game.bandage(pl)) { pl.reloadT = 0; } else if (game.time < pl.selfAt) say(`The next bandage needs ${Math.ceil(pl.selfAt - game.time)} more seconds`);
}
const swap = w => hands.press(pl, 'weapon', w), reload = () => hands.press(pl, 'reload'), nade = () => hands.press(pl, 'nade');
const aimDir = V(), aimPt = V(), camPos = V(), q = { keys, aimPt, yaw: 0, pitch: 0, fire: false, click: false, aim: false };
function updatePlayer(dt) { const ride = pl.vehicle; Object.assign(q, { yaw, pitch, fire: firing, click: clicked, aim: aiming }); hands.step(pl, q, dt); clicked = false; if (ride) { yaw = q.yaw; pitch = q.pitch; } }

const right = V(), head = V(), want = V(), look = V(), SIDES = [V(1), V(-1), V(0, 0, 1), V(0, 0, -1)];
function updateCamera(dt, t) {
  if (state === 'menu' || state === 'over' || opening) {
    const c = world.level.menuCamera(t), p = camera.position.set(...c.position).multiplyScalar(S); camera.fov = c.fov; camera.updateProjectionMatrix(); camera.lookAt(look.set(...c.lookAt).multiplyScalar(S));
    p.y = Math.max(p.y, field.heightNear(p.x, p.z, p.y) + 1.5); pl.m.hide = false; pl.m.aim = undefined; right.set(1, 0, 0); return;
  }
  const ride = pl.vehicle, scope = !ride && aiming && pl.weapon === 'sniper' && pl.alive && pl.reloadT <= 0, wantF = ride ? ride.plane ? 76 : aiming && !ride.spec.guns[1] ? 45 : 70 : aiming && pl.alive ? WEAPONS[pl.weapon].zoom : keys.has('ShiftLeft') && pl.speed > 7 ? 76 : 70; fov += (wantF - fov) * Math.min(1, dt * 14); camera.fov = fov; camera.updateProjectionMatrix();
  const pt = clamp(pitch + hands.recoil, -1.4, 1.4); aimDir.set(-Math.sin(yaw) * Math.cos(pt), Math.sin(pt), -Math.cos(yaw) * Math.cos(pt)); right.set(Math.cos(yaw), 0, -Math.sin(yaw));
  head.set(pl.pos.x, pl.pos.y + 1.85, pl.pos.z); let dist = pl.alive ? (aiming ? 2.3 : 4) : 6; const side = aiming ? .65 : .85;
  if (ride) head.copy(game.fleet.cockpit.camera(ride, camPos, aimDir, aiming && !ride.plane && !ride.spec.guns[1]));
  else if (scope) camPos.copy(head).addScaledVector(aimDir, .3);
  else {
    want.copy(right).multiplyScalar(side); const sl = field.ray(head, right, side + .3, .1); camPos.copy(head).addScaledVector(right, Math.max(0, Math.min(side, sl - .3)));
    look.copy(aimDir).negate(); const b = field.ray(camPos, look, dist + .4, .1); camPos.addScaledVector(look, Math.max(0, Math.min(dist, b - .35)));
    for (const d of SIDES) camPos.addScaledVector(d, field.ray(camPos, d, .2, .05) - .2); // or the corners of the picture would cut into a wall beside it
    const low = field.height(camPos.x, camPos.z, camPos.y) + .3; if (low - camPos.y < 1) camPos.y = Math.max(camPos.y, low);
  }
  camera.position.copy(camPos); const near = camPos.distanceTo(head) < 1.3 && pl.alive; pl.m.hide = near; pl.m.aim = aiming && !ride ? true : undefined;
  camera.rotation.set(pt + (Math.random() - .5) * shake * .05, yaw + (Math.random() - .5) * shake * .05, 0, 'YXZ'); $('scope').hidden = !scope; $('cross').hidden = scope;
  // What the crosshair is on, ignoring anything between camera and player.
  const start = camPos.clone().addScaledVector(aimDir, scope ? .1 : Math.max(.1, camPos.distanceTo(head))), w = field.ray(start, aimDir, 150, .15), h = game.raySoldiers(start, aimDir, w, game.me), hull = game.fleet?.ray(start, aimDir, h ? h.t : w, game.me); aimPt.copy(start).addScaledVector(aimDir, hull ? hull.t : h ? h.t : w); $('cross').classList.toggle('foe', !!(h || hull)); game.fleet?.cockpit.mark(ride);
}

// ---------------------------------------------------------------- dripping leaks
const dropGeo = keep(new THREE.SphereGeometry(.22, 12, 10).scale(1, 1.5, 1)), dropMat = keep(new THREE.MeshStandardMaterial({ color: 0xbfe3ef, roughness: .02, metalness: .3, transparent: true, opacity: .8 }));
let drops = [];
function updateDrops(dt) {
  for (const d of drops) {
    if (d.wait > 0) { d.wait -= dt; if (d.wait <= 0) { d.m.position.set(d.l.x + (Math.random() - .5) * .8, d.l.top, d.l.z + (Math.random() - .5) * .8); d.v = 0; d.m.visible = true; } continue; }
    d.v += 30 * dt; const p = d.m.position; p.y -= d.v * dt; const under = state === 'play' && pl.alive && Math.hypot(pl.pos.x - p.x, pl.pos.z - p.z) < .7 && p.y < pl.pos.y + 1.8;
    if (p.y <= d.l.floor || under) { d.m.visible = false; d.wait = (.7 + Math.random() * 1.4) / (1 + game.leakStage); fx.emit(p.x, Math.max(p.y, d.l.floor) + .1, p.z, 14, 0xc9e8f2, 6, .1, .6, 1.1); game.sound('drip', p, 1.1); if (under) { game.damage(pl, 10, null); shake = .7; } }
  }
}

// ---------------------------------------------------------------- HUD drawing
const map = $('map'), mg = map.getContext('2d');
let marks = [], tally = [], slotsOf = '';
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); e.className = cls; e.append(...kids); return e; };
function setupHud() {
  chart = new LevelMap(world); const ar = chart.follows ? 1 : chart.aspect; map.height = Math.round(Math.min(327, 279 / ar)); map.width = Math.round(map.height * ar); $('hud').style.setProperty('--ar', ar.toFixed(4));
  tally = game.sides.map(t => { const n = el('strong', ''), i = el('i', ''), flags = el('small', ''), bar = el('div', 'bar', i), s = el('div', `side ${TEAMS[t].key}`, el('span', 'emblem'), n, flags, bar); s.firstChild.dataset.s = TEAMS[t].shape; s.title = TEAMS[t].name; return { s, n, i, flags }; });
  const points = el('div', ''); points.id = 'points';
  marks = game.points.map(p => { const [a, b] = ['mark', 'pt'].map(c => el('div', c, el('span', '', p.id))); b.title = p.name; points.append(b); return { p, a, b }; }); $('marks').replaceChildren(...marks.map(m => m.a)); takeSides(points);
}
/** Arrange the HUD for the side the player is on: its score comes first. */
function takeSides(points = $('points')) {
  const { me } = game, many = game.teams > 2, all = [me, ...game.sides.filter(t => t !== me)].map(t => tally[t].s); $('tally').className = $('log').className = many ? 'many' : ''; $('hud').style.setProperty('--mine', TEAMS[me].hud);
  for (const [t, q] of tally.entries()) q.s.classList.toggle('me', t === me); $('tally').replaceChildren(...many ? [el('div', 'sides', ...all), points] : [all[0], points, all[1]]); arrows?.material.color.set(TEAMS[me].hud).lerp(new THREE.Color(0xffffff), .6);
}
const proj = V(), texts = {}, bends = {};
/** Text and position of a part of the HUD. The last word in a frame counts, and the page is only touched when it has changed. */
function put(id, v) { texts[id] = String(v); }
function bend(id, v) { bends[id] = v; }
const shown = {}; function flush() { for (const id in texts) if (shown[id] !== texts[id]) $(id).textContent = shown[id] = texts[id]; for (const id in bends) if (shown['~' + id] !== bends[id]) $(id).style.transform = shown['~' + id] = bends[id]; }
function drawHud() {
  const w = WEAPONS[pl.weapon], a = pl.ammo?.[pl.weapon]; if (!a) return; const ride = pl.vehicle, near = game.fleet && pl.alive && !ride && !pl.chute && game.fleet.nearby(pl);
  bend('hp', `scaleX(${clamp(pl.hp, 0, 100) / 100})`); put('hpn', Math.max(0, Math.ceil(pl.hp))); $('hud').classList.toggle('low', pl.hp < 35 && pl.alive);
  put('mag', pl.reloadT > 0 ? '··' : a[0]); put('res', a[1] === Infinity ? '∞' : a[1]); put('wname', pl.reloadT > 0 ? 'Reloading' : w.label); put('nades', pl.nades);
  if (w.tool) { put('mag', '–'); put('res', ''); } if (pl.healT > 0) put('wname', 'Bandaging');
  if (slotsOf !== pl.role + !!game.fleet) { slotsOf = pl.role + !!game.fleet; put('role', CLASSES[pl.role].name); $('slots').replaceChildren(...slots(pl.role).map((q, i) => { const e = el('span', '', `${i + 1} ${q.label ?? WEAPONS[q.weapon].label}`, el('em', '')); e.dataset.w = q.weapon ?? q.act; return e; })); }
  for (const e of $('slots').children) { const k = e.dataset.w, left = k === 'kit' ? pl.kitAt - game.time : k === 'heal' ? pl.selfAt - game.time : 0, full = k === 'kit' ? PACK[pl.role].wait : SELF.wait; e.classList.toggle('on', k === pl.weapon); e.classList.toggle('wait', left > 0); const s = left > 0 ? `${Math.ceil(left)} s` : ''; if (e.lastChild.textContent !== s) e.lastChild.textContent = s; e.style.setProperty('--left', left > 0 ? Math.min(1, left / full) : 0); }
  $('hud').classList.toggle('riding', !!ride); $('keys').hidden = !ride; const hull = w.tool && game.broken(pl, pl.yaw), say2 = [hull && (game.time - (hull.shockT ?? -9) < FIX.pause ? `The ${hull.spec.noun} is under fire` : `${pl.fixing && firing ? 'Repairing' : 'Hold fire to repair'} the ${hull.spec.noun}: ${Math.floor(hull.hp / hull.spec.hp * 100)}%`), near && `E  Get in the ${near.spec.noun}`].filter(Boolean).join('    '); $('prompt').hidden = !say2; put('prompt', say2);
  if (ride) { const t = game.fleet.cockpit.words(ride); bend('hp', `scaleX(${clamp(t.hp, 0, 1)})`); put('hpn', Math.max(1, Math.ceil(t.hp * 100))); $('hud').classList.toggle('low', t.hp < .35); put('mag', t.mag); put('res', ''); put('wname', t.gun); const sign = t.help.join(); if ($('keys').dataset.k !== sign) { $('keys').dataset.k = sign; $('keys').replaceChildren(...t.help.map(([k, d]) => el('span', '', el('b', '', k), ' ' + d))); } put('squad', t.name + (t.squad ? `. ${t.squad}` : '')); } else put('squad', 'Squad on you');
  flush(); drawTally();
  $('cross').classList.toggle('hit', hitT > 0); $('cross').classList.toggle('kill', killT > 0); $('hurt').style.opacity = clamp(hurtT * 1.6, 0, .8);
  if (hurtT > 0 && hurtFrom) { const an = Math.atan2(hurtFrom.pos.x - pl.pos.x, hurtFrom.pos.z - pl.pos.z) - (yaw + Math.PI); bend('hdir', `rotate(${-an}rad)`); $('hdir').style.opacity = hurtT * 2; } else $('hdir').style.opacity = 0;
  $('dead').hidden = pl.alive; $('squad').hidden = !game.squad && !ride;
  for (const { p, a } of marks) {
    proj.set(p.x, p.y + 7, p.z).project(camera); const vis = !(game.points.length > 16 && Math.hypot(p.x - camera.position.x, p.z - camera.position.z) > 130) && proj.z < 1 && Math.abs(proj.x) < .97 && Math.abs(proj.y) < .95; a.style.display = vis ? '' : 'none'; if (!vis) continue; const far = chart.follows ? clamp((camera.position.distanceTo(proj.set(p.x, p.y + 7, p.z)) - 60) / 90, 0, 1) : 0; proj.project(camera);
    a.style.transform = `translate(${(proj.x * .5 + .5) * wide}px,${(.5 - proj.y * .5) * high}px) translate(-50%,-50%) scale(${1 - far * .35})`; a.style.opacity = .88 - far * .4;
  }
  if (clock - mapT > .03 || clock < mapT) { mapT = clock; chart.draw(mg, map.width, map.height, game, { at: pl.pos, yaw }); } // 30 times a second is plenty for the map
}
/** Reinforcements and flags of every side. */
function drawTally() {
  for (const [t, q] of tally.entries()) { const sign = game.live[t] + ' ' + game.tickets[t] + ' ' + game.own[t]; if (q.sign === sign) continue; q.sign = sign; q.n.textContent = game.live[t] ? game.tickets[t] : 'Out'; q.i.style.transform = `scaleX(${game.tickets[t] / game.startTickets})`; q.flags.textContent = game.own[t]; q.s.classList.toggle('out', !game.live[t]); }
  for (const m of marks) { const { p, a, b } = m, hot = p.count.filter(Boolean).length > 1, sign = `${p.owner} ${p.side} ${(p.cap * 100).toFixed(1)} ${hot}`; if (m.sign === sign) continue; m.sign = sign; const c = teamOf(p.owner); for (const e of [a, b]) { e.style.setProperty('--c', c.hud); e.style.setProperty('--k', p.cap * 100 + '%'); e.style.setProperty('--kc', teamOf(p.side).hud); e.classList.toggle('hot', hot); e.classList.toggle('full', p.owner >= 0 && p.cap >= 1); e.firstChild.dataset.s = c.shape; } }
}
let spotI = 0; // Enemies in anyone's view show on the map; check one per frame.
function spot() {
  const F = game.fleet; if (F) { const all = [...game.soldiers, ...F.list]; for (let k = all.length / 50 | 0; k >= 0; k--) { const e = all[spotI = (spotI + 1) % all.length]; if (e.alive && !e.vehicle && e.team !== game.me && (game.soldiers.some(s => s.team === game.me && s.alive && (s.target === e || s.isPlayer && s.pos.distanceTo(e.pos) < 45 && game.sees(s, e))) || F.list.some(v => v.team === game.me && (v.target === e || v.driver && v.pos.distanceTo(e.pos) < 60 && F.sees(v, e))))) e.spot = game.time; } return; }
  const { me, size } = game, i = spotI = (spotI + 1) % (game.soldiers.length - size), e = game.soldiers[i < me * size ? i : i + size]; if (e.alive && game.soldiers.some(s => s.team === me && s.alive && (s.target === e || s.isPlayer && s.pos.distanceTo(e.pos) < 45 && game.sees(s, e)))) e.spot = game.time; }
/** With more than two sides in the field, a pale arrow floats over everyone on yours. */
let arrows = null; const am = new THREE.Matrix4();
function setupArrows() { arrows = null; if (game.teams < 3) return; arrows = new THREE.InstancedMesh(new THREE.ConeGeometry(.17, .3, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ toneMapped: false }), game.size + SQUADS + 20); arrows.frustumCulled = false; world.scene.add(arrows); }
function drawArrows() { if (!arrows) return; let n = 0; if (live()) for (const s of game.soldiers) if (s.team === game.me && s.alive && !s.isPlayer) { if (n < game.size + SQUADS + 5) { /* in a crowd the arrows right in front of the camera would fill the picture */ const k = game.crowd ? clamp((camera.position.distanceTo(s.pos) - 2) / 12, 0, 1) : 1; if (k > 0) arrows.setMatrixAt(n++, am.makeScale(k, k, k).setPosition(s.pos.x, s.pos.y + 2.2 + .15 * k, s.pos.z)); } } if (game.fleet && live()) for (const v of game.fleet.list) if (v.team === game.me && !v.driver) arrows.setMatrixAt(n++, am.makeTranslation(v.pos.x, v.pos.y + v.spec.h + .7, v.pos.z)); arrows.count = n; arrows.instanceMatrix.needsUpdate = true; }

// ---------------------------------------------------------------- screens
function show(name) { for (const s of ['menu', 'pause', 'over', 'deploy']) $(s).hidden = s !== name; $('hud').hidden = !!name && name !== 'pause' && name !== 'deploy'; document.body.classList.toggle('playing', !name); document.body.classList.toggle('choosing', name === 'deploy' || name === 'pause' && back === 'deploy'); }
async function start() {
  initAudio(); clearTimeout(pickT); await net?.fresh(); if (!await loadLevel(picked) || live()) return; const { bots, tickets } = numbers(picked); game.bots = bots; game.startTickets = tickets;
  game.diff = DIFF[diffName]; $('feed').replaceChildren(); $('log').replaceChildren(); if (!net) game.reset(true, side()); else if (!await net.enlist(game, picked, side())) return; pl = game.player; takeSides(); keys.clear(); firing = clicked = aiming = false; hands.reset(); hurtT = shake = 0; back = 'play'; deploy.attach(game, chart); opening = true;
  choose('Where do we start?', game.teams > 2 ? 'Hold more flags than the others. The last army standing wins.' : fill('Hold the flags and drain the {foe} army’s reinforcements.', game.me));
}
/** Open the deploy screen. The state changes first, or giving the mouse back would count as leaving the game. */
function choose(title, text) { state = 'deploy'; keys.clear(); firing = clicked = aiming = false; $('scope').hidden = true; $('dead').hidden = true; show('deploy'); if (locked()) document.exitPointerLock(); drawTally(); deploy.open(title, text); }
/** The player's soldier goes in, at a flag or at the base. */
function enter(p, ride) { game.role = deploy.role; if (game.link) { game.link.deploy(p, ride); return; } if (!(ride ? game.fleet.deploy(ride.kind, ride.yard) : game.deploy(p))) { if (ride) deploy.note('Something blocks that building. Try again or pick another.'); return; } arrive(ride); }
function arrive(ride) { const first = opening; opening = false; if (state === 'paused') { back = 'play'; return; } state = 'play'; show(null); lock(); if (first) say(game.teams > 2 ? 'Take the flags before the others do' : fill('Hold the flags. Drain the {foe} army’s reinforcements', game.me), TEAMS[game.me].key); else if (!ride && deploy.lost && deploy.choice !== deploy.wish) say(deploy.lost); deploy.lost = ''; }
function pause() { back = state; state = 'paused'; keys.clear(); firing = aiming = false; show('pause'); }
function resume() { initAudio(); state = back; if (back === 'deploy') { show('deploy'); deploy.layout(); $('dgo').focus({ preventScroll: true }); } else { show(null); lock(); } }
function leave() { net?.leave(); game.reset(false); state = 'menu'; back = 'play'; opening = false; $('scope').hidden = true; show('menu'); $('levels').querySelector(':checked')?.focus(); }
function finish(win) {
  if (game.over && state === 'menu') game.reset(false); // the battle behind the menu starts over
  if (!game.over || (!live() && state !== 'paused')) return; // left the battle in the meantime
  state = 'over'; back = 'play'; if (locked()) document.exitPointerLock(); $('scope').hidden = true; show('over'); [$('result').textContent, $('resline').textContent] = world.level.text[win ? 'win' : 'lose'].map(s => fill(s, game.me)); play(win ? 'good' : 'bad');
  $('standing').hidden = game.teams < 3; const rank = [...game.sides].sort((a, b) => game.outAt[b] - game.outAt[a] || game.tickets[b] - game.tickets[a] || game.own[b] - game.own[a]), clockOf = t => `${t / 60 | 0}:${String(t % 60 | 0).padStart(2, '0')}`;
  $('standing').replaceChildren(...rank.map(t => { const badge = el('span', 'emblem'); badge.dataset.s = TEAMS[t].shape; return el('li', TEAMS[t].key + (t === game.me ? ' me' : ''), badge, el('b', '', TEAMS[t].name), el('span', '', game.live[t] ? `${game.tickets[t]} left, ${game.own[t]} ${game.own[t] === 1 ? 'flag' : 'flags'}` : `out after ${clockOf(game.outAt[t])}`)); }));
  const top = game.soldiers.filter(s => !s.extra && (s.i < game.bots || s.isPlayer || game.people?.has(s.nid))).sort((a, b) => b.kills - a.kills || a.deaths - b.deaths), rows = top.slice(0, 6); if (!rows.includes(pl)) rows.push(pl);
  $('score').replaceChildren(...rows.map(s => { const r = document.createElement('tr'); r.className = TEAMS[s.team].key + (s.isPlayer ? ' me' : ''); for (const v of [top.indexOf(s) + 1, s.name, s.kills, s.deaths]) { const c = document.createElement('td'); c.textContent = v; r.append(c); } return r; }));
}
$('menu').onsubmit = e => { e.preventDefault(); start(); };
$('again').onclick = start; $('resume').onclick = resume; $('quit').onclick = $('tomenu').onclick = leave;
for (const b of document.querySelectorAll('[data-diff]')) b.onclick = () => { diffName = b.dataset.diff; document.querySelectorAll('[data-diff]').forEach(o => o.setAttribute('aria-pressed', o === b)); };
const pics = [...document.querySelectorAll('[data-pic]')], showPic = () => { for (const b of pics) b.setAttribute('aria-pressed', b.dataset.pic === quality.mode); }; for (const b of pics) b.onclick = () => { quality.choose(b.dataset.pic); showPic(); }; showPic();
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
function pick(id) { picked = id; try { localStorage.setItem('lxd-level', id); } catch { /* private mode */ } describe(); clearTimeout(pickT); pickT = setTimeout(() => loadLevel(id), 180); } // arrow keys can run through the cards
const choosePlace = id => { picked = id; const i = $('levels').querySelector(`[value="${id}"]`); if (i) i.checked = true; describe(); };
/** Numbers for a match: the player's own for each level, the usual ones, or those of the server. places: soldiers in each army at most. */
let own = {}; try { own = JSON.parse(localStorage.getItem('lxd-numbers')) ?? {}; } catch { /* private mode, or something else in there */ }
const sound = (v, { min, max }, usual) => Number.isInteger(v) && v >= min && v <= max ? v : usual, usual = id => { const { size = 12, tickets } = LEVELS.find(l => l.id === id); return { bots: size, tickets }; };
function numbers(id) { const u = usual(id), there = net?.numbers(id); if (there) return there; const bots = sound(own[id]?.bots, BOTS, u.bots); return { bots, places: bots, tickets: sound(own[id]?.tickets, TICKETS, u.tickets) }; }
function setNumbers(v) { if (!net?.numbers(picked)) { if (v) own[picked] = v; else delete own[picked]; try { localStorage.setItem('lxd-numbers', JSON.stringify(own)); } catch { /* private mode */ } } }
for (const k of ['bots', 'tickets']) { $(k).onkeydown = e => e.stopPropagation(); $(k).onchange = () => { if (!$('bots').checkValidity() || !$('tickets').checkValidity()) return; setNumbers({ bots: +$('bots').value, tickets: +$('tickets').value }); if (!net?.numbers(picked)) describe(); }; }
$('usual').onclick = () => { setNumbers(null); describe(); const u = usual(picked); $('bots').value = u.bots; $('tickets').value = u.tickets; };
/** The army asked for. It is remembered even where a level does without it; there the player is with green. */
let army = 0; try { army = Math.max(0, TEAMS.findIndex(t => t.key === localStorage.getItem('lxd-team'))); } catch { /* private mode */ }
const card = () => LEVELS.find(l => l.id === picked), side = () => army < (card().sides ?? 2) ? army : 0;
const chips = TEAMS.map((t, i) => {
  const r = el('input', ''), badge = el('span', 'emblem'), room = el('small', ''), e = el('label', t.key, r, badge, el('b', '', t.name), room); r.type = 'radio'; r.name = 'team'; r.value = t.key; badge.dataset.s = t.shape;
  r.onclick = () => { army = i; try { localStorage.setItem('lxd-team', t.key); } catch { /* private mode */ } describe(); }; return { e, r, room };
}), missing = el('p', ''); missing.setAttribute('role', 'status'); $('teams').append(...chips.map(c => c.e), missing);
function describe() {
  const { hint, sides = 2, homes } = card(), me = side(), n = numbers(picked), size = n.bots, there = !!net?.numbers(picked);
  $('bots').value = n.bots; $('tickets').value = n.tickets; Object.assign($('bots'), { min: there ? 0 : BOTS.min, max: BOTS.max }); Object.assign($('tickets'), TICKETS); $('setup').hidden = $('setup').disabled = there && !net.admin(); chips.forEach(({ e, r, room }, i) => { e.hidden = r.disabled = i >= sides; r.checked = i === me; room.textContent = homes?.[i] ?? ''; });
  missing.hidden = army === me; missing.textContent = `No ${TEAMS[army].name} army in this level. You are with ${TEAMS[me].name}.`; $('play').dataset.team = TEAMS[me].key; if (!$('play').disabled) busy(false);
  $('hint').textContent = hint; $('evk').hidden = !card().vehicles; $('count').textContent = sides > 2 ? `${sides * size} plastic soldiers in ${['', '', '', 'three', 'four'][sides]} armies. Pick a place to fight over.` : `${sides * size} plastic soldiers. Pick a place to fight over.`;
  $('rule').textContent = sides > 2 ? 'Stand by a flag to capture it. Every melted soldier costs a reinforcement, every side with fewer flags than the leader keeps losing more, and a side with none left is out.' : 'Stand by a flag to capture it. The side holding fewer flags loses reinforcements, and so does every melted soldier.';
}
/** Make this the loaded level. Resolves to false when it failed or another level was asked for meanwhile. */
async function loadLevel(id) {
  const n = ++wanted; $('trouble').hidden = true; const want = numbers(id); if (world?.level.id === id && game.size === want.places) { busy(false); return true; }
  busy(true);
  try {
    const level = { ...await fetchLevel(id), teamSize: want.places }; await new Promise(r => setTimeout(r, 30)); // let the button repaint before the build blocks the page
    if (n !== wanted) return false;
    const going = () => n === wanted; unload(); const w = await buildStage(level, environment, async done => { $('play').textContent = `Setting up the rooms… ${Math.round(done * 90)}%`; await new Promise(r => setTimeout(r)); return n === wanted; }); if (!w) return false; field = w.field; fx = new FX(w.scene, field, (level.teams ?? 2) * (level.teamSize ?? 12) > 60); game = new (net?.Mirror ?? Game)(w.scene, w, fx, hooks); hands = new (net?.Hands ?? Control)(game, { play, kick(w) { shake = Math.max(shake, w.recoil * 5); } }); if (game.crowd) fx.skip = (x, z) => w.plan && !w.plan.shows(x, z) || Math.hypot(x - camera.position.x, z - camera.position.z) > 110; fed = 0; pl = game.player; w.shadow.only = game.ranks.shades; renderer.toneMappingExposure = level.lighting.exposure; camera.far = (level.far ?? 11) * S; camera.updateProjectionMatrix();
    drops = w.drips.map((l, i) => { const m = new THREE.Mesh(dropGeo, dropMat); m.visible = false; w.scene.add(m); return { l, m, wait: 1 + i * .7, v: 0 }; });
    world = w; tune(); setupHud(); setupArrows(); world = null; $('play').textContent = 'Setting up the picture…'; const own = game; own.ranks.draw([], camera);
    if (!await warmUp(renderer, w, camera, own.fleet?.samples() ?? [], going)) { own.dispose(); w.dispose(); renderer.renderLists.dispose(); if (game === own) { game = pl = fx = field = chart = arrows = null; drops = []; marks = []; } return false; } world = w;
    await rehearse(); if (!going()) return false;
    opening = false; aiming = firing = false; hurtFrom = null; state = 'menu'; photo = id; busy(false); return true;
  } catch (e) { console.error(e); if (n === wanted) { busy(false); $('trouble').hidden = false; } return false; }
}
/** Browsers prepare a style when it is first drawn, which can hold up the picture for a tenth of a second. So every part of the HUD and the deploy screen is shown once behind the menu, all but invisible. */
let rehearsed = false; async function rehearse() {
  if (rehearsed || state !== 'menu' || document.hidden) return; rehearsed = true; const hud = $('hud'), cross = $('cross'), two = () => Promise.race([new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))), new Promise(r => setTimeout(r, 300))]);
  const extra = ['green', 'tan', 'blue', 'red'].map(k => { const e = el('div', 'mine', el('b', k, 'Moss'), el('i', '', 'headshot')); return e; }), set = (on, hit, kill) => { cross.classList.toggle('hit', hit); cross.classList.toggle('kill', kill); for (const k of ['hurt', 'hdir']) $(k).style.opacity = on ? .8 : 0; };
  for (const k of ['hud', 'scope', 'deploy']) { $(k).style.opacity = .012; $(k).inert = true; } hud.hidden = $('dead').hidden = false; $('feed').append(...extra); $('deadby').textContent = 'You melted'; drawTally(); chart.draw(mg, map.width, map.height, game); const flags = Array.from({ length: 10 }, (_, i) => marks[i % marks.length]).flatMap((m, i) => [m.a, m.b].map(e => { const c = e.cloneNode(true); c.classList.toggle('full', i > 4); c.classList.add('hot'); c.style.display = ''; c.style.transform = `translate(${innerWidth - 60 - i % 5 * 50}px,${200 + (i / 5 | 0) * 60}px) translate(-50%,-50%) scale(${i % 3 ? .83 : 1})`; c.style.opacity = .7; c.style.setProperty('--k', '40%'); c.style.setProperty('--kc', '#fff'); c.firstChild.dataset.s = ['circle', 'square', 'shield', 'diamond', 'ring'][i % 5]; return c; })); $('marks').append(...flags);
  set(true, true, false); await two(); set(true, false, true); await two(); $('scope').hidden = false; await two(); $('scope').hidden = true;
  if (state === 'menu' && game) { deploy.attach(game, chart); $('deploy').hidden = false; deploy.layout(); const c = $('dmap'); if (c.width) chart.draw(c.getContext('2d'), c.width, c.height, game, { m: 1, flags: false, names: true, yards: false }); await two(); await two(); }
  set(false, false, false); for (const e of [...extra, ...flags]) e.remove(); $('dead').hidden = true; if (state === 'menu') { hud.hidden = true; $('deploy').hidden = true; } for (const k of ['hud', 'scope', 'deploy']) { $(k).style.opacity = ''; $(k).inert = false; }
}
function unload() { if (!world) return; game.dispose(); arrows = null; world.dispose(); renderer.renderLists.dispose(); world = game = pl = fx = field = chart = null; drops = []; marks = []; }
function busy(on) { $('play').disabled = on; $('play').textContent = on ? 'Setting up the room…' : `Join the ${TEAMS[side()].name} army`; }
function paint(cam) { world.shadow.before(renderer); renderer.render(world.scene, cam); }
/** Leave out what this camera cannot see. */
function view(cam) { world.cull(cam); const { plan } = world; game.ranks.draw(game.soldiers, cam, plan && ((x, z) => plan.shows(x, z))); if (plan) for (const p of game.points) p.mast.visible = plan.shows(p.x, p.z); if (plan && game.fleet) for (const v of game.fleet.list) { const { x, z } = v.pos, w = v.spec.w; v.m.visible = world.plan.shows(x, z) || world.plan.shows(x + w, z) || world.plan.shows(x - w, z) || world.plan.shows(x, z + w) || world.plan.shows(x, z - w); } }
/** Once a level is up, its card shows a real picture of it. */
function takePhoto() {
  const c = world.level.thumbCamera, t = thumbs[photo], g = t.getContext('2d'), v = renderer.domElement, ar = t.width / t.height; photo = null;
  const cam = new THREE.PerspectiveCamera(c.fov, ar, .1, camera.far); cam.position.set(...c.position).multiplyScalar(S); cam.lookAt(look.set(...c.lookAt).multiplyScalar(S));
  const w = Math.min(v.width, v.height * ar), h = w / ar; renderer.setViewport(0, 0, w / ratio, h / ratio); view(cam); paint(cam); g.imageSmoothingQuality = 'high'; g.drawImage(v, 0, v.height - h, w, h, 0, 0, t.width, t.height); renderer.setViewport(0, 0, innerWidth, innerHeight);
}

// ---------------------------------------------------------------- loop
let last = performance.now(), clock = 0, mapT = 0;
let free = null; // debug camera
function frame(now) {
  requestAnimationFrame(frame); const raw = (now - last) / 1000, dt = clamp(raw, .001, .05); last = now; if (!world) return;
  if (state !== 'paused' || game.link) {
    clock += dt; if (state === 'play') updatePlayer(dt); game.listener.copy(camera.position); game.listenRight = right; game.echo(); if (!opening || game.link) game.update(dt); world.update(dt, clock); updateDrops(dt); fx.update(dt); updateCamera(dt, clock); drawArrows(); if (live() && !opening && !game.link) spot(); if (state === 'play') drawHud(); net?.draw(game, camera, state);
    if (state === 'play' && !pl.alive && !game.over && (deadT += dt) > 1.1) choose($('deadby').textContent, 'Pick where the next soldier comes in.');
    if (state === 'deploy') { drawTally(); deploy.tick(); }
    hitT -= dt; hurtT -= dt; killT -= dt; shake = Math.max(0, shake - dt * 2.4);
    if (state === 'play') quality.frame(raw);
  }
  if (free || state !== 'paused') world.aimSun(!free && live() && !opening ? pl.pos : null, free ? free.position : camera.position);
  if (photo) takePhoto();
  if (free) { camera.position.copy(free.position); camera.quaternion.copy(free.quaternion); camera.fov = free.fov; camera.updateProjectionMatrix(); }
  view(camera); paint(camera);
}
/** Debug camera in metres: {position:[x,y,z], lookAt:[x,y,z] or quaternion:[x,y,z,w], fov: vertical degrees}. null gives the game its camera back. */
function freeCam(o) {
  if (!o) { free = null; return; } const c = new THREE.PerspectiveCamera(); c.position.set(...o.position).multiplyScalar(S);
  if (o.quaternion) c.quaternion.set(...o.quaternion).normalize(); else c.lookAt(V(...o.lookAt).multiplyScalar(S)); free = { position: c.position, quaternion: c.quaternion, fov: o.fov ?? 60 };
}
describe(); show('menu'); net?.attend({ changed: describe, start, level: () => picked }); $('boot').remove(); requestAnimationFrame(frame); loadLevel(picked);
if (new URLSearchParams(location.search).has('debug')) window.__game = {
  get game() { return game; }, get world() { return world; }, get scene() { return world?.scene; }, get field() { return field; }, get state() { return state; }, set state(v) { state = v; }, get wanted() { return picked; },
  camera, keys, renderer, quality, S, deploy, draw() { view(camera); paint(camera); }, get side() { return side(); },
  /** Pick an army by number, as its button in the menu does; it takes effect with the next start(). */
  pickTeam(i) { chips[i].r.click(); },
  /** Start a match and go straight in at the base. */
  async start() { await start(); if (state === 'deploy') enter(null); },
  height: (x, z, y) => field.height(x, z, y), look(y, p) { yaw = y; pitch = p; }, set fire(v) { firing = v; clicked = v; }, set aim(v) { aiming = v; }, updatePlayer,
  /** Load a level by id, as picking its card does. */
  load(id) { picked = id; const i = $('levels').querySelector(`[value="${id}"]`); if (i) i.checked = true; show('menu'); state = 'menu'; back = 'play'; opening = false; describe(); return loadLevel(id); },
  freeCam, hideSoldiers(on) { game.troops.visible = fx.group.visible = !on; }, hideProps(on) { game.props.visible = !on; }, hideHud(on) { document.body.classList.toggle('bare', on); },
  /** Sites of war factories and airports: what is wrong with them. */
  sites() { return game.fleet?.report() ?? []; },
  /** Distance from each base to each flag, in units; null means no way there. */
  routes() { return game.points.map(p => ({ id: p.id, y: +(p.y / S).toFixed(2), room: p.cells.length, from: game.base.map(b => { const d = b.map(c => p.flow.dist[c]); return !d.length || Math.max(...d) > 1e8 ? null : Math.round(Math.min(...d)); }) })); },
};
