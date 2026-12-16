import { BUILDINGS } from './data/buildings.js';
import { EventBus } from './core/EventBus.js';
import { SaveManager } from './core/SaveManager.js';
import { Game } from './core/Game.js';
import { computeBreakdown } from './core/ScoreBreakdown.js';
import { SoundManager } from './core/SoundManager.js';
import { InputController } from './input/InputController.js';
import { AssetManager } from './render/AssetManager.js';
import { BuildingRenderer } from './render/BuildingRenderer.js';
import { CitizenSystem } from './render/CitizenSystem.js';
import { EcoAtmosphere } from './render/EcoAtmosphere.js';
import { OverlayRenderer } from './render/OverlayRenderer.js';
import { RoadRenderer } from './render/RoadRenderer.js';
import { SceneManager } from './render/SceneManager.js';
import { TrafficSystem } from './render/TrafficSystem.js';
import { TerrainRenderer } from './render/TerrainRenderer.js';
import { ThumbnailBakery } from './render/ThumbnailBakery.js';
import { UIManager } from './ui/UIManager.js';

// ---- core (no rendering, no DOM) ----
const bus = new EventBus();
let storage;
try { storage = window.localStorage; } catch { /* private browsing */ }
const saves = new SaveManager(storage);
const options = saves.boot(bus, new URL(window.location.href), (url) => history.replaceState(history.state, '', url));
const game = new Game(bus, options);

// ---- audio: procedural SFX, unlocked by the first user gesture ----
const AudioCtor = window.AudioContext || window.webkitAudioContext;
const sound = new SoundManager(bus, { storage, createContext: AudioCtor ? () => new AudioCtor() : null });
for (const ev of ['pointerdown', 'keydown']) window.addEventListener(ev, () => sound.unlock(), { passive: true });
window.addEventListener('pagehide', () => saves.flush());
document.addEventListener('visibilitychange', () => {
  if (document.hidden) saves.flush();
});

// ---- 3D layer ----
const canvas = document.getElementById('game-canvas');
const sceneMgr = new SceneManager(canvas, Math.min(window.devicePixelRatio || 1, 2));
const resize = () => sceneMgr.resize(canvas.getBoundingClientRect());
resize();
window.addEventListener('resize', resize);
const assets = new AssetManager();
const terrain = new TerrainRenderer(sceneMgr.scene, game.world);
const roads = new RoadRenderer(sceneMgr.scene, game.world);
const buildings = new BuildingRenderer(sceneMgr.scene, game.world, assets);
const overlay = new OverlayRenderer(sceneMgr.scene, game.world, assets);
buildings.preload(BUILDINGS); // optional .glb drop-ins
const bakery = new ThumbnailBakery(sceneMgr.renderer, assets, bus, BUILDINGS);
const traffic = new TrafficSystem({ scene: sceneMgr.scene, world: game.world, assets, state: game.state });
const citizens = new CitizenSystem({ scene: sceneMgr.scene, world: game.world, assets, state: game.state });
const atmosphere = new EcoAtmosphere({
  bus, sceneMgr, terrain, world: game.world, initialEco: game.state.metrics.environment,
});

// ---- input + UI ----
const ui = new UIManager({ bus, state: game.state, root: document.getElementById('ui-root') });

// ---- HUD cause-and-effect data (read-only view of the same state the simulation just computed) ----
const publishBreakdown = () => bus.emit('breakdown:changed', computeBreakdown(game.state, game.world.list()));
bus.on('metrics:changed', publishBreakdown);
bus.on('world:changed', publishBreakdown);
publishBreakdown();
sound.broadcast();

// ---- wire core events to the 3D layer ----
let anchor = null;
bus.on('world:changed', () => {
  roads.sync();
  buildings.sync();
  overlay.refreshMouths();
  overlay.refreshPlants();
});
bus.on('plant:feedback', ({ idx, ok }) => overlay.plantFeedback(idx, ok));
bus.on('plants:changed', () => {
  terrain.refresh();
  overlay.refreshPlants();
});
bus.on('selection:changed', ({ entity, info }) => {
  overlay.setSelection(entity);
  anchor = info ? info.anchor : null;
});

// Refresh pointer hits only after the renderers have synced a grid edit.
new InputController({ canvas, sceneMgr, game, overlay, buildings });
game.start();
saves.watch(game);

// ---- main loop ----
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  const t = now / 1000;

  game.update(dt * 1000);
  sceneMgr.update(dt);
  terrain.update(t);
  atmosphere.update(t, dt);
  traffic.update(dt);
  citizens.update(dt);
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
  bakery.update();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// handy for debugging in the browser console
window.__city = { game, sceneMgr, bus, overlay, traffic, citizens };
