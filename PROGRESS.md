# Little Big Earth — Building demand and gradual growth (GDD p.06 trial)

Shared rules are in AGENTS.md. Replace this handoff each phase and keep it under 70 lines.
The design source is `Little_Big_Earth_GDD_EN.md`. Decisions and gaps are in `GDD_ALIGNMENT.md` (this phase is D8).

## File map
- `src/main.js` wires Game, input, UI and Three.js, and projects the inspector anchor and NPC speech bubbles.
- `src/config/constants.js` holds the timing, health, waste and XP bands, VEHICLES (with `kind`), NPC_LIMITS, the new GROWTH_* tunables and DEMAND_BANDS.
- `src/core/`:
  - Game (commands, alerts and milestone toasts; owns `npcs`), GameState, EventBus, Simulation, WasteSystem.
  - World, GridManager, RoadNetwork, PlantManager, TreeManager, SaveManager, NpcSystem.
  - New: `Growth.js`, pure functions `occupancy`, `arrivalRate`, `admit`, `demandScores` and `growthTickXp`.
- `src/render/`: scene, Surfaces, procedural models, NpcRenderer.
- `src/ui/`: hud (population now P/beds), dock, inspector (home chip 👥 occupied/capacity, resident card), bubbles, analytics, toast and plantMap.
  - New: `demand.js`, the bars and panel.
- Tests in `src/tests/`: `phase1`, `phase2a` (Mix, now pinned to the baseline), `economy` (GDD p.16), `npc` and the new `growth`.

## Earlier phases (on Gus-Update, not yet committed)
- Economy (GDD tick order, waste). Mix's forest, levels and saves.
- Buildings face the road (`World.frontOnRoad`, `facingPlacement`).
- NPC P0: door-to-door BFS trips, walk/moto/car, three bubbles, tap a resident. Bubble layer uses `#ui-root > .npc-bubbles { pointer-events: none }`.

## Gradual growth (D8, on for new cities)
- `state.growth` switches the trial. `state.residents` is the population, `state.arrivalProgress` the carried fraction, `state.milestones` the two flags.
  - `SaveManager.boot` turns it on for new cities. `?growth=0` (or `createState()` in tests) is the old baseline where homes fill at once.
- New homes start empty. `Simulation.recalc(advance)` step 0 runs before the snapshot:
  - Clamp residents to beds.
  - Read `arrivalRate` from the last metrics: health, happiness and the power forecast.
  - On a tick, `admit` adds whole residents.
- Rates, first match wins:
  - none without beds or power
  - 1/3 with partial power, or health or happiness below 60
  - 1/2 at 10+ residents when shops or jobs cover under half of them
  - 2 at 30+ residents when the city is thriving
  - otherwise 1
- Occupancy fills the oldest active home first (lowest ID). Demolition rehouses residents and only those without a bed leave. Moves and rotations keep the same ID, so the same occupants.
- Residential waste scales by occupied beds over capacity. Power demand stays at full for every active home.
- `metrics.growth` holds capacity, vacancies, customers C, jobs J, occupancy, the homes/shops/industry scores, rate, reason and progress.
- Trial XP:
  - 0 without residents, otherwise 4 + 1 per $50 of gross income, capped at 8.
  - No placement XP (roads and trees included).
  - `growth:milestone` gives 10 XP once each for the first occupied home and the first store or factory sale, with a Thai toast.
  - Plant purchase XP stays.
- Saves add `growth`, `residents`, `arrivalProgress` and `milestones`. Saves from before the trial load with homes full and reached milestones marked.
- NPCs only leave homes that have occupants. Their count follows the live population, re-synced each tick.
- UI: three bars (🏠 green, 🛍️ blue, 🏭 orange) sit above the right end of the dock. 70+ pulses. Under 720 px they collapse into one "ความต้องการ" button.
  - The panel shows beds, the arrival rate and its reason, the shopping gap and next store, and the job gap with the factory's pollution and power.
  - Infrastructure needs are listed first: power shortfall, waste growth, health < 70 → hospital, happiness < 75 → park, no safety → police or fire, with unlock levels.
  - The panel's links emit `ui:openCategory`.

## Day and night cycle (branch `claude/day-night-cycle-fe9583`)
- `src/core/CityClock.js` is the one clock: hours = `tick − clockOriginTick + tickMs / TICK_MS`. `advanceClock` replaced `Game.acc`, so 1 city hour = 1 tick (10 s at 1x, 5 s at 2x).
- Save gets an additive `clock: { day, tickMs, originTick }` (still schema 2). Older saves restart at Day 1 00:00. Hiding the page always flushes (`flush(true)`).
- `src/render/lighting.js` is pure: hour → sky, sun direction/colour, fill, exposure and `lamps` 0..1, with smoothstep keyframes at 5/6/7/12/17/18/19/24.
- `render/DayNight.js` applies it. `StreetLights.js` adds lamps on every other road block. Glass materials glow at night (ProceduralModels `setWindowGlow`, GLB materials named glass/window).
- HUD clock pill (`hud.js`) shows `วันที่ N · HH:MM` with a phase icon.
- Hot files: small additions to constants.js (`DAY_HOURS`, `DAY_PHASES`) and GameState.js (`tickMs`, `clockOriginTick`).
- Test: `src/tests/daynight.test.js` covers acceptance 12 at 1x/2x, midnight with one payout, continuity, pause/speed and sunset reload.

## Milestones (branch `claude/milestones-390fcc`)
- `src/core/MilestoneSystem.js` (pure) checks First home, Powered city, Healthy community and Sustainable city. Definitions and thresholds sit in the MILESTONES block at the end of constants.js.
- Game subscribes to `economy:tick`, records `state.milestones[id] = tick` and emits `milestone:reached`. Reached milestones are never revoked, and they give no money or XP.
- SaveManager saves `milestones` and validates it on load: ids must be known and ticks no later than `tick`. Old saves get `{}`.
- `src/ui/milestones.js` shows a queued banner (pointer-events none, reduced-motion aware) and the 🎯 เป้าหมาย drawer (shares the slot with Analytics, 44 px targets).
- `src/tests/milestones.test.js` has 9 tests. The browser check from `?cmd=clear&level=6&notrees=1` celebrated House → tick 1 First home, then Wind → tick 4 Powered and Healthy. A reload restored them with no new events.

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
- `node --test src/tests/*.test.js` gives 56/56 (44 earlier and 12 growth). `npm run build` passes.
- growth tests cover:
  - GDD checks 17 (five medium houses: 75 beds, 0 residents, then +1 and $2 on the first tick, kept across save and reload) and 18 (bars 0/50/100, then Industry 50)
  - the arrival rules in order, fractions, oldest-first fill and rehousing, slowdowns without eviction, waste scaling
  - XP: the sequence 4,4,5,5,6,6,7,7,8,8; level 2 at tick 13 (house, grocery, factory) and at tick 23 (powered medium house alone)
  - old saves, and the baseline with `growth=0`
- Browser `?cmd=clear&level=6&notrees=1`: a medium house and a grocery with no power show reason "ยังไม่มีไฟฟ้า" and admit nobody. After adding wind, 1 resident per tick arrives, the HUD shows 2/15 and XP is 28 (20 milestone + 4 + 4).
- Run `npm install` after pulling, because package.json changed.
- `node --test src/tests/*.test.js` gives 38/38 pass.
- `node --test src/tests/phase1.test.js src/tests/phase2a.test.js src/tests/economy.test.js` gives 32/32 pass (`src/tests/*.test.js` gives 41/41 with milestones).
- `node --test src/tests/*.test.js` gives 40/40 pass (adds `roadcontrols.test.js`).
- `npm run build` passes.
- Browser: `__city.game.state.tick = 22` shows night with readable roads and ghosts. Reload keeps the time.
- Browser `?cmd=clear&level=6&notrees=1`: city A gives +$298.50, health 55, happiness 62, pollution 67%. Level-up popup works.

## Coordination (Managers chat)
- `BACKLOG.md` holds the prioritized P0/P1/P2 backlog, owners, branches and the proposed merge order. A Tester chat reports passes in the shared notes folder.
- Release flow (owner rule): dev chat → Managers → Tester PASS → the team rebases, retests and pushes to master. See AGENTS.md "Working together".

## Next
- Playtest pacing against the GDD target (level 2 in 2–4 minutes at 1×). Owner decides whether the trial stays the default (D8).
- NPC P1: day clock, happiness animation bands, park benches. Then service vehicles and visitors.
- Smog and waste piles, audio, milestones from GDD p.03, touch controls (GDD p.12).
- Buildings must face the road: restrict rotation so the front (+Z) touches the road (requested by the owner).
- Smog and waste piles from `metrics.pollution` and `metrics.waste.meter`. Audio after a player gesture.
- Touch tap-to-confirm, plus +/− and Cancel buttons (GDD p.12).
- Phase 3 traffic: VEHICLES tiers, RoadNetwork blocks and `block.arch` spawns. Exclude trees and move previews.
- Milestones (GDD p.03). Touch tap-to-confirm, plus +/− and Cancel buttons (GDD p.12).
- Traffic on top of RoadControls after the NPC merge: braking at stripes and red lights, queues, congestion view (GDD p.11).
