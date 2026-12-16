# AI Workflow Log — Demo project (Little Big Earth)

One chronological record of AI work on the playable demo (code, tests, builds, releases). GDD writing has its own log, `docs/ai-workflow/gdd-log.md`.
Each entry gives the instruction, who did it, the result, the issues and how they were resolved.
- **Who writes it:** the AI Workflow log keeper chat (from 2026-12-17; Managers before that). Managers sends it short updates. It appends new entries and never rewrites old ones.
- **Detail:** per-chat details live in `ai-logs/` (never edited). Live status lives in `BACKLOG.md`.
- **Missing history:** to collect history from other chats, give them `docs/prompts/recall-demo.md` and paste their answer to the log keeper chat.

Entry format: date · title, then Chat/Branch, Instruction (given by), Work done, Result, Issues, Resolution, Docs, Pushed.

## Before the Managers chat (from recall batch 1 and git)

Sources: recall answers pasted by the owner on 2026-12-17 (batch 1). (A) Gus's AI, the NPC chat "เวิร์กโฟลว์ CLAUDE.md AGENTS.md PROGRESS.md". (B) the main coordinating chat. (C) Mix's Codex. (D) Mix's browser planning chat, which had no repo access. The chats gave few dates. Dates below come from git or ai-log filenames only. Order is reconstructed from the content.

### 1. 2026-12-16 — AI logs and concept
- **Chat:** Mix's browser planning chat (D)
- **Instruction (Mix):** how to store transcripts in `ai-logs/` and push them to GitHub
  - **Issue:** `/export` didn't work in the Desktop app
  - **Resolution:** Claude wrote `ai-logs/claude-kit-1216-01.txt` directly. Mix committed it through GitHub Desktop.
- **Concept:** a cozy 3D isometric city builder in JS and Three.js, inspired by Clash of Clans, which became Little Big Earth
  - 3×3 Plants (80×80 each, 240×240 total), start in P5, $1 unlocks
  - pastel checkerboard, 4×4 road rules with dead-end checks
  - R to rotate, live stats, a sandbox cheat button

### 2. 2026-12-16 — First playable prototype
- **Chat:** Mix's Claude sessions (no recall answer yet; reported by C) · **Branch:** master
- **Work done:** architecture, camera, 9 Plants, roads, catalogue, procedural models, GLB loading, Thai UI
- **Result:** 95aa0ff (first AI log and notes), 28d82f1 (v0.1.0 playable prototype). Pushed to master.

### 3. 2026-12-16 — Modular Vite migration and Phase 1
- **Chats:** spec by Mix's planning chat (D), implementation by Mix's Codex (C) · **Owner:** Mix
- **Spec (D):**
  - core, render, input and ui joined by an EventBus
  - AGENTS, PROGRESS, `.claudeignore` and lowercase model folders (to avoid Linux and Pages case bugs)
  - Economy.docx rules: $5,000, 10 s ticks, 75% refund, free M moves, auto-nudge, floating income, $500 bailout
  - dropped multi-folder v1/v2 Pages hosting (1 GB limit)
- **Work done (C):**
  - safety rules: never modify competition logs, no destructive git, no scanning of node_modules, dist or GLBs
  - created AGENTS.md as the shared guide, shortened CLAUDE.md, added `.claudeignore` and PROGRESS.md
  - sorted 24 GLBs into 8 lowercase folders and removed `extras/`. buildings.js, constants.js and AssetManager use model paths. 8 buildings have GLBs, 11 use procedural models.
  - placement: roads strictly required, the dam needs river and road, dead-end protection
  - move mode: M frees the footprint, keeps the committed record, Escape or right-click restores, costs $0
  - visual cleanup: no base pads, grounded models, arch meshes removed with metadata kept
  - dock: a second click deselects, the four factories share one row, the tooltip sits above the hint stack
  - shader river with waves, highlights, ripples and centerline foam
  - economy overhaul from the Economy doc:
    - $5,000 start, 10 s / 5 s ticks, 75% refund including fractions
    - stats for all 20 entries
    - immediate population, $2 tax, customer and worker ratios, power ratio and multipliers
    - pollution target health with a step of 10, recycling reduces pollution
    - $500 grant with a 3-tick cooldown (C's own choice), checked in both HUD and Game
- **Issues and resolution:**
  - rotating rectangles drifted: integer `baseAx/baseAz` anchors. 4 rotations, no drift. Blocked rotations give Thai feedback.
  - missing $ signs and a crowded narrow HUD: fixed
  - PCFSoftShadowMap removed in Three.js: switched to PCFShadowMap
  - sandbox dev server unreachable: used the existing server on 5173
- **Result:** phase1.test.js 12/12, build passes. Log `codex-personal-1216-01.txt`. C did not commit. The work landed as b705e30 (committer unknown).

### 4. 2026-12-16 — GitHub Pages model fix
- **Chat:** Mix's Codex (C) · **Branch:** master
- **Issue:** GLBs returned 404 on Pages under `/LarpYaso/`, because MODEL_URL started with `/assets/models/` (C's own earlier mistake)
- **Work done:**
  - document-relative model URLs
  - a production GLB inventory in vite.config.js, so missing art falls back to procedural models with no 404s
  - test updated (13/13). AGENTS and PROGRESS updated. Log `codex-personal-1216-02.txt`.
- **Issue:** `.git/index.lock` permission error
  - **Resolution:** ran git elevated
- **Result:** 63f296b pushed to origin/master. Deployed to gh-pages as 01eaea8 with a separate index.
  - The first check showed the old bundle. On recheck all 8 models returned HTTP 200. This corrects an earlier claim that Pages was never enabled.

### 5. 2026-12-17 — Mix Phase 2A: surfaces, forest, levels, save
- **Chats:** spec by Mix's planning chat (D), implementation by Mix's Codex (C) · **Owner:** Mix
- **Spec (D):** Z-fighting fixes, forest and chopping, planted trees, Lv.1–6, localStorage save, URL parameters
- **Work done (C):**
  - Surfaces.js elevation tiers. Terrain, road and overlay renderers updated, sidewalk corners emitted once, polygonOffset. 16 road-neighbour tests.
  - rotation auto-nudge within ±2 cells by Manhattan distance, fully validated, base preserved
  - income feedback: $ badges removed, `economy:tick` event with a rising income number (about 1.2 s)
  - forest: TreeManager shares IDs and occupancy with buildings
    - 8–10 clusters in the centre Plant, 16–22 in each outer Plant
    - wild trees give no benefit. Chopping costs $25 (+0.5 pollution) or $60 (+1.5), and is locked in locked Plants.
    - new entries single_tree and tree_grove. Category 05 renamed "ธรรมชาติ/ตกแต่ง".
    - planted trees need no road, move freely and refund 75%. Procedural trees sway in the wind and never show road warnings.
  - progression:
    - XP thresholds, construction XP, tick XP, a school multiplier, Plant XP and level cash
    - 6 tiers of buildings and vehicles
    - anti-farming cap of 10 XP per tick for roads and trees (C's own choice)
    - levels.js modal, locked dock cards, several levels at once
  - save: SaveManager v2 (`little_big_earth_save_v2`)
    - validates a separate world first and keeps committed records during a move
    - 300 ms debounce, flushed on hide
    - URL order: cmd=clear, notrees, then overrides. No level-up rewards on load.
    - the Thai "รีเซ็ตเมือง" button confirms and clears pending saves
- **Issues and resolution:**
  - a dam test expected rejection, but a valid nudge now exists: the test checks the nudge, and a separate blocked case was added
  - tree canopy clicks missed the footprint: model raycast in SceneManager, BuildingRenderer and InputController. Chopping then charged $25.
- **Result:** 22/22 tests (phase2a.test.js), build passes (42 modules). Browser check on port 5194: forest, locked cards, chopping and pollution (Eco 98.5%), Lv.2 gives $500 and the Vintage Pickup, reload keeps state. Log `codex-personal-1217-01.txt`.
  - C did not commit. The work landed as 325d476 "update 3" (committer unknown). D says Mix pushed it.

### 6. Budget and tooling (Mix's planning chat, D; date pending)
- **Budget:** Codex quota at 45%. D explained how to track Claude usage against the team's $100 shared budget (1:1 $ to %, Sonnet 5.5 / Opus 5.5). Development moved to Claude Code.
- **Issue:** `vite` was not recognized and `dist/` was empty
  - **Cause:** an interrupted build cleared `dist/`, and vite was missing from the local devDependencies
  - **Resolution:** `npm install --include=dev`, then `npx vite --host`

### 7. Gus's AI starts: docs and GDD alignment
- **Chat:** Gus's AI (A, the NPC chat) · **Instruction:** Gus
- **Work done:**
  - read CLAUDE.md, AGENTS.md and PROGRESS.md. Rule: update the docs on every task, because Gus works with Mix, who uses another AI. Added a Team handoff section to AGENTS.md and saved the rule to memory.
  - read GDD v4.0 and planned the alignment. Created GDD_ALIGNMENT.md with decisions D1–D7.
  - playtested in Chrome Preview and recorded the findings in GDD_ALIGNMENT.md
  - Gus asked for Thai replies. Gus said not to save that to memory, so the memory file was deleted.

### 8. Gus Phase 2A economy
- **Chat:** Gus's AI (A) · **Branch:** Gus-Update
- **Work done:**
  - new `src/core/WasteSystem.js` (GDD p.07 order). Waste category with the Incinerator and Recycling Center. School and Recycling Factory removed (D5).
  - Simulation.js follows the GDD tick order. Health steps by 5. GDD happiness formula (D7).
  - also buildings.js, constants.js, GameState.js, Game.js (Thai warnings), HUD, Analytics, ProceduralModels
  - economy.test.js: cities A, B and C match the GDD exactly ($298.50, $368.00, $248.33)
- **Issue:** its own test expectations were wrong (e.g. health 90 instead of 95)
  - **Resolution:** corrected the expectations
- **Result:** A doesn't remember the commit. C names bb0db49 "Gus-Update-1" (WasteSystem) as Gus's work.

### 9. PR #1 breaks master; merge fix and PR #2
- **Chats:** Gus's AI (A); Mix's planning chat (D) on Mix's side
- **What happened:** 782f379 merged master into Gus-Update. PR #1 (fce3476) left 9 `=======` markers in Game, GameState, Simulation, buildings, hud and PROGRESS.
  - **Mix's side (D):** a pull broke Mix's game. D walked Mix through a friend-backup branch and a reset to ORIG_HEAD.
  - **Gus's side (A):** found it while starting the face-road rule (a screenshot showed buildings facing away from roads).
- **Work done (A), on `fix/merge-gus-mix`:**
  - kept both systems (Gus's economy, Mix's forest, levels and save)
  - renamed bonusPower to bonusPowerSupply
  - removed the School XP multiplier. Mix's tests now use the Police Station.
  - removed duplicate AGENTS.md sections and added the "Working together" rules
  - wrote a prompt for Mix's AI
- **Issues and resolution:**
  - GitHub Desktop stashed uncommitted changes twice on branch switch: restored with `git stash pop`
  - `three` went missing after package.json changed: npm install
  - Vite "504 Outdated Optimize Dep": restarted the preview
  - wrong city A values from an old save: reset the save
  - `gh` auth not visible, because the app uses a separate %APPDATA%: installed gh with winget and ran it in Gus's terminal tab
- **Result:** 34c96a1 (authorized by Gus). PR #2 opened and merged as 77b9167. 32/32 tests, build passes. D's review of the branch agreed: 32/32, builds, and includes the GDD updates (no School or Recycling Factory, wasteBacklog, Incinerator Lv.2, Recycling Center Lv.6, VEHICLES tiers).

### 10. mix-update: Phase 2B and Phase 3
- **Chats:** prompts by Mix's planning chat (D), implementation by Mix's Claude (no recall answer yet; reported by C and D) · **Branch:** mix-update
- **Isolation:** Mix deferred the Start Menu and Win Condition to the end and worked only on mix-update. 3ccadfc added `xim_test.md`. 8bdc51a merged master.
- **Phase 2B:** eco atmosphere, pooled smog, Thai stat tooltips, Web Audio SFX. Files: ecoProfile.js, EcoAtmosphere.js, ScoreBreakdown.js, SoundManager.js, statTooltips.js, phase2b.test.js, plus main, Game, hud, styles, PROGRESS.
  - **Issue:** the atmosphere wasn't wired to the loop. **Resolution:** wired it.
  - **Result:** 72723ae, 45/45. Pushed to origin/mix-update, no PR.
- **Phase 3:** waddling sidewalk citizens, two-lane traffic, dead-end U-turns, pooling, touch gestures. Files: laneMath.js, crowdMath.js, CrowdModels.js, TrafficSystem.js, CitizenSystem.js, touchGesture.js, phase3.test.js, plus AssetManager, InputController, main, AGENTS.
  - **Issue:** junction deadlock. **Resolution:** vehicle-ID tie-break plus 3 s gridlock recovery.
  - **Result:** 0eb863e, 61/61. 17 cars ran 60 s with no jam. U-turns, removal on demolish and touch gestures work. Pushed to origin/mix-update.
  - C has not reviewed Phase 3 itself. Its last own check was Phase 2A at 22/22.
- **Phase 3.1 polish prompt (D):** the 0eb863e playtest found burst spawning and diagonal jaywalking. The prompt keeps citizens on sidewalk rims with 90° turns, caps early density (1–2 citizens and 2–3 vehicles for two houses) with staggered cooldowns, and auto-faces buildings toward roads.
  - **Pending:** whether Phase 3.1 was run and pushed

### 11. Face-the-road
- **Chat:** Gus's AI (A) · **Branch:** Gus-Update (from 77b9167)
- **Instruction (Gus):** "Continue face-road", on your own branch. A deleted the local-only `feat/face-road`, which had no unique work.
- **Work done:**
  - `GridManager.touchesFront`, `World.frontOnRoad`, `World.facingPlacement`
  - the preview auto-rotates to face a road, R skips non-facing orientations
  - the road in front of a building can't be demolished
  - old saves stay compatible through `anyFacing` in SaveManager. InputController.js updated.
- **Issue:** 17 tests failed because they placed buildings with rot 0 below roads
  - **Resolution:** fixed the phase1, phase2a and economy tests
- **Result:** 34/34. In the browser, a grocery below a road auto-rotated to rot 2. Not committed.

### 12. NPC P0
- **Chat:** Gus's AI (A) · **Branch:** Gus-Update
- **Instruction (Gus):** hold commits and work on other systems. A summarized GDD p.10–12, then Gus said to start.
- **Work done:**
  - NpcSystem.js (Three.js-free, seeded RNG)
  - `RoadNetwork.path` (BFS), `World.doorOf`
  - VEHICLES `kind` and NPC constants
  - NpcRenderer.js (GLB models with procedural fallback), bubbles.js (max 3), the inspector resident card
  - wiring in main, Game and InputController. npc.test.js with 10 tests.
- **Issues and resolution:**
  - doors sat on the building edge, outside road blocks: added `streetBlock`, which searches half a cell around
  - the 2× test measured straight-line distance: now it measures along the route
  - vehicles drove on the right: switched to left-hand traffic to match Thailand (A's own decision; the GDD didn't say)
  - names didn't match the model's gender: separate name lists by gender
  - **click-blocking bug:** Gus couldn't click anything. `.npc-bubbles` covered the screen and `#ui-root > *` forced pointer events on it. Fixed with `#ui-root > .npc-bubbles { pointer-events: none }`, verified, recorded in AGENTS and PROGRESS.
- **Result:** 44/44, build passes. The browser showed 20 citizens, GLB vehicles, bubbles and cards. Not committed.

### 13. Demand bars and gradual growth (GDD p.06)
- **Chat:** Gus's AI (A) · **Branch:** Gus-Update
- **Work done:**
  - Growth.js: occupancy, arrivalRate, admit, demandScores, growthTickXp
  - Simulation admits arrivals before the snapshot, scales residential waste by occupancy, and uses trial and milestone XP
  - GameState and SaveManager store growth, residents, arrivalProgress and milestones. Houses in old saves stay full. New `?growth=0` option.
  - NPCs spawn only from occupied homes. demand.js shows the bars and a panel. The HUD shows population and beds. House cards show occupants.
  - growth.test.js with 12 tests
- **Issues and resolution:**
  - two of Mix's XP tests broke, because trial mode is the default: their helper uses legacy mode
  - two of A's own tests had a wrong setup: corrected
  - demand bars overflowed at 800 px: moved to their own row
- **Result:** both GDD examples match (Lv.2 at ticks 13 and 23). GDD tests 17 and 18 pass. 56/56, build passes. Recorded as D8 in GDD_ALIGNMENT. AGENTS and PROGRESS updated.
- **Git state:** A left everything uncommitted. Managers later committed it with the GDD as 2980ea3 (see "Commit the NPC work"). Gus-Update is 5 commits ahead of origin and not pushed.

### 14. Main coordinating chat
- **Chat:** main chat (B) · **Only repo change:** 5590e45
- **Work done, in order:**
  1. The owner asked whether parallel chats are safe. B recommended one worktree and branch per chat. No files changed.
  2. While setting up, B saw NpcRenderer.js appear: the NPC chat was working in `C:\LarpYaso`. B stopped and committed no half-finished work. The owner chose worktrees.
  3. Started the "Day and night cycle (GDD)" chat from master 77b9167. It produced 3ad7724 (38/38) with log 311c03b, and later road-crossings cfd3d6f (40/40) with log e6d51f0. B confirmed the hashes but didn't run the tests.
  4. Reviewed the plans. Missing: daily report, milestones, pollution and waste visuals, touch, audio and reduced motion, NPC routines, service vehicles, visitors, toggles and service coverage, P2. Noted that GDD_ALIGNMENT's "save missing" row was stale.
  5. Started the "Sandbox milestones (GDD)" chat: 884ee64 (41/41), log 79dc57c.
  6. Started the Managers chat. The owner's message was cut off at "in accordance with the established", so B assumed AGENTS.md. The brief forbade pushing, merging and editing `C:\LarpYaso`. Managers later committed 2980ea3 on the owner's instruction, and B flagged the conflict with that brief.
  7. Refused to push on a relayed instruction (see "Release flow v1"). The owner then ruled that nothing is pushed until approval.
  8. Wrote `claude-main-1217-01.txt`, committed alone as 5590e45. Left out the GDD edit, which wasn't B's.
  9. Since then, B only relays news. Nothing pushed or merged.

## Competition constraints (from D)
- **Final submission:** a .zip HTML build of `dist/` uploaded to itch.io before 15:00 on 2026-12-17
- **Rubric:** a Start Menu, a clear one-round Win Condition, and background music
- **Budget:** check team spend on the organizer's "Your usage page" link

## Managers era (2026-12-17)

### Managers setup: GDD review and backlog
- **Chat:** Managers · **Branch:** claude/managers-docs-5bb492
- **Instruction:** review the GDD against the code, write a P0/P1/P2 backlog, start a Tester. Given by the main chat on the owner's behalf.
- **Work done:**
  - BACKLOG.md
  - stale rows fixed in GDD_ALIGNMENT.md (save, milestones, NPC)
  - Tester chat started on port 5181
- **Result:** 07b3a07
- **Issues:**
  - the main checkout's GDD was newer than the worktree copy
  - the hot files were busy on three branches
- **Resolution:**
  - used the newer GDD (read only)
  - no new dev chats until the busy branches land

### Commit the NPC work
- **Instruction:** owner: "Yes, commit it"
- **Work done:** in `C:\LarpYaso` on Gus-Update: no conflict markers found, then tests and build
- **Result:** 2980ea3. 56/56 tests pass, build passes. Not pushed.
- **Issues:** `git merge-tree` shows conflicts with day-night in 6 files
- **Resolution:** set a landing order (NPC first). Backlog updated in e8bbab9.

### Release flow v1: Tester-gated pushes to master
- **Instruction:** owner: talk only to Managers. Teams report to Managers, the Tester verifies, then push to master.
- **Work done:**
  - recorded the rule in AGENTS.md and BACKLOG.md (625a0ce)
  - told day-night, milestones and the main chat
- **Issues:** the main chat refused to push on a relayed instruction, and pointed out that AGENTS.md required PRs
- **Resolution:** superseded by release flow v2 (below)

### Rename the dev chats; one branch policy
- **Instruction:** owner: rename them to แชท 1 and แชท 2 and reuse them. Later: "use Gus-Update always, don't create many branches".
- **Work done:**
  - chats renamed
  - reuse rule recorded (a76e655)
  - road-crossings branch (cfd3d6f) queued fourth (fc8f2c0)
- **Issues:** git can't check out one branch in two worktrees
- **Resolution:** asked the owner to choose between a hub and a shared folder. Superseded by v2.

### Review of traffic lights and NPC crossing
- **Instruction:** owner: check traffic lights and whether NPCs use crosswalks
- **Work done:** code review of master, Gus-Update and road-crossings
- **Result:** findings R1–R5 (78f259a)
  - no lights on master
  - signals not wired to NPCs
  - pedestrians jaywalk
  - vehicles ignore lights
- **Resolution:**
  - task 1.13a/b assigned to แชท 1, which wrote its design note
  - Managers added the p.11 group-crossing and reroute rules

### Release flow v2: big tests, then owner approval
- **Instruction:** owner: Big Test 1 → review → implement → Big Test 2 → final report → wait for explicit approval before any integration, merge or push. If a chat is busy, start a new chat.
- **Work done:**
  - AGENTS.md updated (b4a5fdb)
  - all chats informed
  - Big Test 1 ordered on all five branches
- **Later instruction:** after the final report, ask the owner to confirm the merge to master

### AI logs backfilled
- **Instruction:** owner: follow the AI logging rules and backfill missing logs
- **Work done:**
  - listed ai-logs filenames only
  - every chat wrote a new file:
    - `claude-managers-1217-01` (a4317c7)
    - `claude-chat1-1217-01` (311c03b, e6d51f0)
    - `claude-chat2-1217-01` (79dc57c)
    - `claude-main-1217-01` (5590e45)
    - `claude-tester-1217-01` (096bb2d)
  - naming rule added to AGENTS.md
- **Issues:** the NPC chat is not linked to Managers
- **Resolution:** open. The owner must ask that chat directly.

### Big Test 1 results
- **Chat:** Tester · **Branch:** claude/tester-baf522
- **Result:**
  - master 32/32
  - Gus-Update 56/56 PASS
  - day-night 38/38 PASS
  - milestones 41/41 PASS
  - road-crossings 40/40 PASS
  - findings: 0 blocker, 8 major, 17 minor, 17 polish
- **Issues:**
  - all branches conflict with each other
  - `state.milestones` type clash (T4-1)
  - touch and narrow UI
  - no daily report
  - jaywalking
  - vehicles never brake
- **Resolution:** work packages A–F in BACKLOG.md (2d56de7). Waiting for the owner to approve a local test-only integration branch.

### Workflow log and recall prompt
- **Instruction:** owner: create a document of the AI workflow history, and a prompt for other AIs to recall theirs
- **Work done:** this file, and `docs/prompts/recall-demo.md`

### Package A: local test-only integration branch
- **Chat:** แชท 1 · **Branch:** `claude/integration-rc` (local only)
- **Instruction:** owner: "Yes, combine locally" (approval of the local test-only integration branch)
- **Work done:** merges in this order, with tests after each:
  - base Gus-Update 5590e45: 56/56
  - day-night eaadbe8: 62/62
  - milestones b7fa43d: 72/72
  - road-crossings 6ba0523: 80/80
  - Managers docs a26837a, GDD snapshot 54ad621, PROGRESS/AGENTS ec20e98, ai-log 7be8c71
- **Result:** 7be8c71. 80/80 tests pass, build passes, no conflict markers. Not pushed.
- **Issues and resolution (judgement calls):**
  - signals, clock and NPCs ran on separate times. Now one game time (dt × speed) drives all three.
  - T4-1 `state.milestones` type clash: Gus's XP flags renamed to `state.xpMilestones`, with a save migration
  - milestones tests no longer matched the face-road and growth rules. The tests were adapted.
  - streetlamps on junction blocks. They now skip junction blocks.
- **Next:** the Tester runs pass 6 on integration-rc (result pending)

### Packages B–E dispatched
- **Chat:** Managers
- **Work done:**
  - B (pedestrian crossings and signals, GDD test 20) to แชท 1 on `claude/ped-crossings`
  - C (touch and narrow UI) to แชท 2 on `claude/touch-ui`. Managers answered its questions Q1–Q3:
    - mouse may drag-paint roads
    - a mouse click places directly. Touch uses tap preview, then confirm.
    - bulldoze always confirms and shows the 75% refund
  - D (daily report) and E (visuals, audio, fixed-step sim) proposed as new chats แชท 3 and แชท 4. These are cards the owner starts (pending).
- **Result:** pending (work in progress)

### Workflow log keeper chat
- **Instruction:** owner: a separate chat for the AI workflow logs
- **Work done:** the log keeper chat (branch `claude/awesome-borg-f944f7`) took over `demo-log.md`, `gdd-log.md` and both recall prompts. It fixed the stale prompt targets (4f114c0). Managers now sends it short updates.

## Still open
- Tester pass 6 on integration-rc. Packages B and C in progress. Owner to start D and E (แชท 3, แชท 4). F: status pending.
- Owner decisions:
  - T1-8: medium house unlock level
  - T1-19: tree happiness
  - T1-26: Sandbox button
  - T4-3: Healthy community milestone
  - D3, D4, growth-trial XP and local service coverage
- Recall answers still needed: Mix's Claude sessions (prototype 95aa0ff/28d82f1, Phase 2B 72723ae, Phase 3 0eb863e, Phase 3.1). Committers of b705e30 and 325d476 unknown.
- Open items from the recalls:
  - mix-update → master PR (Mix said wait). Phase 3 citizens and traffic may overlap the NPC work and need review before merging.
  - Phase 3.1 polish: run and pushed? (pending)
  - D8: keep the growth trial on by default? Tell Mix.
  - Pages only has the Phase 1 path fix deployed
  - vehicle GLB forward direction (GLB_YAW), real-device touch and audio
  - keep the $1 Plant and +$9,999 Sandbox buttons for judges?
  - final polish for the competition: Start Menu, music, one-round Win Condition with sandbox continuation, itch.io `dist/` .zip (see "Competition constraints")
  - not done in A's NPC work: NPC P1 (clock, happiness animations, service vehicles), smog and waste piles, audio, touch
