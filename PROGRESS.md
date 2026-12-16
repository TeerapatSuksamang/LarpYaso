# Little Big Earth — Integration RC (`claude/integration-rc`, local only)

Shared rules are in AGENTS.md. Replace this handoff each phase and keep it under 70 lines.
The design source is `Little_Big_Earth_GDD_EN.md` (snapshot of the main checkout, 761 lines). Decisions and gaps are in `GDD_ALIGNMENT.md`. The backlog is `BACKLOG.md`.

## What this branch is
- Cut from `Gus-Update` 5590e45 (NPC P0, gradual growth D8, face-the-road placement).
- Merge commits, in order:
  1. `claude/day-night-cycle-fe9583` (311c03b)
  2. `claude/milestones-390fcc` (79dc57c)
  3. `claude/road-crossings-signals` (e6d51f0)
  4. `claude/managers-docs-5bb492` (docs only)
- Then a GDD snapshot commit.
- Not pushed. Nothing merges to master or Gus-Update until the owner approves (release flow below).

## File map
- `src/main.js` wires Game, input, UI and Three.js: NPC renderer, day/night, traffic lights, inspector anchor and bubbles.
- `src/config/constants.js` holds the economy bands, VEHICLES, NPC_LIMITS, GROWTH_*, DEMAND_BANDS, DAY_HOURS/DAY_PHASES, MILESTONES and SIGNAL_TIMING.
- `src/core/`:
  - Game (commands, alerts, milestones; owns `npcs`), GameState, EventBus, Simulation, WasteSystem and Growth.
  - CityClock, MilestoneSystem, World (owns `roadControls`), RoadNetwork, RoadControls, GridManager, PlantManager, TreeManager, NpcSystem and SaveManager.
- `src/render/`: scene, Surfaces, procedural models, NpcRenderer, lighting + DayNight + StreetLights, TrafficLights.
- `src/ui/`: hud (clock pill, P/beds), dock (🚸 crosswalk tile), inspector (resident card, junction panel), demand, milestones, bubbles, analytics, toast and plantMap.
- Tests in `src/tests/`: phase1, phase2a, economy, npc, growth, daynight, milestones and roadcontrols.

## One game time
- `Game.update(dtMs)`: gameMs = dtMs × speed.
  - RoadControls signals advance by gameMs.
  - `advanceClock` settles one economy tick per city hour (10 s at 1x).
  - NpcSystem updates with gameMs. Its `time` comes from the city clock (game seconds since Day 1 00:00).
- Pause freezes everything and 2x halves real time. Lighting reads `cityTime(state).hourOfDay` each frame and is visual only.

## Features in the RC
- **Growth (D8):** new homes fill gradually. `state.xpMilestones` holds the two one-time XP flags (first occupied home, first sale).
- **Milestones (GDD p.03):** `state.milestones` maps id → tick for First home, Powered, Healthy and Sustainable. They come with a banner and the 🎯 drawer, and give no money or XP.
- **Day/night:** sky, sun arc, shadows, streetlights (not on junction blocks) and window glow. The HUD shows `วันที่ N · HH:MM`.
- **Road controls:**
  - Junction crossings come by default, with remembered removals and shared edges. Mid-block crossings on straight roads.
  - Three-way lights switch on and off; four-way lights are locked on. Signal phases follow SIGNAL_TIMING.
  - Commands `cmd:toggleCrossing` and `cmd:setLights` (free, no XP).
- **NPC P0:** door-to-door trips, walk/moto/car, three bubbles, tap a resident.

## Judgement calls at merge
- T4-1: Gus-Update kept boolean growth XP flags in `state.milestones`, which clashed with the milestone ticks. They are now `state.xpMilestones`.
  - Saves write both fields.
  - Gus-Update saves (booleans under `milestones`) migrate. Their `firstHome: true` also marks the First-home milestone at the saved tick without a banner.
  - New test: `growth.test.js` "Gus-Update saves … migrate".
- Milestone tests place houses facing the road (rot 2) and use `?growth=0` so homes fill at once. Without that, Gus's face-road and growth rules made them fail. The milestone rules are unchanged.
- Street lamps skip junction blocks, so they never share a corner with a traffic-light pole.
- GDD_ALIGNMENT status table: kept the Done rows and added one row for day/night and road controls.

## Verify
- `node --test src/tests/*.test.js` gives 80/80 pass. `npm run build` passes. Run `npm install` after pulling.
- Browser `?cmd=clear&notrees=1&level=6`:
  - A house plus wind makes the first resident arrive, with the First home and Powered banners.
  - The clock runs. Placing a road below the main road makes a T-junction with 3 crossings, and the inspector toggles its lights.
  - No console errors.

## Coordination (Managers chat)
- Release flow (owner rule): dev chat → Managers → Tester PASS → owner approval → merge and push. Keep branches local until then.

## Next
- Package B (BACKLOG 1.13a/b/d) on `claude/ped-crossings` from this RC. Pedestrians use marked crossings and curb signals (GDD p.11 "Pedestrian signals at every crosswalk", test 20). Vehicles brake, queue and keep gaps. Design: `chat1-backlog-1.13-design.md` in the shared notes folder.
- NPC daily routines by city time (GDD p.11 table), service vehicles, visitors.
- Smog and waste piles, audio, touch tap-to-confirm (GDD p.12). Pacing playtest for D8.
