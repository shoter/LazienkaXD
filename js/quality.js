// How much the graphics card is asked to do. High: everything. Low: for weak machines. Auto starts high, gives up sharpness step by step while frames
// stay slow, and takes it back carefully.
export const STEPS = [{ scale: 1 }, { scale: .88 }, { scale: .77 }, { scale: .68, shadow: 1024, near: .7 }, { scale: .6, shadow: 1024, near: .6 }]; // scale: of the pixels across; near: distance up to which soldiers get their best shape
export const MODES = ['auto', 'high', 'low'], LOW = 3;
const SPAN = 1.2, CALM = 20, REST = 90; // seconds: of frames looked at together; all well before a step up; no new attempt after one that was no use

export class Quality {
  constructor(apply) {
    this.apply = apply; this.step = 0; this.mode = 'auto'; try { const m = localStorage.getItem('lxd-picture'); if (MODES.includes(m)) this.mode = m; } catch { /* private mode */ }
    this.screen = .0168; this.skip = 0; this.clear(); if (this.mode === 'low') this.step = LOW;
  }
  get now() { return STEPS[this.step]; }
  clear() { this.frames = []; this.sum = this.well = this.slow = this.rest = 0; this.wait = CALM; this.pause = REST; this.from = this.climbed = null; }
  choose(mode) { this.mode = mode; try { localStorage.setItem('lxd-picture', mode); } catch { /* private mode */ } this.clear(); this.to(mode === 'low' ? LOW : 0); }
  to(step) { this.frames = []; this.sum = 0; this.skip = 12; if (step !== this.step) { this.step = step; this.apply(STEPS[step]); } } // the first frames after a change say nothing
  /** One frame of play took dt seconds. */
  frame(dt) {
    if (this.mode !== 'auto' || dt > .2) return; if (this.skip > 0) { this.skip--; return; } this.frames.push(dt); this.sum += dt; if (this.sum < SPAN || this.frames.length < 24) return;
    const f = this.frames.sort((a, b) => a - b), n = f.length, at = f[n * .6 | 0], span = this.sum, last = STEPS.length - 1; this.frames = []; this.sum = 0; this.screen = Math.max(.004, Math.min(this.screen, f[n * .2 | 0])); this.rest -= span;
    if (at <= Math.max(this.screen, .0100) * 1.16) { // a picture per refresh of the screen, or about 90 a second on a faster one
      this.slow = 0; this.from = null; this.well += span; if (this.climbed !== null && this.well > CALM) { this.climbed = null; this.wait = Math.max(CALM, this.wait / 2); }
      if (this.step && this.well > this.wait) { this.well = 0; this.climbed = this.step; this.to(this.step - 1); } return;
    }
    this.well = 0; if (this.climbed !== null) { const back = this.climbed; this.climbed = null; this.wait = Math.min(900, this.wait * 3); this.to(back); return; } // the step up was too much: longer until the next
    if (this.from && this.step === last) { // all the way down. If even that gained nothing, the processor is the slow part, and sharpness would be given away for it
      const { step, was } = this.from; this.from = null; this.slow = 0; if (at > was * .9) { this.rest = this.pause; this.pause = Math.min(1800, this.pause * 3); this.to(step); } return;
    }
    if (this.rest > 0 || this.step === last || !this.from && ++this.slow < 2) return; // one slow second is no reason yet
    this.from ??= { step: this.step, was: at }; this.to(this.step + 1);
  }
}
