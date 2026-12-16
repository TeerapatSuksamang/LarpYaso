
# Little Big Earth — Phase 2A complete (GDD v4.0 economy)

Replace this file each phase. Keep it under 70 lines. Shared rules live in AGENTS.md.
The design source is `Little_Big_Earth_GDD_EN.md`. Remaining gaps are tracked in `GDD_ALIGNMENT.md`.

## File map
- `src/main.js` connects core, rendering, input and UI.
- `src/config/constants.js` holds timing, the health and multiplier bands, waste bands and happiness weights.
- `src/data/buildings.js` holds 8 categories, 20 types, stats including `waste`, burn and recycle values, and Thai tooltips.
- `src/core/Game.js`, `GameState.js`, `EventBus.js` and `Simulation.js` handle commands, state, ticks, grants and resident alerts.
- `src/core/WasteSystem.js` holds `processWaste(backlog, totals, baseSupply, demand)`, a pure GDD page-07 function.
- `src/core/World.js`, `GridManager.js`, `RoadNetwork.js` and `PlantManager.js` manage layout and validation.
- `src/input/InputController.js` handles pointer controls and shortcuts.
- `src/render/` holds the scene. ProceduralModels has incinerator and recycling_center fallbacks.
- `src/ui/` holds the HUD (now with a waste pill), analytics (waste row and recycling income), dock, inspector, toast and the Plant map.
- `src/tests/phase1.test.js` covers layout, rotation, moves and the basic economy.
- `src/tests/economy.test.js` covers GDD page-16 tests 01–06 and 09, worked cities A/B/C, the waste cases and overflow.

## Phase 2A — what changed
- Catalogue: added 08 Waste with Waste Incinerator ($600) and Recycling Center ($1,200).
  - Removed School and Recycling Factory (D5).
  - Added waste per tick: houses 1/3/6, grocery 3, mall 10, factories 8/15/2, hospital 4.
  - Removed store happiness bonuses.
- Tick order follows GDD page 06. `state.wasteBacklog` carries untreated waste between ticks.
- The incinerator gives up to 20 power at 50 units burned. Recycling sells up to $50 per 30 units and needs 10 power.
- Waste meter: full at 100 units. 51–75% costs 5 health and 5 happiness. 76%+ also adds 10 pollution.
- Health steps by 5 per tick. Happiness uses the GDD formula (D7). Multipliers use rounded scores.
- Recycling sales are counted in income. Money shows two decimals when fractional.
- Game emits one-time Thai resident warnings for power shortage, high waste and high pollution (`warn` toasts).
- The inspector warns when a recycling center is underpowered or an incinerator has no waste.
- Kept current rules for map, road contact, the grant condition and power switches (D1–D4 and D6 unchanged).

## Verify
- `npm install` once after a fresh clone.
- `node --test src/tests/phase1.test.js src/tests/economy.test.js`: 22/22 pass.
- `npm run build` passes.
- In the browser, city A gives +$298.50 per tick, health 55, happiness 62, pollution 67%.

## Phase 2 — Trees, smog, milestones, SFX and save (next)
- Trees can use landscape art and GridManager occupancy, river and road-mouth checks. Define placement rules in World.
- Drive smog and waste piles from `metrics:changed`, using `metrics.pollution` and `metrics.waste.meter` in render.
- Store milestones and level in GameState: First home, Powered, Healthy, Sustainable (GDD p.03). Advance on ticks and emit via EventBus.
- Emit success events from Game for SFX. Initialize audio after a player gesture in main. Add sound and reduced-motion toggles.
- Save committed buildings with IDs, defId, baseAx, baseAz, x0, z0, rot, fw and fd. Exclude move previews.
- Save money, health, wasteBacklog, tick, grantReadyTick, bonusPower, Plants, roads and nextId. Rebuild occupancy and call World.afterChange on load.
- Touch: tap to preview, confirm to build, never build on drag. Add on-screen +/− zoom and Cancel buttons (GDD p.12).

## Phase 3 — Humans and car traffic
- Load assets from `humans/` and `cars/` separately from building normalization.
- Use RoadNetwork.blocks, neighborMask and version for routing. Spawn at the entrance and exit markers in block.arch.
- Use reachable perimeter road cells of active buildings for destinations. Refresh routes on committed layout changes.
- Keep traffic animation in render and path decisions in core. Avoid treating a temporary move preview as demolition.
- Follow the GDD p.10 NPC order and p.11 draw limits. NPCs never change revenue.
=======
# Little Big Earth — Phase 2A

Shared rules are in AGENTS.md. Replace this handoff each phase and keep it under 70 lines.

## File map
- `src/main.js` supplies storage, URL, viewport and lifecycle events. It wires Game, input, UI and Three.js.
- `src/config/constants.js` holds shared settings, XP thresholds, vehicle tiers and relative MODEL_URL.
- `src/data/buildings.js` lists 22 definitions with unlock levels and Thai stat tags.
- In `src/core/`, Game.js handles commands, GameState.js initializes state, EventBus.js routes events and Simulation.js handles economy and XP.
- World.js validates edits and stores committed objects. GridManager.js owns occupancy, river and mouth masks.
- RoadNetwork.js handles connectivity, PlantManager.js handles land unlocks, TreeManager.js handles forest generation and clearing.
- SaveManager.js validates schema 2, hydrates a detached world and debounces storage writes.
- `src/input/InputController.js` handles keyboard and pointer gestures, including model hits and ground fallback.
- `src/render/` contains SceneManager, CameraController, AssetManager, ProceduralModels, BuildingRenderer, RoadRenderer, TerrainRenderer, OverlayRenderer, Surfaces and WorldFX.
- `src/ui/` contains UIManager, hud, levels, analytics, dock, inspector, toast, plantMap, dom and styles.
- `src/tests/phase1.test.js` and `phase2a.test.js` run with `node --test`. Build with `npm run build`.

## Phase 2A changes
- Surface tiers separate grass, wave crests, banks, roads, markings, curbs and overlays. Road and border corners no longer overlap.
- R tries the base-derived rotated anchor, then offsets up to two cells per axis by Manhattan distance. Only placement and successful M moves set the base.
- Wild trees occupy real cells. P5 has 8–10 clusters and each outer Plant has 16–22. Keep ten cells clear around the starter highway.
- Chop through Select or Bulldoze. A wild tree costs $25 and adds 0.5 pollution. A grove costs $60 and adds 1.5.
- Category 05 adds road-free trees and groves. Planted trees move freely and use standard refunds. Pollution offsets apply before clamping.
- Only warning badges persist. The HUD shows rising income for 1.2 seconds on `economy:tick`.
- `world:placed` awards construction XP. Roads and trees share 10 XP per tick. Plant purchases grant 50 XP. Active schools multiply tick XP.
- `level:up` queues cash and unlock announcements. Six tiers gate buildings and vehicles. Further levels still pay bonuses.
- Save key `little_big_earth_save_v2` stores committed layout, trees, health, happiness, progression, grant timing and bonusPowerSupply.
- Save after 300 ms of inactivity or flush on page hide. Confirm reset in the HUD. Loading never pays level rewards.
- `?cmd=clear` removes the save and strips the command. `?notrees=1` skips fresh forests only.
- Apply `money`, `energy`, `level` and `unlock` after restoration. Example `?level=6&money=20000&energy=500&unlock=9`.
- Keep Vite base `./` and document-relative model URLs for GitHub Pages. Optional art is indexed on build.

## Next integration points
- Drive smog from `metrics:changed` and pollution. Initialize audio on a player gesture, then subscribe to game events.
- Phase 3 can use VEHICLES tiers, RoadNetwork.blocks, neighborMask, version and protected block.arch spawn markers.
- Use reachable building edges for destinations. Exclude trees and temporary move previews from traffic destinations.

