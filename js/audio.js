// All sounds are synthesised; there are no audio files. synth() computes every variant once, in a worker, and play() only starts a finished buffer.
//
//   voice:  buffer > muffling filter > gain > pan > bus, and gain > send > room reverb
//   buses:  world (soft compressor, steps back while the player shoots), own, both > master > limiter > clip guard > speakers
//
// play(name, vol, pan, dist, rate): dist in game units and rate (pitch and speed) are optional.

/** Self-contained, because its source text is also the worker's program. Gives render() and room(), generators which pause between layers. */
function synth() {
  const RATE = 44100, TAU = Math.PI * 2;
  const random = a => () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  let r = random(1), o, loop; const j = (x, k = .1) => x * (1 + (r() - .5) * 2 * k);

  // ---- layers, added to o. t: start, att: attack, tau: decay time constant, all in seconds.
  /** Noise through a filter sliding from f0 to f1. */
  function noise(t, mode, f0, f1, q, att, tau, amp) {
    const a = t * RATE | 0, n = Math.min(o.length - a, (att + tau * 7.5) * RATE | 0), up = Math.max(1, att * RATE), k = Math.exp(-1 / (tau * RATE)), R = 1 / q; let e = 1, s1 = 0, s2 = 0, g = 0, h = 0;
    for (let i = 0; i < n; i++) {
      if (!(i & 15)) { g = Math.tan(Math.PI * Math.min(.45, (f1 + (f0 - f1) * Math.exp(-i / (tau * 1.2 * RATE))) / RATE)); h = 1 / (1 + g * (g + R)); }
      const x = r() * 2 - 1, v3 = x - s2, v1 = h * (s1 + g * v3), v2 = s2 + g * v1; s1 = 2 * v1 - s1; s2 = 2 * v2 - s2;
      o[a + i] += (mode === 'lp' ? v2 : mode === 'bp' ? v1 * R : x - R * v1 - v2) * amp * (i < up ? i / up : e *= k);
    }
  }
  /** A tone sliding from f0 to f1 with time constant slide; soft > 0 adds odd harmonics. */
  function tone(t, f0, f1, slide, att, tau, amp, soft = 0) {
    const a = t * RATE | 0, n = Math.min(o.length - a, (att + tau * 7.5) * RATE | 0), up = Math.max(1, att * RATE), k = Math.exp(-1 / (tau * RATE)), kf = Math.exp(-1 / (slide * RATE)); let e = 1, p = 0, d = f0 - f1;
    for (let i = 0; i < n; i++) { let y = Math.sin(p); if (soft) y = y * (1 + soft) / (1 + soft * Math.abs(y)); o[a + i] += y * amp * (i < up ? i / up : e *= k); p += TAU * (f1 + d) / RATE; d *= kf; }
  }
  /** A struck body: PLASTIC is short and hollow, METAL rings. */
  const PLASTIC = [1, 1.58, 2.41, 3.7], METAL = [1, 2.76, 4.07, 5.4, 6.8];
  function strike(t, f, tau, amp, body = PLASTIC) {
    body.forEach((m, i) => tone(t, f * m * j(1, .015), f * m, .01, .0004, tau / (1 + i * .45), amp / (1 + i * .7)));
    noise(t, 'hp', 3200, 2400, .8, .0002, .0018, amp * .8);
  }
  /** Rocking, hopping bits that come to rest. */
  const scatter = (t, n, span, lo, hi, tau, amp) => { for (let i = 0; i < n; i++) { const u = Math.pow((i + r() * .9) / n, 1.25); strike(t + u * span, lo * Math.pow(hi / lo, r()), j(tau, .4), amp * (1 - u * .8) * (.4 + r() * .6)); } };
  /** A wooden bar, for the signals. */
  const bar = (t, f, tau, amp) => { tone(t, f, f, 1, .002, tau, amp); tone(t, f * 3.95, f * 3.95, 1, .001, tau * .22, amp * .3); noise(t, 'bp', f * 5, f * 4, 1, .0005, .004, amp * .35); };
  // ---- layers of a loop: everything repeats exactly after o.length.
  const whole = f => Math.max(1, Math.round(f * o.length / RATE)) * TAU / o.length;
  function* drone(f, parts, wob, depth, amp) { const w = whole(f), m = whole(wob), to = o; for (let i = 0; i < to.length; i++) { if (i % 30000 === 29999) yield; let y = 0; for (let k = 0; k < parts.length; k++) y += Math.sin(w * (k + 1) * i + k * k) * parts[k]; to[i] += y * amp * (1 - depth * (.5 + .5 * Math.sin(m * i))); } }
  function air(mode, f, q, wob, depth, amp) {
    const m = whole(wob), n = o.length, x = RATE * .2 | 0, keep = o, b = o = new Float32Array(n + x); noise(0, mode, f, f, q, .0001, 1e4, amp); o = keep;
    for (let i = 0; i < n; i++) { const u = i / x, y = i < x ? b[i] * Math.sin(u * Math.PI / 2) + b[n + i] * Math.cos(u * Math.PI / 2) : b[i]; o[i] += y * (1 - depth * (.5 + .5 * Math.sin(m * i))); }
  }
  /** Cylinders firing one after the other, no two alike. */
  function putter(hz, f, tau, amp) {
    const n = o.length, c = Math.round(hz * n / RATE), d = tau * 6 * RATE | 0;
    for (let k = 0; k < c; k++) { const a = (k + (r() - .5) * .07) / c * n + n | 0, v = amp * j(1, .22) * (k % 4 ? 1 : 1.35), ff = f * j(1, .05); let s = 0; for (let i = 0; i < d; i++) { const e = Math.exp(-i / (tau * RATE)) * Math.min(1, i / 40); s += .12 * (r() * 2 - 1 - s); o[(a + i) % n] += (Math.sin(TAU * ff * i / RATE) + s * 1.6) * e * v; } }
  }

  // ---- the sounds: [seconds, variants, drive, layers]. Each layer is a function, so that the work can be cut between them.
  const list = {
    // Guns: crack, body, thump, tail, and the working of the action.
    rifle: [.6, 5, 1.6, () => [() => noise(0, 'hp', 4200, 2800, .8, .0003, j(.009), 1.5), () => noise(0, 'bp', j(2700), 1000, .8, .0004, j(.03), 2.6), () => tone(0, j(240), 92, .018, .0006, .028, .75), () => noise(.004, 'bp', 1900, 620, .6, .004, j(.1), .55), () => { strike(j(.047), j(2900), .009, .13, METAL); strike(j(.072), j(2150), .008, .09); }]],
    smg: [.3, 5, 1.3, () => [() => noise(0, 'hp', 5200, 4200, .8, .0002, j(.0035), .9), () => noise(0, 'bp', j(3300), 1500, 1.1, .0004, j(.016), 1.7), () => tone(0, j(390), 170, .014, .0005, .02, .6, .6), () => noise(.003, 'bp', 1700, 900, .7, .003, j(.045), .26), () => strike(j(.03), j(1750), .014, .34)]],
    sniper: [1.75, 3, 2.1, () => [() => noise(0, 'hp', 2600, 1700, .7, .0002, .012, 1.3), () => noise(0, 'lp', 5600, 420, .7, .0005, j(.07), 1.5), () => tone(0, j(165), 41, .045, .0008, .11, 1.3), () => noise(.01, 'lp', 1500, 240, .7, .01, j(.34), .5), () => noise(j(.17), 'bp', 1000, 480, .8, .012, .11, .22), () => { strike(.72, 1480, .016, .07, METAL); noise(.76, 'bp', 1900, 2600, 2, .03, .02, .05); strike(.9, 1120, .018, .09, METAL); }]],
    mg: [.5, 5, 2, () => [() => noise(0, 'lp', 2600, 700, .7, .0006, .009, .9), () => noise(0, 'bp', j(640), 260, .8, .001, j(.04), 2), () => tone(0, j(135), 54, .035, .001, .06, 1.4), () => strike(.003, j(430, .07), .06, .36, METAL), () => noise(.01, 'lp', 1100, 260, .7, .006, .09, .35)]],
    cannon: [1.9, 3, 2.2, () => [() => noise(0, 'lp', 7000, 500, .7, .0003, .026, 1.5), () => tone(0, j(112), 31, .07, .001, j(.21), 1.5), () => noise(0, 'lp', 1500, 100, .8, .002, .15, 1.9), () => noise(.03, 'lp', 560, 90, .7, .03, j(.42), .9), () => strike(.006, j(330), .11, .16, METAL), () => { strike(.62, j(1240), .05, .05, METAL); strike(.75, j(1390), .03, .03, METAL); }]],
    // Explosions and what flies.
    boom: [2.1, 4, 2.4, () => [() => noise(0, 'hp', 2400, 900, .7, .0003, .014, 1), () => tone(0, j(92), 27, .09, .001, j(.27), 1.9), () => noise(0, 'lp', 3600, 110, .7, .001, j(.13), 2.2), () => noise(.05, 'lp', 420, 70, .8, .05, j(.45), 1.5), () => noise(.08, 'bp', 2600, 900, .6, .06, .24, .2), () => scatter(.14, 9, .75, 620, 2400, .02, .24), () => scatter(.35, 8, 1.05, 900, 3000, .014, .13)]],
    rocket: [1.6, 3, 1.5, () => [() => tone(0, j(140), 46, .03, .0008, .06, 1.3), () => noise(0, 'bp', 1500, 700, .7, .0006, .03, 1.3), () => noise(.02, 'bp', j(3000), 520, .8, .05, .3, 2.2), () => noise(.03, 'hp', 5200, 3800, .7, .04, .2, .3), () => tone(.03, j(620), 210, .45, .06, .26, .14, 1)]],
    bomb: [1.6, 2, 1, () => [() => tone(0, j(1560, .04), 430, .6, .09, .32, .5), () => tone(0, j(1572, .04), 436, .6, .12, .3, .22), () => noise(0, 'bp', 1900, 600, 3, .12, .3, .8)]],
    // Engines: loops, kept going by play().
    motor: [2.4, 1, 1.3, () => [() => putter(21, 88, .015, 1), () => drone(42, [.3, .22, .1, .06], 5.4, .3, .5), () => drone(395, [.1, .05, .03], 10.5, .35, .5), () => air('bp', 640, .6, 21, .6, 1.1)], true],
    prop: [2, 1, 1.2, () => [() => drone(88, [1, .75, .5, .32, .2, .11, .06], 22, .5, .3), () => drone(89.5, [.5, .4, .25, .12], 11, .4, .25), () => air('bp', 780, .6, 22, .75, 1.5), () => air('hp', 3800, .7, 22, .8, .06)], true],
    hum: [2.5, 1, 1, () => [() => drone(118, [.4, .3, .18, .1, .05], 2, .15, .22), () => drone(1210, [.1, .035], 3.2, .3, .35), () => air('bp', 1150, .5, 2.4, .12, 1.3), () => air('bp', 320, .8, 13, .6, .5)], true],
    // The soldier.
    step: [.16, 5, 1, () => [() => noise(0, 'lp', j(1000), 260, .7, .001, .014, 1.3), () => tone(0, j(135), 75, .015, .001, .02, .8), () => strike(.002, j(760, .18), .011, .28), () => noise(j(.055), 'bp', j(1700), 900, .8, .004, .012, .5)]],
    reload: [1.25, 2, 1.2, () => [() => strike(0, j(1250), .014, .5), () => noise(.05, 'bp', 1500, 2300, 1.6, .03, .025, .7), () => { strike(.5, j(560), .03, .75); tone(.5, 190, 110, .02, .001, .025, .6); strike(.515, 1650, .01, .4); }, () => { noise(.78, 'bp', 2400, 1700, 1.6, .02, .02, .7); strike(.83, j(1800), .016, .45, METAL); }, () => { strike(.97, j(1380), .022, .7, METAL); tone(.97, 260, 150, .02, .001, .016, .5); }]],
    click: [.09, 3, 1, () => [() => strike(0, j(1900, .04), .009, .8), () => tone(0, 420, 260, .01, .0005, .009, .5)]],
    hit: [.16, 4, 1.1, () => [() => strike(0, j(1720, .05), .02, 1), () => tone(0, 2600, 2500, .02, .0005, .022, .4)]],
    kill: [.5, 3, 1.1, () => [() => strike(0, j(880, .02), .028, .9), () => strike(.075, j(1330, .02), .035, 1), () => tone(.075, 1330, 1330, 1, .001, .085, .5), () => scatter(.15, 4, .2, 1100, 2300, .012, .16)]],
    hurt: [.4, 4, 1.5, () => [() => noise(0, 'bp', j(1700), 500, .8, .0006, .03, 1.5), () => tone(0, j(640), 230, .05, .002, .07, .8, 1.5), () => tone(0, j(210), 95, .03, .0008, .04, .6), () => strike(.002, j(520), .045, .8)]],
    fall: [.75, 4, 1.1, () => [() => tone(0, 170, 90, .02, .001, .025, .7), () => strike(0, j(640), .026, .9), () => { let t = .1, d = j(.12), a = .6; for (let i = 0; i < 6; i++) { strike(t, j(900, .35), .016, a); t += d; d *= .74; a *= .72; } }]],
    melt: [1.1, 3, 1, () => [() => noise(0, 'hp', 4200, 2600, .8, .08, .24, .5), () => noise(.02, 'bp', 900, 420, 1.4, .1, .26, .6), () => { for (let i = 0; i < 9; i++) { const f = j(300, .4); tone(.06 + .8 * (i + r()) / 9, f, f * 2.3, .03, .004, .016, .5 - i * .035); } }]],
    // Tools of the classes.
    medkit: [1.6, 2, 1.1, () => [() => { strike(0, j(430), .035, .9); tone(0, 150, 80, .03, .001, .04, .9); }, () => { strike(.13, 1500, .01, .4); strike(.17, 1750, .01, .4); }, () => { bar(.25, 784, .11, .5); bar(.34, 1175, .2, .55); }]],
    heal: [1.35, 3, 1, () => [() => tone(0, 655, 659, .03, .03, .13, .5), () => tone(.09, 874, 880, .03, .03, .15, .5), () => tone(.18, 1310, 1319, .03, .03, .17, .42), () => noise(0, 'bp', 2400, 5200, 1.2, .12, .12, .22)]],
    repair: [.42, 4, 1.2, () => [() => { for (let i = 0; i < 4; i++) strike(.046 * i, j(1450, .04), .009, .5 + i * .06); }, () => strike(j(.215), j(1040, .05), .055, .85, METAL), () => noise(.02, 'bp', 3200, 4200, 2, .03, .05, .2)]],
    // Signals: short wooden notes, rising for good news and falling for bad.
    pickup: [.95, 1, 1, () => [() => bar(0, 659, .06, .6), () => bar(.07, 880, .06, .6), () => bar(.14, 1319, .11, .7)]],
    good: [1.6, 1, 1.1, () => [() => bar(0, 392, .1, .8), () => bar(.1, 523, .1, .8), () => bar(.2, 659, .12, .8), () => { bar(.3, 784, .2, .8); bar(.3, 523, .2, .45); }, () => tone(.3, 784, 784, 1, .02, .16, .2, 1)]],
    bad: [1.6, 1, 1.3, () => [() => bar(0, 440, .1, .8), () => bar(.14, 349, .1, .8), () => { bar(.28, 277, .2, .9); bar(.28, 139, .2, .7); }, () => tone(.28, 277, 272, .2, .02, .15, .25, 2)]],
    // Water.
    drip: [.3, 5, 1, () => [() => { const f = j(620, .25); tone(.004, f, f * 2.4, .035, .002, .024, 1); }, () => noise(0, 'hp', 4200, 3000, .8, .0005, .006, .3), () => { const f = j(980, .25); tone(j(.1, .2), f, f * 1.9, .02, .002, .015, .4); }]],
    splash: [.5, 4, 1, () => [() => noise(0, 'bp', j(1100), 600, .7, .004, .05, 1.4), () => noise(.02, 'hp', 3400, 2600, .7, .02, .06, .3), () => { for (let i = 0; i < 5; i++) { const f = j(700, .35); tone(.05 + i * j(.05, .4), f, f * 2, .02, .002, .014, .35); } }]],
  };
  const names = Object.keys(list), jobs = []; for (let i = 0; i < 5; i++) for (const n of names) if (i < list[n][1]) jobs.push([n, i]); // one of each first
  /** One variant as samples between -.9 and .9. */
  function* render(name, i) {
    const [sec, , drive, layers, loops] = list[name]; r = random(names.indexOf(name) * 97 + i * 7919 + 11); const buf = new Float32Array(sec * RATE | 0), rnd = r, all = (o = buf, layers());
    for (const l of all) { o = buf; r = rnd; const long = l(); if (long?.next) while (!long.next().done) { yield; o = buf; r = rnd; } yield; }
    let n = buf.length, top = 0;
    if (!loops) { const k = 1 - TAU * 24 / RATE; let x0 = 0, y = 0; for (let q = 0; q < n; q++) { const x = buf[q]; y = k * (y + x - x0); x0 = x; buf[q] = y; } } // no offset left by the thumps
    for (let q = 0; q < n; q++) top = Math.max(top, Math.abs(buf[q])); const pre = drive / (top || 1), post = .9 / Math.tanh(drive); for (let q = 0; q < n; q++) buf[q] = Math.tanh(buf[q] * pre) * post;
    if (loops) return buf; while (n > 500 && Math.abs(buf[n - 1]) < .0006) n--; const out = buf.slice(0, n), f = Math.min(900, n >> 2); for (let q = 0; q < f; q++) out[n - 1 - q] *= q / f; for (let q = 0; q < 8; q++) out[q] *= q / 8; return out;
  }
  /** Echo of a room at the rate of the sound card: [seconds to fade by 60 dB, brightness at the start and at the end, size in metres, share of early echoes]. */
  const ROOMS = { tiles: [1.15, 9000, 3200, 2.2, .9], room: [.42, 5200, 1100, 3.6, .8], wood: [.6, 6500, 1700, 3, .9] };
  function* room(kind, rate) {
    const [t60, f0, f1, size, early] = ROOMS[kind], n = t60 * 1.1 * rate | 0, ch = []; r = random(77);
    for (let c = 0; c < 2; c++) {
      const b = new Float32Array(n), pre = size / 343 * rate | 0; let s = 0;
      for (let i = pre; i < n; i++) { const u = i / n, k = 1 - Math.exp(-TAU * f0 * Math.pow(f1 / f0, u) / rate); s += k * (r() * 2 - 1 - s); b[i] = s * Math.pow(10, -3 * i / (t60 * rate)) * Math.min(1, (i - pre) / (rate * .012)); }
      for (let k = 0; k < 9; k++) { const at = pre * (1 + k * .55 + r() * .5) | 0; if (at < n) b[at] += (r() < .5 ? -1 : 1) * early / (1 + k * .5); }
      for (let i = 0; i < 400; i++) b[n - 1 - i] *= i / 400; ch.push(b); yield;
    }
    return ch;
  }
  return { RATE, jobs, render, room };
}

// ------------------------------------------------------------ making the sounds ahead of time
const sounds = {}, echoes = {}; let started = false, worker = null, queue = null, waiting = [], S = null;
const store = ({ name, i, rate, data }) => {
  const b = new AudioBuffer({ length: data[0].length, numberOfChannels: data.length, sampleRate: rate }); data.forEach((d, c) => b.copyToChannel(d, c));
  if (i < 0) { echoes[name] = b; hang(name); } else (sounds[name] ||= [])[i] = b;
};
const idle = f => window.requestIdleCallback ? requestIdleCallback(f, { timeout: 250 }) : setTimeout(f, 8);
/** Without a worker: fewer variants, in slices of a few milliseconds. */
function slices() {
  S ||= synth(); queue ||= S.jobs.filter(([n, i]) => i < (GUNS.has(n) ? 2 : 1) && !sounds[n]?.[i]); let job = null, gen = null;
  const turn = () => {
    const end = performance.now() + 2;
    try {
      while (performance.now() < end) {
        if (!gen) { job = waiting.shift() ?? queue.shift(); if (!job) { queue = null; return; } gen = job[1] < 0 ? S.room(job[0], job[2]) : S.render(job[0], job[1]); }
        const s = gen.next(); if (s.done) { gen = null; store({ name: job[0], i: job[1], rate: job[2] ?? S.RATE, data: job[1] < 0 ? s.value : [s.value] }); }
      }
    } catch { gen = null; } // that one stays silent
    idle(turn);
  };
  idle(turn);
}
function prepare() {
  if (started) return; started = true;
  const alone = () => { if (!worker) return; worker.terminate(); worker = null; slices(); };
  try {
    const src = `const S=(${synth})(),all=g=>{let s;while(!(s=g.next()).done);return s.value},send=(name,i,rate,data)=>postMessage({name,i,rate,data},data.map(d=>d.buffer));
      onmessage=e=>{const [n,i,rate]=e.data;send(n,i,rate,all(S.room(n,rate)))};
      let k=0;const next=()=>{if(k===S.jobs.length)return;const [n,i]=S.jobs[k++];send(n,i,S.RATE,[all(S.render(n,i))]);setTimeout(next)};next()`;
    const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' })); worker = new Worker(url);
    worker.onmessage = e => { try { store(e.data); } catch { /* that one stays silent */ } }; worker.onerror = e => { e.preventDefault?.(); alone(); }; setTimeout(() => URL.revokeObjectURL(url), 10000);
  } catch { worker = null; slices(); }
}
const ask = job => { if (worker) worker.postMessage(job); else { waiting.push(job); if (!queue) { queue = []; slices(); } } };
if (typeof window !== 'undefined' && typeof AudioBuffer !== 'undefined') idle(prepare); // ready before the first match, no sound card needed

// ------------------------------------------------------------ the mix
/** [level, usual volume in the game: tells the distance when nobody gives it, shortest time between two]. */
const MIX = {
  rifle: [1.09, .55], smg: [.82, .55], sniper: [.92, .55], mg: [.75, .6], cannon: [.99, .6], boom: [.6, 1.4, .03], rocket: [.47, 1, .03], bomb: [.21, .6, .05], motor: [.19, .8], prop: [.1, .8], hum: [.11, 1],
  step: [.34, 1, .05], reload: [.45, 1], click: [.53, 1], hit: [.69, 1, .03], kill: [.68, 1, .03], hurt: [.95, 1.1, .05], fall: [.34, 1, .06], melt: [.18, 1, .1], medkit: [.58, 1, .1], heal: [.2, 1, .35], repair: [.52, 1, .3],
  pickup: [.27, 1], good: [.4, 1], bad: [.43, 1], drip: [.36, 1.1, .05], splash: [.21, 1, .08],
};
/** Louder than this it is the player's own doing, also from a vehicle, or an explosion right here: full sound, past the battle. */
const OWN = { rifle: .62, smg: .62, mg: .62, sniper: .62, cannon: .62, rocket: .88, boom: 1, medkit: .72, heal: .6, repair: .55 };
/** How far the battle steps back for what the player must hear, and for how long. */
const ASIDE = { rifle: [.38, .11], smg: [.34, .11], mg: [.42, .11], sniper: [.4, .25], cannon: [.5, .3], rocket: [.5, .3], boom: [.6, .3], kill: [.5, .2], hurt: [.45, .2], medkit: [.35, .6], heal: [.45, .4], good: [.35, .7], bad: [.35, .7], pickup: [.5, .3] };
const WET = { tiles: 3.2, room: 1.9, wood: 2.4 };
const GUNS = new Set(['rifle', 'smg', 'mg', 'sniper', 'cannon']), LOOPS = new Set(['motor', 'prop', 'hum']), SPARE = 4, LEVEL = .8;
let ac = null, master, duck, own, wet, pool = [], ownPool = [], loops = {}, rooms = {}, kind = 'room', muted = false, crowd = false, shots = [], last = {}, tries = 0, wakeT = -1e9;

function strip(c, bus) {
  const lp = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner(), send = c.createGain(); lp.type = 'lowpass'; lp.Q.value = .3; lp.frequency.value = 20000; g.gain.value = 0;
  lp.connect(g); g.connect(p); p.connect(bus); g.connect(send); send.connect(wet); return { lp, g, p, send, src: null, end: 0, t: 0, vol: 0, fading: false };
}
function build(c) {
  const comp = (threshold, ratio, attack, release, knee) => { const n = c.createDynamicsCompressor(); Object.entries({ threshold, ratio, attack, release, knee }).forEach(([k, v]) => { n[k].value = v; }); return n; };
  const gain = (v, to) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; };
  const guard = c.createWaveShaper(), curve = new Float32Array(2049); for (let i = 0; i < 2049; i++) { const x = (i / 1024 - 1) * 2, a = Math.abs(x); curve[i] = Math.sign(x) * (a < .7 ? a : .7 + .27 * Math.tanh((a - .7) / .27)); } guard.curve = curve; // straight up to .7, never above .97
  guard.connect(c.destination); const limiter = comp(-5, 20, .002, .12, 3); limiter.connect(gain(.5, guard)); // the curve covers -2..2
  master = gain(muted ? 0 : LEVEL, limiter); own = gain(1, master); duck = gain(1, master); const soft = comp(-18, 3, .006, .2, 10); soft.connect(gain(.45, duck)); const world = gain(1, soft); wet = gain(1, world);
  pool = Array.from({ length: 24 }, () => strip(c, world)); ownPool = Array.from({ length: 12 }, () => strip(c, own)); loops = {}; for (const n of LOOPS) loops[n] = strip(c, world);
  rooms = {}; for (const k in echoes) if (echoes[k]?.sampleRate !== c.sampleRate) delete echoes[k]; setRoom(kind);
}
/** A room's echo is ready: give it its place behind the send bus. */
function hang(k) { if (!ac || !wet || rooms[k] || echoes[k]?.sampleRate !== ac.sampleRate) return; const g = ac.createGain(), v = ac.createConvolver(); v.buffer = echoes[k]; g.gain.value = 0; wet.connect(g); g.connect(v); v.connect(duck); rooms[k] = g; fadeRooms(); }
function fadeRooms() { for (const k in rooms) rooms[k].gain.setTargetAtTime(k === kind ? WET[k] : 0, ac.currentTime, .15); }
/** The echo around the listener: 'tiles' bathroom, 'room' furnished, 'wood' attic or bare hall. Cheap to call every frame. */
export function setRoom(k) {
  if (!['tiles', 'room', 'wood'].includes(k)) k = 'room'; if (k === kind && rooms[k]) return; kind = k; if (!ac) return;
  try { if (rooms[k]) fadeRooms(); else if (echoes[k]) hang(k); else if (!(echoes[k] === null)) { echoes[k] = null; ask([k, -1, ac.sampleRate]); } } catch { /* dry sound */ }
}
/** In a big battle only the guns that stand out are played: the more shots sound already, the louder a new one must be. At most ten at a time. */
export function crowded(on) { crowd = on; shots = []; }
function wake() { const t = performance.now(); if (t - wakeT < 1000) return; wakeT = t; try { ac.resume()?.catch?.(() => {}); } catch { /* next time */ } }
/** The sound card or the browser gave up on this context: try a fresh one, a few times at most. */
function lost(c) { if (c !== ac) return; ac = null; try { c.close()?.catch?.(() => {}); } catch { /* gone already */ } setTimeout(() => { if (!ac) initAudio(); }, 1500); }
export function initAudio() {
  try {
    prepare(); if (ac && ac.state !== 'closed') { wakeT = -1e9; if (ac.state !== 'running') wake(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC || tries > 3) return; tries++;
    const c = ac = new AC(); build(c); c.onerror = () => lost(c); if (c.state !== 'running') { wakeT = -1e9; wake(); }
  } catch { ac = null; } // the game goes on without sound
}
export function toggleMute() { muted = !muted; try { if (ac) { master.gain.cancelScheduledValues(0); master.gain.setTargetAtTime(muted ? 0 : LEVEL, ac.currentTime, .015); } } catch { /* silent anyway */ } return muted; }

/** A free voice, or the one that matters least, which fades out in its own strip while a spare one takes over. */
function voice(list, loud, t) {
  let free = null, used = 0, weak = null, w = loud;
  for (const s of list) { if (s.end <= t) { free ??= s; continue; } used++; if (s.fading) continue; const k = 1 - (t - s.t) / (s.end - s.t), v = s.vol * k * k; if (v < w) { w = v; weak = s; } }
  if (!free || used < list.length - SPARE) return free; if (!weak) return null;
  weak.fading = true; weak.end = t + .03; weak.g.gain.cancelScheduledValues(t); weak.g.gain.setTargetAtTime(0, t, .005); weak.src.stop(t + .03); return free;
}
const muffle = d => Math.max(500, 20000 / (1 + Math.pow(d / 13, 2))), echo = d => .2 + .5 * Math.min(1, d / 35);
function keepGoing(name, vol, pan, d, rate, t) {
  const s = loops[name], b = sounds[name]?.[0]; if (!b) return;
  if (s.end <= t) { const q = ac.createBufferSource(); q.buffer = b; q.loop = true; q.playbackRate.value = rate; q.connect(s.lp); s.g.gain.cancelScheduledValues(0); s.g.gain.setValueAtTime(0, t); s.lp.frequency.setValueAtTime(muffle(d), t); s.p.pan.setValueAtTime(pan, t); q.start(t, Math.random() * b.duration); s.src = q; }
  s.g.gain.cancelScheduledValues(t); s.g.gain.setTargetAtTime(vol * MIX[name][0], t, .07); s.g.gain.setTargetAtTime(0, t + .5, .12); // dies away when nobody calls again
  s.lp.frequency.setTargetAtTime(muffle(d), t, .1); s.p.pan.setTargetAtTime(pan, t, .08); s.send.gain.setTargetAtTime(echo(d), t, .1); s.src.playbackRate.setTargetAtTime(rate, t, .15); s.src.stop(t + 1.6); s.end = t + 1.6;
}
/** vol as heard at the listener, pan -1..1. dist (game units) muffles and adds room; left out, it is worked out from vol. Sounds of engines go on as long as they are asked for. */
export function play(name, vol = 1, pan = 0, dist, rate = 1) {
  const mix = MIX[name]; if (!ac || muted || !mix || !(vol >= .02)) return;
  try {
    if (ac.state !== 'running') { wake(); return; } // what nobody could hear must not pile up
    const t = ac.currentTime, mine = pan === 0 || vol > (OWN[name] ?? 9), d = dist ?? (mine ? 0 : Math.sqrt(Math.max(0, mix[1] / vol - 1) / .006)); pan = Math.max(-1, Math.min(1, pan || 0)); rate = Math.max(.25, Math.min(4, rate));
    if (LOOPS.has(name)) { keepGoing(name, vol, pan, d, rate, t); return; }
    const gun = GUNS.has(name), key = mine ? name + '!' : name; if (mix[2] && t - (last[key] ?? -9) < mix[2]) return;
    if (crowd && gun && !mine) { shots = shots.filter(q => q > t); if (shots.length > 9 || vol < .03 + shots.length * .035) return; shots.push(t + .12); }
    const all = sounds[name], n = all?.length; if (!n) return; const i = last[name + '#'] = ((last[name + '#'] ?? 0) + 1 + (Math.random() * (n - 1) | 0)) % n, b = all[i] ?? all[0]; if (!b) return; // never the same one twice
    const loud = vol * mix[0], s = voice(mine ? ownPool : pool, loud, t); if (!s) return; last[key] = t;
    const q = ac.createBufferSource(), speed = rate * (1 + (Math.random() - .5) * (gun ? .07 : n > 1 ? .08 : 0)), at = mine ? t : t + Math.random() * .012; // shots of one frame must not fall on one another
    q.buffer = b; q.playbackRate.value = speed; s.g.gain.cancelScheduledValues(0); s.g.gain.setValueAtTime(loud * (mine ? 1 : .88 + Math.random() * .24), t); s.lp.frequency.value = muffle(d); s.p.pan.value = pan; s.send.gain.value = echo(d);
    q.connect(s.lp); q.start(at); s.src = q; s.t = t; s.end = at + b.duration / speed + .02; s.vol = loud; s.fading = false;
    if (mine && ASIDE[name]) { const [k, hold] = ASIDE[name]; duck.gain.cancelScheduledValues(t); duck.gain.setTargetAtTime(k, t, .006); duck.gain.setTargetAtTime(1, t + hold, .2); }
  } catch { /* a lost sound must not stop the game */ }
}
