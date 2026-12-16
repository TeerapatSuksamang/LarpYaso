# Little Big Earth — Phase 2A merged (Gus economy + Mix forest/levels/save)

Shared rules are in AGENTS.md. Replace this handoff each phase and keep it under 70 lines.
The design source is `Little_Big_Earth_GDD_EN.md`. Decisions and gaps are in `GDD_ALIGNMENT.md`.

## File map
- `src/main.js` supplies storage, URL, viewport and lifecycle events. It wires Game, input, UI and Three.js.
- `src/config/constants.js` holds timing, health, multiplier and waste bands, happiness weights, XP thresholds, VEHICLES and MODEL_URL.
- `src/data/buildings.js` has 8 categories: 20 GDD types plus 2 trees, with unlock levels, waste stats and Thai tags.
- `src/core/`:
  - Game.js handles commands and resident alerts.
  - GameState.js initializes state. EventBus.js routes events.
  - Simulation.js computes the economy, waste, health and XP.
  - WasteSystem.js is the pure GDD page-07 function.
  - World.js validates edits. GridManager.js owns the masks.
  - RoadNetwork.js handles connectivity, PlantManager.js land unlocks, TreeManager.js forests and chopping.
  - SaveManager.js handles schema-2 saves.
- `src/input/InputController.js` handles keyboard and pointer gestures.
- `src/render/` holds the scene, Surfaces tiers and procedural fallbacks, including the incinerator and recycling center.
- `src/ui/` holds UIManager, hud (levels, waste pill, income rise), analytics, dock, inspector, toast, plantMap, dom and styles.
- Tests: `src/tests/phase1.test.js`, `phase2a.test.js` (Mix) and `economy.test.js` (GDD page 16, cities A/B/C).

## Economy (Gus)
- Category 08 Waste has the Incinerator ($600, Lv.2) and the Recycling Center ($1,200, Lv.6).
- School and Recycling Factory are removed (decision D5).
- Tick order follows GDD page 06. `state.wasteBacklog` carries waste between ticks.
- The waste meter is full at 100 units. At 51–75%: −5 health and −5 happiness. Above 75%: −10 health, −10 happiness and +10 pollution.
- Health steps by 5 per tick. Happiness uses the GDD formula. Multipliers use rounded scores. Recycling sales count as income.
- One-time Thai warnings fire for power shortage, high waste and high pollution.

## Forest, levels and save (Mix)
- Wild trees occupy real cells and are chopped for $25 or $60, adding 0.5 or 1.5 deforestation pollution. Planted trees need no road.
- `world:placed` gives construction XP. Roads and trees share 10 XP per tick. A Plant purchase gives 50 XP.
- Tick XP is 15% of gross income, at least 5. Six tiers gate buildings and vehicles. `level:up` pays $250 × level.
- The save key `little_big_earth_save_v2` stores layout, trees, health, happiness, progression, grant timing, bonusPowerSupply and wasteBacklog.
- URL options: `?cmd=clear`, `?notrees=1`, `money`, `energy`, `level` and `unlock` overrides.

## Merge fixes (branch `fix/merge-gus-mix`)
- Removed 9 leftover `=======` markers from PR #1 in Game, GameState, Simulation, buildings, hud and PROGRESS.
- Kept both systems. Pollution = buildings + deforestation + waste processing + overflow.
- Renamed `bonusPower` to `bonusPowerSupply` everywhere.
- Dropped the school XP multiplier with D5. Mix's XP test now uses a police station with the same upkeep.
- Removed the duplicated Development section from AGENTS.md and added "Working together" rules.

## Crosswalks and traffic lights (branch `claude/road-crossings-signals`)
- `src/core/RoadControls.js` (owned by World as `world.roadControls`) syncs after every successful road edit.
- Junctions (3–4 arms, not entrance/exit) get crossings on new arms. Removals are remembered, and rebuilt arms count as new. Adjacent junctions share one edge crossing.
- Straight blocks take one manual mid-block crossing. Bends, dead ends and entrance/exit blocks are rejected in Thai.
- Three-way lights default off and can be switched in the inspector. Four-way lights are locked on, and the three-way choice returns when the fourth arm goes.
- Signal phases (game seconds, `SIGNAL_TIMING`): NS green 5 → amber 1 → clear 1 → EW green 5 → amber 1 → clear 1 → walk 7 (skipped while `pedWaiting()` is false).
- `Game.update` advances the signals with dt × speed, so pause freezes them. A newly lit signal starts all-red.
- Commands: `cmd:toggleCrossing {x,z}` and `cmd:setLights {bx,bz,on}`. Both are free with no XP. Saves gain an additive `roadControls` field, and older saves get the defaults once.
- UI: 🚸 tile in the Roads tray, hover preview (white adds, red removes) and junction panel in the inspector. Render: `TrafficLights.js`; RoadRenderer draws stripes from `markings()`.
- Not done (needs the NPC branch): vehicle braking, queues, congestion highlights, pedestrians using crossings. Hook: set `roadControls.pedWaiting` and read `signalAt(key)`.

## Verify
- Run `npm install` after pulling, because package.json changed.
- `node --test src/tests/*.test.js` gives 40/40 pass (adds `roadcontrols.test.js`).
- `npm run build` passes.
- Browser `?cmd=clear&level=6&notrees=1`: city A gives +$298.50, health 55, happiness 62, pollution 67%. Level-up popup works.

## Next
- Buildings must face the road: restrict rotation so the front (+Z) touches the road (requested by the owner).
- Smog and waste piles from `metrics.pollution` and `metrics.waste.meter`. Audio after a player gesture.
- Milestones (GDD p.03). Touch tap-to-confirm, plus +/− and Cancel buttons (GDD p.12).
- Traffic on top of RoadControls after the NPC merge: braking at stripes and red lights, queues, congestion view (GDD p.11).
