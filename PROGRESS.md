# Little Big Earth - Vehicle routing on Gus-Update

Local working changes in C:/LarpYaso. Package B is still uncommitted here.
Its source commit ec85838 remains on codex/gus-package-b. Do not apply it again over these files.

## Changes
- VehicleRoute.js searches by road block and heading. Opposite curbs require a loop or turnaround. NpcSystem moves through curb connectors, StreetTraffic measures diagonal travel and ServiceFleet keeps the same position between legs.
- src/core/ServiceFleet.js schedules patrols, fire inspections, separate recycling and incinerator rounds, deliveries and visitors. Ambulances replace eligible home departures.
- src/config/constants.js defines limits, speeds, pauses and schedules.
- NpcSystem shares lane queues, signals and crossing rules with the fleet. A tolerance fixes a vehicle stalling just short of a waypoint.
- FleetRenderer and NpcRenderer draw reusable procedural vehicles. Click for Thai details in the inspector.
- GDD page 11 covers dispatch and visitor trips. No changes to accounts, saves or service benefits.
- Package B includes crosswalk routing and curb signs. NPC social activities were removed. Mobile work remains deferred.

## Verify
- serviceFleet.test.js checks opposite doors, continuous movement every 50 ms, boarding and returning to base. Test a shop opposite a home, then watch a truck leave the stop and drive back.
- Run node --test src/tests/*.test.js and npm run build. serviceFleet.test.js includes a 24-hour comparison against the same city without periodic dispatch.
- In a populated city, add police, fire, hospital, shops, factories and both waste facilities with enough power. Inspect moving and parked vehicles.
- Supply waste above recycling capacity to see both trucks. Check a patient due for care at home with health below 40.
- Test a visitor entering, stopping at a shop or park, and leaving. Verify pause/2x, four-way signals, late pedestrians and demolition during a trip.
- Browser QA pending. The local browser could not reach the test server. Verify signs at night, turns and curb stops on desktop.

## Coordination
Managers to update backlog 1.14 and 2.3 and request Tester review. No push or merge authorized.
Traffic congestion metrics, overlay and delay-based routing remain separate.
