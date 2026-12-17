# Little Big Earth — start menu and music on codex/game-polish

- UIManager mounts gameMenu.js and gameMenu.css. SaveManager distinguishes a restored city from a fresh one.
- The HUD menu opens the pause screen. Continue restores the previous speed. New city requires confirmation.
- src/audio/Music.js schedules an original eight-bar loop on SoundFx. Settings persists the music toggle separately.
- Browser verified fresh start, in-game menu, saved city and persisted music preference. Run node --test and npm run build.
- Competition win condition awaits owner choice. Physical speakers and phone testing remain pending.

## Previous integration

- Parents are master 2268493 and mix-update 0cc2a61. Owner requested completion of the pending merge.
- Keep Update-2 rates, growth, XP scaling, city clock, road-facing placement, accounts, milestones and service vehicles.
- src/main.js runs NpcSystem with NpcRenderer, DayNight with Atmosphere, SoundFx and master gestures. Parallel Mix implementations stay dormant.
- The Mix HUD keeps the city clock, account report, objectives, settings, demand, crosswalks and touch confirmation.
- ThumbnailBakery shares the main WebGL renderer. ScoreBreakdown feeds the Thai popovers.
- PlantManager charges $2,500 through $20,000 via land accounts. Map signs grant 50 XP on purchase.
- SaveManager consumes get with startup overrides and books grants in sandbox accounts. No XP from URL overrides.
- Removed a duplicated trailing fragment from src/ui/report.js. Updated stale test expectations for Update-2.
- Verify with node --test and npm run build. Browser checks covered night lighting, account report, sandbox credit, road thumbnail and crossing tool.
- Physical phone and audio playback checks still pending. No publication requested.
