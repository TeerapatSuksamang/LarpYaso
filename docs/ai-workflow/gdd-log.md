# AI Workflow Log — Game Design Document (Little Big Earth)

This log records, in order, the AI work on the GDD: drafting, revisions, translations, balance maths and owner decisions. Demo (code) work has its own log in `docs/ai-workflow/demo-log.md`.
The Managers chat appends to it from the owner's pasted recall answers. Ask GDD chats with `docs/prompts/recall-gdd.md`.

Each entry gives the date and title, then: chat/tool, instruction (and who gave it), what changed in the GDD, the result (version or file), issues, resolution, and decisions recorded.

## Known so far (from the repo only; details pending recall)

### Before 2026-12-17 — GDD v4.0
- **Where it lives:**
  - `Little_Big_Earth_GDD_EN.md`, the English Markdown export of a Word/PDF original. The images are in the Word/PDF version only.
  - The version text says it combines Guidebook 3.0, Economy 1.0 and the newer NPC and waste ideas.
- **Committed:** as part of `bb0db49` (Gus-Update-1) and `34c96a1`.
- **Pending:** which AI chats wrote or translated it, and the instructions they received.

### 2026-12-17 — GDD v4.0 update (city clock, daily report, crosswalks, signals, traffic, demand, growth trial)
- **Where:** the main checkout `C:\LarpYaso`, committed with the NPC work in `2980ea3` on Gus-Update (742 lines, up from 511).
- **Later:** the file was edited again in the main checkout and is uncommitted (as of the Managers' last check).
- **Pending:** recall from the chat that wrote it.

### 2026-12-17 — GDD alignment and owner decisions
- **Where:** `GDD_ALIGNMENT.md` tracks code vs GDD gaps and owner decisions D1–D7. D5 and D7 are approved and implemented.
- **Updated by:** the Managers chat (07b3a07, 78f259a).
- **Open questions for the owner:**
  - D3 grant
  - D4 toggles
  - growth-trial XP
  - local service coverage
  - T1-8: medium house level
  - T1-19: tree happiness
  - T4-3: milestone threshold
