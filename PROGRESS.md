# Little Big Earth · Model manifest and audit
Branch `codex/game-polish` · 17 December 2026

- src/data/modelManifest.js is the canonical list of every .glb slot (buildings, trees, VEHICLES, humans) with lowercase `folder/name.glb` paths, Thai/English names and footprints. `missingModels(paths)` lists slots without a file.
- src/render/AssetManager.js fetches each URL once even when several ids share it (Npc, Traffic and Citizen renderers), and `fitToLot` no longer produces NaN for an empty GLB scene. Missing or failing files still resolve to null and the procedural model is used.
- CitizenSystem.js and NpcRenderer.js read the human list from the manifest.
- Drop a correctly named file into public/assets/models/<folder>/ and rebuild; no code change is needed. Unmapped landscape art (mansion_house, forest_landscape, park_scene, vegetable_garden) is allowed.
- Verify with node --test src/tests/*.test.js (165 pass) and npx vite build. New checks in assetManifest.test.js.
- Corrupt-save probes (bad JSON, null, wrong types) all load safely.
