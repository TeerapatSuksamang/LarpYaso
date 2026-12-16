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
| 1.13 | Pedestrian crossing behaviour, traffic queues, congestion view (tests 15–16) | p.11 | blocked by 0.7 + 1.11–1.12 | later |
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
| `Gus-Update` (NPC, growth, demand, face-road) | 2980ea3 | done | pass 2 queued | waiting |
| `claude/day-night-cycle-fe9583` | 3ad7724 | done, must rebase after Gus-Update | — | waiting |
| `claude/milestones-390fcc` | 884ee64 | done, must rebase after day-night | — | waiting |
| `claude/road-crossings-signals` (crosswalks, signals, junction panel; by day-night chat) | cfd3d6f | done (road controls only), rebase after milestones | — | waiting |
| `claude/managers-docs-5bb492` (docs) | this branch | ongoing | docs only | land after each feature |

## Merge order
1. `Gus-Update` NPC work (2980ea3; 56/56 tests, build passes). Tester pass 2 queued.
2. `claude/day-night-cycle-fe9583` — `git merge-tree` against Gus-Update shows conflicts in AGENTS.md, PROGRESS.md, constants.js, Game.js, SaveManager.js and main.js (GameState and hud auto-merge). The day-night chat should rebase on Gus-Update once it lands. NPC speed already uses `dtMs × speed`; the clock should drive both.
3. `claude/milestones-390fcc` — likely conflicts in Game/SaveManager/hud.
Then start 0.9/0.10 (touch + narrow HUD), 1.2 (daily report) and 1.4/1.5 (visuals) from the merged master.

## Tester findings
Pending the first pass (see `tester` chat). Findings are deduped into the tables above.
