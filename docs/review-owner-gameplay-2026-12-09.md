# Owner gameplay feedback — meaningful logistics, not a 15-second delivery race

Date: 2026-12-09. Evidence ID OWNER-PLAY-001. Owner-supplied results screenshot and accompanying firsthand feedback; not a controlled test. Repository reviewed at main 12f45d9 (PR #28); the actual live build, layout, bot difficulty, job/investigation settings, device, seed and input trace of the screenshot are unconfirmed. Transcribe only relevant result details; screenshot not uploaded to repository.

## Direct observations and feedback

- Results: Crew wins; 3 of 3 verified crates delivered.
- Owner was the Smuggler; personal deliveries 0, findings shared 0.
- Timeline: first delivery at 0:10, second at 0:12, third at 0:15, all at West Pier, by three distinct seats reported as bots by the owner.
- Last displayed delivery is 15 seconds, not an independently measured full session duration. No other events displayed in this screenshot; it does not establish which inputs were attempted or which actions were available.
- Owner likes the presentation but reports warehouse proximity, immediate pickup and rapid completion; gameplay feels like a simple simulation rather than a challenging game. Wants meaningful obstacles and real-world port/market problems represented in play.

This is consistent with the earlier [27-second assisted review](review-ui-gameplay-2026-12-09.md) and [simulation baseline](simulation-baseline.md), but is a separate single owner session, not a representative human trial, all-human balance evidence or proof of bot causes. A human Smuggler should not be judged by Crew deliveries alone. Preserve the distinction between opportunities and chosen behavior.

## Root-cause hypotheses to investigate

Current main has Standard cargo = 3, Scaled = 3–8, speed 3.7 units/s, interaction radius 1.55, Compact 18.8 x 11.2 and Canal 28 x 16.5. Both maps already have static obstacles; Canal has two crossings and stall colliders. Current workflow is fetch -> weigh/inspect -> load at either open pier; Standard loading is instant, B2 prep variant adds optional timed work. This does not prove which map/profile the owner used.

1. Independent cargo chains allow three Crew seats to finish concurrently without many meaningful decisions or dependency. Bot optimization exposes this design weakness; human-only play may also be too shallow.
2. The same nearby pier may dominate routing when all loads are interchangeable. Measure travel from spawns through each station, route choice, station interaction radius, actual action times and bottlenecks before increasing size.
3. Entire workload available at start plus early victory may leave no credible Smuggler, witness or discussion opportunity. Meeting improvements cannot help if the game ends before evidence emerges.
4. Existing delays, scaled count, prep and navigation obstacles may improve numbers without improving fun. A long round composed of waiting or walking is not success.

## G0d — P0 core-loop gameplay review and obstacle experiments (proposed)

Complement G0a/b/c, not a duplicate bot rewrite or a forced new implementation sequence. Run alongside A3 planning and G0 baseline work; deliver a scoped prototype recommendation before expensive assets or campaign expansion. Systems/level designer leads, port ops/historian provides documented workflow/problem cards, AI engineer checks bot fairness, UX/QA independently reviews. See [maritime research briefs](research/maritime/agent-briefs.md) when merged. The existing default rules stay intact; use reproducible experiment profiles.

| Candidate | Real-world inspiration to verify | Playful choice / counterplay | Risk and control |
| --- | --- | --- | --- |
| O1 inbound/outbound workflow | Unloading a vessel, receiving and staging goods | Decide which arriving order to process; alternate productive task while cargo arrives | Empty waits; evaluate G0b cargo waves separately, visible arrival cues, useful work between waves |
| O2 cargo/destination matching | Sorting/quality checks, separate shipments | Choose appropriate dock/order, correct wrong staging; both roles can do legitimate work | Unclear labels, repetitive clicks; symbols + text, recovery, no hidden-author proof |
| O3 station capacity / optional coordination | Shared scales, staging area, loading equipment | Help prepare, alternate station, route or order priority | Queue deadlock; no forced partner lock; compare existing B2 separately |
| O4 physical route and obstacle topology | Market stalls, busy lanes, bridges, dock access | Short exposed/congested route vs longer reliable route; choose based on visible state | Maze filler, unavoidable blocking; separate E1A geometry change, reachable paths and recovery |
| O5 bounded operational disruption | Weather, access obstruction, misplaced cargo, equipment unavailable (verify era/site) | Reroute, clear or repair, reassign jobs with warning and fallback | Random loss, role tells; controlled seeded single event, no unavoidable failure, compare natural problem vs E2 sabotage separately |
| O6 role agency and counterplay | Fictional investigation layered on normal logistics | Smuggler has plausible legitimate tasks and multiple meaningful chances to disrupt; Crew can detect, repair and respond | Crew auto-win or unavoidable stall; compare E2 and later E3 only with role-specific comprehension |

These are candidate abstractions, not claims of historical accuracy. Preserve evidence/claim distinction, server authority, role-neutral appearance, same authorized information and legal actions for bots/humans. Do not intentionally make bots incompetent, artificially slow everyone, insert mandatory idle periods, multiply crates without meaningful choice, or pad map with empty distance merely to hit duration. Do not combine all obstacle variants into one change. No dynamic hazards that depict unsafe real-world instruction; research era-specific cases first. Use original geometry/asset silhouettes; keep visual praise and avoid unnecessary UI redesign.

Illustrative loop: receive a mixed shipment -> choose priority and destination -> sort/inspect -> stage correct goods -> prepare or share a loading resource -> navigate busy routes -> resolve a recoverable exception -> dispatch. For deduction, witnessable decisions and deception opportunities arise during this work, not from forced meeting quotas. For campaign, learn one new action at a time. The loop is a proposal, not a shipped feature.

## Reproduction and acceptance plan

- Record actual build SHA, room profile, map, player/role mix, bot difficulty, seed if available, device and controls; reproduce current default in local harness and human sessions. Separate idle-human, active human-like proxy, human Crew + bots, human Smuggler + bots, mixed and all-human. Include 4/6/8 seats, 5/7 compatibility, both layouts and role rotation; baseline and one variable per comparison.
- Collect phase times excluding intro and separately count meeting wall vs active gameplay; first/last load, time to first meaningful action by each seat/role, work distribution, throughput and station service/queue time, walking-only/idle time, route alternatives actually chosen, human action opportunities and completed meaningful decisions, sabotage opportunities/attempts/conversion and recoveries, shared evidence/audit availability and comprehension. Record denominators, uncertainty and outcomes, not raw personal chat/position logs.
- Use G0 existing exploratory median >2 active minutes in cooperative proxy sessions, meaningful human Crew contribution in most rounds, measurable Smuggler wins at Normal as screening hypotheses, not pass criteria for fun. Report p10/median/p90, count <30-second rounds, diagnose remaining early finishes, separate outcomes by role/profile. Do not force two minutes of waiting or eliminate legitimate quick expert wins.
- Human-specific questions: could you choose between useful jobs? Did you have time to act, recover or disrupt? Did a port problem change your decision? Could you understand and explain the situation, cooperate or bluff? Was walking or waiting excessive? Would you voluntarily retry? Ask both roles; count opportunities separately from actual actions. No mandatory meeting, sabotage or personal delivery for every player.
- Gate: compare control and alternatives in real human sessions, check roles, accessibility, navigation/collision, client performance, reconnect, stale inputs, server validation, deterministic bot tests and fairness. A3 formal human baseline still outstanding. Do not claim this one screenshot replaces it. No default promotion based on simulator duration/win rates alone. Update product and tests only in behavior PRs.

Orchestrator deliverable: root-cause report with verified timing breakdown, workflow references, ranked alternatives, one-factor experiment specification and explicit reject/defer reasons; select low-cost graybox prototype with owner. Route this P0 review through G0, E1A, B2, E2 and R-SYS/R-LEVEL/R-OPS-01/R-BENCH/R-QA; avoid duplicating shipped work. Campaign research remains parallel, not a prerequisite to fix the current short round. No new tests, gameplay code or deployment were performed in this documentation update.