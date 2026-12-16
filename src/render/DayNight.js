import { lightingAt } from './lighting.js';
import { hazeLighting } from './pollutionFx.js';
import { setWindowGlow } from './ProceduralModels.js';
import { StreetLights } from './StreetLights.js';

// Applies lighting.js to the scene: sky, sun, fill, shadows, streetlights and window glow.
// It is driven only by the city hour that main.js passes in, so pause holds the light.
export class DayNightRenderer {
  constructor(sceneMgr, world, assets) {
    this.sceneMgr = sceneMgr;
    this.assets = assets;
    this.streetLights = new StreetLights(sceneMgr.scene, world);
    this.hour = null;
    this.haze = 0;
  }

  sync() {
    this.streetLights.sync();
  }

  // haze (0..1) from Atmosphere.js is blended on top of the day/night palette, never instead of it.
  update(hourOfDay, haze = 0) {
    if (hourOfDay === this.hour && haze === this.haze) return;
    this.hour = hourOfDay;
    this.haze = haze;
    const L = hazeLighting(lightingAt(hourOfDay), haze);
    this.sceneMgr.applyLighting(L);
    this.streetLights.setLevel(L.lamps);
    setWindowGlow(L.lamps);
    this.assets.setWindowGlow(L.lamps);
    this.lighting = L;
  }
}
