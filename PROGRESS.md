# Little Big Earth - NPC vehicle models
Branch `codex/npc-car-models` - 17 December 2026

- NpcSystem.pickVehicle draws from VEHICLES using seeded randomness. Resident cars, motorcycles and visitor cars each cycle through all unlocked models before repeating. A change in eligible models starts a new cycle. Same-mode reroutes keep the chosen model.
- ServiceFleet selects a car per visitor trip. NpcRenderer and FleetRenderer reuse loaded car models through stops, with a fallback during loading. Dedicated service bodies, road distance bands, unlocks and save data are unchanged.
- Verify with `node --test src/tests/*.test.js` and `npm run build`. npc.test.js covers file names, tiers and reroutes. serviceFleet.test.js covers visitor slots and delayed loads.
- Verified all eight real models in a local browser preview using NpcRenderer. For gameplay at level 6, use adult trips of 4-7 road blocks for the three motorcycles and 8+ for the five cars. Visitors need residents and a shop or park.

## Separate in-progress handoff (local changes outside the NPC commit)

# Little Big Earth · Thai/English language switch
Branch `claude/lang-switch` · 17 December 2026

- src/ui/i18n.js: Thai stays the source text. In English mode it rewrites visible text and title/aria-label/placeholder from a phrase dictionary (longest phrase first, so dynamic strings with numbers translate). Building and category names come from `en` in buildings.js. Untranslated text stays Thai. Switching back restores the original Thai.
- src/core/Settings.js: new `lang` setting ('th' | 'en', default 'th'), saved with the other settings.
- src/ui/settings.js: ไทย/EN button in the sound group (right HUD, next to sound). src/ui/gameMenu.js uses `tr()` for the reset confirm.
- src/main.js: installI18n() and setLang() on start and on settings:changed.
- Not translated: canvas textures (world signs), console text, strings missing from the dictionary. Add new Thai UI text to PHRASES in i18n.js.
- Moved wind, solar, oil, coal and hydro .glb from factories/ to energy/ (the catalogue path).
- Known failing check: energy/Oil Power Plant.glb is not a manifest name; rename it to oil.glb (or delete it) and assetManifest.test.js passes.
- Verify with node --test src/tests/*.test.js and npx vite build. New checks in i18n.test.js. Not checked in a browser.
- Wind turbine .glb spins: `spinRotor` in src/render/AssetManager.js groups nodes named blade/rotor/propeller/fan/vane under a pivot and turns it (procedural wind already spun). Test in assetManifest.test.js. If the real wind.glb names its blades differently, the model stays static: rename the node or extend ROTOR_NAME.
