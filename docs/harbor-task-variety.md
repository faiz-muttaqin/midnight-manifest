# Harbor task variety

**Owner direction, 2026-12-09.** Develop the existing multiplayer social-deduction game into a lively harbor with varied work distributed around the map. The player should encounter different tasks, recognizable places and decisions when playing with friends. Port research is the source of activities and atmosphere. First Catch is a working name for the first setting and an optional future introduction. The current game remains the center of development.

## What exists today

Port shift lets players pick up cargo, perform quick or full checks at one Weighhouse, follow orders to either pier, and load. Depending on room options, players can prepare piers, repair jams, respond to tides, exchange claims and meet. The dominant repeated work is still the same carry-check-load chain. The two maps rearrange stations, but do not yet offer a broad set of distinct harbor activities. The playable art is an early procedural implementation of the [First Catch visual target](first-catch/README.md). It needs more recognizable buildings, work surfaces and activity feedback.

## Work to make playable

These tasks are original game interactions inspired by port work. They are design proposals, with a fictional setting and no claim to simulate professional procedures. A player can help with more than one job. Different work should be available concurrently, and the team should be able to switch when a station is busy.

| Place | Player action | Interaction and choice | Team connection |
| --- | --- | --- | --- |
| Receiving jetty | Receive a boat's cargo | Unload an available item and place it in the matching receiving area. Choose the next item from visible orders. | Creates work for sorting and dispatch. An arrival also gives players a reason to visit a different part of the map. |
| Sorting stalls | Sort incoming goods | Match an item to a clearly labelled destination tray using a tap or drag, with keyboard selection. A mismatch can be corrected. | Other players can collect items already sorted while receiving continues. |
| Inspection desk | Check a cargo mark | Compare a large seal shape with the manifest and select a match or flag a discrepancy. Use the existing full-check outcome and private evidence rules. | A check can reveal information useful in a meeting. Handle who can see the result on the server. |
| Weighhouse | Balance a load | Adjust a small set of weights until the indicator falls in a generous target band, or use an accessible step-control alternative. | Independent station work with visible occupancy. Keep the existing timed quick check as an alternative for comparison. |
| Dispatch office | Match a destination | Compare the shipping mark to the board and assign the correct pier. Display the destination through text and shape. | A dispatcher can prepare orders while teammates carry and load. |
| Mooring post | Prepare a berth | Make a short sequence of clear selections to secure the mooring. A completed berth remains usable for a bounded window. | Reuse the existing optional pier-preparation mechanic as the behavioral starting point. A teammate can carry while another prepares. |
| Loading pier | Load a ready order | Choose the correct open destination, load and see the boat's cargo update. Reuse existing server validation and result feedback. | Completion depends on multiple tasks without assigning fixed jobs to players. |
| Maintenance corner | Restore equipment | Recognize a visible fault and complete a short repair interaction. Show location and state only to players authorized to see it. | Recoverable interruption creates a reason to coordinate without removing all productive tasks. |

A round needs enough available work for several players at once. The specific number, duration and work distribution are playtest parameters. Avoid making every piece of cargo pass through every station. Some orders can require a subset of work, and other station activities can run in parallel. The existing Crew and Smuggler roles remain distinct from the jobs anyone can perform. Any sabotage and evidence interaction must use information the server has authorized, with an understandable response for the other players.

## First playable increment

The **sorting stall** is an opt-in experimental slice. It matches a destination label to prepare a pier. Mooring preparation and a distinct inspection interaction remain subsequent work in separate PRs. Sorting adds a different input and station without waiting for a full campaign. Use a clearly marked existing safe area or a separately tested new station. The prototype uses a station panel with two labelled destination trays. The player selects a tray, sees immediate confirmation, and can correct a wrong choice. Its label is a separate task, and does not move one of the physical cargo crates.

Acceptance for the first slice:

- Enter the experimental configuration from the room, complete a sort with touch and keyboard, cancel or walk away, then continue the round.
- The server chooses or validates the order and station range, owns progress, rejects duplicate or stale submissions and exposes only authorized state. Reconnect, rematch and multiple players racing for the same item behave consistently.
- The existing input, cargo and game rules continue to work in the default configuration. Bots can use the same validated action or the experiment has an explicitly tested solo fallback.
- Compare 4 and 8 seats on both existing maps. Record how often each player completes a different kind of task, station wait time, idle time, round result, first-attempt comprehension and whether teammates had useful work in parallel.
- Show large text and shape cues at 740 × 360, desktop and portrait. Test touch, keyboard, reduced motion, cancellation and recoverable mistakes. Human and physical-device findings remain separately recorded.
- Keep runtime assets small, measure V0 render impact, and capture actual gameplay before and after. Implement original visuals and interaction layouts.

## Next playable comparison

The Warehouse and destination pier give each cargo run a clear route. The room can also enable two jobs shared by the crew. One player can unload a boat while another works the cargo route or checks a fishing line. The approach combines a predictable primary objective with work that becomes available as the shift runs.

| Work | First action | While the timer runs | Completion |
| --- | --- | --- | --- |
| Boat landing | Unload with E or the action button | Stay within reach for three seconds | One unload contribution. The next boat becomes available after a rest. |
| Fishing spot | Cast the shared line | Leave and do another task during the eight-second wait | Any player can return and land the catch. |
| Land receiving candidate | Choose an incoming lot at the Warehouse | A teammate can stage or sort a different lot | Test delivery to the appropriate receiving rack as its own experiment. |

Compare how often players split up, help one another, switch tasks and complete a first task unaided. Watch whether shared fishing feels like cooperation or credit stealing. The current optional experiment records side-work contributions separately. Use human sessions to decide whether and how incoming goods should feed the cargo economy.

## Spatial and visual direction

Build a harbor that invites movement between distinct places. Give receiving, sorting, inspection, weighing, dispatch, repair and mooring their own recognizable silhouettes, materials and lighting. Place task points around the dock with multiple routes and clear sightlines. Use names, colors and symbols together. Use a compact task list or map only when it helps a player choose where to go. Each activity can have a distinct panel suited to its action, with consistent controls and readable feedback.

Work in increments. First map each activity to Compact and Canal, including existing obstacles, interaction radius and safe approach points. Then make a separately tested map with enough space and alternative routes for the additional stations. Preserve the existing map as a selectable baseline. Compare screenshots from the actual camera and test at the intended phone size.

## Relationship to levels and skins

Task variety belongs in the current multiplayer game first. The future level progression can reuse these activities to introduce and combine them, with separate scenario goals and saved progress. It does not need a new game engine. Existing seat colors and headwear stay visible, and the controlled player keeps the yellow ring. Optional player-selected skins can come later as a cosmetic feature.

## Research used

- [FAO, Small-scale fish landing and marketing facilities, section 3](https://www.fao.org/4/T0388E/T0388E03.htm) describes planning around receiving, handling, processing, storage and marketing. This is modern operational context, used as inspiration for receiving and sorting.
- [ILO, Safety and health in ports](https://www.ilo.org/resource/safety-and-health-ports) describes the breadth of loading, unloading and related work. It supports treating the harbor as several connected work areas.
- [IMO, Verification of gross mass](https://www.imo.org/en/ourwork/safety/pages/verification-of-the-gross-mass.aspx) describes why cargo mass verification matters. The proposed balance task is a fictional abstraction.
- [Among Us official overview](https://www.innersloth.com/games/among-us/) describes shared task completion, deception, meetings and responding to sabotage.
- [Overcooked developer interview](https://www.gamedeveloper.com/design/game-design-deep-dive-building-truly-cooperative-play-in-i-overcooked-i-) discusses teamwork and interdependent work. It informs how simultaneous harbor tasks can encourage coordination.

The existing [R-SYS task research](research/maritime/reports/R-SYS-task-interactions.md) contains further task candidates, earlier experiments and evidence boundaries.
