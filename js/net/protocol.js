// What client and server say to each other. Seldom things travel as JSON text, everything that flows all the time as the bytes described here.
// A socket delivers in order and loses nothing, so changes are sent against what this client was sent last; nobody has to confirm anything.
import { WEAPONS, CLASSES } from '../classes.js';
import { KINDS } from '../vehicles/specs.js';

export { KINDS };

export const TICK = 30, EVERY = 2;      // steps per second on the server; one snapshot every so many steps
export const MAX_TEXT = 1024, MAX_BYTES = 1024, MAX_MOVES = 30; // longest message a client may send; most moves in one of them
export const NAME = { min: 2, max: 16 }, CHAT = 120;
export const ARMS = Object.keys(WEAPONS), ROLES = Object.keys(CLASSES), SHOTS = ['rocket', 'nade', 'shell', 'bomb'];
/** Keys of a move, one bit each, and the key code that stands for it. */
export const KEYS = ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'ShiftLeft', 'Space', 'ControlLeft'], SAME = { ArrowUp: 'KeyW', ArrowDown: 'KeyS', ArrowLeft: 'KeyA', ArrowRight: 'KeyD' };
export const FIRE = 1 << 7, CLICK = 1 << 8, AIM = 1 << 9;
/** What a move can do besides: 1 to 3 are the slots of the class. */
export const ACT = { none: 0, slot: 1, reload: 4, nade: 5, enter: 6, leave: 7, squad: 8, follow: 9, last: 9 };

/** Places are sent in 1/32 of a game unit, angles in parts of a full turn. */
export const Q = 32, UP = 8, turn8 = a => Math.round(a / (Math.PI * 2) * 256) & 255, turn16 = a => Math.round(a / (Math.PI * 2) * 65536) & 65535, from8 = v => v * Math.PI / 128, from16 = v => v * Math.PI / 32768;
export const tilt8 = a => Math.max(-127, Math.min(127, Math.round(a / Math.PI * 127))), fromTilt = v => v / 127 * Math.PI;

export class Writer {
  constructor(size = 4096) { this.b = new ArrayBuffer(size); this.v = new DataView(this.b); this.n = 0; }
  room(k) { if (this.n + k <= this.b.byteLength) return; const b = new ArrayBuffer(Math.max(this.b.byteLength * 2, this.n + k)); new Uint8Array(b).set(new Uint8Array(this.b)); this.b = b; this.v = new DataView(b); }
  u8(x) { this.room(1); this.v.setUint8(this.n++, x); } i8(x) { this.room(1); this.v.setInt8(this.n++, x); }
  u16(x) { this.room(2); this.v.setUint16(this.n, x); this.n += 2; } i16(x) { this.room(2); this.v.setInt16(this.n, x); this.n += 2; }
  u32(x) { this.room(4); this.v.setUint32(this.n, x); this.n += 4; } f32(x) { this.room(4); this.v.setFloat32(this.n, x); this.n += 4; }
  str(s) { const b = new TextEncoder().encode(s).subarray(0, 255); this.u8(b.length); this.room(b.length); new Uint8Array(this.b).set(b, this.n); this.n += b.length; }
  /** A place, 6 bytes. */
  at(p) { this.u16(cap(p.x * Q + 32768)); this.u16(cap((p.y + UP) * Q)); this.u16(cap(p.z * Q + 32768)); }
  patch8(at, x) { this.v.setUint8(at, x); } patch16(at, x) { this.v.setUint16(at, x); }
  /** What was written, as a buffer of its own; the writer starts over. */
  take() { const r = this.b.slice(0, this.n); this.n = 0; return r; }
}
export const cap = v => Math.max(0, Math.min(65535, Math.round(v)));
/** Throws a RangeError when a message is too short. */
export class Reader {
  constructor(b) { this.v = b instanceof DataView ? b : new DataView(b); this.n = 0; }
  get left() { return this.v.byteLength - this.n; }
  u8() { return this.v.getUint8(this.n++); } i8() { return this.v.getInt8(this.n++); }
  u16() { this.n += 2; return this.v.getUint16(this.n - 2); } i16() { this.n += 2; return this.v.getInt16(this.n - 2); }
  u32() { this.n += 4; return this.v.getUint32(this.n - 4); } f32() { this.n += 4; return this.v.getFloat32(this.n - 4); }
  str() { const l = this.u8(), s = new TextDecoder().decode(new Uint8Array(this.v.buffer, this.v.byteOffset + this.n, l)); this.n += l; return s; }
  at(o = {}) { o.x = (this.u16() - 32768) / Q; o.y = this.u16() / Q - UP; o.z = (this.u16() - 32768) / Q; return o; }
}

// ---------------------------------------------------------------- moves, from the client: seq u32, view u32 (server time of the picture on screen), count u8, then the moves
/** move: { dt: whole milliseconds 1..50, bits, yaw: turn16, pitch: i16, act, aim: place or null }. */
export function writeMoves(w, seq, view, moves) {
  w.u32(seq); w.u32(view); w.u8(moves.length);
  for (const m of moves) { w.u8(m.dt); w.u16(m.bits | (m.aim ? 1 << 15 : 0)); w.u16(m.yaw); w.i16(m.pitch); w.u8(m.act); if (m.aim) w.at(m.aim); }
  return w.take();
}
/** Answers null for anything that is not exactly a list of valid moves. */
export function readMoves(b) {
  try {
    const r = new Reader(b), seq = r.u32(), view = r.u32(), n = r.u8(), moves = []; if (!n || n > MAX_MOVES) return null;
    for (let i = 0; i < n; i++) { const dt = r.u8(), bits = r.u16(), yaw = r.u16(), pitch = r.i16(), act = r.u8(), aim = bits >> 15 ? r.at() : null; if (dt < 1 || dt > 50 || act > ACT.last) return null; moves.push({ seq: seq + i >>> 0, dt, bits: bits & 0x7fff, yaw, pitch, act, aim }); }
    return r.left ? null : { view, moves };
  } catch { return null; }
}
export const pitch16 = p => Math.max(-32767, Math.min(32767, Math.round(p / Math.PI * 32767))), fromPitch = v => v / 32767 * Math.PI;
/** The keys of a move as the set that js/control.js reads. */
export function keysOf(bits, set) { set.clear(); for (let i = 0; i < KEYS.length; i++) if (bits >> i & 1) set.add(KEYS[i]); return set; }
export function bitsOf(keys) { let b = 0; for (const k of keys) { const i = KEYS.indexOf(SAME[k] ?? k); if (i >= 0) b |= 1 << i; } return b; }

// ---------------------------------------------------------------- snapshots, to the client: time u32, then parts, each led by its number
export const PART = { end: 0, soldiers: 1, vehicles: 2, gone: 3, points: 4, tickets: 5, kits: 6, squads: 7, rover: 8, own: 9, events: 10, clock: 11 };
/** Soldier: which fields follow. */
export const M = { near: 1, far: 2, yNear: 4, yFar: 8, yaw: 16, pitch: 32, state: 64 };
export const ST = { alive: 1, grounded: 2, down: 4, seated: 8, chute: 16, spotted: 32, back: 64, follow: 128, busy: 1 << 11, aims: 1 << 14, works: 1 << 15 }; // bits 8 to 10: weapon, 12 and 13: class
/** Vehicle: which fields follow. */
export const C = { fresh: 1, near: 2, far: 4, yNear: 8, yFar: 16, yaw: 32, tilt: 64, aim: 128, hp: 256, state: 512 };
/** Events of a snapshot. */
export const EV = { tracer: 1, sound: 2, emit: 3, blast: 4, shot: 5, kill: 6, wreck: 7, shake: 8, hit: 9, hurt: 10, squad: 11, out: 12, built: 13, newSound: 14, newStyle: 15 };
