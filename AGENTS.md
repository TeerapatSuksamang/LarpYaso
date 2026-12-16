# Little Big Earth

This is the shared project guide for Codex and Claude. Read PROGRESS.md for the latest phase handoff. Replace that handoff each phase and keep it below 70 lines. `Little_Big_Earth_GDD_EN.md` is the design document and `GDD_ALIGNMENT.md` tracks where the code differs from it. Where they conflict, the rules in this guide win until the owner approves a change.

## Workspace safety

- Never run destructive Git commands. Preserve unrelated work.
- Never read, edit, delete or overwrite existing files in `ai-logs/`. When a session log is requested, list filenames only and create a new, uniquely numbered, secret-free file.
- Limit inspection to relevant source under `src/`, required project instructions and directory listings. Never scan `ai-logs/`, `node_modules/`, `dist/` or binary GLB contents. Scope searches and diffs explicitly.
- Keep `node_modules/` and `dist/` ignored by Git. Keep `ai-logs/` and `public/assets/` trackable. Claude's context exclusions live in `.claudeignore`.

## Team handoff

- This is a shared project. After every requested change, update PROGRESS.md with what changed, where it lives and how to verify it, so teammates and other agents follow the real flow instead of guessing.
- Update this guide when a change adds or alters a shared rule, command, architecture boundary or invariant. Keep PROGRESS.md below 70 lines.

## Working together (two people, two AIs)

- Work on your own branch, never directly on `master`. Before starting, pull the latest `master` into your branch, run `npm install`, then run every test.
- Before committing, pushing or opening a PR, the code must contain no conflict markers (`<<<<<<<`, `=======`, `>>>>>>>`), `node --test src/tests/*.test.js` must pass and `npm run build` must pass. Resolve conflicts by keeping both features, then fix the tests. Never commit a half-resolved merge.
- Shared hot files are `src/data/buildings.js`, `src/core/GameState.js`, `src/core/Simulation.js`, `src/config/constants.js`, AGENTS.md and PROGRESS.md. Keep edits there small and say in the PR what you changed.
- Design changes that contradict the GDD or a decision in `GDD_ALIGNMENT.md` need the owner's approval first. Record the decision there.

## Development

Vite, vanilla JavaScript ES modules, Three.js, Thai player-facing text. Use `npm run dev` for local development, `npm run build` for production and `npm run preview` to preview the build. Run `node --test src/tests/*.test.js` (phase1, phase2a, economy, npc, growth, daynight) for regression tests. Run `npm install` after a fresh clone or after package changes.

- `src/main.js` wires the event bus, game, input, renderer and UI. It advances simulation in milliseconds and renderer animations in seconds. Browser debugging is available via `window.__city`.
- `src/config/constants.js` owns shared tunables. `src/data/buildings.js` owns the eight GDD categories, the 20 GDD building types plus two decorative trees (22 definitions), unlock levels, Thai stat tags and model paths.
- `src/core/` owns state and rules. Keep it independent of Three.js and the DOM. Game handles commands, World validates and commits layout edits, GridManager owns the masks, RoadNetwork owns connectivity, PlantManager handles unlocks, TreeManager scatters wild trees and checks clearing costs, Simulation calculates metrics and XP, WasteSystem is a pure function for the GDD page-07 waste order, Growth holds the pure GDD page-06 occupancy, arrival, demand and trial-XP rules, NpcSystem runs the representative residents, and SaveManager validates and persists cities.
- `src/render/` owns scene objects. `src/ui/` uses HTML and CSS, reads state and emits commands. Keep UI independent of Three.js, World and Simulation. Keep DOM manipulation out of core and render. Pass viewport information from main and draw texture labels on OffscreenCanvas. Use `main.js` for the projected inspector anchor and resident speech bubbles. NpcRenderer draws residents from `game.npcs`.
- `src/input/InputController.js` maps pointer events and layout-independent `e.code` shortcuts. Use the same World validation for preview and commit.
- Route commands through EventBus, including `cmd:selectTool`, `cmd:move`, `cmd:rotate`, `cmd:demolishSelected`, `cmd:grant`, `cmd:unlockPlant`, `cmd:speed`, `cmd:sandbox`, `cmd:reset` and `cmd:clearSelection`. Subscribe to world, metrics, state, plants, tool and selection changes. `npc:changed {id}` refreshes a selected resident. `ui:openCategory {id}` is UI-only: the demand panel asks the dock to open a category. Selection kinds are `building`, `road` and `npc`; residents cannot be moved, rotated or demolished. Show Thai feedback through hint and toast events.

## City invariants

- The 240×240 world has nine 80×80 Plants. Start in P5, unlock orthogonally adjacent Plants only. The current test price is $1.
- Roads cost $10 per 4×4 block on a four-cell lattice. Keep one connected graph. Protect entrance and exit tiles, identified by `block.arch`. Keep their spawn metadata without gate meshes. Reject demolition that splits the graph or strands a building.
- Require a shared road edge of at least one cell on placement, move and rotation unless the definition has `requiresRoad: false`. That edge must be the building's FRONT (model +Z, rendered with rotation.y = rot × 90°): rot 0 → +Z edge, 1 → +X, 2 → −Z, 3 → −X. Use `GridManager.touchesFront` / `World.frontOnRoad` for this check. `connected` and `active` mean the front touches a road, and road demolition that would leave a front without a road is rejected. The placement ghost uses `World.facingPlacement`: it keeps the player's rotation when it faces a road, otherwise it turns to the next road-facing one. R on a placed building skips orientations that do not face a road. Saves made before this rule load with `validate(..., { anyFacing: true })`; their away-facing buildings stay inactive until the player turns them. Dams also need river contact. Protect free 4×4 dead-end extensions. Reject occupied, locked, river and out-of-bounds cells.
- Store integer `baseAx, baseAz` at orientation zero. Set them only at placement and successful move. Odd rotations add `floor((w-d)/2)` and `floor((d-w)/2)` to that base and swap dimensions. Even rotations use the base. For rectangles, try the canonical anchor first, then integer offsets within ±2 cells per axis in increasing Manhattan distance. Revalidate every candidate, preserve the base after nudging and leave a blocked rotation unchanged.
- M temporarily frees the footprint and hides the old model. Keep the committed record for simulation and cancellation. Escape, right-click or changing tools restores it. A successful move costs $0. Roads cannot move.
- A standard game starts at $5,000. Ticks take 10 seconds at 1× and 5 at 2×. Demolition refunds 75%, including fractional dollars. Round only for display.
- Population depends on `state.growth` (D8). In the trial (new cities, default), construction creates empty beds. At the start of each tick, before the snapshot, one citywide arrival rate admits residents into the oldest active home first, using the last health and happiness and the current power forecast: none without beds or power; 1 per 3 ticks with partial power or health or happiness below 60; 1 per 2 ticks at 10+ residents when shops or jobs cover under half; 2 per tick at 30+ with full power, both scores ≥ 80 and C, J ≥ P; otherwise 1. Fractions carry only while eligible and clear at full occupancy or when arrivals stop. Residents never get evicted by poor conditions. Demolition rehouses residents into free beds and only those without a bed leave. Occupancy is derived oldest-first from `state.residents`. Homes make waste by occupied beds over capacity and keep their full power demand. `?growth=0` (and `createState()` in tests) keeps the baseline that fills every active home at once.
- Demand bars (Homes, Shops, Industry) live in `metrics.growth` and never block construction: Homes = 100 when there are no beds, else 100 × (1 − V / max(5, ⌈0.2P⌉)); Shops = 10 × (P − C); Industry = 10 × (P − J), clamped to 0–100. Below 30 low, 70+ highlighted.
- Taxes are $2 per citizen per tick. Follow the GDD page-06 tick order: snapshot, waste, quality of life, accounts, display.
- Waste follows GDD page 07: pool backlog and new waste, reserve recycling, burn the rest, compute the power ratio with incinerator output, recycle by power ratio, then carry the remainder in `state.wasteBacklog`. Never process more than is available. Idle facilities still pay upkeep.
- The power ratio scales store, factory and recycling output. Tax is never scaled. Revenue multipliers use rounded health for factories and rounded happiness for stores.
- Pollution = building emissions (parks −3, trees negative) + deforestation + processing emissions + overflow, clamped to 0–100 and recalculated each tick. Target health = pollution band + 15 per hospital − waste penalty. Actual health steps by at most five per tick. Happiness = 80 + 0.4×(health−100) + 5 per park + 0.1×safety − 20×(1−power ratio) − waste penalty. Eco is 100 minus pollution. Keep one pollution system and no building power switches.
- One city clock (`src/core/CityClock.js`): one tick per city hour, derived from `state.tick`, `state.tickMs` and `state.clockOriginTick`. Never add a second timer. Pause freezes it, speed changes keep it, and save/load restores it without offline earnings. Day 1 starts at 00:00.
- Day/night lighting is visual only (`src/render/lighting.js`, pure and continuous). It never changes power, solar output, demand, taxes or upkeep. Keep roads, ghosts, badges and tile boundaries readable at night.
- Keep the $500 emergency grant conditional on funds below $200 and net profit at or below zero. Enforce the cooldown in Game as well as the HUD.

## Forest, progression and saves

- TreeManager shares World IDs and GridManager occupancy with buildings. Wild trees block placement and movement, give no passive benefits, and can only be chopped in unlocked Plants. Single and grove clearing costs are $25 and $60, adding 0.5 and 1.5 pollution. Planted trees avoid road checks, move free and refund 75%. Sum signed pollution and deforestation before clamping.
- Enforce catalogue unlockLevel in World and dock. Levels 1–6 unlock buildings and vehicles. Vehicle names and relative model paths live in VEHICLES in constants.js. XP thresholds grow from 100 by a factor of 1.35. Each level grants $250 times the new level. Baseline tick XP is 15% of gross income, at least 5. In the growth trial tick XP is 0 without residents, else 4 + 1 per full $50 of gross income, capped at 8, and placement XP is off; two one-time milestones (first occupied home, first store or factory sale) give 10 XP each via `growth:milestone`. The school XP multiplier was removed with the school (D5). The incinerator unlocks at Lv.2 and the recycling center at Lv.6.
- EventBus emits `world:placed` with the definition only on new construction, `economy:tick` with income, net and xp, and `level:up` with level and bonus. Roads and planted trees share a 10 XP cap per tick. Keep moves, rotations, loading and URL overrides free of XP or reward events.
- SaveManager stores schema 2 under `little_big_earth_save_v2`, including `wasteBacklog`, `growth`, `residents`, `arrivalProgress`, `milestones` and the optional `clock`. Older saves without a backlog load with 0. Saves from before the growth trial load with the trial on, their homes full and reached milestones marked, so no XP is retroactive. Bonus power lives in `state.bonusPowerSupply`. Use committed records during moves. Rebuild occupancy, restore anchors and validate connectivity before exposing saved state. Debounce state changes 300 ms and flush pending writes on hide. Reset clears pending writes and the save.
- Process `cmd=clear` first and remove it from the URL. Otherwise restore a valid save. Use `notrees=1` only on a fresh city. Apply numeric money, energy, level, unlock and growth (0 or 1) overrides last.

## Residents (GDD p.10–12)

- Visible residents are representatives. They never add revenue, health, safety or tax, and a failed trip never removes income. They are not saved.
- Draw limits come from `NPC_LIMITS` by population, interpolated, and never exceed the population. Zero population means empty streets.
- NpcSystem time comes from the city clock (game seconds); Game advances it with `dtMs × speed`, so pause freezes everyone and 2× doubles movement and timers. Use the seeded RNG so tests stay deterministic.
- Trips run door to door. `World.doorOf` gives the middle front cell on a road. `RoadNetwork.path` is a BFS over road blocks. Walk up to 3 blocks, motorcycle 4–7, car 8+, only with unlocked VEHICLES (`kind: car|moto`) and within the vehicle limit, otherwise walk. Children always walk. Pedestrians use the sidewalk (1.6 off centre) and vehicles drive on the left (0.6 off centre).
- Activity order follows GDD p.10: hospital (health < 40, care due), rest, work (factory or store), park (happiness < 75, otherwise a short stroll), shop (else ask for a store), wait. P0 cycles work → shop → home.
- On a world change, keep valid trips, reroute a broken trip once from the current block, otherwise wait and choose again. A resident whose street or home disappears goes home or retires.
- At most three bubbles (`NPC_MAX_BUBBLES`). Per-speaker and per-line cooldowns apply, a more urgent line replaces the least urgent, and a bubble clears when its problem is solved.

## Rendering and controls

- Serve `public/assets/models/<modelPath>` at `/assets/models/<modelPath>`. Use lowercase houses, commercial, factories, energy, services and landscape folders. Waste buildings use `factories/`. `humans/` and `cars/` models are used by NpcRenderer, with procedural fallbacks. Add optional building art at the catalogue path, facing +Z.
- Use `MODEL_URL` for document-relative `./assets/models/<modelPath>` URLs. Keep Vite base `./` for GitHub Pages under `/LarpYaso/`. Production builds list available filenames from `public/assets/models/`. Rebuild after adding art. Match path case exactly.
- AssetManager caches and normalizes GLBs to 86% of the footprint, centers X/Z, grounds the bottom at y=0 and applies soft shadows and sRGB color maps. Keep a procedural fallback per building. Leave the checkerboard visible around models.
- Preserve the orthographic diamond view, 45° azimuth, ~36° pitch, Q/E quarter turns, inertial drag, cursor zoom and elastic bounds. Do not add a camera reset button.
- Use Surfaces.js for elevation tiers and offset translucent overlays. Emit each sidewalk corner once. Use warning badges only and show gross tick income briefly on the HUD. Keep cozy colors, lime checkerboard, terracotta streets with cream sidewalks, turquoise flowing water, soft shadows, badges and placement bounce. Keep the dock tooltip above the entire hint stack. `#ui-root > *` turns pointer events on, so a full-screen layer such as `.npc-bubbles` must use an `#ui-root > .name` selector with `pointer-events: none` or it blocks every click on the canvas.