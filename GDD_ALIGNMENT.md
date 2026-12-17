# GDD v4.1 Alignment Plan

## Current design · 17 December 2026

Parks accept any road edge. River roads automatically gain piers and railings. Pedestrian phases still control yielding without visible curb signs. The latest dock choice replaces the previous tool or placement.

Owner direction for GDD 4.1 supersedes earlier economy and level examples below. Use population for building unlocks and a 1,000-person ending with continue or save and return to menu. The implementation uses permanent peak thresholds, $0.50 tax and a $300 level reward ceiling. Pages 04–05 list all costs. Page 09 gives the steady results. The clock sits beside population and the five indicators stack at left.


Source: `Little_Big_Earth_GDD_EN.md` (v4.0). Status: **Phase 2A done (2026-12-17)**. The owner asked for the GDD economy, which approves D5 and D7.
The GDD says to follow the owner's latest approved decisions. Rules already in AGENTS.md stay until the owner approves a change below.

Decision status:
- D5 and D7: approved and implemented.
- D1, D2, D4 and D6: still on the current rules, as recommended.
- D3: grant condition still open. The current rule is kept.
- The waste penalty uses the closing backlog, as proposed.
- Merge with Mix's Phase 2A (`fix/merge-gus-mix`):
  - D5 also removed the school XP multiplier.
  - Trees are decoration on top of the 20 GDD types.
  - Deforestation pollution adds to GDD pollution.
  - Bringing the school back needs a new owner decision.

The owner approved the D1 expansion schedule on 2026-12-17. Start with P5 free and buy adjacent zones through map signs only. Each successive purchase costs $2,500 more, from $2,500 through $20,000.

## A. Owner decisions (D1–D7)

| # | Topic | GDD v4.0 | Current (AGENTS.md) | Recommendation |
| --- | --- | --- | --- | --- |
| D1 | Map | 16×16, buildings take 1 tile | 240×240, 9 Plants, multi-cell footprints | Keep current. Footprints are already in data, as the GDD asks. |
| D2 | Road contact | Disconnected buildings still run and show a prompt | Placement needs road contact | Keep current. The GDD lists stricter road checks as P1. |
| D3 | Emergency grant | $500 once per city when cash and gross income are both 0 | $500 when funds < $200 and net ≤ 0, 3-tick cooldown | Owner choice. |
| D4 | Building toggles | Facilities can be switched off | No power switches | Keep none for now. Toggles are P1. |
| D5 | School and Recycling Factory | Removed. Recycling Factory becomes the Recycling Center | Both exist | Remove both to keep 20 types. Needs approval because it removes systems. |
| D6 | Model folders | `residential/` | `houses/` | Keep `houses/`. The GDD sample path is only an example. |
| D8 | Population growth | P1 trial: empty beds fill one citywide arrival rate at a time, demand bars, trial XP (4 + $50 steps, cap 8, two 10 XP milestones) | Active homes filled at once, 15% tick XP and placement XP | The owner asked to implement it (2026-12-17). The trial is on for new cities. `?growth=0` keeps the baseline for comparison, as the GDD asks. |
| D7 | Simulation formulas | Health step 5. Happiness = full formula with no catalogue bonuses. Waste system. | Health step 10. Happiness = 80 + catalogue bonuses. No waste. | Adopt the GDD. The worked examples on GDD pages 09 and 16 only reproduce with these rules. |

Phase 2A changes AGENTS.md invariants (health step, happiness, category count), so it starts only after D5 and D7 are approved.
GDD self-check: cities A/B/C, the page-07 waste cases, recovery 55→75 and build costs all reproduce from GDD formulas. One ambiguity remains: the GDD does not say whether waste penalties use the backlog before or after this tick's processing. Proposal: use the closing backlog.

## B. Work if approved (Phase 2A — simulation alignment)

Run this before the existing Phase 2 items (trees, smog, level, SFX, save), because save must store waste backlog.

1. **Catalogue** (`src/data/buildings.js`)
   - Add category `08 waste`: Waste Incinerator ($600, upkeep 15, capacity 50) and Recycling Center ($1,200, upkeep 25, capacity 30, demand 10).
   - Apply D5.
   - Add `waste` stats: homes 1/3/6, grocery 3, mall 10, factories 8/15/2, hospital 4.
   - Remove the store happiness bonuses, which are not in the GDD.
   - Add procedural fallbacks and a dock tab for the new category.
2. **Waste system** (`src/core/Simulation.js`, new `WasteSystem.js`)
   - Follow the GDD page-07 order: pool → reserve recycling → burn → power ratio → recycle → close.
   - Store `wasteBacklog` in GameState.
3. **Health and happiness** (Simulation)
   - Target health = pollution band + 15 per hospital − waste penalty. Actual health steps by at most **5** per tick (currently 10).
   - Happiness = 80 + 0.4×(health−100) + 5 per park + 0.1×safety − 20×(1−powerRatio) − waste penalty.
   - Overflow (≥76% of a 100-unit backlog) adds +10 pollution.
4. **Tunables** (`src/config/constants.js`)
   - Waste meter size, backlog bands, health step and happiness weights.
5. **UI**
   - HUD gets waste in / processed / left.
   - Tooltips show waste and processing power.
   - Thai hints for power shortage, high waste and high pollution.
6. **Tests** (`src/tests/`)
   - Add GDD page-16 checks 03–06: power ratio 0.5, the three waste cases with conservation, recovery 55→75 in four ticks, and cities A/B/C at $298.50 / $368.00 / $248.33.
   - Keep `phase1.test.js` green and update it when D-decisions change rules.

- D8 is implemented. Both GDD worked examples reproduce: level 2 at tick 32 (medium house, grocery, factory) and tick 48 (powered medium house alone). GDD checks 17 and 18 are in `growth.test.js`. The Plant purchase still gives 50 XP, because the GDD only replaces placement XP.

## C. Later GDD items (map onto existing phases)
- **Phase 2:** ~~milestones (First home, Powered, Healthy, Sustainable)~~ done: `state.milestones`, separate from levels and with no rewards. Reduced-motion and sound toggles. Waste piles in render.
- **Phase 3:** NPC P0 is done (NpcSystem, NpcRenderer, bubbles). Still open: daily routine clock, happiness animation bands, household variety, service and delivery vehicles, visitors through the entrance and exit.
- **Out of scope** (per GDD): multiplayer, disasters, traffic simulation, loans, research and the other items listed on GDD page 15.

## Playtest review (2026-12-17)
Chrome preview of the dev server. I played medium house → coal → grocery → chemical factory, demolished, built wind, then hit the rule checks. There were no console errors and `phase1.test.js` passed 12/12.

**Working:** placement, road contact, locked-Plant and river rejection, refunds of exactly 75% ($375 for coal), repeated demolition refused, tax, power ratio, customer and worker ratios, the health target table, revenue multipliers, the grant condition, the dock and the HUD.

| Status | System | Finding |
| --- | --- | --- |
| Done (2A) | Waste | Stats, backlog, incinerator, recycling center, HUD pill and analytics row. |
| Done | Milestones | Four GDD p.03 milestones are checked after each tick, celebrated once with a pointer-transparent banner and listed in the 🎯 objectives panel. No money or XP. The banner respects `prefers-reduced-motion`. |
| Done (2A) | Save / load | Schema-2 localStorage save `little_big_earth_save_v2` (Mix). |
| Done (NPC P0) | NPCs, travel, speech bubbles | Door-to-door BFS trips, walk/moto/car bands, GDD draw limits, three-bubble limit, tap for details. Service vehicles and visitors remain. |
| Done | Day/night, crosswalks, signals | One city clock drives economy, lighting and NPC time. RoadControls adds crossings and junction lights; pedestrians and vehicles do not use them yet (BACKLOG 1.13). |
| Missing | Audio, reduced motion, sound toggle | No audio or motion settings. |
| Missing | Pollution visuals | No smog, haze or terrain tint driven by pollution. |
| Done (2A) | Happiness | Uses the GDD formula. |
| Done (2A) | Health step | Health now steps by 5 per tick. |
| Incomplete | Touch input | Builds on `pointerdown` with no preview tap or confirm step. One-finger pan, pinch zoom and on-screen +/− and Cancel buttons are missing. On touch, a tap or drag start places a building, which the GDD forbids. <!-- Owner decision, 17 December 2026. Touch input and narrow-screen HUD requirements remain in the GDD. The earlier findings below are historical. Defer further mobile development and verification. --> |
| Done (2A) | Money display | Fractional money shows two decimals. |
| Open | Narrow HUD | With the waste pill, the HUD wraps to two rows at about 800 px. The GDD asks to group indicators on narrow screens. |
| Open | Waste visuals | No waste piles yet, and smoke does not scale with burned waste (render, Phase 2). |
| Note | First-tick bonus | A new dirty factory earns ×1.10 until health falls (275 → 212.5 after 4 ticks). This follows from gradual health, so it is acceptable. |
| Done (2A) | School / education | Removed with D5. |

## D. Done when
- The owner has answered D1–D7.
- AGENTS.md invariants match the decisions.
- The GDD tests pass, together with `node --test src/tests/phase1.test.js` and `npm run build`.

## GDD v4.0 update (newer copy in the main checkout, 2026-12-17)
New sections not yet in code: city clock and daily report (p.06, p.12), crosswalks and junction signals (p.03, p.11), traffic queues and congestion (p.11), demand bars and the gradual-growth trial (p.06), service vehicles (p.11). The live backlog and owners are in `BACKLOG.md`.
- Open for the owner: the growth trial replaces tick and construction XP (AGENTS.md says 15% of gross, min 5, and 10 XP road/tree cap). It is a P1 trial in the GDD, so adopting it changes an AGENTS.md invariant and needs approval.
- Open for the owner: "local service coverage" (P1) has no rules in the GDD yet.
- Review 2026-12-17 (details in `BACKLOG.md`, R1–R5): traffic lights and editable crosswalks exist only on `claude/road-crossings-signals` (not merged). NPC pedestrians on `Gus-Update` jaywalk and ignore signals, and vehicles ignore lights and pedestrians. GDD p.11 asks for curb waiting, crossing on stripes and vehicle yielding.
