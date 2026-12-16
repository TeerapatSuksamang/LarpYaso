# Little Big Earth — Phase 2B complete on `mix-update` (Eco atmosphere, HUD tooltips, SFX)

Shared rules are in AGENTS.md. Replace this handoff each phase and keep it under 70 lines.
The design source is `Little_Big_Earth_GDD_EN.md`. Decisions and gaps are in `GDD_ALIGNMENT.md`.

## File map
- `src/main.js` supplies storage, URL, viewport and lifecycle events. It wires Game, input, UI, Three.js, audio and atmosphere.
- `src/config/constants.js` holds timing, health, multiplier and waste bands, happiness weights, XP thresholds, VEHICLES and MODEL_URL.
- `src/data/buildings.js` has 8 categories: 20 GDD types plus 2 trees, with unlock levels, waste stats and Thai tags.
- `src/core/`:
  - Game.js handles commands, resident alerts and `sfx` cues. GameState.js and EventBus.js hold state and events.
  - Simulation.js computes the economy, waste, health and XP. WasteSystem.js is the pure GDD page-07 function.
  - World.js validates edits. GridManager.js, RoadNetwork.js, PlantManager.js, TreeManager.js and SaveManager.js (schema 2).
  - ScoreBreakdown.js (Phase 2B) explains eco, happiness and health from the same state. SoundManager.js is procedural audio.
- `src/input/InputController.js` handles keyboard and pointer gestures.
- `src/render/` holds the scene, Surfaces tiers and procedural fallbacks. Phase 2B adds EcoAtmosphere.js and ecoProfile.js.
- `src/ui/` holds UIManager, hud, statTooltips (Phase 2B), analytics, dock, inspector, toast, plantMap, dom and styles.
- Tests: `phase1`, `phase2a`, `economy` (GDD page 16) and `phase2b` (13 tests).

## Phase 2B (Mix)
- **Eco atmosphere.** `ecoProfile(eco)` (pure) blends keyframes at eco 100/75/40/0 for sun, hemisphere, sky, `FogExp2` and river tint.
  Tiers: 75–100 clean, 40–74 hazy (smoke wisps over polluters), 0–39 smog (clouds). `EcoAtmosphere` lerps per frame, fed by `metrics:changed`.
  One pool of 20 `THREE.Sprite`s (`depthWrite:false`, no fog): up to 6 wisps plus 14 clouds. The texture is drawn on an OffscreenCanvas.
  Optional art `public/assets/textures/smog_puff.png` loads only with `VITE_SMOG_PUFF=1`, so a missing file never 404s.
- **HUD tooltips.** `computeBreakdown(state, buildings)` returns eco, happiness and health: score, multiplier (0.50x–1.10x),
  positive and negative sources, and a one-line Thai tip. main.js emits `breakdown:changed`. Hover, focus or tap opens it on 😊 🌿 ❤️.
- **Audio.** SoundManager listens to `sfx {name}`, `economy:tick` (net > 0), `level:up` and `cmd:toggleMute`.
  Sounds: place, road (throttled 85 ms), rotate, move, demolish, chopTree, tickIncome, error, levelUp. Game emits `sfx` and errors via `toast`.
  The AudioContext is created on the first pointer or key event. Mute (🔊/🔇 in the HUD) persists in `little_big_earth_muted`.
- Economy formulas, Simulation.js and buildings.js are untouched. No Start Menu or win condition yet.

## Economy (Gus)
- Category 08 Waste has the Incinerator ($600, Lv.2) and the Recycling Center ($1,200, Lv.6). School and Recycling Factory are removed (D5).
- Tick order follows GDD page 06. `state.wasteBacklog` carries waste between ticks. Multipliers use rounded scores.

## Forest, levels and save (Mix)
- Wild trees occupy real cells and are chopped for $25 or $60. Tick XP is 15% of gross income, at least 5. Six tiers gate buildings and vehicles.
- Save key `little_big_earth_save_v2`. URL options: `?cmd=clear`, `?notrees=1`, `money`, `energy`, `level` and `unlock` overrides.

## Verify
- `node --test src/tests/phase1.test.js src/tests/phase2a.test.js src/tests/economy.test.js src/tests/phase2b.test.js` gives 45/45 pass.
- `npm run build` passes. Browser check: `?level=6&notrees=1`, force pollution in the console
  (`__city.game.state.deforestationPollution=85; __city.game.sim.recalc()`) and watch fog, murky river and smog fade in.
- Hover 🌿 😊 ❤️ for the breakdown. Click 🔊 to mute and reload to confirm it stays muted.

## Next
- Buildings must face the road: restrict rotation so the front (+Z) touches the road (requested by the owner).
- Phase 3: Citizens (`humans/`) and 2-lane U-turn traffic (`cars/`) from VEHICLES tiers, RoadNetwork blocks and `block.arch` spawns.
  Exclude trees and move previews. Reuse the `sfx` hook for horns. Reuse `EcoAtmosphere.polluters` for traffic smoke.
- Mobile optimisation: pool sizes in `ecoProfile.js`, tap-to-confirm placement plus +/− and Cancel buttons (GDD p.12).
- Milestones (GDD p.03), Start Menu and win condition (not started).
