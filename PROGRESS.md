# Little Big Earth · GDD 4.1 · 17 December 2026
Branch `codex/game-polish`

- Little_Big_Earth_GDD_EN.md pages 03–06, 09, 12 and 16 cover population, pricing, worked examples, HUD and checks.
- src/data/buildings.js lists costs and minimum peak population. Game and World enforce gates, dock and demand show them.
- src/config/constants.js sets tax at $0.50 per occupied bed and caps level rewards at $300. Vehicles still use level.
- Growth and Simulation cap residents at 1,000. GameState and SaveManager persist peak and completion with schema 2.
- At 1,000, city:won opens gameMenu. Continue saves and resumes. Finish saves and returns to the paused menu.
- UI keeps time beside population and the five condition pills on the left. Objectives show progress toward 1,000.
- Run node --test src/tests/*.test.js and npm run build. population.test.js checks the GDD catalogue, unlocks, growth, legacy saves and 1,020 beds.
- Browser check at 1280×720 confirmed the clock, vertical pills and locked cards. Full-session balance and mobile device testing remain playtest items.
