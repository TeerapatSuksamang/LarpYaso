import { BUILDINGS } from './data/buildings.js';
import { EventBus } from './core/EventBus.js';
import { SaveManager } from './core/SaveManager.js';
import { Game } from './core/Game.js';
import { cityTime } from './core/CityClock.js';
import { InputController } from './input/InputController.js';
import { AssetManager } from './render/AssetManager.js';
import { BuildingRenderer } from './render/BuildingRenderer.js';
import { NpcRenderer } from './render/NpcRenderer.js';
import { DayNightRenderer } from './render/DayNight.js';
import { OverlayRenderer } from './render/OverlayRenderer.js';
import { RoadRenderer } from './render/RoadRenderer.js';
import { SceneManager } from './render/SceneManager.js';
import { TerrainRenderer } from './render/TerrainRenderer.js';
import { TrafficLights } from './render/TrafficLights.js';
import { UIManager } from './ui/UIManager.js';

// ---- core (no rendering, no DOM) ----
const bus = new EventBus();
let storage;
try { storage = window.localStorage; } catch { /* private browsing */ }
const saves = new SaveManager(storage);
const options = saves.boot(bus, new URL(window.location.href), (url) => history.replaceState(history.state, '', url));
const game = new Game(bus, options);
window.addEventListener('pagehide', () => saves.flush(true));
document.addEventListener('visibilitychange', () => {
  if (document.hidden) saves.flush(true);
});

// ---- 3D layer ----
const canvas = document.getElementById('game-canvas');
const sceneMgr = new SceneManager(canvas, window.devicePixelRatio);
const resize = () => sceneMgr.resize(canvas.getBoundingClientRect());
resize();
window.addEventListener('resize', resize);
const assets = new AssetManager();
const terrain = new TerrainRenderer(sceneMgr.scene, game.world);
const roads = new RoadRenderer(sceneMgr.scene, game.world);
const buildings = new BuildingRenderer(sceneMgr.scene, game.world, assets);
const overlay = new OverlayRenderer(sceneMgr.scene, game.world, assets);
const people = new NpcRenderer(sceneMgr.scene, game.npcs, assets);
const trafficLights = new TrafficLights(sceneMgr.scene, game.world);
buildings.preload(BUILDINGS); // optional .glb drop-ins
const dayNight = new DayNightRenderer(sceneMgr, game.world, assets);
dayNight.update(cityTime(game.state).hourOfDay); // a loaded save shows its saved light at once

// ---- input + UI ----
const ui = new UIManager({ bus, state: game.state, root: document.getElementById('ui-root') });

// ---- wire core events to the 3D layer ----
let anchor = null;
let anchorNpc = null;
bus.on('world:changed', () => {
  roads.sync();
  dayNight.sync();
  trafficLights.sync();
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
  trafficLights.setSelection(entity);
  anchor = info ? info.anchor : null;
  anchorNpc = entity?.kind === 'npc' ? entity.id : null;
});

// Refresh pointer hits only after the renderers have synced a grid edit.
new InputController({ canvas, sceneMgr, game, overlay, buildings, people, trafficLights });
game.start();
saves.watch(game);

// ---- main loop ----
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  const t = now / 1000;

  game.update(dt * 1000);
  dayNight.update(cityTime(game.state).hourOfDay);
  sceneMgr.update(dt);
  terrain.update(t);
  buildings.update(t, dt);
  overlay.update(t);
  people.update();
  trafficLights.update();
  overlay.updateButtons(t, sceneMgr.cameraCtl);

  const walker = anchorNpc && game.npcs.get(anchorNpc);
  if (walker) anchor = { x: walker.pos.x, z: walker.pos.z, h: 1.2 };
  ui.setBubbles(game.npcs.speech().map((b) => {
    const p = sceneMgr.toScreen(b.x, 1.4, b.z);
    return { ...b, x: p.x, y: p.y, visible: p.visible };
  }));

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
window.__city = { game, sceneMgr, bus, overlay, people, dayNight };
