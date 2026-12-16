# Prompt: recall your AI work history (for AI_WORKFLOW_LOG.md)

Copy the text below the line into any AI chat that worked on Little Big Earth. Paste its answer back to the Managers chat. Managers turns it into entries in `AI_WORKFLOW_LOG.md`.

---

You worked on Little Big Earth, a Vite + Three.js city builder. Please tell the story of everything you did on this project, from the first instruction you received to now, as plain flowing text in chronological order. No fixed format is needed.

For each step, mention:
- what you were asked to do and who asked
- what you did and which main files you changed
- the result: commit hashes if any, test and build results
- any problems you ran into and how you solved them
- whether anything was pushed or merged

End with what is still unfinished or waiting for a decision.

Rules:
- Read only. Do not edit, commit or push anything.
- Do not open files in `ai-logs/`.
- Include no secrets.
- If you don't remember something, say so rather than guess. You may check `git log` on your own branch to fill in commit hashes.
