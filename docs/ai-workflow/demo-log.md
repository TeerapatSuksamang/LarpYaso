# AI Workflow Log — Demo project (Little Big Earth)

One chronological record of AI work on the playable demo (code, tests, builds, releases). GDD writing has its own log, `docs/ai-workflow/gdd-log.md`.
Each entry gives the instruction, who did it, the result, the issues and how they were resolved.
- **Who writes it:** the AI Workflow log keeper chat (from 2026-12-17; Managers before that). Managers sends it short updates. It appends new entries and never rewrites old ones.
- **Detail:** per-chat details live in `ai-logs/` (never edited). Live status lives in `BACKLOG.md`.
- **Missing history:** to collect history from other chats, give them `docs/prompts/recall-demo.md` and paste their answer to the log keeper chat.

Entry format: date · title, then Chat/Branch, Instruction (given by), Work done, Result, Issues, Resolution, Docs, Pushed.

## Before the Managers chat (from git only; details pending recall)

### 2026-12-16 — First playable prototype and asset work (from git)
- **Chat:** Mix's AI (tool unknown) · **Branch:** master
- **Work done:** v0.1.0 isometric prototype (28d82f1), asset reorganisation and economy spec (b705e30), GitHub Pages model URLs (63f296b), first AI log (95aa0ff)
- **Pending:** waiting for the recall prompt answer
- **Pushed:** yes (master)

### 2026-12-17 — Gus economy, Mix forest, levels and save, merge fix (from git)
- **Chat:** Gus's and Mix's AIs · **Branches:** Gus-Update, mix-update, fix/merge-gus-mix
- **Work done:** Gus-Update-1 (bb0db49), Mix update 3 (325d476), resolution of leftover conflict markers (34c96a1)
- **Result:** PR #1 and PR #2 merged into master (77b9167). 32/32 tests pass.
- **Issues:** 9 leftover `=======` markers after PR #1
- **Resolution:** fixed in 34c96a1
- **Pushed:** yes

### 2026-12-17 — NPC residents, face-the-road, demand bars, growth trial
- **Chat:** "เวิร์กโฟลว์ CLAUDE.md AGENTS.md PROGRESS.md" (not linked to Managers) · **Branch:** Gus-Update
- **Pending:** this chat's own log; waiting for the recall prompt answer
- **Commit:** by Managers (see below)

### 2026-12-17 — Main coordinating chat starts the parallel chats
- **Chat:** main chat · **Branch:** none
- **Work done:** started the day-night, milestones and Managers chats
- **Docs:** `ai-logs/claude-main-1217-01.txt` (5590e45 on Gus-Update)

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
- Recall answers needed: Mix's and Gus's earlier AIs, and the NPC chat
