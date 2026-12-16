import { BUILDINGS } from './data/buildings.js';
import { EventBus } from './core/EventBus.js';
import { Game } from './core/Game.js';
import { InputController } from './input/InputController.js';
import { AssetManager } from './render/AssetManager.js';
import { BuildingRenderer } from './render/BuildingRenderer.js';
import { OverlayRenderer } from './render/OverlayRenderer.js';
import { RoadRenderer } from './render/RoadRenderer.js';
import { SceneManager } from './render/SceneManager.js';
import { TerrainRenderer } from './render/TerrainRenderer.js';
import { UIManager } from './ui/UIManager.js';

// ---- core (no rendering, no DOM) ----
const bus = new EventBus();
const game = new Game(bus);

// ---- 3D layer ----
const canvas = document.getElementById('game-canvas');
const sceneMgr = new SceneManager(canvas);
const assets = new AssetManager();
const terrain = new TerrainRenderer(sceneMgr.scene, game.world);
const roads = new RoadRenderer(sceneMgr.scene, game.world);
const buildings = new BuildingRenderer(sceneMgr.scene, game.world, assets);
const overlay = new OverlayRenderer(sceneMgr.scene, game.world, assets);
buildings.preload(BUILDINGS); // optional .glb drop-ins

// ---- input + UI ----
new InputController({ canvas, sceneMgr, game, overlay });
const ui = new UIManager({ bus, state: game.state, root: document.getElementById('ui-root') });

// ---- wire core events to the 3D layer ----
let anchor = null;
bus.on('world:changed', () => {
  roads.sync();
  buildings.sync();
  overlay.refreshMouths();
  overlay.refreshPlants();
});
bus.on('plants:changed', () => {
  terrain.refresh();
  overlay.refreshPlants();
});
bus.on('selection:changed', ({ entity, info }) => {
  overlay.setSelection(entity);
  anchor = info ? info.anchor : null;
});

game.start();

// ---- main loop ----
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  const t = now / 1000;

  game.update(dt * 1000);
  sceneMgr.update(dt);
  terrain.update(t);
  buildings.update(t, dt);
  overlay.update(t);
  overlay.updateButtons(t, sceneMgr.cameraCtl);

  if (anchor) {
    const p = sceneMgr.toScreen(anchor.x, anchor.h + 1, anchor.z);
    ui.setSelectionAnchor(p.x, p.y, p.visible);
  } else {
    ui.setSelectionAnchor(0, 0, false);
  }

  sceneMgr.render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// handy for debugging in the browser console
window.__city = { game, sceneMgr, bus, overlay };
