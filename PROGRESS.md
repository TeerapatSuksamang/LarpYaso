# Little Big Earth — Phase 3 complete on `mix-update` (citizens, 2-lane traffic, pooling, touch)

Shared rules are in AGENTS.md. Replace this handoff each phase and keep it under 70 lines.
The design source is `Little_Big_Earth_GDD_EN.md`. Decisions and gaps are in `GDD_ALIGNMENT.md`.

## File map
- `src/main.js` supplies storage, URL, viewport and lifecycle events. It wires Game, input, UI, Three.js, audio, atmosphere, traffic and citizens.
- `src/config/constants.js` holds timing, bands, XP thresholds, VEHICLES (8 tiers, Lv.1–6) and MODEL_URL. `src/data/buildings.js` has the catalogue.
- `src/core/`: Game, GameState, EventBus, Simulation, WasteSystem, World, GridManager, RoadNetwork, PlantManager, TreeManager,
  SaveManager (schema 2), ScoreBreakdown (HUD tooltip data) and SoundManager (procedural SFX). Core has no DOM and no Three.js.
- `src/render/`: scene, Surfaces tiers, procedural fallbacks, EcoAtmosphere/ecoProfile (Phase 2B), plus Phase 3:
  `TrafficSystem`, `CitizenSystem`, `CrowdModels` (shared geometry, shadow discs, `fitActor` for GLBs),
  `laneMath` (lanes, bezier turns, U-turn, spacing) and `crowdMath` (targets, ObjectPool, BFS route). The two math files are pure.
- `src/input/InputController.js` (mouse, keys, touch) and `touchGesture.js` (pure gesture recogniser).
- `src/ui/`: UIManager, hud, statTooltips, analytics, dock, inspector, toast, plantMap, levels, dom and styles.
- Tests: `phase1`, `phase2a`, `economy`, `phase2b` and `phase3` (16 tests).

## Phase 3 (Mix)
- **Traffic.** Cars follow the road lattice block to block on the right-hand lane (offset 0.6 from the centre; opposing lanes 1.2 apart).
  Turns are cubic bezier arcs through the junction. At a dead end (no exit except the way in) the car swings round a 180° arc into the opposite lane.
  Spacing: `leadGap` + `followSpeed` slow a car behind the one ahead. Mutual blocking is broken by car id, and a 3 s gridlock breaker frees queues.
  A car is recycled (scale-out) only when the block under it is demolished. If its next block disappears it turns back.
  Tiers come from `VEHICLES` by `state.level`; GLBs from `models/cars/` with procedural toy fallbacks (compact, sedan, pickup, van, scooter).
  Count = min(0.7×road blocks, 6+4×level, 2+1.5×active buildings), max 30. No earlier car loop existed, so nothing was replaced.
- **Citizens.** Up to 50 pooled chibis (`models/humans/` GLB or 4 pastel procedural outfits). They pop out of connected active houses (scale 0→1),
  walk the sidewalk line (1.6 from the road centre, never in the car lanes) to a shop, factory, service building or park, shrink inside,
  then come back out and walk home. Waddle = roll sway + hop locked to distance. Target = `citizenTarget(pop, happiness, eco)`; low mood and smog slow them (≥70%).
- **Performance.** Pools are pre-allocated, models are cached per type, scratch objects are reused, pooled actors cast no shadows (flat disc instead),
  frustum culling stays on, and renderer pixel ratio is `min(devicePixelRatio || 1, 2)`.
- **Touch.** One finger pans, two fingers pinch-zoom (and pan), and only a still tap places, selects or demolishes. Roads on touch are placed tap by tap.
- GLBs load only through `AssetManager.ensureByPath` (same HEAD and built-file checks as buildings, so absent art never 404s).
- Economy formulas, `VEHICLES` and Simulation.js are untouched.

## Economy, forest and saves (unchanged)
- Waste, power, health and XP rules are in AGENTS.md. Save key `little_big_earth_save_v2`. URL options: `?cmd=clear`, `?notrees=1`, `money`, `energy`, `level`, `unlock`.

## Verify
- `node --test src/tests/*.test.js` gives 61/61 pass. `npm run build` passes.
- Browser `?cmd=clear&level=6&money=90000&energy=500&notrees=1`: build roads off the main road, add houses, shops and a park.
  Cars and walkers appear within seconds. `__city.traffic.stats()` and `__city.citizens.stats()` show the pools.
- Checked in the preview: no jams over 60 s with 17 cars, a dead-end U-turn arc, scale-out when the road under a car is demolished, and synthetic touch drag, pinch and tap.

## Next: Final Polish Pass
- Start Menu and Win Condition (not started, needs owner approval of the goal in `GDD_ALIGNMENT.md`). Milestones (GDD p.03). BGM (needs an audio design, SFX exist).
- itch.io build check: zip of `dist/` with relative paths, test loading from a sub-path, file size and a real phone.
- Visual check of car front/back on every GLB (assumed +Z), a real-device touch test, and smoke/horn hooks (`sfx`, `EcoAtmosphere.polluters`).
- Buildings must face the road: restrict rotation so the front (+Z) touches the road (owner request).
