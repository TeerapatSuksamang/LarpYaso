# Little Big Earth — Backlog (Managers chat)

Owner: Managers chat (`claude/managers-docs-5bb492`). Source: the newest GDD v4.0 at `C:\LarpYaso\Little_Big_Earth_GDD_EN.md`, which is newer than the worktree copy (it adds the city clock, daily report, crosswalks, signals, traffic queues, demand bars and the growth trial).
Priority follows GDD p.15: P0 before P1, P1 before P2. Status values: done / in progress (branch) / todo / blocked (by what). Updated 2026-12-17.

## Running chats
| Chat | Session | Branch | Hot files touched |
| --- | --- | --- | --- |
| NPC + growth + demand (Gus, main checkout) | main chat | `Gus-Update` (2980ea3, committed locally, not pushed) | Game, GameState, Simulation, SaveManager, World, constants, main, InputController, hud, dock, inspector, styles |
| แชท 1 (was day-night) | `local_2e4f1398-27d8-42e7-bc82-b452a5008991` | `claude/day-night-cycle-fe9583` (3ad7724) | Game, GameState, SaveManager, constants, main, hud, SceneManager |
| แชท 2 (was milestones) | `local_15fa8df5-8284-4792-89c0-6503dcc7d470` | `claude/milestones-390fcc` (884ee64) | likely Game, GameState, SaveManager, hud |
| tester | started by Managers | own worktree, report only | none |

Owner rule (2026-12-17): reuse the two dev chats, แชท 1 and แชท 2, for new tasks instead of starting a chat per system. A new task cuts a new branch from the latest master in that chat's own worktree. Start a third dev chat only if both are busy and the task can't wait.

## P0-COMPETITION — deadline (from Mix's planning chat, competition rulebook)
| # | Item | Status | Owner |
| --- | --- | --- | --- |
| C.1 | itch.io submission: .zip HTML build of `dist/` uploaded **before 15:00 on 2026-12-17** | todo, needs the owner | owner + Managers |
| C.2 | Start Menu | todo, not in any branch | needs a chat |
| C.3 | One-round Win Condition with sandbox continuation | todo, owner must define the goal | owner decision |
| C.4 | Background music (cozy, after a user gesture) | todo; SFX exist on mix-update | with package E |
| C.5 | Decide on Mix's `origin/mix-update` (0eb863e): Phase 2B smog/audio/tooltips and Phase 3 CitizenSystem/TrafficSystem/touch. This duplicates the Gus NpcSystem and packages C/E. merge-tree vs integration-rc: conflicts in AGENTS, PROGRESS, main.js, hud.js, styles.css. | blocked, owner decision | owner |

## P0 — playable prototype
| # | Item | GDD | Status | Owner |
| --- | --- | --- | --- | --- |
| 0.1 | Map, camera, grid, Plants, roads, placement, move/rotate, demolish 75% refund | p.03, p.15 | done (master) | — |
| 0.2 | All 20 building types + 8 categories + procedural fallbacks | p.04–05 | done (master) | — |
| 0.3 | Economy, power ratio, tick order, cash ≥ 0 | p.06 | done (master) | — |
| 0.4 | Waste system: incinerator + recycling center, backlog, meter | p.07–08 | done (master) | — |
| 0.5 | Pollution, health step 5, happiness formula, multipliers | p.08 | done (master) | — |
| 0.6 | Cities A/B/C and page-16 tests 01–06 | p.09, p.16 | done (master, `economy.test.js`) | — |
| 0.7 | Simple NPC trips home → work → shop, speech bubbles (max 3), tap card | p.10–12 | in progress (`Gus-Update` 2980ea3) | Gus main chat |
| 0.8 | Buildings face the road | owner request | in progress (`Gus-Update` 2980ea3) | Gus main chat |
| 0.9 | Touch support: tap preview + confirm, dragging never builds, one-finger pan, pinch zoom, on-screen +/− and Cancel, 44 px targets | p.12, p.16 test 02/08 | todo — blocked by `Gus-Update` (InputController, hud, styles) | next dev chat |
| 0.10 | Narrow-screen HUD: group indicators under one button with alerts | p.12 | todo — blocked by day-night + `Gus-Update` (hud) | with 0.9 |
| 0.11 | Pause freezes cash and waste (test 09) | p.16 | done (master), retest | tester |

## P1
| # | Item | GDD | Status | Owner |
| --- | --- | --- | --- | --- |
| 1.1 | City clock (Day N, 24 h, 1 tick = 1 hour) + day/night lighting + streetlights | p.06 | done on branch (`claude/day-night-cycle-fe9583` 3ad7724), awaiting test | day-night |
| 1.2 | Daily accounts + report (Today / Yesterday / All time, midnight summary), tests 10–11 | p.06, p.12 | blocked by 1.1 merge | next dev chat |
| 1.3 | Milestones + one-time celebration (test 09) | p.03, p.13 | done on branch (`claude/milestones-390fcc` 884ee64), awaiting test | milestones |
| 1.4 | Pollution visuals: desaturate terrain, haze, smoke scaled by waste burned | p.08, p.13 | todo — after 1.1 (shares SceneManager/lighting) | dev chat |
| 1.5 | Waste piles from backlog (26–50% bags, 76%+ overflow) | p.08, p.13 | todo — with 1.4 | dev chat |
| 1.6 | Audio: placement sound, milestone jingle, sound toggle, reduced-motion mode (no bounce/particles) | p.12–13, test 08 | todo — after 1.3 (celebration hook) | dev chat |
| 1.7 | Demand bars Homes/Shops/Industry + infrastructure panel (test 18) | p.06 | in progress (`Gus-Update` 2980ea3, `src/ui/demand.js`) | Gus main chat |
| 1.8 | Gradual occupancy + trial XP (tests 17, 19) | p.06 | in progress (`Gus-Update`, `src/core/Growth.js`); changes the XP invariant in AGENTS.md — needs owner OK | Gus main chat |
| 1.9 | NPC time-of-day routines (06–08 leave … 22–06 rest), happiness animation bands | p.10–11 | blocked by 0.7 + 1.1 | dev chat later |
| 1.10 | Park and hospital visits (park visitors visible on benches) | p.10 | partly in `Gus-Update` | Gus main chat |
| 1.11 | Crosswalks: auto at junctions, editable, saved choices (test 13) | p.03 | done on branch (`claude/road-crossings-signals` cfd3d6f), awaiting test | day-night chat |
| 1.12 | Junction signals: T on/off, 4-way locked on, timings (test 14) | p.03, p.11 | done on branch (cfd3d6f); vehicle braking/queues wait for NPC | day-night chat |
| 1.13a | **Pedestrians use crosswalks and obey signals** (walk to the nearest marked crossing, wait at the curb, cross on stripes, ped phase only when someone waits) | p.11, test 15 | todo — top P1 per owner. Blocked by landing 0.7 + 1.11. See review R1–R4 | แชท 1 |
| 1.13b | Vehicles stop on red/amber and before occupied crossings, keep gaps, queue | p.11, test 16 | todo — with 1.13a | แชท 1 |
| 1.13d | **Pedestrian signals at every crosswalk**: paired curb signals, standing/walking figure, clearance countdown, request-based crossing with vehicle lights off, one waiting vehicle between groups (test 20) | p.11 (newest GDD, uncommitted in `C:\LarpYaso`) | todo, with 1.13a (package B) | แชท 1 |
| 1.13c | Traffic view (flowing/busy/congested) and reroute once | p.11, test 16 | todo — after 1.13b | later |
| 1.14 | Service and delivery vehicles (police, ambulance, fire, recycling/incinerator trucks, delivery) | p.11 | blocked by 0.7 | later |
| 1.15 | Building toggles | p.03, p.07 | blocked — owner decision D4 | owner |
| 1.16 | Emergency grant rule | p.06 | done with current rule; GDD rule is owner decision D3 | owner |
| 1.17 | Local service coverage | p.15 | todo — scope not defined in GDD; needs owner | owner |
| 1.18 | Stricter road checks (disconnected buildings) | p.03 | done (stricter than GDD, D2) | — |
| 1.19 | Remaining unique GLB models | p.13–14 | todo (art) | art team |

## P2 (agree scope again before starting)
| # | Item | GDD | Status |
| --- | --- | --- | --- |
| 2.1 | Local saves | p.15 | done (master, schema 2). Must add clock/accounts/milestones/occupancy fields as those land. |
| 2.2 | Music, decorations | p.13, p.15 | todo |
| 2.3 | Visitors through `block.arch` entrances | p.11 | todo |
| 2.4 | Household variety (children/adults/elders), extra jobs, wallets, migration | p.10–11 | todo / out of jam |

## Release pipeline (owner rule, 2026-12-17)
Dev chat reports to Managers → Tester pass on the branch → `VERDICT … PASS` → the team rebases on master, reruns tests + build, merges and pushes to master. One branch at a time.

| Branch | Commit | Dev status | Tester | Master |
| --- | --- | --- | --- | --- |
| `Gus-Update` (NPC, growth, demand, face-road) | 2980ea3 (+5590e45 log) | done | Big Test 1 | waits for owner approval |
| `claude/day-night-cycle-fe9583` | 3ad7724 (+311c03b log) | done | Big Test 1 | waits for owner approval |
| `claude/milestones-390fcc` | 884ee64 (+79dc57c log) | done | Big Test 1 | waits for owner approval |
| `claude/road-crossings-signals` (crosswalks, signals, junction panel; by day-night chat) | cfd3d6f (+e6d51f0 log) | done (road controls only) | Big Test 1 | waits for owner approval |
| `claude/integration-rc` (local only: Gus-Update + day-night + milestones + road-crossings + docs + newest GDD) | 7be8c71 | done (package A, แชท 1), 80/80 | **PASS** (pass 6) | waits for owner approval |
| `claude/ped-crossings` (package B) | — | in progress (แชท 1) | — | — |
| `claude/touch-ui` (package C) | — | in progress (แชท 2) | — | — |
| package D daily report / package E visuals+audio | — | proposed as แชท 3 / แชท 4 (cards waiting for the owner to start) | — | — |
| `claude/managers-docs-5bb492` (docs) | this branch | ongoing | docs only | land after each feature |

## Merge order
1. `Gus-Update` NPC work (2980ea3; 56/56 tests, build passes). Tester pass 2 queued.
2. `claude/day-night-cycle-fe9583` — `git merge-tree` against Gus-Update shows conflicts in AGENTS.md, PROGRESS.md, constants.js, Game.js, SaveManager.js and main.js (GameState and hud auto-merge). The day-night chat should rebase on Gus-Update once it lands. NPC speed already uses `dtMs × speed`; the clock should drive both.
3. `claude/milestones-390fcc` — likely conflicts in Game/SaveManager/hud.
Then start 0.9/0.10 (touch + narrow HUD), 1.2 (daily report) and 1.4/1.5 (visuals) from the merged master.

## Managers code review (2026-12-17): roads, signals, NPC crossing
Checked master, `Gus-Update` 2980ea3 and `claude/road-crossings-signals` cfd3d6f against GDD p.03 and p.11.
- R1 (missing, master): there are no traffic lights on master, and none on Gus-Update, day-night or milestones either. `RoadRenderer.js` only draws decorative zebra stripes on every 3- or 4-arm junction. They have no data, can't be edited and aren't saved.
- R2 (incomplete, road-crossings branch): crosswalks, T-junction on/off and locked 4-way lights, phase timing, the inspector panel and the save all exist (40/40 tests). Nothing is connected to NPCs: `RoadControls.pedWaiting` is a stub that returns false, so the pedestrian phase is always skipped. `signalAt()` has no caller.
- R3 (incorrect vs GDD, Gus-Update): pedestrians jaywalk. `NpcSystem.walkRoute` keeps a fixed sidewalk offset, so a resident walks straight across every side-street mouth at junctions without a crossing. It then crosses the last street mid-block wherever the door is (`out.push(2*last - tail)`). Movement (`move`) is constant speed with no waiting state, so nobody stops at a curb or a light.
- R4 (incorrect vs GDD, Gus-Update): cars and motorcycles (`rideRoute`) drive through junctions, red lights and pedestrians. They have no braking, gaps or queues.
- R5 (note): NPC routines use their own timers, not the city clock (1.9 waits for day-night).
- Other systems unchanged from the tables above: no smog or haze (1.4), no waste piles (1.5), no audio (1.6), no touch or pinch (0.9), no daily report (1.2), no service vehicles (1.14). Reduced motion exists only on the milestones branch.

## Tester findings — Big Test 1 (2026-12-17)
Full report: `tester-bigtest-1-summary.md` in the Tester's notes folder (`side-session-notes/local_320cdb31-…`). Tests: master 32/32, Gus-Update 56/56, day-night 38/38, milestones 41/41, road-crossings 40/40. Builds pass. All four branches **PASS**. There were 0 blocker, 8 major, 17 minor and 17 polish findings. GDD p.16: 01, 03–07, 09, 12–14 and 17–19 pass. 02 and 11 are partial. 08 fails. 10, 15 and 16 are not implemented.

Planned work packages. They need a local integration branch first, built from all four feature branches.
| Pkg | Findings | Owner | Files (main) |
| --- | --- | --- | --- |
| A Integration RC | T3-3/T5-1, T4-1 (`state.milestones` type clash), T2-6, T5-3 | แชท 1 | all hot files |
| B Pedestrian crossings + vehicles | T2-7, T2-8, T2-9, T5-4 (BACKLOG 1.13a/b) | แชท 1 after A | NpcSystem, RoadControls, NpcRenderer |
| C Touch and narrow UI | T1-1, T1-2, T1-3, T1-4, T1-5, T1-6/T4-5, T1-20, T5-2, T2-2, T2-10, T1-23 | แชท 2 after A | InputController, hud, dock, styles, UIManager |
| D Daily accounts and report | T1-12/T3-1, T3-2, T2-5 | new chat after A | Simulation, GameState, SaveManager, new ui/report.js |
| E Visuals, audio, reduced motion, fixed-step sim | T1-16, T1-15/T4-2, T4-4, T1-7/T3-4, T1-27 | new chat after A | render/*, new AudioManager, main |
| F UI polish | T1-17, T1-18, T1-21, T1-22, T1-24/T2-4, T1-25, T2-1, T2-3, T1-28 | whoever is free after C | ui/* |
Pass 6 (integration-rc) new findings: T6-1 major: cars run red lights 63% of the time (package B). T6-2 minor: 375 px top bar is 245 px (package C). T6-3 polish: an old save re-celebrates milestones on its first tick (package F). T6-4 polish: no night quiet-down in NPC routines (backlog 1.9).
Owner decisions needed: T1-8 (medium house Lv.2 vs GDD Lv.1), T1-19 (tree happiness bonus), T1-26 (hide the Sandbox button?), T4-3 (Healthy community free at start), T1-29/D3 (grant), the growth-trial XP rule, D4 (toggles), and local service coverage.
