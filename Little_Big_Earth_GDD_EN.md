GAME DESIGN DOCUMENT     /     VERSION 4.0

# Little Big Earth

Your City. Your Choices. Our World.

*Developer reference for the city’s atmosphere, palette and camera angle. (See Word or PDF for image.)*

Start with $5,000 and build a small city where people want to live. Coal power lets factories open quickly, but as smoke settles over the city, workers start feeling unwell. Should the next profits fund another factory, a cleaner power source or a neighborhood park?

> 3D browser city builder  •  Single player  •  All ages  •  8 categories  •  20 building types

## Development guide

| Pages | Topic | Pages | Topic |
| --- | --- | --- | --- |
| 02–03 | Vision, play and goals | 10–11 | NPC behavior and travel |
| 04–05 | All 20 building types | 12–13 | Interface, accessibility, art and audio |
| 06–08 | Economy, waste and health | 14–15 | Technology, schedule and AI rules |
| 09 | Three worked city examples | 16 | Tests and acceptance criteria |

Little Big Earth is a working title. This prototype design uses provisional values. The team still needs to test enjoyment, balance and performance on real devices.

02    /    VISION & CORE LOOP

# Save the world by building a city

Players decide where to place homes, stores, factories and public services. The challenge is to grow a community while protecting its quality of life. Residents reveal the effects of each choice through their routines, expressions and comments.

## What the player should experience

| Principle | Player experience |
| --- | --- |
| Freedom to build | Start with coal, wind or a mix. Change direction as funds grow. |
| Clear consequences | Preview income, power, waste and pollution before placing a factory. Watch the city respond afterward. |
| Room to recover | Demolition returns money. City conditions and health recover gradually when pollution falls. |
| All ages | Learn by tapping and observing. Pause whenever needed. No pressure to act quickly. |

## Core gameplay loop

Build homes to attract residents, choose a power source, then open a store or factory. Collect income every 10 seconds. Look at the city and listen to residents to decide where to invest next. Players can change the order of construction at any time.

| Session time | Try this | What to notice |
| --- | --- | --- |
| First 30 seconds | Place a medium house and choose coal or wind. | 15 residents arrive. Compare demand and supply. |
| Minutes 1–2 | Open a grocery store and a factory. | Income rises and waste builds up. Power may run short. |
| Minutes 2–5 | Choose incineration or recycling and adjust power. | Waste falls. Watch smoke, health and profit. |
| Minutes 5–10 | Add homes, parks and public services. | See progress and keep building. |

These times guide the design of short sessions. Players can take longer without losing points.

## Genre and scope

Cities: Skylines inspires the freedom to plan a city, while casual games such as Candy Crush inspire the approachable controls. Create original buildings, city layouts and interfaces. Play unfolds in real time on one map with unlimited placements and no matching puzzles.

> The Save the World theme succeeds when players can spot a problem, understand its cause and restore the city themselves without restarting.

03    /    BUILDING & PROGRESSION

# Construction and progression

## Map and placement

The proposed starting map is a flat 16 × 16 grid viewed from an isometric angle. All prototype buildings occupy one tile so roads connect easily. Store footprints in building data so they can change later.

| Step | Expected behavior |
| --- | --- |
| 1   Select | Choose from eight categories. Show price, remaining cash, power, waste and city effects. |
| 2   Validate | Show a ghost model and a valid or invalid marker. Explain insufficient cash, overlap, water or map boundaries. |
| 3   Confirm | Recheck funds and space. Charge once, build immediately and update forecasts. Settle revenue next tick. |
| 4   Inspect | Show current effects. Allow toggles when supported. Preview the refund before confirming demolition. |
| 5   Demolish | Refund 75% of the price paid, free the tile, remove effects and invalidate affected NPC routes. Keep existing waste. |

## Roads and special placement rules

Roads connect in four directions. Place entrances on tile edges so residents can reach them. In the prototype, disconnected buildings still operate and display a prompt to add a path. Mandatory citywide connectivity can come later.

On maps with rivers, the proposed rule requires one side of a dam to touch a river. Waive this rule on prototype maps without water and notify the team. Every building in the menu must have a valid placement somewhere on the map.

## Proposed sandbox milestones

| Milestone | Example condition |
| --- | --- |
| First home | Place a home and see population rise. |
| Powered city | Demand is above zero and generation meets demand. |
| Healthy community | The city has residents. Health and happiness each reach at least 80%. |
| Sustainable city | At least 100 residents, sufficient power, health and happiness each at least 80%, and pollution at most 20%. |

> Celebrate each milestone briefly the first time it is reached, then let play continue. There are no deadlines, revoked rewards or requirements to use a single fuel type.

04    /    BUILDING CATALOG     /     01–03

# Homes, stores and factories

Pay construction costs once. Income and waste accrue every 10 seconds. Power denotes operating demand. Pollution contributes to the city score while a building operates. These eight building types have no upkeep in the prototype.

## 01   Residential

| Building | Cost | People | Tax | Power | Waste |
| --- | --- | --- | --- | --- | --- |
| Small House | $200 | 5 | $10 | 2 | 1 |
| Medium House | $500 | 15 | $30 | 5 | 3 |
| Large House | $900 | 30 | $60 | 9 | 6 |

Small houses are affordable. Large houses fit more residents into limited space. Population equals the combined capacity of standing homes. The table already includes $2 per resident in taxes. Count that revenue only once.

## 02   Commercial

| Building | Cost | Base sales | Customers | Power | Waste |
| --- | --- | --- | --- | --- | --- |
| Grocery Store | $400 | $60 | 10 | 4 | 3 |
| Shopping Mall | $1,200 | $200 | 40 | 12 | 10 |

Stores share the city’s purchasing power. With customer allocation enabled, a single mall in a city of 20 residents earns $100 before happiness and power adjustments because it needs 40 customers.

## 03   Industrial

| Building | Cost | Base sales | Workers | Power | Waste | Pollution |
| --- | --- | --- | --- | --- | --- | --- |
| Manufacturing Factory | $700 | $150 | 10 | 15 | 8 | +15 |
| Chemical Factory | $1,000 | $250 | 15 | 20 | 15 | +30 |
| Green Factory | $1,200 | $130 | 10 | 10 | 2 | +3 |

Manufacturing and chemical factories prioritize revenue. The green factory costs more up front but consumes less power and produces less waste and pollution. Actual earnings depend on health, staffing and power.

> The former Recycling Factory is now the Recycling Center in category 08. Remove its old fixed $110 income and 5-point pollution reduction. Use only the volume-based rules on page 07.

05    /    BUILDING CATALOG     /     04–08

# Power, nature and public services

## 04   Energy

| Power source | Cost | Output | Upkeep | Pollution |
| --- | --- | --- | --- | --- |
| Coal Power Plant | $500 | 100 | $40 | +35 |
| Oil Power Plant | $800 | 120 | $50 | +25 |
| Wind Turbine | $600 | 30 | $5 | 0 |
| Solar Farm | $1,000 | 60 | $8 | 0 |
| Hydropower Dam | $2,000 | 150 | $15 | 0 |

Active plants run at full capacity in the prototype. For demand of 60 units or less, solar costs $500 more than coal but saves $32 per tick in upkeep. Upkeep savings alone recover the difference on tick 16.

## 05–07   Nature, public services and infrastructure

| Building | Cost | Upkeep | Power | City effect |
| --- | --- | --- | --- | --- |
| 05   Park | $200 | $5 | 0 | Happiness +5, pollution −3 |
| 06   Hospital | $1,000 | $30 | 10 | Health +15, waste +4 |
| 06   Police Station | $600 | $15 | 5 | Safety +15 |
| 06   Fire Station | $600 | $15 | 5 | Safety +15 |
| 07   Road | $10 | $0 | 0 | Connects paths per tile |

Services apply citywide. Crime and fires are not simulated. Park bonuses last only while the park exists.

## 08   Waste management

| Building | Cost | Upkeep | Capacity | Net power | Pollution |
| --- | --- | --- | --- | --- | --- |
| Waste Incinerator | $600 | $15 | 50 | Up to +20 | Up to +25 |
| Recycling Center | $1,200 | $25 | 30 | −10 | Up to +2 |

Incinerators generate electricity. Each recycling center sells up to $50 of materials per tick. Both pay full upkeep while active. Output and pollution scale with actual waste processed.

> 20 types = 3 homes + 2 stores + 3 factories + 5 power sources + 1 park + 3 services + 1 road + 2 waste facilities. Unspecified values default to zero.

06    /    ECONOMY & SIMULATION

# The city economy

Start with $5,000, zero residents, power, waste and pollution, 100 health, 80 happiness and 0 safety. Zero safety means there are no safety services yet. Run one tick every 10 seconds of game time. Pausing stops the economy and NPC routines together.

## Order of operations per tick

| Step | Data and calculations |
| --- | --- |
| 1   Read state | Take one snapshot of active buildings, population, power demand, base generation and service effects. |
| 2   Process waste | Combine new and old waste. Allocate recycling and incineration, calculate recovered power and determine the power ratio on page 07. |
| 3   Quality of life | Total pollution, move health toward its target and update happiness using the new health score, parks, power and waste as on page 08. |
| 4   Settle accounts | Add taxes, stores, factories and recycling sales. Deduct upkeep and update cash once. Carry remaining waste forward. |
| 5   Display | Send the same tick results to the interface, environment, NPCs and milestones. |

## Implementation formulas

| Item | Formula per tick |
| --- | --- |
| Tax | Population × $2 |
| Store revenue | Total store base sales × customer ratio × happiness multiplier × power ratio |
| Factory revenue | Total factory base sales × worker ratio × health multiplier × power ratio |
| Net profit | Tax + stores + factories + recycling sales − total upkeep |
| Closing cash | Greater of zero and (cash before settlement + net profit) |

Customer ratio = population ÷ total customer demand. Worker ratio = population ÷ total factory jobs. A resident can count as both a customer and a worker. Clamp ratios to 0–1. Use 1 when the denominator is zero.

P0 temporarily sets both ratios to 1, following the original economy design. P1 enables the formulas to prevent businesses earning money without residents. Construction charges and demolition refunds must never be posted again at settlement.

> Proposed safety net. When cash and gross income are both zero, award $500 once per city and suggest building homes or removing a building. Cash cannot fall below zero. There is no forced game over.

07    /    WASTE & ENERGY

# Waste and electricity output

Homes, stores, factories and hospitals generate waste every 10 seconds at the listed rates. Unprocessed waste carries over. Pollution is recalculated from current conditions each tick, so the two indicators can recover at different speeds.

## Proposed rules when both facilities operate

| Step | Calculation |
| --- | --- |
| 1   Pool waste | Available waste = previous backlog + waste from all active buildings. |
| 2   Reserve recycling | Reserve the lesser of available waste and 30 × active recycling centers. |
| 3   Burn remainder | Burn up to 50 × active incinerators, limited to unreserved waste. Power generated = units burned × 20 ÷ 50. |
| 4   Power ratio | Divide plant and incinerator output by total demand, including 10 per active recycling center. Clamp to 0–1. Use 1 for zero demand. |
| 5   Recycle | Actual volume = reserved amount × power ratio. Sales = actual volume × $50 ÷ 30. Carry untreated waste forward. |
| 6   Close tick | New backlog = available waste − burned − recycled. Processing pollution = burned × 25 ÷ 50 + recycled × 2 ÷ 30. |

This order breaks the circular dependency between power and waste. Never burn reserved waste in the same tick. If the incinerator alone powers recycling, warn players that scarce waste may cause a power shortage.

## Example with 70 units available

| Scenario | Recycled | Burned | Left | Power | Sales |
| --- | --- | --- | --- | --- | --- |
| One of each, full power | 30 | 40 | 0 | 16 | $50 |
| One of each, 50% power | 15 | 40 | 15 | 16 | $25 |
| One incinerator only | 0 | 50 | 20 | 20 | $0 |

With no waste, incinerators generate zero power, recycling sales are $0 and neither facility produces processing pollution. Active facilities still incur upkeep and recycling centers still demand power. Players can switch off idle facilities.

> Capacity is an upper bound. Never process more waste than is available. Do not apply factory or power multipliers to recycling income a second time.

08    /    CITY HEALTH

# Pollution, health and happiness

The proposed prototype fills the warning meter at 100 units of backlog. Cap the display at 100% while retaining the entire backlog. Round scores to whole numbers before applying the thresholds below.

| Backlog | Visual feedback | Proposed effect in this range |
| --- | --- | --- |
| 0–25% | Clean streets | No extra effects |
| 26–50% | Bags and a warning appear | Mark accumulation points on the map. |
| 51–75% | Residents complain about waste | Target health −5, happiness −5 |
| 76–100% | Overflow and hazy air | Pollution +10, target health −10, happiness −10 |

## Calculate in order so the city can recover

Pollution = factory emissions + power plant emissions + waste processing emissions + overflow penalty − 3 per park. Clamp to 0–100. Environmental quality = 100 − pollution. Use it to tint grass, trees and sky. Pollution does not accumulate across ticks.

| Pollution | Base target health | Visible signs |
| --- | --- | --- |
| 0–10 | 100 | Clear sky and vibrant trees |
| 11–25 | 90 | Mostly green with patches of haze |
| 26–50 | 75 | Yellowing grass and visible smoke at sources |
| 51–75 | 55 | Dull sky and some unwell residents |
| 76–100 | 35 | Heavier smoke and prompts to inspect pollution sources |

Add 15 per hospital to target health and subtract the waste penalty. Move actual health up or down by up to 5 points per tick without overshooting the target. Safety = 15 × total police and fire stations.

Proposed happiness = 80 + 0.4 × (actual health − 100) + 5 per park + 0.1 × safety − 20 × (1 − power ratio) − waste happiness penalty. Clamp all scores to 0–100.

## Revenue multipliers by actual score

| Score | 0–24 | 25–49 | 50–74 | 75–89 | 90–100 |
| --- | --- | --- | --- | --- | --- |
| Multiplier | 0.50 | 0.65 | 0.85 | 1.00 | 1.10 |

Apply health to factories and happiness to stores independently. The happiness formula, recovery rate and waste penalties are new proposals for playtesting.

09    /    WORKED EXAMPLE

# Change one decision at a time

Each city has two medium houses, a grocery store, a factory, a power source and a recycling center. All have 30 residents, no roads or other services and no previous waste backlog. Compare results after health stabilizes.

| Metric | A   Start with coal | B   Switch power | C   Switch factory too |
| --- | --- | --- | --- |
| Factory | Chemical | Chemical | Green |
| Power source | Coal | Solar | Solar |
| Cost to build from scratch | $4,100 | $4,600 | $4,800 |
| Power used / generated | 44 / 100 | 44 / 60 | 34 / 60 |
| Waste in / remaining | 24 / 0 | 24 / 0 | 11 / 0 |
| Rounded pollution | 67% | 32% | 4% |
| Stable health | 55% | 75% | 100% |
| Happiness | 62% | 70% | 80% |
| Tax | $60.00 | $60.00 | $60.00 |
| Store revenue | $51.00 | $51.00 | $60.00 |
| Factory revenue | $212.50 | $250.00 | $143.00 |
| Recycling sales | $40.00 | $40.00 | $18.33 |
| Upkeep | $65.00 | $33.00 | $33.00 |
| Net profit per tick | $298.50 | $368.00 | $248.33 |

## What changes for the player?

A to B   Demolishing the coal plant returns $375. Solar costs $1,000, so the switch costs $625 net. Once health reaches its new target, lower upkeep and better factory productivity raise profit by $69.50 per tick.

B to C   Demolishing the chemical factory returns $750. The green factory costs $1,200, a net investment of $450. Waste falls by 13 units per tick and health rises 25 points, but profit drops $119.67 per tick.

> Check city B. Taxes $60 + store $51 + factory $250 + recycling $40 − upkeep $33 = $368 per tick.

This example uses the new waste and happiness rules. Earlier examples assumed fixed happiness values. Keep calculation precision, round scores before applying thresholds and display money to two decimal places.

10    /    CITIZEN AI

# Residents tell the city’s story

Keep the population used for simulation separate from the number of people drawn on screen. Spawn no NPCs when population is zero. Within the rendering budget, let representative residents emerge from homes and enter buildings at their destinations.

## Inputs to NPC decisions

| Source | Required data |
| --- | --- |
| City state | Health, happiness, pollution, waste, power, safety and open buildings. |
| Representative NPC | ID, home, location, activity, destination, route, wait timer and last speech time. |
| Optional fields | Name, occupation, fatigue and travel mode. Defer personal wallets and migration until after the jam. |

## Decision rules for the finite state machine

When leaving home, completing an activity or losing a route, choose the first eligible activity with an available destination. Enable only activities implemented in the build under test.

| Order | Condition and activity | Fallback |
| --- | --- | --- |
| 1 | Health below 40 and care is due. Visit a hospital. | Rest at home and show a help icon. |
| 2 | Tired or due for rest. Return home. | Choose an existing home or return the character to the pool. |
| 3 | Work time. Visit an open factory or store. | Skip to the next activity. |
| 4 | Happiness below 75 and a park is available. Visit it. | Walk along a road near home. |
| 5 | Shopping time. Visit a grocery store or mall. | Occasionally request a store. |
| 6 | Free time. Take a short walk or rest at home. | Wait before checking again. |

Select a destination, follow the road, reach the door and hide the character during the activity. On exit, choose a new destination. If a road or building disappears during travel, cancel the target and recalculate the route once.

> NPC activity illustrates city conditions. A store visit adds no extra revenue, a hospital visit grants no duplicate health bonus and a failed commute never removes tax revenue.

11    /    ROUTINES & MOVEMENT

# Daily routines and travel

In the prototype, alternate between work, shopping and home. A later version could fit one day into 120 real seconds, or 12 economy ticks. Stagger departures slightly so residents leave at different times.

| City time | Main activity | Visible behavior |
| --- | --- | --- |
| 06:00–08:00 | Start the day | Residents leave home for work. |
| 08:00–12:00 | Work | Enter stores and factories. |
| 12:00–13:00 | Lunch | Stop at shops. |
| 13:00–17:00 | Back to work | Fewer people on the streets. |
| 17:00–20:00 | Leisure | Visit parks, shop and walk. |
| 20:00–22:00 | Return home | Residents gradually enter homes. |
| 22:00–06:00 | Rest | Streets quiet down. The economy keeps running. |

## Route selection

Use four-way roads and breadth-first search (BFS) between entrances when travel begins or the map changes. Pedestrians walk along the roadside. Walk 1–3 tiles, ride a motorcycle for 4–7 tiles and drive a car for 8 or more. Fall back to walking if vehicles are unavailable.

## Proposed rendering limits for performance tests

| Population | Pedestrians | Cars | Motorcycles |
| --- | --- | --- | --- |
| 10 | 3 | 1 | 1 |
| 50 | 10 | 3 | 2 |
| 100 | 20 | 5 | 4 |
| 250 | 30 | 8 | 6 |
| 500+ | 50 | 12 | 8 |

Use these figures as test points. Interpolate between population levels and adjust for device performance. Reuse people and vehicles after trips. Hide pedestrians while they ride to avoid drawing them twice.

> Future art direction. Mix five new and older car designs, varied motorcycle riders and diverse child and adult characters. Assign work and driving activities to adults.

## Additional jobs after the jam

Proposed jobs per building. Grocery store 2, mall 8, hospital 5, police 3, fire 3, coal 5, oil 5, wind 1, solar 2 and hydro 5. If migration is tested, track housing capacity separately from actual occupancy and tax only current residents.

12    /    INTERFACE & ACCESSIBILITY

# An interface for all ages

Aim for a first-time player to place a home within 30 seconds. Use large controls, short Thai labels and icons paired with text. Reveal details when players tap an item.

## Screen layout

| Area | Information and interaction |
| --- | --- |
| Top bar | Cash, profit per tick, population, power used / generated, health, happiness, pollution and waste. On narrow screens, group city indicators under one button with alerts. |
| City view | 3D city, placement preview and resident speech bubbles. Tap buildings or NPCs for details. |
| Bottom bar | Choose a category, browse items and prices, or select demolition. Keep Cancel visible during placement. |
| Details panel | Show one panel at a time. Explain effects and invalid placements. Restore the previous camera view on close. |
| Controls | Pause or resume, zoom, toggle sound, reduce motion and view objectives. |

## Example feedback

In city B on page 09, tapping cash shows $401 income, $33 upkeep and +$368 profit every 10 seconds. Tapping power shows “Using 44 of 60 units. 16 available.” Explain the situation and the next action.

| Event | NPC comment | Details on tap |
| --- | --- | --- |
| Power shortage | “Our shop needs more power!” | Show the shortfall and a power menu button. |
| High waste | “Trash is piling up!” | Show incoming, processed and remaining waste. |
| High pollution | “The air feels bad today.” | Identify the biggest pollution source. |
| Recovery | “We can go for walks again!” | Show the change in health since the last tick. |

Show at most three speech bubbles at once and delay repeated lines. Tapping a resident reveals their name, home, activity, health and happiness. Label citywide scores clearly.

## Mouse, touch and accessibility

Click or tap to select, drag to pan and use the wheel or + and − controls to zoom. Preview on the first tap and confirm to build. Dragging must never place a building. Offer both Escape and an on-screen cancel button.

Aim for targets of at least 44 × 44 CSS pixels. Pair color with symbols and words. Avoid flashing, harsh alarms, violence, stereotypes and mechanics that pressure players to return.

13    /    ART DIRECTION & AUDIO

# A changing toy town

Use the opening city reference to guide camera angle and mood. Favor rounded forms, soft edges and sparse details. Distinguish buildings through silhouettes and roofs. Use warm light, soft shadows and an orthographic isometric camera.

*Developer’s City Hall concept for shape and color reference. It is not yet a 21st building type. (See Word or PDF for image.)*

| Element | Visual and motion direction |
| --- | --- |
| Homes and stores | Distinguish home sizes with floors, roofs and planters. Give the grocery store an awning and the mall broad windows. |
| Industry and waste | Stacks and tanks identify industry. Scale smoke with waste burned. Mark recycling centers with arrows and sorting bins. |
| Energy and parks | Separate blades from towers. Use blue solar panels, bright trees and flowering shrubs to identify leisure areas. |
| City conditions | Desaturate terrain and increase haze as pollution rises. Restore color gradually. Show waste piles based on backlog independently of haze. |

## Color, sound and feedback

Combine grass green, sky blue, warm yellow, peach and cream with dark text. Give placement a short bounce and soft sound, show floating income figures and play a brief celebration once per milestone.

Keep all messages, icons and figures visible when sound or motion is reduced. Disable bounces and decorative particles in reduced-motion mode. Reference images guide the art direction only.

14    /    TECHNICAL DESIGN

# Three.js and 3D asset standards

Proposed stack: Three.js, JavaScript, Vite, WebGL and HTML/CSS for the UI. Run entirely in the browser. Load .glb models through GLTFLoader and retain .blend sources for editing. No game server, accounts, database or external AI service is required.

## Model handoff requirements

| Item | Prototype standard |
| --- | --- |
| Scale and axes | 1 unit = 1 meter. Export with +Y up and +Z forward. Place the pivot at bottom center and verify the footprint against a tile. |
| Export | Apply rotation and scale. Remove cameras and lights. Keep buildings separate from grass, sidewalks and roads for seamless connections. |
| Materials | Use solid colors and shared materials. Aim for textures of 512 × 512 or smaller. Use instancing for identical geometry and materials. |
| Moving parts | Pivot blades at the hub. Separate rotating wheels. Share skeletons between similarly proportioned characters. |
| Sample path | public/assets/models/residential/house_small.glb. Use lowercase names and category folders, including vehicles and characters. |

## Provisional triangle budgets per model

| Type | Triangles | Type | Triangles |
| --- | --- | --- | --- |
| House | 500–2,000 | Store | 1,000–3,000 |
| Factory / power plant | 1,500–4,000 | Tree | 100–400 |
| Car / motorcycle | 300–1,000 | NPC | 300–1,000 |
| Road per tile | 2–100 | Other buildings | Measure in scene |

## Code responsibilities

Use a shared building ID across all systems. Store prices, service values, effects and thresholds in config. Let world own the grid and roads, systems calculate economy, waste and health, and npc handle decisions. Both render and ui read the same state.

> Separate simulation time from frame rate. Load models once and reuse them. Use simple shapes for missing assets and report their status. Check object counts and frame rates on target hardware before adding detail.

15    /    PRODUCTION & AI RULES

# Eight-hour plan and AI guidelines

This one-day plan assumes some models are ready. Test the full journey from building a home to reducing pollution before polishing every asset. Temporary models are acceptable while retaining data for all 20 types.

| Elapsed time | Main task | Verification |
| --- | --- | --- |
| 0:00–1:30 | Project, scene, grid and camera | Open in a browser, pan, zoom and pick a tile. |
| 1:30–3:00 | Building data, menu, build and demolish | Check prices, overlap prevention and single refunds. |
| 3:00–4:30 | Economy, power and waste | Verify periodic income, waste and power balances. |
| 4:30–5:30 | Health, happiness and NPCs | Observe changes in routines and city recovery. |
| 5:30–7:00 | Models, UI and accessibility | Complete the core flow by mouse and touch. |
| 7:00–8:00 | Testing, fixes and packaging | Run page 16 checks and launch the built game. |

## Proposed priorities

P0   A playable city with menus and data for all 20 types, conventional and clean energy, both industrial approaches, both waste treatments, money and city indicators. Show simple trips between homes, shops and workplaces, NPC comments, mouse controls and touch support.

P1   Remaining unique models, customer and worker ratios, building toggles, emergency aid, stricter road checks, local service coverage, daily routines, vehicles, park and hospital visits, sound and milestone celebrations.

P2   Local saves, music, decorations, personal wallets, migration and jobs in stores and services. Agree on scope again before implementation.

## Instructions for AI development agents

Read this GDD before starting. Follow the owner’s latest approved decisions. Complete and test P0 before P1. Centralize tuning values. Seek approval before adding or removing major systems. Preserve genre, art direction and stack. Report changes, test methods, actual results and untested areas.

> If time runs short, protect homes, stores, factories, coal, clean power and both waste options. Simplify art first, list unfinished work and obtain approval before changing deliverables.

Outside jam scope: multiplayer, combat, disasters, traffic simulation, full individual life simulation, water and education networks, supply chains, complex taxation, loans, research, rankings, gambling and real-money transactions.

16    /    QA & HANDOFF

# Acceptance tests and open decisions

Run these checks after implementing the prototype. The results below are expectations. Record observed results alongside the browser, device and game build.

| Test | Procedure and expected result |
| --- | --- |
| 01   New game | Start with $5,000 and no buildings or people. After one tick, cash is unchanged and power shows a valid value. |
| 02   Build and remove | Build a $200 small house and demolish it before settlement. Expect $4,950. Repeated taps give no extra refund. Dragging never builds. |
| 03   Power shortage | Set demand to 40 and output to 20. Expect a 0.5 power ratio and half business revenue before other modifiers. Tax stays unchanged. |
| 04   Waste | Run all three page 07 cases. Incoming waste + previous backlog = burned + recycled + remaining. Zero waste yields no power or sales from waste. |
| 05   Recovery | Switch from A to B on page 09. Health rises from 55 to 75 in four ticks at the proposed 5 points per tick. |
| 06   Accounts | At steady state, verify net profit of $298.50, $368.00 and $248.33 per tick for A, B and C respectively. |
| 07   NPCs | Halving visible residents preserves revenue. Remove a road mid-trip. Residents must reroute or wait. |
| 08   Accessibility | Test mouse and touch on narrow and wide screens. With sound off and reduced motion, indicators remain visible and selection, placement and demolition work. |
| 09   Continue | Pause freezes cash and waste. Resume normally. Enabled milestones celebrate once without blocking construction. |

## Document status and decisions

Keep the friendly, all-ages 3D city builder, Save the World theme and one-day limit. This edition combines Guidebook 3.0, Economy 1.0 and the latest NPC and waste ideas. The waste category replaces the former recycling factory entry.

Before release, confirm the game title, map and tile dimensions, dam rules, City Hall’s role, milestones, waste and happiness formulas, balance values, target devices and priorities if time runs short.

> Ready to ship when the full loop works in a browser, players can understand and reverse urban decline, no blocking bugs remain and the team has documented known limitations.
