import { SIM_MAX_FRAME_MS, SIM_STEP_MS } from '../config/constants.js';

// Fixed-step simulation clock (GDD p.14 "Separate simulation time from frame rate").
// Pure: no DOM, no Three.js. main.js feeds it real frame time; every step runs the
// simulation with the same dt, so 60, 29 or 1.5 fps all keep real time. Only a frame
// longer than maxFrameMs (tab hidden, debugger) loses the excess.
export class FixedStep {
  constructor({ stepMs = SIM_STEP_MS, maxFrameMs = SIM_MAX_FRAME_MS } = {}) {
    this.stepMs = stepMs;
    this.maxFrameMs = maxFrameMs;
    this.acc = 0;
    this.dropped = 0; // real ms discarded by the catch-up cap (for debugging)
  }

  // Returns the number of steps run.
  advance(frameMs, step) {
    if (!(frameMs > 0)) return 0;
    if (frameMs > this.maxFrameMs) {
      this.dropped += frameMs - this.maxFrameMs;
      frameMs = this.maxFrameMs;
    }
    this.acc += frameMs;
    let n = 0;
    while (this.acc >= this.stepMs) {
      this.acc -= this.stepMs;
      step(this.stepMs);
      n++;
    }
    return n;
  }
}
