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
