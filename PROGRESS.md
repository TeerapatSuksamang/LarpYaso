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
