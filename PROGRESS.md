# Little Big Earth — Game UI Overhaul & 3D Model Preview complete on `mix-update`

Read AGENTS.md for shared rules and GDD_ALIGNMENT.md for owner decisions. Replace this handoff each phase.

## What changed
- P5 is free. The owner approved eight purchases from $2,500 through $20,000, increasing by $2,500 each time.
- Pan or zoom to the signs on adjacent zones. A tap or click buys land, a drag pans. Success pops and plays the placement cue. Insufficient funds shake the sign and play the error cue.
- Removed the Plant modal, HUD land buttons and sandbox button. Existing save schema and simulation formulas are unchanged.
- `?get=50000` adds money. `?get=sandbox` adds $9,999 and 9,999 power. The grant follows existing startup overrides, is removed from the URL and does not award XP.
- Rounded Thai HUD with five mood tiers, five stat meters and Thai popovers. The emergency grant remains conditional.
- The dock opens on housing. All eight categories use model cards with footprints, prices and level locks. The placement preview has tap controls for rotation and cancellation.
- Choose Move to pick a building or move the current selection. Escape, right-click or switching tools cancels a move.

## File map
- `src/main.js` connects EventBus, persistence, rendering, UI, input, atmosphere, audio and pooled actors.
- `src/config/constants.js` contains balance, thresholds, expansion step, vehicle tiers and model URL handling. `src/data/buildings.js` defines all 22 catalogue items.
- `src/core/` contains Game (commands and SFX), GameState, World, GridManager, RoadNetwork, PlantManager (price and adjacency), TreeManager and SaveManager (schema 2, URL overrides).
- Simulation and WasteSystem calculate ticks. ScoreBreakdown explains scores. SoundManager synthesizes audio.
- `src/render/ThumbnailBakery.js` reuses SceneManager’s WebGL renderer and a 160×160 target. AssetManager shares model loads. Late GLBs refresh cards via `thumbnail:ready`.
- OverlayRenderer draws the signs and placement ghost. ProceduralModels includes a road tile. CameraController, EcoAtmosphere and the Phase 3 car and citizen pools remain in `src/render/`.
- `src/input/InputController.js` handles mouse, keyboard and tap actions. touchGesture distinguishes taps, pans and pinches.
- `src/ui/` contains UIManager, hud, levels, statTooltips, dock, toast, inspector, analytics, dom and styles. `index.html` loads Kanit.

## Verification
- `node --test` and `node --test src/tests/*.test.js` passed 68/68 including seven new cases in `src/tests/ui_overhaul.test.js`. `npx vite build` passed.
- Browser checks covered all 22 PNGs, placement and free move, happiness breakdowns, successful and refused purchases, sign dragging, sandbox on a save, portrait and landscape layouts.
- To reproduce, use a separate preview origin. Start on P5, zoom out, buy P2 and check that adjacent signs now show $5,000. Reopen with `?get=sandbox` and reload to verify one-time credit.

## Follow-up
- Test on a physical phone and verify SFX through speakers. Check vehicle facing and the planned road-facing building rule separately.
- Start menu, win condition, milestones, BGM and itch.io packaging remain outside this pass.
