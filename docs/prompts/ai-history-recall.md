# Prompt: recall your AI work history (for AI_WORKFLOW_LOG.md)

Copy everything below the line into any AI chat that worked on Little Big Earth (Claude or Codex, any branch). Paste its answer back to the Managers chat, which adds it to `AI_WORKFLOW_LOG.md`.

---

You worked on **Little Big Earth** (a Vite + Three.js city builder with Thai player-facing text). The project now keeps one chronological record of all AI work in `AI_WORKFLOW_LOG.md`. Please reconstruct your part of that history.

**Rules**
- Read only. Do not edit, create, commit or push any file.
- Never read, open or quote files in `ai-logs/`. You may list their filenames only.
- Use your own conversation history first. Then use `git log`, `git show --stat` and `git diff --stat` on your own branch. Do not scan `node_modules/`, `dist/` or GLB files.
- Include no secrets: no keys, tokens, passwords, emails or personal paths beyond the repo.
- If you don't remember something, write `unknown`. Do not guess. Mark anything reconstructed from git rather than memory as `(from git)`.

**Answer in exactly this format, one block per instruction you received, oldest first:**

```
### <YYYY-MM-DD HH:MM or "date unknown"> — <short title>
- Chat: <your chat name / tool (Claude or Codex)> · Branch: <branch> · Worktree/folder: <path inside the repo>
- Instruction: <what the owner or another chat asked, in one or two sentences; quote short key phrases>
- Given by: <owner / Managers / main chat / other chat name>
- Work done: <what you changed; main files>
- Result: <commit hash(es) or "uncommitted"; tests X/Y; npm run build pass/fail; browser check yes/no>
- Issues: <bugs, conflicts, wrong assumptions, rejected approaches, or "none">
- Resolution: <how each issue was fixed, or "open">
- Docs updated: <PROGRESS.md / AGENTS.md / GDD_ALIGNMENT.md / ai-logs file name / none>
- Pushed or merged: <no / yes: where and when>
```

After the blocks, add:
```
#### Still open
- <unfinished work, known bugs, decisions waiting for the owner>
#### Your ai-logs file
- <filename you created, or "none">
```

Reply with only these blocks.
