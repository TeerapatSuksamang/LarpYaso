import { Music } from './audio/Music.js';
import { ThumbnailBakery } from './render/ThumbnailBakery.js';
import { computeBreakdown } from './core/ScoreBreakdown.js';
import { BUILDINGS } from './data/buildings.js';
import { EventBus } from './core/EventBus.js';
import { SaveManager } from './core/SaveManager.js';
import { Game } from './core/Game.js';
import { cityTime } from './core/CityClock.js';
import { FixedStep } from './core/FixedStep.js';
import { Settings } from './core/Settings.js';
import { SoundFx } from './audio/SoundFx.js';
import { InputController } from './input/InputController.js';
import { AssetManager } from './render/AssetManager.js';
import { Atmosphere } from './render/Atmosphere.js';
import { BuildingRenderer } from './render/BuildingRenderer.js';
import { NpcRenderer } from './render/NpcRenderer.js';
import { DayNightRenderer } from './render/DayNight.js';
import { OverlayRenderer } from './render/OverlayRenderer.js';
import { RoadRenderer } from './render/RoadRenderer.js';
import { SceneManager } from './render/SceneManager.js';
import { TerrainRenderer } from './render/TerrainRenderer.js';
import { TrafficLights } from './render/TrafficLights.js';
import { UIManager } from './ui/UIManager.js';
import { installI18n, setLang } from './ui/i18n.js';
import { WastePiles } from './render/WastePiles.js';

// ---- core (no rendering, no DOM) ----
const bus = new EventBus();
let storage;
try { storage = window.localStorage; } catch { /* private browsing */ }
const saves = new SaveManager(storage);
const options = saves.boot(bus, new URL(window.location.href), (url) => history.replaceState(history.state, '', url));
const game = new Game(bus, options);
// Sound and reduced motion live under their own key; reduced motion defaults to the OS preference.
const prefersReduced = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const settings = new Settings(bus, storage, prefersReduced);
const sound = new SoundFx(bus, settings);
const music = new Music(sound);
let menuOpen = true;
bus.on('menu:changed', ({ open }) => { menuOpen = open; });
// Browsers allow audio only after a gesture, so the AudioContext starts on the first one.
for (const type of ['pointerdown', 'keydown']) window.addEventListener(type, () => sound.unlock(), { capture: true });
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
const bakery = new ThumbnailBakery(sceneMgr.renderer, assets, bus, BUILDINGS);
const dayNight = new DayNightRenderer(sceneMgr, game.world, assets);
const atmosphere = new Atmosphere(game.state, new WastePiles(sceneMgr.scene, game.world));
dayNight.update(cityTime(game.state).hourOfDay, atmosphere.update(0, 0)); // a loaded save shows its light at once
const applyMotion = (on) => {
  buildings.fx.setReducedMotion(on);
  atmosphere.setReducedMotion(on);
};
applyMotion(settings.get('reducedMotion'));
bus.on('settings:changed', (v) => applyMotion(v.reducedMotion));
bus.on('reset', () => atmosphere.snap());

// ---- input + UI ----
const ui = new UIManager({ bus, state: game.state, root: document.getElementById('ui-root'), settings: settings.values, fresh: options.fresh });

// Thai/English switch: Thai text is rewritten on screen, so the whole UI follows the setting.
installI18n();
setLang(settings.get('lang'));
bus.on('settings:changed', (v) => setLang(v.lang));

// ---- wire core events to the 3D layer ----
bus.on('metrics:changed', () => bus.emit('breakdown:changed', computeBreakdown(game.state, game.world.list())));
bus.on('plant:feedback', ({ idx, ok }) => overlay.plantFeedback(idx, ok));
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
bus.on('cmd:saveCity', () => saves.flush(true));

// ---- main loop ----
// Simulation runs on a fixed-step accumulator fed by real time (GDD p.14), so the clock, economy,
// signals and residents keep real time at any frame rate. Visual easing uses a clamped frame dt.
const simClock = new FixedStep();
let last = performance.now();
function frame(now) {
  const realMs = Math.max(0, now - last);
  const dt = Math.min(0.1, realMs / 1000);
  last = now;
  const t = now / 1000;

  music.update(!document.hidden && !menuOpen);
  if (!menuOpen) simClock.advance(realMs, (stepMs) => {
    if (!menuOpen) game.update(stepMs);
  });
  dayNight.update(cityTime(game.state).hourOfDay, atmosphere.update(t, dt));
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
  bakery.update();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// handy for debugging in the browser console
window.__city = { game, sceneMgr, bus, overlay, people, dayNight, atmosphere, settings, sound, simClock };
