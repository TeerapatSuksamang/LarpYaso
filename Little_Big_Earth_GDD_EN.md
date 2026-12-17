GAME DESIGN DOCUMENT     /     VERSION 4.1

# Little Big Earth

Your City. Your Choices. Our World.

*Developer reference for the city’s atmosphere, palette and camera angle. (See Word or PDF for image.)*

Start with $5,000 and build a small city where people want to live. Coal power lets factories open quickly, but as smoke settles over the city, workers start feeling unwell. Should the next profits fund another factory, a cleaner power source or a neighborhood park?

> 3D browser city builder  •  Single player  •  All ages  •  8 categories  •  20 building types plus two decorative trees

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
| Freedom to build | Begin with wind. Coal opens at 20 residents. Change direction as funds grow. |
| Clear consequences | Preview income, power, waste and pollution before placing a factory. Watch the city respond afterward. |
| Room to recover | Demolition returns money. City conditions and health recover gradually when pollution falls. |
| All ages | Learn by tapping and observing. Pause whenever needed. No pressure to act quickly. |

## Core gameplay loop

Build homes to attract residents, choose a power source, then open a store or factory. Collect income every 10 seconds. Look at the city and listen to residents to decide where to invest next. Players can change the order of construction at any time.

| Session time | Try this | What to notice |
| --- | --- | --- |
| First 30 seconds | Place three small houses and one wind turbine. | Compare power demand and supply. In the growth trial, watch the first residents move into 15 available beds. |
| Minutes 1–2 | Open a grocery store and a factory. | Income rises and waste builds up. Power may run short. |
| Minutes 2–5 | Add an incinerator after five residents. | Waste falls. Watch smoke, health and profit. |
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

Roads connect in four directions. Buildings need at least one cell of shared frontage on a road. Parks accept road contact on any side. The player may rotate a park freely and visitors use an adjoining sidewalk. Decorative trees need no road. Other buildings must face the road. Preserve access when removing roads.

Each 4×4 road block touching water inside its footprint automatically becomes a bridge. Charge the same $10 and keep the usual refund. Add stone piers and double rails along exposed sides, leaving links to other road blocks open. Preserve the water underneath when building, saving or removing a bridge.

On maps with rivers, the proposed rule requires one side of a dam to touch a river. Waive this rule on prototype maps without water and notify the team. Every building in the menu must have a valid placement somewhere on the map.

## Crosswalks and traffic lights

Count the connected road blocks directly north, east, south and west after a road edit succeeds. A bend has two connections and is not a junction. Each approach is one arm of the junction. A crosswalk spans both lanes from sidewalk to sidewalk, just outside the turning area.

| Road layout | Default crosswalks | Vehicle traffic lights |
| --- | --- | --- |
| Straight road | None. The player may add a crossing. | No vehicle lights. Drivers yield on request. |
| Three-way junction | One on each of the three approaches. | Off by default. The player can switch lights on or off. |
| Four-way junction | One on each of the four approaches. | Always on. The player cannot disable or remove them. |
| Bend or dead end | None. | No signal. |

Choose Crosswalk in the Roads menu. Hover or tap to preview white stripes across a straight block or a specific junction approach. Click to place, or tap again to confirm on touchscreens. Select existing stripes to remove just that crossing. An empty approach can be selected again to restore it. Reject duplicates, bends, dead ends, protected entrance and exit blocks and locations without two usable sidewalks. Explain the reason in Thai. Keep the crossing visible by day and night.

Select a junction to highlight its approaches and inspect its lights. Show an on/off control at a three-way junction and a locked control with an explanation at a four-way junction. Removing stripes never removes the signal or the road. For initial balancing, crossing and signal edits are free and award no XP or refund.

## Road edits and saved choices

- When a junction first forms, add crossings on all eligible arms. Keep any existing crossing that already serves the same location. Adjacent junctions sharing one crossing use one marking and one pedestrian queue.
- Remember each removed crossing. Reopening the inspector, editing a nearby road or reloading the city must not recreate it. Add a default crossing only on a newly connected arm. When an arm disappears, discard its setting. Treat a rebuilt arm as new.
- When a three-way junction gains a fourth arm, force the lights on and remember the previous three-way preference. If it returns to three arms, restore that preference, defaulting to off. Keep the crossing choices on the surviving arms.
- Below three arms, remove junction controls and automatic stripes that no longer serve a junction. Keep a manually placed crossing only where still valid. Delete obsolete settings when the road is removed.
- Save crossing choices and optional signal settings with the road layout. For older cities, apply the defaults once. Validate the layout before applying changes. A cancelled preview or rejected demolition leaves all controls unchanged.

## Population goal and permanent unlocks

Reach **1,000 residents** to finish the city. This counts people living in active homes. Beds, visitors, rendered characters and XP do not count toward the goal. The first time the city reaches 1,000, finish settlement and pause for a choice.

- **เล่นต่อ** saves and resumes the same city. The 1,000-person limit stays in effect.
- **พอแค่นี้** saves and returns to the main menu with time stopped. The player can resume later or confirm a new city.

Limit effective housing to min(1,000, active beds) before arrivals, immediate occupancy and save restoration. At 999, a two-person arrival fills just one place. Extra homes still use power. Only occupied beds generate taxes and household waste. Save the peak population and completion flag. Dropping below 1,000 and returning or loading a completed city never repeats the ending. A new city resets both.

The Unlock column on pages 04–05 gives the highest resident count the city must have reached. Zero means available immediately. Show the required number on locked cards. Unlocks are permanent within a city. Existing buildings in older saves stay in place. Start tracking peak from restored residents when the previous peak is unavailable.

## Optional city milestones

| Milestone | Example condition |
| --- | --- |
| First home | Place a home and welcome its first resident. |
| Powered city | Demand is above zero and generation meets demand. |
| Healthy community | The city has residents. Health and happiness each reach at least 80%. |
| Sustainable city | At least 100 residents, sufficient power, health and happiness each at least 80%, and pollution at most 20%. |

> Celebrate each milestone briefly the first time it is reached, then let play continue. There are no deadlines, revoked rewards or requirements to use a single fuel type.

04    /    BUILDING CATALOG     /     01–03

# Homes, stores and factories

Pay construction costs once. Income and waste accrue every 10 seconds. Power denotes operating demand. Pollution contributes to the city score while a building operates. These eight building types have no upkeep in the prototype.

## 01   Residential

| Building | Cost | Unlock (people) | Capacity | Full tax | Power | Full waste |
| --- | --- | --- | --- | --- | --- | --- |
| Small House | $200 | 0 | 5 | $2.50 | 2 | 1 |
| Medium House | $650 | 15 | 15 | $7.50 | 5 | 3 |
| Large House | $1,500 | 100 | 30 | $15 | 9 | 6 |

Small houses are affordable. Large houses fit more residents into limited space. Immediate occupancy fills active homes up to 1,000 people. The growth trial on page 06 counts only occupied beds. The table already includes $0.50 per resident in taxes. Count that revenue only once.

## 02   Commercial

| Building | Cost | Unlock (people) | Base sales | Customers | Power | Waste |
| --- | --- | --- | --- | --- | --- | --- |
| Grocery Store | $450 | 0 | $14 | 10 | 4 | 3 |
| Shopping Mall | $1,800 | 150 | $60 | 40 | 12 | 10 |

Stores share the city’s purchasing power. With customer allocation enabled, a single mall in a city of 20 residents earns $30 before happiness and power adjustments because it needs 40 customers.

## 03   Industrial

| Building | Cost | Unlock (people) | Base sales | Workers | Power | Waste | Pollution |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Manufacturing Factory | $850 | 0 | $28 | 10 | 15 | 8 | +15 |
| Chemical Factory | $1,400 | 75 | $48 | 15 | 20 | 15 | +30 |
| Green Factory | $2,000 | 300 | $26 | 10 | 10 | 2 | +3 |

Manufacturing and chemical factories prioritize revenue. The green factory costs more up front but consumes less power and produces less waste and pollution. Actual earnings depend on health, staffing and power.

> The former Recycling Factory is now the Recycling Center in category 08. Remove its old fixed $110 income and 5-point pollution reduction. Use only the volume-based rules on page 07.

05    /    BUILDING CATALOG     /     04–08

# Power, nature and public services

## 04   Energy

| Power source | Cost | Unlock (people) | Output | Upkeep | Pollution |
| --- | --- | --- | --- | --- | --- |
| Coal Power Plant | $700 | 20 | 100 | $40 | +35 |
| Oil Power Plant | $1,100 | 125 | 120 | $50 | +25 |
| Wind Turbine | $550 | 0 | 30 | $3 | 0 |
| Solar Farm | $1,200 | 50 | 60 | $8 | 0 |
| Hydropower Dam | $3,500 | 500 | 150 | $15 | 0 |

Active plants run at full capacity in the prototype. For demand of 60 units or less, solar costs $500 more than coal but saves $32 per tick in upkeep. Upkeep savings alone recover the difference on tick 16.

## 05–07   Nature, public services and infrastructure

| Building | Cost | Unlock (people) | Upkeep | Power | City effect |
| --- | --- | --- | --- | --- | --- |
| 05   Single Tree | $50 | 0 | $0 | 0 | Happiness +1, pollution −1 |
| 05   Tree Grove | $120 | 0 | $0 | 0 | Happiness +2, pollution −2.5 |
| 05   Park | $250 | 0 | $5 | 0 | Happiness +5, pollution −3 |
| 06   Hospital | $1,350 | 60 | $30 | 10 | Health +15, waste +4 |
| 06   Police Station | $750 | 30 | $15 | 5 | Safety +15 |
| 06   Fire Station | $750 | 40 | $15 | 5 | Safety +15 |
| 07   Road | $10 | 0 | $0 | 0 | Connects paths per 4×4 block |

Services apply citywide. Crime and fires are not simulated. Park bonuses last only while the park exists.

## 08   Waste management

| Building | Cost | Unlock (people) | Upkeep | Capacity | Net power | Pollution |
| --- | --- | --- | --- | --- | --- | --- |
| Waste Incinerator | $650 | 5 | $15 | 50 | Up to +20 | Up to +25 |
| Recycling Center | $1,800 | 200 | $25 | 30 | −10 | Up to +2 |

Incinerators generate electricity. Each recycling center sells up to $30 of materials per tick. Both pay full upkeep while active. Output and pollution scale with actual waste processed.

> 20 types = 3 homes + 2 stores + 3 factories + 5 power sources + 1 park + 3 services + 1 road + 2 waste facilities. Unspecified values default to zero.

06    /    ECONOMY & SIMULATION

# The city economy

Start with $5,000, zero residents, power, waste and pollution, 100 health, 80 happiness and 0 safety. Zero safety means there are no safety services yet. Run one tick every 10 seconds of game time. Pausing stops the economy and NPC routines together.

## Building demand and gradual growth

P1 balance proposal for playtesting. Apply occupancy, customer and worker ratios, and the XP changes together. The current baseline fills active homes immediately and awards at least 5 XP per tick or 15% of gross income, whichever is greater. Keep that baseline separate when comparing results. All numbers below are initial tuning values.

### What should I build next?

Show three compact bars beside the construction menu. Label them Homes, Shops and Industry. A high bar means the city could use more capacity. A low bar can mean that existing buildings still have room. Never block construction based on a bar. Show a house, storefront and factory icon with distinct colors and numeric values. On small screens, collapse them into a single demand button.

Use current residents P, active housing capacity H capped at 1,000, available beds V = H - P, total customer slots C and total factory jobs J. Count only active buildings. Clamp each score to 0 through 100 and round for display. Recalculate after a committed layout change or settlement. A preview may show the expected change without modifying the city.

| Bar | Score | What a tap reveals |
| --- | --- | --- |
| Homes | At 1,000 residents show zero housing demand and explain the cap. Otherwise start at 100 when H is zero. Otherwise use 100 times (1 - V / B), where B is the larger of 5 or 20% of P rounded up. | Occupied and available beds, current arrival rate and any reason arrivals have slowed. |
| Shops | 10 points for each resident above C. | Residents without a shopping slot and the size of the next suitable store. |
| Industry | 10 points for each resident above J. | Unfilled job demand and available factory jobs. Flag pollution and power costs before suggesting a factory. |

Below 30, show low demand. From 30 through 69, show moderate demand. At 70 or above, highlight the relevant category. For example, 15 residents in 20 beds with one grocery store and no factories give Homes 0, Shops 50 and Industry 100. A manufacturing factory supplies 10 jobs and brings Industry to 50. Both jobs and shopping use the same population pool as the economy. One worker can also be a customer.

Show infrastructure needs separately in the expanded panel. Prioritize an actual power shortfall, growing waste backlog and poor health over expansion. Show missing power units, the change in backlog per tick and the current health score. Suggest a park when happiness is below 75, a hospital when health is below 70, and police or fire coverage when a populated city has no safety services. Show the required peak population for unavailable options. If power is insufficient, recommend restoring supply before adding more homes even when the housing bar is full.

### Moving into a home

Construction creates empty beds. At the start of each tick, before the economic snapshot, apply one arrival rate to the entire city. Fill the oldest available active home first. Stop at capacity. Never bank unused arrivals. Use the previous completed health and happiness scores and the current power forecast. Check these rules in order.

| Condition | Citywide arrival rate |
| --- | --- |
| No available beds or no power supply | No arrivals. Show the reason and a link to the relevant building category. |
| Partial power, health below 60 or happiness below 60 | One resident every three ticks. |
| At least 10 residents and either shops or factory jobs cover fewer than half of residents | One resident every two ticks. |
| At least 30 residents, full power, health and happiness at least 80 and both C and J at least P | Two residents per tick, limited by vacancies. |
| All other cases | One resident per tick. |

The normal rate is one person per tick. Accumulate fractional arrivals only while eligible. Admit whole residents and keep the fraction. Clear the fraction at full occupancy or when arrivals stop. Adding more homes never multiplies the rate. At the normal rate a small house fills in 50 seconds, a medium house in 150 seconds and a large house in 300 seconds at 1x, provided the city maintains that rate.

Use the updated population for taxes, business ratios, demand and visible resident limits. Each resident pays $0.50 per tick starting on arrival. Scale residential waste by occupied beds divided by capacity, retaining fractions. Keep the listed residential power demand for every active home so players can plan supply. The number of characters visible on screen never changes these figures.

Preserve occupants during moves and rotations. On demolition, rehouse displaced residents in available active beds immediately. Only those without a bed leave. Poor conditions slow arrivals without evicting existing residents. Save occupants and fractional progress. When upgrading a city that previously counted every active bed as occupied, keep those homes full up to 1,000 residents. Never award retroactive XP.

### Level pacing

Building availability follows peak population. Levels unlock vehicles and pay min($300, $100 × new level). The first level requires 200 XP. Subsequent thresholds grow by a factor of 1.35.

- With no residents, award zero tick XP. Otherwise award 4 XP plus 1 per complete $17 of gross operating income, capped at 8 XP total per tick. Exclude grants, refunds and level bonuses.
- Award 10 XP once for the first occupied home and 10 XP once for the first store or factory that earns sales. These two city milestones replace all placement XP in the trial. Save both flags. Rebuilding, planting trees, placing roads and moving buildings cannot repeat the awards.
- Keep tax and cash income unchanged by the XP cap. Pause prevents arrivals and tick XP. At 2x, the same progress takes half the real time.

Opening budget at 1×. Three small homes, wind, a grocery, manufacturing and an incinerator cost $3,100 on existing frontage, leaving $1,900 before settlements and road additions. At 15 people, taxes are $7.50, base sales total $42 and upkeep is $18. With adequate power and both multipliers at 1, net income is $31.50 per tick. A $650 medium home takes 21 such ticks to fund from zero.

For a controlled XP check, start with medium housing already unlocked, no occupants, zero XP and sufficient power. A medium house alone reaches level 2 on tick 48. Add a grocery and manufacturing factory at the outset and the same level takes 32 ticks under the growth rules.

## City clock and daily accounts

Start on Day 1 at 00:00. The clock runs continuously through a repeating 24-hour day. The economy and resident routines share the same clock, including overnight. One city hour lasts 10 seconds at normal speed and matches one economy tick.

| Speed | Real time per tick | Real time per day | Settlements per day |
| --- | --- | --- | --- |
| Paused | Frozen | Frozen | None while paused |
| 1x | 10 seconds | 4 minutes | 24 |
| 2x | 5 seconds | 2 minutes | 24 |

Settle on the hour, starting at 01:00. The 24th settlement at midnight belongs to the day that just ended. Record its results, close the report, then advance the day number and start fresh daily totals with the previous closing cash. Closing a day never collects taxes or pays expenses again. Carry forward population, waste backlog, city conditions and trips in progress.

Keep partial progress when pausing or changing speed. If several boundaries pass in one update, process each in order. Save the day, time within the current tick, completed tick count, open accounts, previous report and lifetime totals together. Resume from that point without offline earnings. For older saves without accounts, start reporting on Day 1 at 00:00 using the restored cash as the opening balance.

## Day and night cycle

Use the city clock to drive the sky, sunlight, shadows and street lighting. Blend lighting continuously between hourly settlements. Day 1 begins at midnight, halfway through the night. The sky stays dark across the date change and begins to brighten at 05:00.

| Phase | City time | Duration at 1x | Duration at 2x | Appearance and activity |
| --- | --- | --- | --- | --- |
| Sunrise | 05:00 to 07:00 | 20 seconds | 10 seconds | Warm orange light spreads across rooftops. Long shadows shorten and streetlights fade as residents begin leaving home. |
| Daytime | 07:00 to 17:00 | 100 seconds | 50 seconds | Clear daylight brings out the colors of buildings and trees. Shadows are shortest at noon. |
| Sunset | 17:00 to 19:00 | 20 seconds | 10 seconds | The sky turns peach and pink. Shadows lengthen as streetlights, windows and vehicle lights gradually brighten. |
| Nighttime | 19:00 to 05:00 | 100 seconds | 50 seconds | A deep blue sky and soft ambient light keep streets visible. Traffic thins as residents return home and settle in for the night. |

Keep roads, building entrances, placement previews, warnings and tile boundaries readable at night. The lighting cycle is visual only. It does not alter power supply, solar output, demand, taxes or upkeep. Residents follow the schedule on page 11, even when a trip crosses a lighting transition.

Pause holds the current light and shadow positions. Speed changes preserve the current city time. On load, restore the lighting for the saved time immediately.

## What the report counts

Use the amounts actually calculated at each settlement. Keep full precision until display. The last tick is one sample, never an estimate for the whole day.

| Report line | Calculation for the selected period |
| --- | --- |
| Tax collected | Sum $0.50 per resident at each tick snapshot. Count residents even when they are indoors or travelling. |
| Commercial, factory and recycling sales | Sum each revenue source separately after its applicable modifiers. |
| Gross income | Tax collected plus all three sales totals. |
| Upkeep | Sum all upkeep charged, including idle facilities. |
| Operating profit | Gross income minus upkeep. |
| Other cash movements | Record construction, land purchases and tree clearing as outflows. Record refunds, grants and level rewards as inflows when they occur, including while paused. |
| Cash adjustment | Show any amount prevented from taking cash below zero. Keep it separate from revenue. |
| Change in cash | Operating profit plus other net cash movements and the cash adjustment. Check against closing cash minus opening cash. |
| Waste | Sum generated, recycled and burned units separately. Show opening and closing backlog once each. |
| City conditions | Show opening and latest population, health, happiness and pollution. Never add these snapshots together. |

For example, 10 residents for 12 ticks followed by 20 for 12 ticks yield $60 + $120 = $180 in daily taxes. With $90 in sales and $60 in upkeep, operating profit is $210. A $250 park reduces cash by $40 overall. An opening balance of $5,000 closes at $4,960.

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
| Tax | Population × $0.50 |
| Store revenue | Total store base sales × customer ratio × happiness multiplier × power ratio |
| Factory revenue | Total factory base sales × worker ratio × health multiplier × power ratio |
| Net profit | Tax + stores + factories + recycling sales − total upkeep |
| Closing cash | Greater of zero and (cash before settlement + net profit) |

Customer ratio = population ÷ total customer demand. Worker ratio = population ÷ total factory jobs. A resident can count as both a customer and a worker. Clamp ratios to 0–1. Use 1 when the denominator is zero.

P0 temporarily sets both ratios to 1, following the original economy design. P1 enables the formulas to prevent businesses earning money without residents. Construction charges and demolition refunds must never be posted again at settlement.

> Emergency grant. Offer $500 when cash falls below $200 and net profit is zero or negative. Apply a three-tick cooldown. Cash cannot fall below zero.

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
| 5   Recycle | Actual volume = reserved amount × power ratio. Sales = actual volume × $30 ÷ 30. Carry untreated waste forward. |
| 6   Close tick | New backlog = available waste − burned − recycled. Processing pollution = burned × 25 ÷ 50 + recycled × 2 ÷ 30. |

This order breaks the circular dependency between power and waste. Never burn reserved waste in the same tick. If the incinerator alone powers recycling, warn players that scarce waste may cause a power shortage.

## Example with 70 units available

| Scenario | Recycled | Burned | Left | Power | Sales |
| --- | --- | --- | --- | --- | --- |
| One of each, full power | 30 | 40 | 0 | 16 | $30 |
| One of each, 50% power | 15 | 40 | 15 | 16 | $15 |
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

These isolated benchmarks assume a previous peak of 300. Each city has two medium houses, a grocery store, a factory, a power source and a recycling center. All have 30 residents, no roads or other services and no previous waste backlog. Compare results after health stabilizes.

| Metric | A   Start with coal | B   Switch power | C   Switch factory too |
| --- | --- | --- | --- |
| Factory | Chemical | Chemical | Green |
| Power source | Coal | Solar | Solar |
| Cost to build from scratch | $5,650 | $6,150 | $6,750 |
| Power used / generated | 44 / 100 | 44 / 60 | 34 / 60 |
| Waste in / remaining | 24 / 0 | 24 / 0 | 11 / 0 |
| Rounded pollution | 67% | 32% | 4% |
| Stable health | 55% | 75% | 100% |
| Happiness | 62% | 70% | 80% |
| Tax | $15.00 | $15.00 | $15.00 |
| Store revenue | $11.90 | $11.90 | $14.00 |
| Factory revenue | $40.80 | $48.00 | $28.60 |
| Recycling sales | $24.00 | $24.00 | $11.00 |
| Upkeep | $65.00 | $33.00 | $33.00 |
| Net profit per tick | $26.70 | $65.90 | $35.60 |

## What changes for the player?

A to B   Coal refunds $525. Solar costs $1,200, so the net cost is $675. Steady profit increases by $39.20 per tick.

B to C   Chemical refunds $1,050. Green costs $2,000, so the net cost is $950. Waste falls by 13 units and health rises by 25 points. Profit falls by $30.30 per tick.

> Check city B. Taxes $15 + store $11.90 + factory $48 + recycling $24 − upkeep $33 = $65.90 per tick.

This example uses the new waste and happiness rules. Earlier examples assumed fixed happiness values. Keep calculation precision, round scores before applying thresholds and display money to two decimal places.

10    /    CITIZEN AI

# Residents tell the city’s story

Keep the population used for simulation separate from the number of people drawn on screen. Spawn no NPCs when population is zero. Within the rendering budget, let representative residents emerge from homes and enter buildings at their destinations.

## Inputs to NPC decisions

| Source | Required data |
| --- | --- |
| City state | Health, happiness, pollution, waste, power, safety and open buildings. |
| Representative NPC | ID, home, location, activity, destination, route, wait timer and last speech time. |
| Optional fields | Name, occupation, fatigue and travel mode. Defer personal wallets and individual migration decisions until after the jam. |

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

## A resident's trip

In P0, give each visible resident a home and a reason to leave. Cycle through work, shopping and rest. For example, a resident leaves a small house, enters a factory, stops at a grocery store after work and returns home. If the city has no store yet, the resident can ask for one on the way home. Once the player builds a store, show the next shopping trip ending at its door.

| State | What the player sees | When to move on |
| --- | --- | --- |
| At home | The resident is indoors. | After a staggered wait, check the activity priorities. |
| Choosing a destination | The resident keeps their current position. | Keep a valid workplace for repeat visits. For errands, vary the choice among nearby reachable destinations. Skip the current building unless staying home to rest. |
| Travelling | The resident leaves through the front door and follows the road to the destination entrance. | On arrival, start the activity. If access changes, follow the recovery rules on page 11. |
| At the destination | The resident stays inside during work or shopping. In P1, keep park visitors visible on paths or benches. | When the activity ends, mark it complete for this time slot and choose again. |
| Waiting | The resident waits at home or on a safe stretch of sidewalk. | Retry after a delay or when the road network changes. Avoid repeating a request while waiting. |

Use separate timers for rest, care and speech. A resident who has just visited a hospital should have time to return to daily life even if city health is still low. Pause freezes movement and timers. At double speed, both advance twice as fast.

## Reading the city through its residents

Use the latest completed economy tick for reactions. A citywide score describes the whole city. Fatigue, activity and travel mode belong to the individual. Give residents different reaction times so a change in one score does not send everyone to the same door.

| City condition | Visible response | What a tap explains |
| --- | --- | --- |
| Health below 40 and care due | In P1, seek a hospital or rest at home with a help icon. | Current city health and whether a hospital is available. |
| Happiness below 75 | In P1, visit a park when free or walk near home. | City happiness and the option to add a park. |
| High pollution or accumulating waste | A resident coughs or briefly covers their nose. | The main pollution source or the amount of waste left after processing. |
| Insufficient power | A shop worker comments on the shortage. | Power demand, supply and the shortfall. |
| Recovery | Residents smile or resume outdoor activities. | The improvement since the previous tick. |

For P1 animation tests, use five happiness bands. At 90 or above, use a cheerful stride. At 75 to 89, use a relaxed walk. At 50 to 74, use a neutral expression. At 25 to 49, show a slumped posture. Below 25, show visible concern. Keep required trips possible in every band.

Follow the three-bubble limit on page 12. Prioritize urgent needs, suppress repeated comments and clear outdated requests when the problem is resolved. Write short player-facing lines in Thai. Tapping a resident shows their name, home, activity, destination and travel mode. Label health and happiness as city scores. If available, show occupation and personal fatigue separately. Later controls may follow the resident, highlight the route or focus on home or work.

## Household variety after the jam

Test a visible mix of 20% children, 65% working-age adults and 15% older residents. These proportions guide character variety only. Children can play in parks. Working adults commute and may carry shopping bags home. Older residents can take shorter walks and rest on benches.

11    /    ROUTINES & MOVEMENT

# Daily routines and travel

In the prototype, alternate between work, shopping and home. Use the city clock on page 06 for all routines. In P1, schedule the activities below by city time, using the same clock as the lighting cycle. Stagger departures slightly so residents leave at different times.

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

## Street movement and recovery

Measure road distance along the route between the two front entrances. For the travel bands above, count one 4 by 4 road block as one tile. If both doors share a block, walk between them. Use only unlocked vehicles. Children always walk.

Keep pedestrians on sidewalks and vehicles on the road. In P1, let vehicles slow at junctions, turn smoothly, leave a gap behind the vehicle ahead and stop briefly at the destination. Show the passenger again at the curb on arrival. Keep paths clear of buildings, trees and water. These visual cues have no effect on income or service capacity.

When a road changes, check only trips that use the affected section. If a destination moves or turns, use its new front entrance. Recalculate once from the nearest valid point on the current route. If the destination is gone or unreachable, choose another eligible activity or wait. If the home is gone, assign an available home or retire the representative. Never leave a character walking through a new building.

## Pedestrian crossings and signal timing

Pedestrians follow the sidewalk to the nearest marked crossing on a viable route when they need to change sides. Wait at the curb, cross directly on the stripes, then continue on the opposite sidewalk. If a crossing disappears, finish any crossing already in progress before admitting vehicles. Reroute waiting pedestrians to another crossing. If none is reachable, wait and choose another activity. Residents on the same side of the street can still reach their destinations.

### Pedestrian signals at every crosswalk

Use internal stop, walk and clearance phases at marked crossings. Keep the stripes and vehicle lights visible. Omit floating pedestrian signs and countdowns.

| Phase | Pedestrian behavior | Vehicle behavior |
| --- | --- | --- |
| Stop | Wait on the sidewalk. The first arrival automatically requests a crossing for the group. | Follow normal priority until the crossing is reserved. |
| Walk | Start crossing during the 3-second walk interval. | Hold all conflicting traffic behind the stripes, including turning vehicles. |
| Clearance | No new starts. Finish crossing at normal walking speed. | Wait until the countdown ends and the last pedestrian clears both lanes. |

At a junction with vehicle lights, serve pending requests in the pedestrian phase below. Keep pedestrian signals red during vehicle green, amber and clearance. A red light for one road alone does not authorize a crossing. Start the walk interval only after all conflicting lanes have stopped and the crossing is clear. A shared crossing needs clearance from both junctions.

On a straight road or at a three-way junction with vehicle lights off, the pedestrian signals still work. A request makes approaching drivers yield at the stripes. Allow vehicles already committed to pass, then start the walk phase when both lanes are clear. Hold only movements that conflict with the crossing. Between groups, let one waiting vehicle through before serving the next request. Do not add vehicle lights to a straight road or override the player's junction choice.

Set the clearance countdown from the remaining distance and walking speed of the last person due to finish, rounding up to whole game seconds. Keep new arrivals waiting for the next group. Cancel an unserved request if the queue empties. In the traffic view, show the pedestrian queue, signal state and remaining clearance time. Label a vehicle queue held by this phase as waiting for pedestrians. Include its delay in the normal congestion thresholds.

### Vehicle signal cycle

At an unsignalized three-way junction, admit conflicting vehicles in order of arrival. Break simultaneous arrivals in a consistent order. Never allow a turn through an occupied crossing.

Use the following initial signal timings in seconds of game time. A signal controls the entire junction. Opposing approaches share a phase. At a three-way junction, the missing arm stays inactive.

| Phase | Duration at 1x | Movement |
| --- | --- | --- |
| North and south | 5 seconds green, 1 second amber | East and west wait. Turning traffic yields to conflicting through traffic. |
| Clearance | At least 1 second | All approaches show red until the junction clears. |
| East and west | 5 seconds green, 1 second amber | North and south wait. Apply the same turning rule. |
| Clearance | At least 1 second | All approaches show red until the junction clears. |
| Pedestrian request | 3 seconds to start crossing, then time to finish | Keep all vehicles stopped. Skip this phase if nobody is waiting at a marked crossing. |

On amber, stop before the line when possible and let committed vehicles clear. On red, hold every lane behind the crossing or stop line. When a signal is added or switched off, let current movements clear before changing priority. Pause freezes all phases, queues and crossing timers. At 2x, each phase takes half the real time.

## Traffic queues and congestion

Cars, motorcycles and service vehicles drive on the left, brake behind slower traffic and queue in lane order. Keep a visible gap. Enter a junction only when the intended exit has room for the entire vehicle and the path is clear. A queue can extend upstream but must leave junctions and crosswalks open. Vehicles already inside clear first.

Use actual trips to create demand. Morning departures and evening returns can concentrate traffic on a shared route. Do not spawn extra vehicles to manufacture a rush hour. Keep the existing vehicle limits. Track waiting time in game seconds for each approach, including the queue extending upstream.

| Traffic view | Initial threshold | Player feedback |
| --- | --- | --- |
| Flowing | Fewer than three queued vehicles and the lead vehicle has waited less than 15 seconds. | Green road highlight with a moving arrow. |
| Busy | At least three queued vehicles or a lead wait of 15 seconds. | Amber highlight with a queue icon. |
| Congested | At least three vehicles remain queued continuously for 20 seconds, or the lead vehicle waits 30 seconds. | Red highlight with a delay warning. |

Show the highest applicable state. Clear a congestion warning after five continuous seconds below both congestion thresholds. Select an approach to see queue length, longest current wait and the immediate cause, such as a red light, pedestrians or a blocked exit. Suggest an alternative connection when queues persist. A normal red phase alone should not trigger a congestion warning.

At a congested approach, allow a waiting driver to reconsider the route once per trip before entering the junction. Compare remaining road distance and observed delays. Take a faster legal route only if the driver can reach it without reversing or passing through the queue. Otherwise keep waiting. Road removal still triggers the separate recovery rule above. Rebuild live queues from new trips after loading. Save the player's road controls only.

Congestion delays visible arrivals. It never reduces tax, sales, waste processing or service bonuses. The daily accounts continue to use the city simulation on page 06. Full transport economics and individual vehicle ownership remain outside scope.

## Service vehicles, deliveries and visitors

Give each vehicle a base, a task and a return route. Dispatch only from an active building with a reachable stop. Use a separate display limit for service vehicles and reuse them at the end of a trip. With zero population, keep the streets empty.

| Vehicle | Trip | Visible action |
| --- | --- | --- |
| Police car | Police station to residential and shopping streets and back | Patrol a short loop, varying the route between trips. |
| Ambulance | Hospital to a home and back | Pause for pickup. Use this trip in place of the patient's independent hospital trip. |
| Fire engine | Fire station to a neighborhood and back | Make an occasional inspection round. No fire event is required. |
| Green recycling truck | Recycling center to selected collection stops and back | Stop at the curb to collect material assigned to recycling. |
| Red incinerator truck | Waste incinerator to selected collection stops and back | Collect material assigned to burning on a separate round. |
| Delivery truck | Factory to a grocery store or mall and back | Pause at the storefront to unload. |

The fleet has seven independent slots, one per type including visitors. Check collection demand every settled tick, patrols and deliveries every two ticks, visitor arrivals every three and fire inspections every four. Rotate eligible bases and stops. Patrols and collection routes visit up to two stops. A resident due for care at home can request an available ambulance. Other patients use the ordinary hospital trip. On selection, show the vehicle type, base, current task and destination in Thai. Live trips are not saved.

Use the actual recycled and burned amounts from page 07 to schedule the two truck types. If a facility type processed nothing, start no new round for it. Choose representative stops because waste is pooled citywide. A stop never subtracts waste, produces power or pays revenue. A delayed or cancelled trip cannot undo processing. Apply the same principle to health, safety and deliveries.

For visitor trips, use the protected entrance and exit road blocks. A visitor may enter, stop at a shop or park and leave through the exit. A delivery truck may leave after unloading. Keep visitors separate from residents, housing occupancy and tax income. Individual migration decisions, supply chains and disasters remain outside the jam.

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

Proposed jobs per building. Grocery store 2, mall 8, hospital 5, police 3, fire 3, coal 5, oil 5, wind 1, solar 2 and hydro 5. Keep these future jobs separate from factory demand in the page 06 trial.

12    /    INTERFACE & ACCESSIBILITY

# An interface for all ages

Aim for a first-time player to place a home within 30 seconds. Use large controls, short Thai labels and icons paired with text. Reveal details when players tap an item.

## Screen layout

| Area | Information and interaction |
| --- | --- |
| Top bar | Level, cash with net profit, population, then day and 24-hour clock beside population. Controls stay on the right. |
| Left column | Stack health, happiness, power used / generated, environment and waste vertically below the top row. Keep breakdowns accessible by hover or tap. |
| City view | 3D city, placement preview and resident speech bubbles. Tap buildings or NPCs for details. |
| Bottom bar | Show Homes, Shops and Industry demand beside the tools. Only the latest tool, category, demand panel or building is selected. Changing categories or opening an unrelated HUD action releases any held item. Rotation, confirmation and zoom preserve placement. Keep Cancel visible during placement. |
| Details panel | Show one panel at a time. Explain effects and invalid placements. Restore the previous camera view on close. |
| Roads | Place or remove crosswalks, inspect junction lights and toggle the traffic view. Show queue length and waiting time on the selected approach. |
| Controls | Pause or resume, zoom, toggle sound, reduce motion and view objectives. |

## Example feedback

In city B on page 09, tapping cash shows $98.90 income, $33 upkeep and +$65.90 profit every 10 seconds. Tapping power shows “Using 44 of 60 units. 16 available.” Explain the situation and the next action.

| Event | NPC comment | Details on tap |
| --- | --- | --- |
| Power shortage | “Our shop needs more power!” | Show the shortfall and a power menu button. |
| High waste | “Trash is piling up!” | Show incoming, processed and remaining waste. |
| High pollution | “The air feels bad today.” | Identify the biggest pollution source. |
| Recovery | “We can go for walks again!” | Show the change in health since the last tick. |

Show at most three speech bubbles at once and delay repeated lines. Tapping a resident reveals their name, home, activity, health and happiness. Label citywide scores clearly.

## Daily report

Tap the clock or open the cash breakdown to view Today, Yesterday or All time. Show the number of completed ticks out of 24 for Today. Keep Yesterday unavailable until the first day closes. Update All time as each transaction occurs, including the current day. Never add the daily report to it again at midnight.

Lead with tax collected, gross income, upkeep, operating profit and change in cash. Expand each line for details. Keep the last tick clearly separate from period totals. At midnight, show a brief, non-blocking summary of the day just completed with a button to open its report. Use Thai labels in the game.

## Mouse, touch and accessibility

> Scope note (17 December 2026). Mobile web support remains planned. Defer further touch controls, small-screen layout work and mobile testing until the owner resumes this work. This applies to the mobile portions of P0 and checks 02 and 08. Keep existing touch behavior. Desktop browser UI polish, mouse controls and accessibility checks remain in scope.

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

P1   Remaining unique models, building demand bars, a gradual occupancy and XP balance trial, customer and worker ratios, building toggles, emergency aid, stricter road checks, local service coverage, daily routines, vehicles, editable crosswalks, junction signals, traffic queues, park and hospital visits, sound and milestone celebrations.

P2   Local saves, music, decorations, personal wallets, individual migration decisions and jobs in stores and services. Agree on scope again before implementation.

## Instructions for AI development agents

Read this GDD before starting. Follow the owner’s latest approved decisions. Complete and test P0 before P1. Centralize tuning values. Seek approval before adding or removing major systems. Preserve genre, art direction and stack. Report changes, test methods, actual results and untested areas.

> If time runs short, protect homes, stores, factories, coal, clean power and both waste options. Simplify art first, list unfinished work and obtain approval before changing deliverables.

Outside jam scope: multiplayer, combat, disasters, transport economics, full individual life simulation, water and education networks, supply chains, complex taxation, loans, research, rankings, gambling and real-money transactions.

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
| 06   Accounts | At steady state, verify net profit of $26.70, $65.90 and $35.60 per tick for A, B and C respectively. |
| 07   NPCs | Halving visible residents preserves revenue. Remove a road mid-trip. Residents must reroute or wait. |
| 08   Accessibility | Test mouse and touch on narrow and wide screens. With sound off and reduced motion, indicators remain visible and selection, placement and demolition work. |
| 09   Continue | Pause freezes cash and waste. Resume normally. Enabled milestones celebrate once without blocking construction. |
| 10   Daily totals | Reproduce the $180 tax example. Check $210 profit and $4,960 closing cash. At midnight, Today starts at zero and Yesterday and All time each show $180 in tax. |
| 11   Clock continuity | Pause halfway through tick 24, save and reload. Resume at 2x. After 2.5 seconds exactly one day closes. Verify that cash and waste carry forward without a duplicate settlement. |
| 12   Day and night | From midnight at 1x, check sunrise at 50 seconds, daylight at 70, sunset at 170 and night at 190. Day 2 starts at 240 seconds without a flash or a second payout. Repeat at 2x in half the time. Check placement visibility at night and reload during sunset. |
| 13   Crosswalks | Place and remove a crossing on a straight road. Form a T-junction, remove one of its three crossings and reload. Two remain. Add the fourth arm and verify that only the new arm gains stripes. |
| 14   Signals | Toggle the lights at a T-junction, then leave them off. Add a fourth arm and verify that lights are locked on even after all stripes are removed. Remove the fourth arm and verify that the previous off setting returns. |
| 15   Pedestrians | Request a crossing during a vehicle green phase. Check that pedestrians wait for clearance and that vehicles wait for the last pedestrian. Remove the crossing and check that waiting residents reroute or wait safely. |
| 16   Congestion | Block an exit with three vehicles queued for 20 game seconds. Check the warning, clear junction and visible gaps. Reopen the exit and verify recovery. Compare identical city snapshots with and without the queue to confirm equal tax and service output. |
| 17   Housing | In the growth trial, with a peak of 15, place five medium houses while paused. Expect 75 beds and zero residents. With full power, the first tick admits one person and collects $0.50 total. Save and reload between arrivals. |
| 18   Demand | At 15 residents, 20 beds, 10 shopping slots and no jobs, verify 0, 50 and 100. Add 10 factory jobs. Only Industry falls to 50. |
| 19   Progression | Check the two level 2 examples on page 06. Leave an empty city running for 24 ticks and confirm zero XP. Rebuild a store and verify no repeated milestone. |
| 20   Pedestrian signals | Test a straight crossing, a three-way junction with lights off and on, and a four-way junction. Check that no pedestrian signs appear. Test a late arrival during clearance and a slow walker. Verify that conflicting traffic waits, the queue shows its cause and vehicles resume after clearance. Remove and restore the stripes without changing vehicle lights. |
| 21   Population | At peak 14, block medium housing even at high level. Unlock at 15. Keep it after departures and reload. |
| 22   Ending | At 999 admit at most one. Verify both choices, save and reload, no second ending, and $500 maximum tax per tick. |

## Document status and decisions

Keep the friendly, all-ages 3D city builder, Save the World theme and a 1,000-resident goal. This edition combines Guidebook 3.0, Economy 1.0 and the latest NPC and waste ideas. The waste category replaces the former recycling factory entry.

Before release, confirm the game title, map and tile dimensions, dam rules, City Hall’s role, waste and happiness formulas, target devices and priorities if time runs short.

> Ready to ship when the full loop works in a browser, players can understand and reverse urban decline, no blocking bugs remain and the team has documented known limitations.
