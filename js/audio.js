// All sounds are synthesised; there are no audio files.
let ac, master, noise, muted = false, busy = 0, crowd = false, shots = [];
const GUNS = new Set(['rifle', 'mg', 'sniper']);
/** In a big battle only the guns that stand out are played: the more shots sound already, the louder a new one must be. At most ten at a time. */
export function crowded(on) { crowd = on; shots = []; }
export function initAudio() {
  if (ac) { ac.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ac = new AC(); master = ac.createGain(); master.gain.value = .5;
  const comp = ac.createDynamicsCompressor(); master.connect(comp); comp.connect(ac.destination);
  noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
export function toggleMute() { muted = !muted; if (master) master.gain.value = muted ? 0 : .5; return muted; }
function out(vol, pan) { const g = ac.createGain(); g.gain.value = vol; const p = ac.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(master); return g; }
function burst(dst, type, f0, f1, len, vol, q = .7) {
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime; s.buffer = noise; s.loop = true;
  f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); s.connect(f); f.connect(g); g.connect(dst); s.start(t, Math.random()); s.stop(t + len);
  busy++; s.onended = () => busy--;
}
function tone(dst, type, f0, f1, len, vol, delay = 0) {
  const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + delay; o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(g); g.connect(dst); o.start(t); o.stop(t + len);
}
export function play(name, vol = 1, pan = 0) {
  if (!ac || muted || vol < .02 || (busy > 28 && vol < .5)) return;
  if (crowd && GUNS.has(name) && vol < .75) { const t = ac.currentTime; shots = shots.filter(q => q > t); if (shots.length > 9 || vol < .03 + shots.length * .035) return; shots.push(t + .12); }
  const d = out(vol, Math.max(-1, Math.min(1, pan))), r = .92 + Math.random() * .16;
  switch (name) {
    case 'rifle': burst(d, 'bandpass', 2400 * r, 500, .13, .9); tone(d, 'triangle', 210 * r, 60, .08, .5); break;
    case 'mg': burst(d, 'bandpass', 1700 * r, 400, .11, .9); tone(d, 'square', 130 * r, 50, .06, .25); break;
    case 'sniper': burst(d, 'lowpass', 5000, 300, .45, 1); tone(d, 'triangle', 260, 40, .2, .8); break;
    case 'rocket': burst(d, 'bandpass', 500, 1800, .5, .8); break;
    case 'cannon': burst(d, 'lowpass', 2600, 90, .5, 1.5); tone(d, 'sine', 150, 34, .35, 1.2); break;
    case 'bomb': tone(d, 'sine', 1500, 420, .8, .22); break;
    case 'motor': burst(d, 'lowpass', 260 * r, 160, .3, .5, 2); tone(d, 'sawtooth', 62 * r, 58, .28, .1); break;
    case 'prop': burst(d, 'bandpass', 210 * r, 190, .3, .5, 3); tone(d, 'sawtooth', 96 * r, 94, .28, .09); break;
    case 'boom': burst(d, 'lowpass', 1500, 60, .9, 1.6); tone(d, 'sine', 110, 28, .6, 1.4); break;
    case 'click': tone(d, 'square', 900, 500, .03, .25); break;
    case 'reload': tone(d, 'square', 500, 300, .04, .2); tone(d, 'square', 700, 900, .04, .2, .14); break;
    case 'hit': tone(d, 'triangle', 1500, 1100, .05, .4); break;
    case 'kill': tone(d, 'triangle', 900, 900, .06, .4); tone(d, 'triangle', 1350, 1350, .1, .4, .07); break;
    case 'hurt': burst(d, 'lowpass', 900, 200, .12, .8); break;
    case 'drip': tone(d, 'sine', 500 * r, 1500 * r, .07, .5); burst(d, 'highpass', 2500, 5000, .09, .15); break;
    case 'hum': burst(d, 'bandpass', 420 * r, 380, .42, .5, 3); tone(d, 'sawtooth', 118, 116, .4, .07); break;
    case 'step': burst(d, 'lowpass', 700 * r, 200, .05, .25); break;
    case 'pickup': [523, 659, 784].forEach((f, i) => tone(d, 'triangle', f, f, .1, .35, i * .06)); break;
    case 'good': [392, 523, 659].forEach((f, i) => tone(d, 'sawtooth', f, f, .16, .16, i * .11)); break;
    case 'bad': [440, 349, 294].forEach((f, i) => tone(d, 'sawtooth', f, f, .18, .16, i * .12)); break;
  }
}
