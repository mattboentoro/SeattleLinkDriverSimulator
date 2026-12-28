const KEY = 'link-driver-quality';
const stored = (() => {
  try { return localStorage.getItem(KEY); } catch { return null; }
})();

// Touch-first devices keep the cheaper shading paths so phones stay smooth.
// Desktop and laptop browsers get the extra screen-space bounce, grain and
// denser foliage until the governor finds their GPU can't keep up.
export let ultra = typeof matchMedia === 'function' &&
  !matchMedia('(pointer: coarse)').matches && stored !== 'standard';

// Remembered, so later visits on the same machine build the lighter
// forests from the start.
export function standard() {
  ultra = false;
  try { localStorage.setItem(KEY, 'standard'); } catch {}
}

const SCALES = [.85, .72, .6];

// Steps quality down, never back up, while frames stay slower than 40 fps:
// first the desktop extras, then render resolution. Gaps over a second
// (a paused game, a hidden tab, a new run being built) are not measured.
export class Governor {
  constructor(extras) {
    this.extras = extras;
    this.reset();
  }
  reset() {
    this.scale = 1;
    this.settle();
  }
  settle(time = 2) {
    this.wait = time;
    this.average = 1/60;
    this.slow = 0;
  }
  sample(dt) {
    if (dt > 1) return this.settle(.5);
    if (this.wait > 0) {
      this.wait -= dt;
      return;
    }
    this.average += (dt - this.average) * .1;
    this.slow = this.average > .025 ? this.slow + dt : 0;
    if (this.slow < 1.5) return;
    this.settle(1);
    if (this.extras) {
      this.extras = false;
      return 'extras';
    }
    const next = SCALES.find(s => s < this.scale);
    if (next) {
      this.scale = next;
      return 'scale';
    }
  }
}
