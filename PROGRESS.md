# Little Big Earth — Phase 1 complete

Replace this file each phase. Keep it under 70 lines. Shared rules live in AGENTS.md.

## File map
- `src/main.js` connects core, rendering, input and UI.
- `src/config/constants.js` and `src/data/buildings.js` define timing, prices, stats, model paths and tooltips.
- In `src/core/`, `Game.js` handles commands and grants, `GameState.js` initializes state, `EventBus.js` routes events and `Simulation.js` computes ticks.
- Also in `src/core/`, `World.js` validates edits, `GridManager.js` tracks occupancy and rivers, `RoadNetwork.js` checks connectivity and `PlantManager.js` manages unlocks.
- `src/input/InputController.js` handles pointer controls and shortcuts.
- `src/render/` contains AssetManager, ProceduralModels, BuildingRenderer, RoadRenderer, TerrainRenderer, SceneManager, CameraController, OverlayRenderer and WorldFX.
- `src/ui/` contains HUD, analytics, dock, inspector, toast, Plant map, DOM helpers and styles.
- `public/assets/models/` contains houses, commercial, factories, energy, services, landscape, humans and cars.
- `src/tests/phase1.test.js` covers placement, movement, rotation, economy, grants and fallback models.

## GitHub Pages
- Keep Vite base `./`. Both HEAD and GLTFLoader use `MODEL_URL` to resolve models relative to the page under `/LarpYaso/`.
- Vite indexes exact GLB filenames at build time. Eight building paths match, eleven use procedural art without HTTP probes. Rebuild and publish after adding models.

## Phase 1
- Organized 24 GLBs. Eight building models are mapped. Missing art uses procedural meshes.
- Enforced road contact, dam river contact and open dead-end mouths. Kept protected highway tiles.
- Added free M moves, overlap, Escape/right-click cancellation and deterministic integer R rotation.
- Removed raised lot pads, highway gates and industrial grouping. Added card deselection and separated tooltips.
- Animated river waves, glints and bank foam from the GridManager river curve.
- Applied the 20-entry economy, 10-second ticks, $5,000 start, 75% refunds and pollution-based health.
- Updated HUD, analytics and Thai feedback. The emergency grant has a three-tick cooldown.
- Verify with `node --test src/tests/phase1.test.js` and `npm run build`.

## Phase 2 — Trees, smog, level, SFX and save
- Trees can use landscape art and GridManager occupancy, river and road-mouth checks. Define placement rules in World.
- Drive smog from `metrics:changed` and `metrics.pollution` in the rendering layer.
- Store level progression in GameState and advance it on simulation ticks. Expose changes through EventBus.
- Emit success events from Game for SFX. Initialize audio after a player gesture in main.
- Save committed buildings with IDs, defId, baseAx, baseAz, x0, z0, rot, fw and fd. Exclude move previews.
- Save money, health, tick, grantReadyTick, bonusPower, Plants, roads and nextId. Rebuild occupancy and call World.afterChange on load.

## Phase 3 — Humans and car traffic
- Load assets from `humans/` and `cars/` separately from building normalization.
- Use RoadNetwork.blocks, neighborMask and version for routing. Spawn at the entrance and exit markers in block.arch.
- Use reachable perimeter road cells of active buildings for destinations. Refresh routes on committed layout changes.
- Keep traffic animation in render and path decisions in core. Avoid treating a temporary move preview as demolition.
