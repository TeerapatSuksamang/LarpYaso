import { FX } from './fxShared.js';
import { approach, pollutionVisuals } from './pollutionFx.js';

// Pollution look (GDD p.08 / p.13): reads metrics, eases the displayed values towards
// pollutionVisuals() and writes the shared FX uniforms. Haze is handed to DayNightRenderer,
// which blends it over lighting.js, so day/night and smog never fight over the sky.
export class Atmosphere {
  constructor(state, piles) {
    this.state = state;
    this.piles = piles;
    this.cur = null; // displayed {haze, wilt, smoke, burnSmoke}
    this.target = null;
    this.accum = 1;
  }

  setReducedMotion(on) {
    FX.frozen = !!on;
    this.piles.setReducedMotion(on);
  }

  targets() {
    const m = this.state.metrics;
    const w = m.waste ?? {};
    const burnRatio = w.burnCap > 0 ? w.burned / w.burnCap : 0;
    return pollutionVisuals(m.pollution, w.meter, burnRatio);
  }

  // dt in real seconds. Returns the haze to pass to DayNightRenderer.update.
  update(t, dt) {
    this.accum += dt;
    if (this.accum > 0.25 || !this.target) {
      this.accum = 0;
      this.target = this.targets();
      this.piles.sync(this.target.wasteBand);
    }
    const T = this.target;
    if (!this.cur) this.cur = { haze: T.haze, wilt: T.wilt, smoke: T.smoke, burnSmoke: T.burnSmoke }; // a loaded save looks right at once
    const c = this.cur;
    c.haze = approach(c.haze, T.haze, dt, 0.25, 0.04);
    c.wilt = approach(c.wilt, T.wilt, dt, 0.25, 0.03);
    c.smoke = approach(c.smoke, T.smoke, dt, 0.8, 0.15);
    c.burnSmoke = approach(c.burnSmoke, T.burnSmoke, dt, 0.8, 0.4);
    FX.grassWilt.value = c.wilt;
    FX.foliageWilt.value = c.wilt * 0.8;
    FX.smoke = c.smoke;
    FX.burnSmoke = c.burnSmoke;
    this.piles.update(t);
    return Math.round(c.haze * 1000) / 1000; // quantised so day/night skips identical frames
  }

  // After a reset the clean city should look clean at once.
  snap() {
    this.cur = null;
    this.target = null;
  }
}
