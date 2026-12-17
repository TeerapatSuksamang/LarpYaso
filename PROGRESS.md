# Little Big Earth · Parks, bridges and tool selection
Branch `codex/game-polish` · 17 December 2026

- src/data/buildings.js and src/core/World.js allow park rotation on any connected edge. Visitors use a real road edge. Other buildings retain front checks.
- src/core/RoadNetwork.js derives bridge spans when attaching roads. Saves need no additional data. The $10 charge and 75% refund still apply.
- src/render/RoadRenderer.js draws stone piers and double rails around exposed bridge sides. TrafficLights.js removes curb sprites and keeps vehicle lights.
- src/ui/dock.js, demand.js, UIManager.js, styles.css and src/input/InputController.js reset stale tools, paint strokes and previews. Zoom and rotation preserve placement.
- GDD pages 03, 11, 12 and 16 describe updated rules. The 1,000-resident goal and economy from 4.1 are unchanged.
- Verify with node --test src/tests/*.test.js and npm run build. New checks in parksBridges.test.js and touch.test.js.
- Browser checks at 1280×720 covered pan → housing, house → roads, dragging a road across water, and zooming in on the railings.
