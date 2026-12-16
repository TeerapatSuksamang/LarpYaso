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

## Day and night cycle (branch `claude/day-night-cycle-fe9583`)
- `src/core/CityClock.js` is the one clock: hours = `tick − clockOriginTick + tickMs / TICK_MS`. `advanceClock` replaced `Game.acc`, so 1 city hour = 1 tick (10 s at 1x, 5 s at 2x).
- Save gets an additive `clock: { day, tickMs, originTick }` (still schema 2). Older saves restart at Day 1 00:00. Hiding the page always flushes (`flush(true)`).
- `src/render/lighting.js` is pure: hour → sky, sun direction/colour, fill, exposure and `lamps` 0..1, with smoothstep keyframes at 5/6/7/12/17/18/19/24.
- `render/DayNight.js` applies it. `StreetLights.js` adds lamps on every other road block. Glass materials glow at night (ProceduralModels `setWindowGlow`, GLB materials named glass/window).
- HUD clock pill (`hud.js`) shows `วันที่ N · HH:MM` with a phase icon.
- Hot files: small additions to constants.js (`DAY_HOURS`, `DAY_PHASES`) and GameState.js (`tickMs`, `clockOriginTick`).
- Test: `src/tests/daynight.test.js` covers acceptance 12 at 1x/2x, midnight with one payout, continuity, pause/speed and sunset reload.

## Verify
- Run `npm install` after pulling, because package.json changed.
- `node --test src/tests/*.test.js` gives 38/38 pass.
- `npm run build` passes.
- Browser: `__city.game.state.tick = 22` shows night with readable roads and ghosts. Reload keeps the time.
- Browser `?cmd=clear&level=6&notrees=1`: city A gives +$298.50, health 55, happiness 62, pollution 67%. Level-up popup works.

## Next
- Buildings must face the road: restrict rotation so the front (+Z) touches the road (requested by the owner).
- Smog and waste piles from `metrics.pollution` and `metrics.waste.meter`. Audio after a player gesture.
- Milestones (GDD p.03). Touch tap-to-confirm, plus +/− and Cancel buttons (GDD p.12).
- Phase 3 traffic: VEHICLES tiers, RoadNetwork blocks and `block.arch` spawns. Exclude trees and move previews.
