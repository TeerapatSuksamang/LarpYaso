import { lightingAt } from './lighting.js';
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
  }

  sync() {
    this.streetLights.sync();
  }

  update(hourOfDay) {
    if (hourOfDay === this.hour) return;
    this.hour = hourOfDay;
    const L = lightingAt(hourOfDay);
    this.sceneMgr.applyLighting(L);
    this.streetLights.setLevel(L.lamps);
    setWindowGlow(L.lamps);
    this.assets.setWindowGlow(L.lamps);
    this.lighting = L;
  }
}
