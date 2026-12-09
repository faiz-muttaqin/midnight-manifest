# Integrated development plan v0 (R-INT)

Orchestrator synthesis, 2026-12-09. Base: `main` at `5d80fae`, revised at `0421b07` (v0.1) after the [R-SYS task library](reports/R-SYS-task-interactions.md) at `6448eb1` (v0.2) after [R-QA-01](reports/R-QA-01.md), at `d4265f7` (v0.3) with Phase 1 results (live build `40d7487`), and at `bdaf3ab` (v0.4) with the owner's provisional default decision (DEC-018) and inputs from owner-run historical research ([PR #53](https://github.com/faiz-muttaqin/midnight-manifest/pull/53), under review), and at `bb44198` (v0.5) after merging R-HIST (#53), R-LEVEL (#60) and R-ART (#63) as Partial, R-QA-03 (#65) and the E1A-0 route audit (#66). Inputs: owner review [OWNER-PLAY-001](../../review-owner-gameplay-2026-12-09.md), orchestrator review [G0](../../review-ui-gameplay-2026-12-09.md), research reports [R-BENCH](reports/R-BENCH.md), [R-LEARN](reports/R-LEARN.md), [R-OPS-01](reports/R-OPS-01.md) (submitted, independent review R-QA-01 queued), G0 evidence (PR #33, 3,456 simulated rounds, `docs/g0-pacing-report.md` once merged), E2 evidence (PR #34, 1,080 simulated rounds), and an independent orchestrator re-run plus browser play. Everything below is a plan with screening hypotheses, not shipped rules. Defaults change only with owner approval after evidence.

## 1. Diagnosis (what the evidence says)

| Finding | Evidence | Strength |
| --- | --- | --- |
| The default shift ends in seconds: median 15 to 24 s, almost every round under 30 s | G0 suite (432 default rounds), orchestrator re-run, owner screenshot (0:15), orchestrator browser play as Smuggler (0:14) | Strong for simulation and solo play; no all-human data |
| The cause is work content: three independent fetch, inspect and load chains run in parallel; any pier accepts any crate; about 40 seat-seconds of work per shift | Code, G0 timing breakdown, R-BENCH C.3 | Strong for the code and simulation; untested with people |
| Bot etiquette (yield to a nearer human) gives a cooperative human Crew 3 to 4 meaningful steps instead of 0 to 2, but does not help a human who is not already nearest | G0 suite, orchestrator re-run and browser play | Medium (proxy is a bot brain) |
| Arrival waves lengthen rounds to about 170 s but leave every seat about 90% idle | G0 suite, orchestrator re-run | Strong (simulation) |
| Destination orders add 1 to 3 s because bots never mis-route | G0 suite | Medium |
| A station jam fires once in the opening seconds; it cannot bind in rounds shorter than its 25 s cooldown | E2 suite | Strong (simulation) |
| The Smuggler wins 0 of 4,536 simulated rounds across every variant | G0 and E2 suites | Strong (simulation) |
| The "4%" difficulty step has no empirical basis | R-LEARN section 1 | High |

Conclusion: the short round is a **work-content and agency failure**, not a timing or difficulty problem. Slowing bots, adding waiting or multiplying crates would hide it.

Review status: [R-QA-01](reports/R-QA-01.md) accepted all four reports with corrections. Two corrections change this plan. R-BENCH's executive order put demand waves first; the G0 evidence above supersedes that step, so waves are not the first change. "Bounded bot share" is a proposal without a source. Open question from the review: R-BENCH places shared capacity (O3) last while R-OPS-01 ranks the shared scale (P3) second; PR #42 now shows capacity alone adds queueing but no choice, which favours R-BENCH's caution.

## 2. Design principles (decisions with evidence)

| ID | Principle | Evidence | Consequence |
| --- | --- | --- | --- |
| DP1 | Change the work, not the duration. Duration is an outcome, not a target. | R-BENCH executive decision, C.2 anti-patterns 1 to 3; owner G0d rules | Waves alone are rejected as a fix. No minimum-duration timers. |
| DP2 | Agency before difficulty. Bots yield to a nearer human (one preprint, S27) and, as a proposal without a source, take a bounded share while a human can work. | R-LEARN 3 and 6.2 (yield); bounded share is R-LEARN hypothesis H3 and target T4, not evidence (R-QA-01) | Etiquette ships on by default (PR #33). Bounded share is tested as a proposal (PR #38). |
| DP3 | Make the chains meet at one shared constraint that offers a real choice. | R-OPS-01 card P3; R-BENCH P-03, P-08 | Shared scale with quick or full check is the first rule experiment. |
| DP4 | Crates must differ so the right trip is a decision. | R-OPS-01 card P1; R-BENCH P-07 | Lot tags and destinations build on G0 orders. |
| DP5 | One recoverable outside problem per shift; never constant crisis. The warning is a design choice to test, not a sourced finding. | R-OPS-01 card P6 (one SEA case plus non-SEA analogues); R-BENCH P-04, P-14 ("not constant crisis" is supported) | Tide window experiment, kept separate from sabotage. |
| DP6 | The Smuggler needs several plausible windows and a consequence that Crew choices create; suspicion rests on evidence, not demeanour. | R-LEARN 4.4 and section 5; R-BENCH P-13; R-OPS-01 P3 Smuggler row | A skipped full check is the Smuggler's main opportunity. Target T13. |
| DP7 | Calibrate by measured outcomes. No fixed ladder rate. | R-LEARN section 1 and 6.1 | Difficulty vector, one dimension per change, T1 to T15. |
| DP8 | Keep originality and cultural care: transfer principles, not layouts or art; fictional lots and timings, labelled as such. | R-BENCH Part C; R-OPS-01 caveats; research guidelines | No copied mechanics wholesale; no era claims in game text. |

## 3. Two modes, one shared core

| | Mode 1: shift (social deduction, existing) | Mode 2: campaign (cooperative, later) |
| --- | --- | --- |
| Goal | Load the manifest before departure while a hidden Smuggler interferes | Learn and master port work across places and eras, level by level |
| Shared verbs | fetch, inspect (quick or full), sort by lot and destination, load, prepare a pier, repair, reroute | same verbs, introduced one per level |
| Pressure | departure clock, shared scale, one harbour event, Smuggler | level objectives, curated disruptions, optional assists |
| Difficulty | host picks bot difficulty; no in-round adaptation | difficulty vector per level, sawtooth within a chapter, visible optional assists after repeated failure |
| Evidence gate | harness screening, then human sessions with both roles | S2 to S5 gates in the [research tracker](tracker.md) |

Fixing Mode 1 comes first and does not wait for campaign research (owner direction). Every Mode 1 mechanic is chosen so it can become a Mode 2 verb.

## 4. Roadmap

### Phase 1, now (P0): make the shift a game

Each item is its own PR and lobby toggle, measured against the default with paired seeds, 4/6/8 seats, both layouts, human proxy as Crew and as Smuggler.

| Step | Package | Owner session | Status |
| --- | --- | --- | --- |
| 1a | G0 foundation: etiquette (default on), waves and orders (experiments) | d1-bots | Live (PR #33). Etiquette helps a nearer human; waves alone add idle time |
| 1b | E2 station jam, re-measured with waves; tune cooldown and duration | smuggler-agency | Live as experiment (PR #34). About 4 jams per round with waves, no Smuggler wins; 25 s / 20 s kept |
| 1c | Bounded bot share (bot policy, default-on candidate) | d1-bots | Live, default on (PR #38). No length change; the last crate waited for a slower human until 0:29 instead of 0:14 in orchestrator play. A proposal without an external source (R-QA-01) |
| 1d | Shared scale capacity only (one crate at a time, today's seal rules kept) | d1-bots | Live as experiment (PR #42). +5 s of queueing with no alternative job; not a fix alone |
| 1d2 | Quick or full check with a written scoring and goal contract (changes verification and how the Smuggler wins; owner decision before any default) | d1-bots | Live as experiment (PR #48). First Smuggler wins (120 of 180 cooperative, 106 of 180 with waves); recall too weak; rounds still about 20 s |
| 1e | Tide window pier closure | visuals session | Live as experiment (PR #40). Never fires in default-length rounds; a real reroute or hold decision once work spreads over the shift |
| 1f | Lot tags and graded destinations (card P1) on top of orders | next | Queued after A3 instrumentation (Phase 2), so the default stays stable during playtests. Unblocked: R-OPS-01 located F07 to F09 and adopted the R-SYS rule (wrong pier rejected locally, win condition unchanged) in PR #47. Design input from R-HIST (PR #53): marks that state several facts at once (maker, official, date), as on stamped transport jars (GREF-R05, GPROP-018; description unverified per R-QA-02), used as a fictional abstraction, not local evidence. The mechanic does not depend on that record. Hypothesis: a quick check reads one field, a full check reads all, and which field the Smuggler changes points to where it happened |
| 1f2 | Recoverable staging at the piers (R-SYS T05) and a bounded verify panel that keeps today's seal rules (R-SYS T03); shared handcart (T09) only if tests show walking dominates | next | Queued, conditional. R-HIST input: ship-to-lighter transfer and staging (Nagasaki context, GREF-R02, GPROP-009) is a candidate for T05 and T10, routed to the owner's level-design research first |
| 1g | Port shift profile: the shift runs to departure, orders keep arriving at about 1.0 to 1.5 open jobs per seat, Crew quota and Smuggler smuggled-crate goal, built from 1a to 1e where evidence supports them | d1-bots | Live (PR #50). Fixes in PR #51: carry time stands still at the scale, two scales, pace against the quota. Visible carry time for every flow in PR #52. Simulation: Smuggler wins 60% against a human-proxy Crew and 44% as human Smuggler, scale queue p90 3.1 s, T13 100%. The quota is calibrated to bots (an idle human Crew loses 97%). Orchestrator play reproduced the pause at the scale, the countdown, the 8 s warning and expiry |
| 1h | Port shift as the provisional playtest default; Standard stays selectable as the baseline (DEC-018) | d1-bots | Live (PR #56) |
| 1g.3 | Fix: every Port shift replacement order was ordered to West Pier (`chooseDestinations(1)` never shuffles), found by the E1A-0 audit (PR #66). Draw West or East with equal chance and recalibrate the quota by the documented method (clean median minus 4) | d1-bots | Owner approved deploy 2026-12-10 (PR #68, DEC-022). Orchestrator re-run: East share of carries 2.5% to 50.1%; live 4-seat shift loaded 33 West and 24 East. New quota is bot-calibrated |

Screening targets for 1g (from R-LEARN section 7 and R-BENCH Q1 to Q5; hypotheses, not proof of fun):

- T6: rounds with the last delivery before 30 s under 10%, without any waiting mechanic.
- Seat idle share well below the 90% of waves alone; no seat without a useful alternative job (R-BENCH P-08).
- T2: each active human's action share at least half of a fair share in 80% of rounds; T4: bot pre-emption at most 10%.
- T13: at least 2 Smuggler disruptive opportunities in 80% of rounds; Smuggler win share measurably above 0 at Normal.
- Queue at the scale: p90 wait under 8 s (R-OPS-01 P3).

### Research inputs from R-HIST (PR #53, merged as Partial after R-QA-02 fixes)

Comparative objects and context, not evidence for the game's setting. Each line is a mechanic question to test, not a rule. R-QA-02 could not verify the jar-stamp or steelyard measure-set descriptions from readable catalogue text, and found that the carrying-pole record shows a porter with fruit, not a pole; those three inputs stay unverified leads until fixed in PR #53.

| Research item | Mechanic question | When |
| --- | --- | --- |
| Stamped transport jars and maker marks (GREF-R05, GPROP-018, ASSET-016; stamp description unverified) | Multi-field marks for 1f: does a quick check of one field and a full check of all fields give the Smuggler a real choice and the Crew a trail? | After A3 instrumentation |
| Ship-to-lighter transfer and staging (GREF-R02, GPROP-009) | A timed transfer or staging point at the piers (T05, T10) | After the owner's level-design research |
| Steelyard with two measure sets (GREF-R06, GPROP-016; measure-set description unverified) | Can the scale show which check (quick or full) is running, so others can read it (T03)? | With art direction |
| Carrying pole and paired baskets (ASSET-005, ASSET-006; pole not seen in the cited record) | A second carry option: two light loads or one crate (T08, T09) | Only if playtests show low task variety or that walking dominates |

### Phase 1b: readability and spatial packages (from R-HIST, R-LEVEL, R-ART and E1A-0)

Sources: [R-ART reviewed direction](reports/R-ART-reviewed-direction.md) and [visual audit](reports/R-ART-visual-audit.md) (#63), [R-LEVEL](reports/R-LEVEL-spatial-flow.md) (#60), [E1A-0 route audit](../../e1a-route-audit.md) (#66), [historical registry](visual-reference-registry.md) (#53), [R-QA-03](reports/R-QA-03.md). All three research packets are Partial: candidate direction and proposals, not approved art, geometry or production assets. Art, geometry, mechanics and optimisation stay in separate PRs, each with its own baseline and rollback. None of them changes rules, server authority, protocol, slots, reach, colliders, timings, quota or role information unless the package says so.

| ID | Package | Depends on | Must not change | Acceptance | Status |
| --- | --- | --- | --- | --- | --- |
| UX-1 / UX-2 | Lobby: room code, invite and Start reachable without scrolling on desktop and phone; advanced options collapsed. HUD: no label or panel collisions at 740x360 (objective, feed, held-crate card, two-row top bar) | None | Inputs, private data, rules | Owner's separate UI/UX review sets the criteria; inputs are R-ART UX-V01/V02 and the orchestrator's 2026-12-10 screenshot set | Assigned separately by the owner; this plan does not duplicate it |
| V0 | Render baseline: a dev-only capture of `renderer.info` (calls, triangles, geometries, textures, programs) and frame-time p50/p95 at 1280x800 and 740x360, Canal and Compact, 4 and 8 seats | None | Anything players see | Repeatable script and a table in `docs/`; numbers labelled as one machine, not device evidence | Live (PR #70, [render baseline](../../render-baseline.md)) |
| V1 | Warehouse art-only slice (ART-A01): procedural open-front storehouse around the existing Warehouse and cargo slots on both layouts; decorative stock visibly different from active crates | V0; owner scope approval | Server, protocol, colliders, slots, reach, camera, timings; default look (ships behind a client preview toggle, off by default) | Diff limited to client scene code; parity digest and tests unchanged; every legal pickup visible and unoccluded at both viewports; V0 before/after reported; label-off recognition check with at least 3 people (n reported); reduced motion respected; rollback is the toggle | Live behind Scenery: Preview, default off (PR #69). Preview adds about 4 to 5 draw calls; owner label-off check before it becomes the default |
| V2 | Weighhouse and stamp table (ART-A02/A03): recognisable scale shelter; public occupied/free state only | V1 pattern accepted | Same as V1; no private check result shown | Same as V1 | Proposed |
| V3 | Piers and boats (ART-A04): hull, mooring, loading edge; West and East distinct by shape and symbol, not colour alone | V1 pattern accepted | Same as V1; no navigable boat or new load step | Same as V1 | Proposed |
| C1 | Character readability (ART-A08): carry and inspect pose polish on the existing F0 rig, 8-seat silhouette board at game scale | None (independent of V1) | Collider, speed, turn, attach point, seat identity; no role tells | Facing and carry readable at both viewports; portraits and rig share seat colour, symbol and headwear; tests and parity unchanged | Proposed |
| E1A-CS | Canal central-scale geometry arm (Weighhouse at (0, 3.6)), non-default layout ID with explicit quota inheritance, bots, tests | 1g.3; A3 human baseline; owner approval | Default layout; camera; art; quota method | Paired seeds 4/6/8 both roles: East/West carry gap closes as E1A-0 predicts without longer pickup legs or more expiries; then counterbalanced human sessions | Proposed after baseline |
| ART-SHEET | Optional reference-only concept sheet for the Warehouse (same layout, footprint overlay, game-camera crops) with full provenance | Owner decision | Runtime | Labelled concept only, never topology or historical evidence | Optional |

Deferred with reasons: E1A-BP (E1A-0 shows no route effect; revisit only for touch precision), staging and cart (R-SYS, need human evidence), new cargo types, Smuggler agency and campaign progression (owner gates). Historical claims for any asset need a registry row with item-level evidence first; fictional is the default label.

### Phase 2: human evidence (A3)

Port shift is the provisional playtest default and Standard is the selectable baseline (DEC-018). This is not a final design decision. Before sessions, A3 instrumentation (d1-bots, after 1h) adds a per-round seat pseudonym, Port shift outcomes, a per-seat summary, an optional three-item survey and a report script. Production telemetry is off today. The owner approved turning it on once the instrumentation is built and tested (DEC-019); the orchestrator approves the instrumentation PR first, then the integrator enables it at an idle moment, confirms events are written and sets up daily deletion of raw files older than 7 days (DEC-020). Compare Port shift with Standard on the owner's five criteria:

| Criterion | Measure |
| --- | --- |
| Engagement | Rematch rate; survey (one PXI mastery, one autonomy, one "would play again") |
| Pacing | Round length, first meaningful action, idle share per seat |
| Role balance | Win share by human role and by win cause (quota missed, smuggled crates, audit) |
| Task variety | Distinct action kinds per seat per minute |
| Carry-time fairness | Carry expiries per carried crate by role and device; seconds paused at the scale |

Start the A3 human baseline as early as people are available, in parallel with Phase 1, so the default and each experiment can be compared with real players (R-SYS validation section). Run the R-LEARN protocol (section 8): 4 to 6 person sessions, both roles, desktop, Android and iPhone; record T1 to T11 and T13, three PXI mastery and three autonomy items, and the owner's G0d questions. Promote a default only with owner approval. Real-device checks (full screen, landscape, touch) and the production load test (owner approval, idle window) run in this phase.

### Phase 3: campaign pre-production (S0 to S2)

Owner-run research (with another agent) is under way: historical port visual assets (SEA done, global partial, PR #53), then level design, spatial flow and obstacles (next), original character and environment art direction (not started), Smuggler agency and active win conditions (after playtests) and campaign progression (after the core loop is stable). The orchestrator integrates these and does not start duplicate packets. Owner picks the next research batch. Highest information value for a 3-level prototype: R-OPS-02 and R-HIST-SEA (case cards for the first chapter), R-SYS and R-LEVEL (verbs and a 3-level graybox spec), R-ARCH (config and ruleset seams for two modes), with R-QA and R-RIGHTS reviewing. Output: an integrated design v1 and an owner-approved 3-level prototype scope.

### Phase 4: prototype and expansion (S3 to S5)

Build three graybox levels that reuse Mode 1 verbs, test with people, then decide on a 10-level chapter. Expand chapters only when content cost and playability pass, as the research tracker gates require.

## 5. Decisions recorded

| ID | Decision | State | Evidence |
| --- | --- | --- | --- |
| DEC-010 | Treat "4%" only as an optional test arm on one quantity; no global ladder rule | Accepted | R-LEARN section 1 |
| DEC-011 | Bot etiquette on by default | Accepted (owner informed) | G0 suite, orchestrator tests, R-LEARN 6.2 |
| DEC-012 | Arrival waves alone are not a pacing fix | Accepted | G0 suite: about 90% idle |
| DEC-013 | Phase 1 order: bounded share, shared scale, tide window, lot tags, then a combined profile | Accepted for planning | R-OPS-01 ranking, R-BENCH order, information value |
| DEC-014 | Any rule that changes how the Smuggler wins is owner-decided | Applied: the owner accepted Port shift's win conditions provisionally for playtests (DEC-018) | Owner G0d; package E3 |
| DEC-017 | The shift runs to departure in Port shift; the last load no longer ends the round there | Accepted provisionally with DEC-018 | Orchestrator play, G0 and B2 evidence; step 1g |
| DEC-018 | Port shift is the provisional playtest default; Standard stays selectable as the baseline. Not a final design decision: decide again after human playtests on engagement, pacing, role balance, task variety and carry-time fairness | Owner decision, 2026-12-10 | Steps 1g to 1g.2 (PRs #50 to #52), orchestrator re-runs and play |
| DEC-019 | Turn on privacy-minimal production telemetry once the A3 instrumentation is built and tested | Owner decision, 2026-12-10 | Telemetry off today (`TELEMETRY_DIR` empty); needed for the Phase 2 criteria |
| DEC-021 | Merge R-HIST (#53), R-LEVEL (#60) and R-ART (#63) as Partial documentation. Stylized miniature 3D is the working visual target, not an authoring method, engine change or setting decision; North Java c.1860–1890 stays a fictional working reference | Orchestrator decision under the owner's 2026-12-10 mandate | R-QA-02, R-QA-03, orchestrator code checks, E1A-0 |
| DEC-022 | Fix the all-West Port shift order stream and recalibrate the quota by the documented method before the A3 human baseline | Owner approved, 2026-12-10 ("Yes, deploy it") | E1A-0 (PR #66); no human round recorded yet |
| DEC-020 | Raw telemetry files (`events-YYYY-MM-DD.jsonl`) are kept for a rolling 7 days, then deleted daily by date in the file name. Aggregate playtest reports from the report script (no per-seat data) are kept longer for comparisons across weeks | Owner decision, 2026-12-10 | A weekly reset was considered and rejected: it could delete a session hours after it ran |

## 6. What would change this plan

- If paired runs show the shared scale raises duration but not distinct decisions per seat per minute, the work-content thesis is wrong (R-BENCH falsifier); revisit topology (E1A) and visibility (E1C).
- If people find the scale queue or checks a chore, cut it (R-BENCH P-08) and test lot tags and the tide window alone.
- If humans in mostly-bot rooms still report low agency (T10) with high action share (T2), agency is not the bottleneck; look at comprehension and feedback instead.
- If playtests show Port shift worse than Standard on any of the owner's five criteria, or carry expiries fall mostly on one role or device, return Standard to the default and fix that criterion first (DEC-018).
- If R-QA-01 rejects a load-bearing claim, the dependent step returns to Queued until re-evidenced.
