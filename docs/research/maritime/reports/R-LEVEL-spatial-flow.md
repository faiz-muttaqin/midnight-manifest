# R-LEVEL — Reviewed spatial flow, level geometry and obstacles

Date: 2026-12-10. Status: **submitted for independent review; partial research, proposed experiments only**. Owner-selected Deep Research R-LEVEL, report message 16699b4c-713e-4865-b4fd-f6ca40172108 (owner conversation; not a public source). This is a corrected synthesis, not a verbatim report, approved level, implementation assignment or evidence of human fun. Review snapshot: main through [#59](https://github.com/faiz-muttaqin/midnight-manifest/pull/59), merge 1aa3c3480fe09725521f52d53e82a34a6668631a; world.ts blob 5baeb0a6d02e981d7d995aec8eed58d58b85261b. Recheck concurrent changes before implementation.

**Orchestrator status update (2026-12-10, after review).** Merged as Partial research, not an approved runtime design. [R-QA-03](R-QA-03.md) source corrections are applied (RL-E01 to RL-E03). The orchestrator checked every centre distance and coordinate in section 3 against `main`. The prerequisite route audit is done: [E1A-0](../../../e1a-route-audit.md) (PR #66) replays the real collider and finds the East/West asymmetry is real after detours (Canal East carry 9.0 s vs West 4.9 s at p50), no straight-in carry leaves under 8 s, E1A-CS evens the two carries (6.0 s each) without lengthening the pickup leg, and E1A-BP changes no route (test it only for touch precision, if at all). The audit also found that every Port shift replacement order was ordered to West Pier; that is a separate fix (G0 1g.3) and must land before E1A-CS is compared. #53 is merged (Partial). Snapshot statements below are kept as written.

## 1. Decision and reconciliation

Accept as hypotheses: route choice, readable landmarks, optional bypasses, recoverable operational constraints, isolated geometry comparisons. Reject as facts: geometry alone creates player queues, hidden actions, fair roles or increased engagement. A single obligatory station is a workflow dependency, not necessarily a graph articulation point. More routes can reduce encounters or be dominated by one shorter route. A static obstacle can force a detour, not automatically create a meaningful choice. Do not lengthen routes just to fill time.

- Current default is **Port shift**, implemented in [#56](https://github.com/faiz-muttaqin/midnight-manifest/pull/56) under DEC-018; Standard selectable and ends at last load, not necessarily six minutes. Port runs to departure, continuous manifest orders, two scale checks concurrently, 1s quick / 3s full check, paused meeting, quota/recall rules. Tide and jam are separate experiments, not preset components. Carry 24s, 8s warning, authorized pause at scale/meeting/tide per current rules. See [product](../../../product.md), [G0 report](../../../g0-pacing-report.md), [tracker](../../../tracker.md). Do not conflate scale capacity with physical movement bottleneck.
- R-INT [integrated plan](../integrated-plan.md) owns the queue. Its historical step 1h "Assigned" line is superseded by merged runtime #56. DEC-019 [#57](https://github.com/faiz-muttaqin/midnight-manifest/pull/57) allows privacy-minimal production telemetry only after approved, tested A3 instrumentation; DEC-020 [#59](https://github.com/faiz-muttaqin/midnight-manifest/pull/59) sets rolling seven-day raw retention with longer-lived non-seat aggregates. No deployment or telemetry enablement in this packet. A3 human baseline and real-device checks remain outstanding.
- [R-SYS](R-SYS-task-interactions.md) TL-X1a manifest is already implemented; TL-X1b staging, TL-X3 optional cart are proposals, not tested/shipped cart experiments. [R-OPS-01](R-OPS-01.md) P4 narrow lanes, P7 staging overflow, P6 access window, P3 shared scale and P1 lots are candidate translations, not evidence of this game's human outcomes. R-BENCH waves-first superseded: scheduled gaps raised idle to about 93–95% in simulated policies; not evidence that 90% of routes are unused. No 4% difficulty ladder.
- Historical asset [#53](https://github.com/faiz-muttaqin/midnight-manifest/pull/53) is open at review snapshot; [R-QA-02](R-QA-02.md) merged via #55, recommends eight changes then merge as Partial. [#58](https://github.com/faiz-muttaqin/midnight-manifest/pull/58) already qualifies inputs in R-INT, not the source registry itself. North Java c.1860–1890 is fictional working inspiration, not fixed setting. HIST-001 supports harbour canal/bridge/fish-market context, not specific crates, fish bundles or boats. Dejima transfer and Quanzhou docks/bridges are comparative contexts, not Java evidence. No image/rights approval. Carrying pole, stamp details, measure sets and unsupported record links remain subject to QA corrections. Do not duplicate the historical PR or supersede its review.
- E1B camera and F0 facing are implemented; E1C authorized visibility is not. Geometry/visual occlusion is not secrecy (global positions still transmitted). Keep current camera/input per paired comparison. No new fog, facing-dependent evidence, role tells, or win conditions.

## 2. Evidence ledger and source review

Evidence states follow [research guidelines](../research-guidelines.md); F documented, I inference, H hypothesis, P proposal, U unknown. Confidence is about the claim, not transferability.

| ID | Source / locator / state | Finding and limits |
| --- | --- | --- |
| RL-E01 | Phil Duncan, [Game Design Deep Dive: Building truly cooperative play in Overcooked](https://www.gamedeveloper.com/design/game-design-deep-dive-building-truly-cooperative-play-in-i-overcooked-i-), 2016-08-26, section WHY: Make players work as an actual team; examined during this review | F, high: early layouts with narrow corridors and relays produced cooperation initially but settled into repetitive roles; additional concurrent work and disruptions were developer responses. I, medium: the developer attributes the routine to too few distinct jobs and no disruption; the responses were more actions than players, delays and disruptions. The [Develop post-mortem](https://mcvuk.com/development-news/the-develop-post-mortem-overcooked/) (R-BENCH A3, "TOO MANY COOKS") adds that levels moving around kept players out of a routine, which is the closer support for changing layouts. Do not transfer cooking timers or mandatory relay as proven for this game. See also R-BENCH FA-01–03. Corrected per [R-QA-03](R-QA-03.md). |
| RL-E02 | Pascal Luban, [Multiplayer Level Design In-Depth, Part 3: Technical Constraints and Accessibility](https://www.gamedeveloper.com/design/multiplayer-level-design-in-depth-part-3-technical-constraints-and-accessibility), 2006-11-22, Fine Tuning / Level Design; examined | F, high: designer discusses size-to-player ratio, boredom from sparse encounters ("if the map is too large, the players will get bored"), exploitable map advantages, and advises for competitive play "in most cases, opt for relatively large maps". He also says open maps make it difficult for bottlenecks that "could create destabilizing situations" to occur: a counter-indication for the narrow-lane pattern and for using E1A-BP to create a bottleneck. H, low-to-medium (this review's own hypothesis, not the article's): test route redundancy for logistics; no proof of balance in asymmetric deduction. Corrected per [R-QA-03](R-QA-03.md). |
| RL-E03 | [How Do You Create Your Player Flows?](https://www.reddit.com/r/leveldesign/comments/1rzw9bj/how_do_you_create_your_player_flows/), first top-level reply on landmarks and multiple paths; the thread text was not captured and R-QA-03 could not open it (blocked) | U: the reply's wording is unverified; low as evidence of design efficacy. Anonymous practitioner/community suggestion about semi-open-world design; lead only, not academic evidence or validation. |
| RL-E04 | [world.ts](https://github.com/faiz-muttaqin/midnight-manifest/blob/1aa3c3480fe09725521f52d53e82a34a6668631a/src/shared/world.ts), walkable/step/MarketLayout; [bot-navigation.ts](../../../../src/server/bot-navigation.ts); [market-room.ts](../../../../src/server/market-room.ts), movement step and portQuota; examined relevant code | F, high: 2D rectangular obstacle inflation, independent player steps, reverse distance field. No player-player collision in shared step. Actual bot decisions/route usage not measured. |
| RL-E05 | R-QA-02, sections 1 and 6; #53 and #58; examined internal documents, external archives not reopened in this review | F about internal review state; historical claims inherited with caveats. Do not convert catalogue records into unobserved geometry, local practice or production rights. |
| RL-E06 | G0 pacing report, #50–52, #56; examined internal evidence | F as reported simulator results; not human balance, route heatmaps or live-device proof. #51 scale p90 3.1s after two concurrent checks; win shares recalibrated to bots. |

No additional academic studies or firsthand game footage verified here; original report's broad claim that all assertions were supported is rejected. No attached diagrams were actually supplied by Deep Research. The sketches below are new review proposals, not reconstructions or validated navigation meshes. Preserve this distinction.

## 3. Corrected geometry audit

Coordinates are **game units**, not meters. Speed 3.7 units/s; radius .24; interaction range 1.55. Bounds Compact 18.8 × 11.2, Canal 28 × 16.5. Canal has a central rectangular water collider and stall rectangles; no single prescribed walking corridor. The visual water is not itself a new bridge mechanic. Shared step resolves X then Z against static colliders, not other players. Thus two actors may occupy the same position; a narrow lane does not mechanically enforce one-at-a-time passage. Reverse flow fields use walkable/step; a navmesh or avoidance behavior is not established. Scale queue is an interaction resource, not body traffic. Stalls do not hide authorized positions from clients.

Analytical center-to-center straight distances = hypot(dx,dz); times = distance / 3.7. Rounded to 2 decimals, no obstacle detours, interaction radius, slot position, input/reaction/check time, returns or queue. These are reference center distances, **not actual route times or lower bounds on interaction-to-interaction times**.

| Layout | Warehouse to scale | Scale to West | Scale to East | East/West scale-leg ratio |
| --- | --- | --- | --- | --- |
| Compact | 7.31u / 1.98s | 5.19u / 1.40s | 13.94u / 3.77s | 2.69 |
| Canal | 12.98u / 3.51s | 6.93u / 1.87s | 22.10u / 5.97s | 3.19 |

I: West scale location gives a strong geometric asymmetry, especially Canal. Actual manifest assignments, cargo slots, collider detours, carry pause and return legs may amplify or offset it. H: moving the station may reduce destination-dependent carry loss, but may worsen pickup leg and encounter patterns. U: route dominance, alternative length ratios, graph betweenness, encounter density and actual carry slack remain unmeasured. Required before implementation: use current walkable/step and all legal approach points; measure paths from all eight cargo slots and spawns to both piers via scale, returns, both directions, and route alternatives. Use grid resolution sensitivity, state whether grid approximation or actual replay. Record p50/p90 and unreachable endpoints. Track remaining carry time at scale departure and arrival; compare expiry by ordered destination. Do not infer a route from a schematic alone.

## 4. Pattern library (all proposals; counterplay must exist)

| Pattern | Meaningful choice and recovery | Dependency / falsifier |
| --- | --- | --- |
| Alternative circulation / loops | Choose route by destination or an actual tradeoff; visible bypass, turn back freely | E1A static first; if one route dominates conditional on same origin/destination and situation, or choices are cosmetic, reject. More routes not automatically more decisions. |
| Station placement / plaza | Choose approach and next order; accessible exits in both directions | E1A geometry only; compare downstream asymmetry, return trips, encounters and carry losses. Symmetry not role fairness. |
| Static stall cluster / narrow lane | Navigate readable detour; test touch precision and turnaround | E1A separate factor; no physical queue promise; reject if input errors or walking time rise without meaningful choices. No new body collisions. |
| Staging / overflow | Choose slot, priority, recoverable restage; alternative productive job | TL-X1b, P7 after direct orders validation; requires state, capacity, validated actions and bot support. Not just map decoration. Wrong destination rejected locally per P1. |
| Shared cart / equipment | Optional batch vs individual carry, release and recovery | TL-X3 conditional on walking dominating; new entity/state/actions/tests, not implemented. Test alone after geometry, no compulsory wait or second cart in same arm. |
| Visibility / witness opportunities | Compare crossing and proximity, later authorized observation with E1C | Current proximity is not proof of witnessing. Real LOS/hidden actors require server filtering, bot parity, client tests. Defer mechanics; no claim geometry alone fixes deduction. |
| Dynamic obstruction / tide | Clear warning, replan or alternate useful work; bounded recovery | Existing tide/jam are independent experiments; no duplication. New topology changes require separate authoritative state and dynamic navigation validation. No unavoidable loss. |

## 5. Graybox proposals, not three approved campaign levels

Keep the existing E1A Twin Loops (~24 × 14) and Three Quays sketches in [meeting/camera](../../../meeting-camera-research.md) as later concepts, not parallel implementation queues. Start with a much narrower Canal variant to identify one causal factor. Coordinates x horizontal, z vertical; negative z at top. Not to scale. All existing bounds, cargo/spawns, stalls, stamps and piers fixed unless explicitly stated.

### A. Canal central scale (E1A-CS, geometry-only candidate)

Move only Weighhouse from (-10.8,-0.4) to (0,3.6). Central canal remains x=0,z=-0.9,w=4.8,d=5.3. All other rectangles unchanged. This is a station-position hypothesis, not a true Twin Loops implementation. New scale center is outside inflated obstacles by coordinate inspection; actual approach and rendering must be verified. Approach from west/east around canal; west/east stalls remain asymmetric. Center scale-to-pier straight distances both hypot(10.2,2.9)=10.60u (2.87s), but pickup-to-scale path may lengthen and the center may interfere with spawn circulation. Keep interaction radius and two service slots unchanged.

~~~text
z=-8.25    [ Warehouse / cargo slots ]       (x=0)
                 /            \
          west stall      east stall
             |   [ CANAL ]   |
old scale W  |   [ WATER ]   |   existing stalls
(-10.8,-.4)  |               |
                 \        /
                  Scale NEW (0,3.6)
              /       |      \
      West Pier      spawn    East Pier
      (-10.2,6.5)    band     (10.2,6.5)
z=+8.25
x=-14                              x=+14
~~~

Test current Canal vs Canal-CS, not Compact vs Canal-CS as the causal arm. Compact remains descriptive control. If moving scale affects only transit symmetry, it is not evidence of richer route choice. No change to quota during comparison: explicit inherit Canal quota for variant at same seat count; current portQuota indexes LayoutId, so a new ID needs explicit mapping, not accidental fallback. Measure throughput separately from quota/win rates; later recalibration is its own experiment.

### B. Canal-CS widened east bypass (E1A-BP, conditional independent geometry factor)

Only after A is understood, hold station positions fixed; test reducing east stall width at (6.6,-1.85) from 3.2 to 2.0 game units (depth 3.5 unchanged). Gap to canal rectangle changes from 2.6u raw to 3.2u raw, usable center clearance after radius inflation 2.12u to 2.72u, assuming overlapping z extents. This is a clearance change, not a player capacity. Keep both bypasses and return paths. A sketch:
~~~text
     cargo
    /     \
   | water |<-- 2.72u center gap -->[ narrower east stall ]
    \     /
      scale
     /     \
  West     East
~~~
H: fewer touch corrections or different route usage, no guarantee of a tradeoff. Reject if choice or control is unchanged or movement gets monotonous. Do not combine with cart, physical blocking or new events.

### C. Teach/practice/combine curriculum sketch (CH01, not runtime)

Keep proposed A/B independent of campaign approval. Reuse the validated layout later. For early curriculum, select one learned verb/factor at a time:

| Candidate slot (not a level-matrix edit) | Teach / practice objective | Fixed factors and gate |
| --- | --- | --- |
| 01-01 First Catch | Teach collect/inspect/dispatch and orient using warehouse, scale, pier landmarks | Use existing world interactions, simple objective; solo practice currently only collect+inspect (#56); full tutorial is separate work. |
| 01-02 Morning Market | Practice manifest destination and alternate route selection, using a validated branch layout | Keep workload and timing fixed against prior arm; check destination comprehension and recovery. |
| 01-03 Mixed Catch | Combine learned routing with one tested recoverable staging choice (if TL-X1b approved); otherwise practice varied destinations without new state | No mandatory cart; staging introduces a separate rules experiment and bot/solo work. Human evidence before promotion. |

These are candidate rows aligned with [level matrix](../level-matrix.csv); not final CH01 scope. Three coordinate-complete production grayboxes have not been delivered; a full R-LEVEL packet remains partial. Do not populate remaining 80–120 slots.

## 6. Technical and measurement contract

Before any runtime PR: refresh main and existing E1A work; confirm all legal station approach disks have reachable points, all spawn/cargo slots are reachable and walkable, no interaction through unintended walls, no collision/mesh disagreement, no dead ends or unbounded stuck bots. Check both axes and diagonal movement across tick sizes; server/client movement parity, deterministic bot navigation, safe spawn/reconnect/rematch and all supported seat counts (4–8 incl 5/7). Render station relocation in scene and HUD, labels/touch reach, foreground readability. Layout registry, protocol enum/decoder validation, lobby selection, quota mapping, bot place labels, telemetry layout ID and tests may require changes; do not promise world.ts-only implementation or no UI/protocol impact. Follow existing protocol compatibility policy. Explicit baseline selection in tests; no silent default change. Compare same camera/authorized info/controls; 13/17/19 are ground widths in world units, not CSS px. Keep 44 CSS px touch targets. Real Android/iOS and desktop check.

### Paired comparison

- A3 human evidence and instrumentation first / parallel as R-INT allows. Standard and Port each have their own baseline vs geometry arm. Pin flow, cargo profile, seed, manifest schedule, quota, role/seat, scale count, check timings, events off, bot policies, camera and speed. Paired simulations 4/6/8 seats, both human proxies Crew and Smuggler and idle stress; report 5/7 compatibility separately. No inference of human fun/balance from bot screening.
- Human sessions with 4–8 friends, both roles, counterbalanced layout order and matched conditions; separate all-human vs assisted, experience/device, report denominators and uncertainty. No claim of full factorial human sample if recruitment limited. Use interviews and actual behavior, not just duration.
- Metrics: per origin/destination/loaded state route-choice share and route entropy (define gates in advance); route length/time and detour ratio, return legs, blocked input/correction time; carry slack at check/exit/dispatch, expiry rates by route, role and device; scale queue p50/p90 (resource wait vs traffic, separate); proximity encounters with distance and duration preregistered (not witness accuracy before authorized visibility); throughput, decisions/min and action share by type/seat (avoid counting button spam), idle/no useful work, recovery, T1–T5/T8/T10/T11/T13/T14/T15 in [R-LEARN](R-LEARN.md). Record DEC-018 five criteria, comprehension and short autonomy/enjoyment questions. No universal target. 90% route share is exploratory diagnostic, not automatic failure when destinations dictate route.
- Falsifiers: more walking or control errors without added decisions, worsening carry fairness or role opportunities, station bottleneck merely shifts, no usable alternative, reduced comprehension or enjoyment. For A, primary hypothesis is reduced destination asymmetry without degrading pickup/return/carry fairness; for B, lower control errors or useful route choice. Reject/revise if negative. Keep Standard baseline and reversible variant.
- DEC-019/020: use minimal derived counts and per-round pseudonyms, no raw names/chat or unnecessary per-tick paths in production; calculate route crossings/dwell locally in server instrumentation or opt-in controlled sessions. Aggregate by route/role/device only where sample protects privacy. No live telemetry toggle, new retention policy or stress run in this PR.

## 7. Recommended handoff

1. Review this partial packet independently (R-QA; source locations, route arithmetic, geometry and contradictions). Orchestrator owns integration and tracker; no assignment or promotion implied.
2. Complete A3 instrumentation and capture Port/Standard human baseline. Coordinate with 1f and avoid concurrent changes to controls/rules. Offline route/reachability audit current layouts first.
3. If justified, one reversible E1A-CS geometry PR with explicit variant ID and all necessary compatibility/tests. Do not silently recalibrate quota, change camera, introduce collision, cart, staging or hidden information. Then independently test B or Twin Loops only if data supports.
4. Art direction, additional Smuggler active win conditions, and full campaign progression are deferred to owner-selected packets and gates.

Not done: no local build/test, pathfinding simulation, new human sessions, device benchmark, live inspection, independently reopened historical archive sources, complete scale-accurate 3-level spec, or runtime changes. This packet is a research review plus proposed geometry experiments, not an accepted design or complete R-LEVEL deliverable.
