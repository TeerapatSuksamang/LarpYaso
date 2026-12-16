# AI Workflow Log — Game Design Document (Little Big Earth)

This log records the GDD and design work done by AI chats. The Managers chat put it in order from three free-form recall answers the owner pasted on 2026-12-17. From then on the AI Workflow log keeper chat maintains it.
- **Sources:** the answers had no dates or commit hashes, so the order below is reconstructed from their content.
- **Not in git:** none of these chats used git. Their work reached the repo through the development commits (see `demo-log.md`).

| Chat | Role | Where it worked |
| --- | --- | --- |
| **Design AI** | concept, guidebook, economy, NPC and waste design, GDD v4.0 (Thai), English translation | its own document workspace (Python document generators), not the repo |
| **Art AI** | six-view concept images for buildings, roads, vehicles, characters, UI, City Hall and waste | its own image workspace, not the repo |
| **GDD Designer AI** | edits to `Little_Big_Earth_GDD_EN.md` only: NPC detail, clock, day/night, traffic, demand, growth, pedestrian signals | `C:\LarpYaso`, editing the file directly with no commits |

## Phase 1 — Concept and scope (Design AI)
1. **Instruction (owner):** plan a 3D browser game.
   - **Work:** proposed a broad Three.js + Vite + JS/TS stack.
   - **Issue:** too big for the event.
   - **Resolution:** the owner said it is a one-day game jam, so the plan became an 8-hour schedule, single player, minimal tech.
2. **Instruction:** theme "Save the World". A cute low-poly city builder for all ages, like Cities: Skylines with Candy Crush-style approachability, with an art reference.
   - **Work:** isometric city, colourful miniature buildings, simple resources, visible environmental change.
3. **Issue:** early concepts drifted into restoration, islands, recycling and mini planets.
   - **Resolution:** the owner fixed the core as city building and management. The environmental theme emerges from player choices, such as coal being cheap but polluting and clean energy paying off long term.
4. **Result:** the *Little Big Earth* concept, the tagline "Your City. Your Choices. Our World.", and the links between money, population, energy, pollution, health, happiness, safety and environment. Recovery is always possible, with no permanent loss.

## Phase 2 — Guidebook v3.0 (Design AI)
5. **Instruction:** a guidebook AI agents can follow without drifting.
   - **Work:** rules, principles, technical limits, priorities and acceptance criteria.
   - The owner then stressed accessibility for every gender and age. Added: simple controls, readable UI, positive feedback, adjustable motion, mouse and touch, and no permanent failure.
6. **Instruction:** define building categories and make a formal document.
   - **Result:** 7 categories with 19 types (3 homes, 2 shops, 4 industry, 5 energy, 1 park, 3 services, roads).
   - **File:** `Little_Big_Earth_Guidebook.docx` v3.0, four pages, generated with Python and rendered for inspection.
7. **Model format question.**
   - **Result:** GLB for runtime and .blend as the source. 1 unit = 1 m, bottom-centre pivot, Y up, separate moving parts, shared materials, no ground geometry, triangle budgets, and folder conventions.
   - This was a recommendation only, with no loader code.

## Phase 3 — Art direction, first pass (Art AI, parallel to phases 2–4)
8. **Residential:** three houses as six-view sheets (front, back, left, right, top, bottom) in the owner's reference style.
   - **Issue:** the first small house was not attractive enough.
   - **Resolution:** redesigned it before the medium and large houses. This set the rounded, bright, toy-like direction.
9. **Commercial:** grocery store and shopping mall.
10. **Industrial:** two paths. Conventional (manufacturing, chemical) and green (green factory, recycling factory).
11. **Energy:** coal, gas, wind, solar and hydro. Later revised to oil instead of gas, and a hydro dam with rotating cylinders.
12. **Nature:** trees, flower garden, small and large parks, community garden, nature reserve. Most of these are not in the final 20-type catalogue.
13. **Infrastructure:** school and hospital, then modular roads. Six road pieces: single, straight, corner, T, intersection and end.
    - **Issue:** the road art had green borders, and sidewalks ended in the wrong places, so pieces would not connect.
    - **Resolution:** borders removed, and sidewalks end at the tile edge so adjacent pieces join seamlessly.
14. **Vehicles and people:** 5 cars (old, new and ordinary), male and female children and adults, and 3+3 motorcycle riders.
15. **UI/UX:** three alternative HUD designs from the existing screenshot (money, population, power, happiness, environment, land unlock, tools, speed), then a more detailed economy panel.
16. **Houses revisited:** added landscaping, fences, flowers, trees and entrance paths.
17. **Issue:** too many buildings were blue.
    - **Resolution:** warmer, distinct palettes. Red-roofed grocery, warm mall, oil plant in red/cream and coal plant in charcoal/yellow.

## Phase 4 — Economy (Design AI)
18. **Instruction:** design the economy.
    - **Basics:** $5,000 start, 10 s ticks, taxes, store and factory revenue, power, upkeep, pollution and well-being.
    - **Added:** 75% demolition refund, customer and worker ratios (no income without population), health and happiness multipliers, power-shortage penalty, emergency aid.
    - **Issue:** dirty industry must be tempting but costly.
    - **Resolution:** keep build cost, running cost, pollution and long-term productivity separate.
19. **File:** `Little_Big_Earth_Economy.docx` (make.py), with a PDF for layout.
    - **Arithmetic check:** dirty city $283.50/tick, clean city $261.00/tick. This was a document check, not a game test.

## Phase 5 — NPCs and waste (Design AI)
20. **Instruction:** AI citizens.
    - **Design:** a state machine (work, shop, rest, park, hospital, travel), daily schedules, speech bubbles, info panels, representative rendering and travel modes.
    - **Key rule:** visible NPC count never changes the economy.
    - **Proposed modules:** NPCManager, CitizenAI, NPCStateMachine, Pathfinding, RoadNetwork, VehicleAI. These were not created.
21. **Instruction:** two waste approaches.
    - **Catalogue:** new category 08 Waste. The recycling factory moved out of industry and became the Recycling Center, and the Incinerator was added. 19 → 20 types.
    - **Waste rates:** for homes, shops, factories and hospitals. The incinerator is cheap, produces power and pollutes. The recycling center is cleaner and earns sales but costs more.
    - **Issue:** facilities could create income or power from nothing.
    - **Resolution:** output scales with waste actually processed. Waste carries over, and pollution is recalculated each tick.

## Phase 6 — Waste/City Hall art (Art AI)
22. **City Hall:**
    - Initial concept. The owner then gave a real photo as reference only and asked for three original ideas: Clock Court, Sunrise Hall and Canopy Hall.
    - The owner chose **Sunrise Hall**, then the **Royal Lilac** palette from three variants. A final six-view sheet was made (image `exec-a3c737dc-…png`).
    - City Hall is still not one of the 20 types.
23. **Waste buildings:** incinerator (orange roof, charcoal, striped chimney, flame emblem) and recycling center (green roof, recycling emblem, sorting bins, conveyor). Both as six-view sheets.
24. **Waste trucks:** green/cream three-compartment recycling truck and orange/charcoal compactor truck. Six-view sheets. This is the Art AI's latest work.

## Phase 7 — GDD v4.0 consolidation and translation (Design AI)
25. **Instruction:** one complete GDD.
    - **Merged:** the guidebook, economy, NPC and waste decisions, and the owner's visual references. City Hall stays outside the catalogue because its role is undefined.
    - **Tools:** gdd.py, validate.py, render.sh.
    - **Issue:** circular dependency, because incinerators make power from waste while recycling needs power.
    - **Resolution:** fixed calculation order: reserve recycling → burn → power ratio → recycle by power → carry the rest (GDD p.07).
    - **Also added:** the happiness formula, health recovery, waste penalties, NPC priorities, travel rules and the 8-hour roadmap.
    - **validate.py asserts** (all pass): city A $298.50, B $368.00, C $248.33. These differ from the economy doc because of the new waste and happiness rules.
    - **Result:** 16 pages inspected. Header and footer spacing fixed. Word, PDF and Markdown saved.
26. **Instruction:** translate the GDD to English, keeping images, structure, formulas and numbers.
    - **Tools:** read.py, eng.py, en.sh.
    - **Issue:** a Thai suffix in the population table.
    - **Resolution:** fixed to "500+" and regenerated.
    - **Check:** 16 pages, 30 tables, 2 images and no Thai characters left in the XML.
    - **Files:** `Little_Big_Earth_GDD_EN.docx`, `.pdf` and `.md`.
27. **Instruction:** explain what the NPC AI should do.
    - **Guidance:** citizen, behaviour, transport, service vehicles and environmental reactions.
    - **Rules:** residents use entrances and follow roads, never walk through buildings or cut across land, and buildings face their road. Build home → work → home first.
    - This was guidance only.

## Phase 8 — GDD extensions in the repo (GDD Designer AI, `C:\LarpYaso`)
Instruction (owner): act only as Game Designer and edit only `Little_Big_Earth_GDD_EN.md`.

28. **NPC detail** (p.10–11). Added "A resident's trip", "Reading the city through its residents", "Household variety after the jam", "Street movement and recovery" and "Service and delivery vehicles after the jam".
    - **Issue:** NPC or truck activity could double-count revenue or waste.
    - **Resolution:** NPCs and vehicles only *represent* the simulation.
    - **Check:** readback proved the original text was intact.
    - **Issue:** the owner doubted the file was edited because a download link was offered.
    - **Resolution:** verified in place. No download links from then on.
29. **City clock and daily accounts** (p.06, p.12).
    - Started as a 2-minute day of 12 ticks. Added "What the report counts", "Daily report" and the tests.
    - **Issue:** double settlement at midnight.
    - **Resolution:** each tick records its transactions, and midnight only closes the report.
30. **Day and night cycle.**
    - The day was lengthened to 4 minutes at 1×: sunrise 05–07, day 07–17, sunset 17–19, night 19–05. The owner approved and reminded that English stays primary.
    - **Issue:** the 12-tick accounting no longer fit.
    - **Resolution:** 24 ticks per day at 10 s. All examples were recalculated ($720 tax, $750 profit, $5,550 closing).
    - Lighting is visual only.
31. **Roads and traffic.**
    - Added "Crosswalks and traffic lights", "Road edits and saved choices", "Pedestrian crossings and signal timing" and "Traffic queues and congestion".
    - **Issue:** traffic was out of jam scope.
    - **Resolution:** moved to P1 at the owner's request. Transport economics stay out.
    - **Edge cases solved:**
      - removed crossings are remembered
      - a T that becomes a 4-way forces lights on and restores the old preference afterwards
    - Congestion never reduces income or services.
32. **Demand bars and gradual growth** (p.06).
    - **Owner issue:** residents arrived too fast and levels came too quickly.
    - **Design:** Homes, Shops and Industry demand bars, citywide arrival rates, and a trial XP rule. Tick XP is 4 + 1 per $50, capped at 8. Two 10 XP one-time milestones, and no construction XP.
    - **Simulation check:** Level 2 at tick 13 (130 s) with a shop and factory, or tick 23 (230 s) with only a house.
    - **Issue:** the wording implied a maximum of 1 resident per tick.
    - **Resolution:** corrected.
    - This is still a P1 trial.
33. **Pedestrian signals** (newest, **uncommitted** in `C:\LarpYaso`, +23/−4 lines).
    - Added "Pedestrian signals at every crosswalk", "Vehicle signal cycle" and acceptance **test 20**.
    - **Design:** paired curb signals on every crossing, including straight roads. Red standing figure, green walking figure, and a countdown. The request-based crossing works even with vehicle lights off.
    - **Issue:** traffic restarting while a slow walker is still crossing.
    - **Resolution:** vehicles wait for the last pedestrian.
    - **Update (Managers):** this 761-line GDD is snapshotted into `claude/integration-rc` (54ad621) for the dev chats. It is still uncommitted in `C:\LarpYaso`.
34. **Smog question.**
    - p.08 already specifies haze, desaturation and recovery.
    - The extra ideas (yellow-grey smog, dimmer sun, coughing, masks) were **not** added and await the owner's decision.

## Open GDD decisions (owner)
- City Hall's gameplay role. It is designed but not a building type.
- Final balance values, including the growth and XP trial.
- Signal and crossing timings and congestion thresholds, after playtest.
- Depth of the service-vehicle simulation, and which optional features ship.
- Whether to add the extended smog proposal.
- Commit the newest GDD edit (item 33) in `C:\LarpYaso`. The dev chats already have a snapshot in integration-rc (54ad621).
- From development (see BACKLOG): D3, D4, T1-8, T1-19 and T4-3.
