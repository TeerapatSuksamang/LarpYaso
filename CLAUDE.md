# Cozy City — 3D isometric toy-town city-builder (Vite + vanilla JS + Three.js)

Run: `npm install` · `npm run dev` (http://localhost:5173) · `npm run build` · `npm run preview`.
Do not touch or git-ignore `ai-logs/` (session logs live there).
Game balance/catalogue file is `src/data/buildings.js` (a.k.a. "buildingsData").

## Folder structure
```
index.html                 canvas + #ui-root + Google Fonts
public/assets/models/      ALL served 3D models (Vite serves /assets/models/*)
  <building.id>.glb        mapped building models (auto-loaded, see table)
  extras/cars|humans|landscape/   unmapped art kept for future props (not loaded yet)
src/
  main.js                  composition root: wires core -> 3D layer -> UI, main loop
  config/constants.js      grid/plant sizes, PLANT_UNLOCK_COST, PAD_HEIGHT, camera tunables
  data/buildings.js        ALL game balance: 7 categories, 20 buildings (footprints, cost, stats)
  core/                    NO Three.js, NO DOM — authoritative game logic
    EventBus.js  GameState.js  Game.js  World.js  GridManager.js  PlantManager.js  RoadNetwork.js  Simulation.js
  render/                  Three.js only
    SceneManager.js        renderer (sRGB + ACES), sky/ground fill, sun + shadows following camera.target
    CameraController.js    COC camera: 45° azimuth, ~36° pitch, pan inertia, cursor zoom, elastic bounds
    TerrainRenderer.js     lime checkerboard Plants (no grid lines), turquoise river + stone banks
    RoadRenderer.js        terracotta streets, cream curbs, crosswalks, arches
    BuildingRenderer.js    raised lot pads (cream curb + lime lawn) + model per building
    OverlayRenderer.js     ghost, selection frame + front arrow, amber road mouths, 3D unlock buttons
    AssetManager.js        .glb loader + cache + auto-normalize; procedural fallback
    ProceduralModels.js    pastel procedural model for every building (front = +Z)
    WorldFX.js             floating bubble badges (coin / no-road), squash-and-stretch bounce
  input/InputController.js mouse/keyboard (uses e.code, so R works on Thai layout too)
  ui/                      HTML/CSS only (no Three.js imports): UIManager, hud, dock, inspector, plantMap, analytics, toast, dom, styles.css
```

## 3D asset mapping (source art -> building id)
| Building id | File in `public/assets/models/` | Original name |
|---|---|---|
| house_small | house_small.glb | Small sized house |
| house_medium | house_medium.glb | Medium sized house |
| house_large | house_large.glb | Big sized house |
| factory_mfg | factory_mfg.glb | Gear Factory |
| factory_chem | factory_chem.glb | Chemicals Factory |
| factory_recycle | factory_recycle.glb | Recycling Factory |
| hospital | hospital.glb | hospital building 3d model |
| park | park.glb | park garden 3d model |
All other buildings (grocery, mall, factory_green, wind, solar, oil, coal, hydro, school, police, fire, road) keep their procedural models until a `<id>.glb` is dropped in.
Unmapped art lives in `extras/` (cars, humans, forest/mansion/vegetable garden/park scene) for future ambient props.

### Adding / replacing a model
Save `public/assets/models/<building.id>.glb` (ids in `src/data/buildings.js`) and reload. No code changes. Missing file = silent procedural fallback.

### Auto-normalization (AssetManager.fitToLot) — every loaded model, no manual fixing
1. `Box3().setFromObject(model)`; centre X/Z at (0,0); bottom `min.y` sits exactly on top of the lot pad (`y = PAD_HEIGHT`).
2. Uniform scale so the model fits `(w*CELL_UNIT*0.86) x (d*CELL_UNIT*0.86)`; proportions preserved.
3. Every mesh: `castShadow/receiveShadow = true`; colour textures forced to `SRGBColorSpace`; materials softened (roughness clamped 0.65–0.85, metalness ≤ 0.08, no env-map dependence) so they blend with the toy-town lighting.
4. Models are assumed to face +Z (their front).

## Art direction: vibrant Cozy Toy-Town (never washed-out, never muddy, no pitch-black shadows)
- Renderer: `outputColorSpace = SRGBColorSpace`, `ACESFilmicToneMapping`, exposure ~1.05, `PCFSoftShadowMap` 2048².
- Sun `#fff6e5` ~1.45, follows `camera.target`; Hemisphere sky `#dff4ff` / ground `#b8e994` ~0.95 so shaded sides stay pastel and blue/teal-tinted.
- Meadow: crisp checkerboard `#8ee04a` / `#7bd138`, `NearestFilter`, no wireframe lines. Locked plants dimmed with gold border when purchasable.
- Streets (4x4): terracotta `#e8a87c` / `#df9a6c`, cream curbs `#fbf3e4`, crosswalk stripes at junctions.
- Lot pads: raised, cream curb `#f7efe1` framing lime lawn `#8ce043`.
- River: turquoise `#4dd4e8`, light stone banks `#dce8ec`, gentle highlights/ripples.
- Juice: bobbing bubble badges (coin = earning, ⚠ = no road) via `WorldFX`; squash-and-stretch on place/rotate.

## Camera rules (Clash-of-Clans feel) — CameraController
- `OrthographicCamera`, azimuth 45° diamond view, `Q`/`E` rotate in 90° steps (smooth), pitch ~36° (`CAMERA_ELEVATION_DEG`).
- Pan: left-drag on empty ground in Select mode, or right/middle/Space drag in any mode, with inertia (damped glide on release).
- Zoom: wheel, smooth, centred on the cursor; min/max bounds; soft elastic clamp at the world edge.
- **No Reset Camera View button. Ever.**

## UI is decoupled from the 3D/simulation core
- UI modules (`src/ui/*`) only import `EventBus`, data/constants and read `game.state`. Never Three.js / `World` / `Simulation`.
- UI -> core: `bus.emit('cmd:selectTool' | 'cmd:rotate' | 'cmd:demolishSelected' | 'cmd:unlockPlant' | 'cmd:speed' | 'cmd:sandbox' | 'cmd:reset' | 'cmd:clearSelection', payload)`.
- Core -> UI: `state:changed`, `metrics:changed`, `plants:changed`, `world:changed`, `selection:changed {info}`, `tool:changed`, `toast`, `hint`.
- Only per-frame bridge: `ui.setSelectionAnchor(x, y, visible)` from `main.js`.

## Rules that must never break
- 9 Plants (3x3, 80x80 cells, 240x240 total); start with P5; adjacent-only unlock; `PLANT_UNLOCK_COST = 1`.
- Roads 4x4 on a 4-cell lattice, always connected; demolish refused if it splits the graph (BFS from the entrance arch) or strands a connected building; arches indestructible.
- Non-road buildings need a road on their perimeter or are inactive; Hydropower Dam needs river **and** road.
- Dead-end roads keep a free 4x4 "mouth"; buildings cannot cover it (amber while placing).
- `KeyR` rotates before and after placement (e.code, layout-independent). 7 categories, 20 buildings, 9 metrics.
- Debug handle: `window.__city` (`game`, `sceneMgr`, `bus`, `overlay`).
