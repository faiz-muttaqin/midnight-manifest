# Game design draft — maritime trade journey

Status: owner-inspired draft, unvalidated. See [program entry](README.md). The game currently exists as Midnight Manifest; keep repository, URL, logo and shipped title until a separate naming decision. The Manifest is a candidate umbrella name, not a decision. Research name distinctiveness, pronunciation, discoverability, audience fit, trademark and platform/domain conflicts before any rename. Do not confuse a cargo manifest with a specific historical document existing everywhere.

## Product promise and design pillars

Learn to run a port with friends, from fishing and local markets through sail, steam, mechanization, containerization and modern automated logistics. Players should feel the satisfaction of a smooth operation and the comedy/tension of recoverable mistakes, learn why jobs and tools exist, and create stories with teammates. Use a fictional composite world with clearly identified historical inspirations; avoid implying that all societies followed a single progress ladder. Historical notes optional and concise, accessible from results/journal, not an exam.

- Fun first: clear goals, responsive control, agency, feedback, readable 3D assets; mistakes should create decisions, not unavoidable waiting.
- Learning through doing: show a real problem, teach the relevant tool, let players practice and combine, then debrief what was simplified. Do not turn realism into busywork.
- Shared simulation, two rulesets: avoid making two independent games. Reuse cargo, station, movement, interaction, map, equipment, animation, UI and bot primitives. Modes differ in objective/role logic, not duplicate engines.
- Originality: study mechanics/experience not protected code, maps, dialogue, models, audio, logos or UI expression. No extracted competitor assets. Keep original visual identity and role-neutral silhouettes.
- Browser and mobile first: short sessions, readable touch controls, keyboard, accessible signals, existing natural elevated camera and direction cues. Keep WebGL2/Three.js/Colyseus/TypeScript unless measured bottleneck justifies change.
- Responsible representation: trade included exploitation, slavery, colonial coercion, dangerous labor and unequal power; acknowledge in historical context, do not reward exploitation or stereotype communities. Make technology coexistence explicit. No glorification of injury or unsafe work, no actual port security evasion instruction.

## Modes (working labels)

| | Trade Journey | Midnight Shift |
| --- | --- | --- |
| Purpose | Cooperative campaign; practice, mastery, unlocks | Replayable social deduction |
| Players | Solo and small-group candidates; determine supported counts from prototypes; bots optional with no mandatory partner lock | Existing 4–8 seats, one hidden Smuggler |
| Loop | Read order -> receive/offload -> sort/inspect/weigh -> stage -> load/dispatch -> score/debrief -> retry/unlock | Work -> witness/evidence -> optional meeting/claims/vote -> resume -> outcome/rematch |
| Failure | Recoverable errors and missed targets; retry without penalty/grind | Crew vs Smuggler; no elimination; existing timeout rules until validated alternatives |
| Scoring | Correct completed orders and quality first, optional efficiency/coordination mastery | Outcome and contributions, no progression advantage |
| Unlock | Completion opens next level; optional stars/medals for mastery; no grind or required perfect score | Host may select supported map; guests need not unlock campaign content, no pay-to-win |
| Time | Prototype duration and difficulty tested, not automatically six minutes | Existing round contract stays until implementation PR |
| Learning | Optional contextual fact cards tied to actions, dated/region-labelled | Familiarity with normal work makes deviations intelligible |

Offline/solo versus networked campaign, persistence, co-op scaling, guest progression and scoring authority are unresolved. Prototype local or server-backed based on technical tradeoff, without introducing accounts, database or separate service prematurely. LocalStorage can store local noncompetitive progress only; never treat untrusted client progress as authoritative multiplayer achievements. Design schema versioning, safe migration and graceful storage loss before expanding.

## Chapter candidates (not universal chronology)

Each chapter is a **technology/operations theme**, grounded in multiple geographically and temporally specific cases. 8 chapters x 10 levels = 80 planned slots; optional 4 more = 120 ceiling scenario, not promised content. Each chapter can reuse 1–3 layouts, variant jobs and asset pack. Do not create 80 unique maps. Regional parallel pathways or branching journeys may be better than strict linear history; R-HIST and R-LEVEL propose alternatives. At least one case outside SEA per relevant theme before global claims; include Africa, South/West/East Asia, Europe, Americas and Oceania where evidence fits. No invented historical dates.

| ID | Theme | Candidate real problem / mechanic | Candidate places / leads | Asset families |
| --- | --- | --- | --- | --- |
| CH01 | Coastal settlement and fish landing | Unload, classify catch, quality/freshness, order dispatch, bottleneck | Nusantara fish landing, Indo-Pacific FAO cases; Caribbean case comparison | Small boats, baskets, nets, sacks, stalls, scales (verify period), shore paths |
| CH02 | Inter-island / coastal shipping | Mixed cargo, ship capacity, staging, tide/access | Sunda Kelapa, Paotere, Indian Ocean coastal routes; other regions | Sailing craft, moorings, rope, bales, jars, carts, sheds |
| CH03 | Long-distance sail and merchant exchange | Commodity grades, matching destination, weigh/record, demand | Melaka, Kilwa, Quanzhou; Indian Ocean and Mediterranean research | Market stalls, warehouses, spices, ceramics, textiles, period-specific records |
| CH04 | Merchant quays and warehouse networks | Lighterage, berth congestion, storage, transfer between vessels | Singapore River/Boat Quay, historic European and American river quays | Lighters, shophouses/godowns, barrels, pulley, tally sheets |
| CH05 | Steam and industrial docks | Bulk vs break-bulk, coal/fuel, rail handoff, hoist/maintenance | Liverpool, Rotterdam, Valparaiso, US river/rail ports | Steamship, derrick, rail carts, coal, workshops |
| CH06 | Mechanized general cargo | Pallet handling, forklift, trucks, safe routes, equipment sharing | Post-war break-bulk terminals, multiple regional examples | Pallets, forklift, trucks, warehouse racking, PPE appropriate to date |
| CH07 | Containerization and intermodal terminals | Yard allocation, vessel sequence, transfer, paperwork errors, queues | Singapore, Rotterdam, US containerization, global port cases | ISO-type containers, quay cranes, yard equipment, gates |
| CH08 | Digital and automated ports | Scheduling, equipment availability, sensor error, recovery, energy | Tuas, Rotterdam, other automated terminals | AGVs, automated yard cranes, control station, digital UI |
| CH09–12 | Reserved expansion themes | Candidate bulk/grain, cold chain, intermodal, resilience or distinct regions; research before splitting | No fixed places or chronology | Reuse existing families when possible |

Real port process cards must support each gameplay problem. Modern fish sanitation and refrigeration guidance is not evidence of medieval practice. Traditional work survives alongside modern systems. Clothing, material, vessel, gender roles, units and tools need place/time-specific provenance and cultural review. No exact real operational training claims.

## Difficulty and curriculum

4% challenge increase is an **owner-proposed hypothesis**, not a proven universal optimum. A popular challenge-skill/flow heuristic does not mean an objectively measured 4% harder level. A compounded index D(n)=D(1)*1.04^(n-1) gives ~1.42x at 10, ~22.2x at 80 and ~106.4x at 120, not a reasonable uncalibrated global difficulty rule. Measure separate dimensions: workload/order arrivals, time slack, travel/route options, cargo handling complexity, station capacity, dependencies, disruptions, tool cognitive load, coordination and information uncertainty. Player count, novice/expert and bots alter effective difficulty; no hidden adaptation in competitive deduction. R-LEARN compare fixed and transparent assist/adaptive campaign variants (not silent moving goalposts). Choose calibrated parameters, ceiling/floor and recovery.

Tentative pattern in 10 levels: teach -> practice -> volume -> variation/rest -> combine -> problem -> alternative/recovery -> coordination -> synthesis -> mastery. Introduce one important new verb at a time, lower pressure when learning new tech, spaced revisits and optional mastery goals. Difficulty index/target failure rates must be derived from human tests, not assumed linear; use time/error/assistance/comprehension/voluntary retry/abandonment, distinguish learning from frustration. A 4% within-chapter adjustment of a controllable quantity is a testable variant (integer workload rounding documented), not every variable at once. Test 0/2/4% or other justified steps, avoid false precision and small sample overfit.

## First chapter — seed level outline

These are design prompts, not validated historical reconstructions or finished levels. The CSV is the orchestrator's working matrix.

| Level | Name | Focus | New burden / easing |
| --- | --- | --- | --- |
| 01-01 | First Catch | Offload fish baskets | Guided, no strong timer |
| 01-02 | Morning Market | Match catch to orders | One destination, clear cues |
| 01-03 | Mixed Catch | Sort cargo | Two readable classes |
| 01-04 | Harvest Day | Mix produce/fish | Lower time pressure, variant layout |
| 01-05 | Fair Weight | Weigh and verify | Add station, no historical unit claim |
| 01-06 | Freshness Matters | Prioritize vulnerable cargo | Clear quality feedback, recoverable |
| 01-07 | Busy Village | Multiple orders | Alternative low-pressure practice |
| 01-08 | Crowded Wharf | Coordinate shared route/capacity | No forced partner lock |
| 01-09 | Rough Weather | Respond to disruption | Forewarned route/arrival changes |
| 01-10 | Market Festival | Combine skills | Mastery, next chapter unlock |

Start only 3 graybox levels (01-01, 01-03, 01-05 or alternatives chosen after R-LEVEL) to test teach/practice/combine, no expensive asset pack or 80-level implementation. Expand to ten only after evidence. Later chapters inherit verbs rather than reteach everything; introduce steam hoist, forklift, crane, automation via simple readable actions with tradeoffs; do not implement full vehicle/physics simulator for one level.

## Cargo and port ecology

Avoid boxes-only scenery and indistinguishable gameplay. First improve current port with original silhouettes: woven basket, fish tray, grain sack, textile roll, ceramic jar, timber bundle, barrel, crate; identifiable cargo tag/seal independent of shape. Cosmetic-only variant first, identical rule/scale/collider/reach/weight; compare recognition and frame budget. Then one validated property at a time: fragile, bulky, perishable, requires tool, paired delivery (solo fallback), stackable or destination-specific. No overload of status icons.

Create visual zones: arrival/receiving, vendor stalls, sorting and quality/scale, storehouse, harbor office, staging, loading/offloading wharf, departure, worker paths and safe routes. Activity cues (water, moored boats, rope, animated vendors) distinguish background NPCs from player seats and interactables; avoid visual noise, collision and fake witnesses. Clothing changes with region/period and job; same role-neutral appearance and direction cues. Map must be walkable and playable, not a realistic warehouse floorplan. E1B camera already follows, E1C visibility pending; hidden actors must be filtered server-side if applicable.

## Architecture sketch (research only)

Scenario/Chapter/Mode ruleset data with stable IDs, schema version and explicit dependencies; typed cargo profiles and compatible mechanics library. A scenario selects layout, initial state, cargo classes, order schedule, station/equipment set, constraints, scoring, assistance and required unlock. Separate authored visual pack/hash from authoritative collider and station metadata. Server validates trusted definitions and actions; do not let client JSON change capacity or objectives. Reuse existing shared/world, room state and bot actions via measured seams, not speculative rewrite. Test protocol compatibility, reconnect, deterministic seeds and generated config validation. See [engineering](../../engineering.md), [asset pipeline](../../asset-pipeline.md).

## Success / gates

First settle current G0/A3 and protect default rules. Research can proceed parallel. A campaign prototype should show comprehensible goals, readable items, meaningful choice, voluntary retry and completion without one person doing everything; score optional factual recall of why a port task exists (not just history trivia). Use consented human observation, separate solo/bot and group evidence, mobile frame budget, accessibility, track content authoring time per level. Orchestrator sets metrics and sample limitations before testing. No default promotion, brand migration, new engines, machinery or 80-level promise without owner-approved evidence.

## Owner play feedback: immediate core-loop priority

[OWNER-PLAY-001](../../review-owner-gameplay-2026-12-09.md) reinforces that asset variety and campaign length alone cannot fix the current delivery race. In the reported assisted session, the owner was Smuggler and the three West Pier loads were logged by 15s. Prioritize G0d review of meaningful logistics obstacles (receive/offload, order routing, capacity, recoverable disruptions, route decisions) and role agency; use documented real problems, not busywork or inflated walking. Visuals were positively received. Fix current game in parallel; the larger historical campaign must reuse a tested loop rather than repeat a shallow task 80 times.

## Task library and CH01 prototype refinement

[Reviewed task interactions](reports/R-SYS-task-interactions.md) proposes T01–T15 reusable families, TL-X1a manifest matching, TL-X1b staging, TL-X2 bounded verification and TL-X3 conditional cart. Teach matching, practise with existing verify, combine one enhanced task; no fixed curriculum rewrite or 4% law. Preserve simple world interactions, original historical inspiration, meaningful choices and recovery, role-neutral tasks and no forced waits. R-LEVEL reconciles candidate matrix after reviewed CH01 cases and human tests; 80–120 slots remain a scope hypothesis.
