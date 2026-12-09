# Playtest protocol and acceptance targets

Status: proposed; no human results yet. Preserve existing [delivery](delivery.md) and [product](product.md) targets. Goal is comfortable play and voluntary repeat rounds, not maximizing time spent.

The [solo bot evaluation](solo-bot-evaluation.md) records an automated baseline for both layouts and three difficulties. Its idle human does not replace the active participant studies below.

## Experiment order

1. Capture baseline on desktop and actual Android/iPhone, first-time players and familiar groups, with and without external calls. Observe unaided join/practice/round/rematch.
2. Improve controls/HUD and record before/after. Then test one gameplay variable per comparison (workload, topology, sabotage, audit, communication or round condition). Alternate order across groups when feasible to reduce learning/order effects. Record variant ID, group size, cohort and device.
3. Ask after each round: What was your goal? What was your hardest choice? When did you wait or feel lost? Who did you suspect, why? Why did the winner win? Would you choose another round?
4. Compare notes and aggregate telemetry; distinguish observing from idle/disconnected. Use small sessions for discovery, not statistical claims. Keep family/school cohorts separate from coworkers/friends, appropriate consent and privacy safeguards; do not record minors without appropriate permissions.

## Vertical slice

One map, invite → 45–90s proposed lobby → 5–7 min proposed shift → evidence → optional audit → results → voluntary rematch/exit. Timing is a hypothesis; baseline still 6 minutes. Include both roles and no-voice runs.

| Metric | Proposed threshold / reporting |
| --- | --- |
| Join-to-move after round start | <15s |
| First meaningful action | median <45s (retain existing 80% first inspection within 1min) |
| Unengaged intervals >30s | <10% of active player-minutes; qualify observers separately |
| Accidental touch/action errors | <1 per player/round |
| Understand objective unaided | ≥80% |
| Explain result correctly | ≥80% (existing target) |
| Two distinct meaningful action types | ≥90% |
| Role win rate | monitor 40–60% band as exploratory signal, not proof |
| Voluntary rematch | report trend and denominator, not a compulsory target |
| Frame time | p95 <33ms, entry-level Android (existing) |
| Reconnect | authoritative state restored; no duplicate actions |
| Network | about 150ms RTT with jitter/loss, 4 and 8 players (existing) |

Segment by actual player count, variant, device, voice/no voice and familiarity. Show sample counts, uncertainty and negative feedback. A low idle metric does not alone imply fun; a 50% win rate does not prove fairness.

## Privacy-minimal telemetry

Use temporary random session/round IDs, build + variant IDs, group size, coarse device category and timestamps relative to round. Events: session_start, room_join, round_start, interaction_shown/attempted/confirmed/rejected, crate_pickup/inspect/load, sabotage, evidence_found/shared, audit_called/vote/resolved, round_end, rematch, aggregate move/idle, frame_bucket, rtt_bucket, correction_bucket, reconnect_start/success/expired. Server-side events are source of truth; deduplicate by round/event ID. Do not expose secrets or other-player positions through client analytics. No voice recording, persistent account ID, raw paths or private chat content by default. Explain purpose, consent where appropriate, opt-out, retention/deletion; keep debug recordings opt-in and separate. Aggregate and limit access.

Definitions: first meaningful action = first server-confirmed nontrivial job/action after round start; idle = active player-minutes without motion/action (classify observed watching separately, exclude background/offline); miss rate = rejected attempts / attempted interactions; correction distance = predicted-to-authoritative delta; evidence latency = sabotage-to-discovery-to-sharing; rematch rate = next round started / completed eligible rounds (also ask individual intent). Use aggregate social proximity, not raw location trails.

`round_start` is sent when the shared role intro ends and the departure clock starts. It records `introMs`, the layout ID, the `cargoProfile` and crate count, and, for games with bots, the `botSeats` count and `botDifficulty`. With the harbour event experiment (P6) it also records `harbour`, and `harbour_event` records `warning`, `closed` and `reopened` with the pier. Use these fields when comparing modes. Bot actions are excluded from individual action metrics. Round totals still include deliveries completed by bots. Display names stay out of telemetry.

## Port shift playtest (A3 instrumentation)

Port shift is the provisional playtest default (DEC-018). Telemetry stays **off** unless the operator sets `TELEMETRY_DIR`; turning it on for the live site is the owner's call (DEC-019). When it is on, the server tells the client (`view.telemetry`), and the client shows one plain notice in the lobby and on the survey card: anonymous gameplay events are recorded to improve the game, with no names or IP addresses. The client never guesses. With telemetry off there is no notice and no survey.

### What is recorded, and what is not

Events are JSON Lines in `events-YYYY-MM-DD.jsonl`. Every event has `build`, a random `room` tag, a random `round` ID and `t` (ms since the shift began). Events that belong to one human seat also carry `seat`: **a random 8-hex pseudonym that is new every round** and is never derived from a name, a session or an address, so a person cannot be followed from one round to the next. Not recorded: names, session IDs, IP addresses, positions, claim contents, free text. Bot seats are never recorded; round totals still include bot work.

| Event | Fields |
| --- | --- |
| `seat_start` (per human, at the start of the shift) | `role` |
| `seat_summary` (per human, at round end) | `role`, `onlineS`, `idleS` (online shift time with no motion and no job), `firstActionS`, counts of `pickups`, `quickChecks`, `fullChecks`, `loads`, `swaps`, `found`, `shared`, `claims`, `votes`, `preps`, `jams`, `repairs`, `expiries` (carry timeouts), `pausedS` (carry time paused at the scale) |
| `round_end` | `winner`, `delivered`, `durationMs`, `flow`. Port shift adds `quota`, `served`, `net`, `smuggled`, `cause` (`quota_met`, `quota_missed`, or `smuggled` when the Crew would have met the quota without the smuggled-crate penalty), `pace` (final `on`, `close` or `behind` against the quota), `audit` (a meeting was called) and `recalled` |
| `survey` (optional, per human) | `mastery` and `autonomy` (1 to 5) and `again` (`yes`, `maybe`, `no`). Fixed choices only, no free text. Accepted only at results, once per seat per round, and only when telemetry is on |

The post-round card asks: "I felt I was getting better at the tasks" (a PXI mastery item), "I could choose what to do next" (an autonomy item) and "Would you play another shift?". It says its answers are anonymous and that it can be skipped, each item is optional, and Skip hides it.

### The five owner criteria, and the metric for each

Run `npx tsx experiments/playtest-report.mts <dir or files> [--exclude=FROM,TO] [--aggregate=summary.json]`. It prints one column per flow (`port`, `classic`), joined by round ID. `--exclude` drops rounds that started in a window (a load test). `--aggregate` writes only counts and statistics, with no round IDs, room tags, seat pseudonyms or per-seat rows, so it can be kept after the raw files are pruned (DEC-020: raw files a rolling 7 days, aggregates kept longer; the prune script is the integrator's). Read every figure with its n; sessions of four to six people are for discovery, not statistics.

| Criterion | Metric in the report | Where it comes from |
| --- | --- | --- |
| Engagement | Rematch rate (rounds followed by a rematch); survey means for mastery and autonomy; share answering "yes" to playing again | `rematch`, `survey` |
| Pacing | Round seconds p10, median, p90; median first action; idle share of online time | `round_end`, `seat_summary` |
| Role balance | Smuggler win share, all rounds; win share for human Crew seats and human Smuggler seats; Port shift causes (quota met, missed, smuggled); how often the meeting was called | `round_end`, `seat_start`, `seat_summary` |
| Task variety | Distinct action kinds per seat, and per seat-minute (seats with at least 30 s online) | `seat_summary` action counts |
| Carry-time fairness | Carry expiries per carried crate, by role; mean seconds paused at the scale, by role | `seat_summary` `expiries`, `pickups`, `pausedS` |

The 40 to 60% Smuggler band is a warning band only. A low idle share does not alone mean fun. Compare Port shift with Standard from the same sessions, and keep human sessions separate from the simulated numbers in the [G0 pacing report](g0-pacing-report.md).

## Release checks

- Existing npm run check, npm test, npm run build; add deterministic input/collision, protocol visibility, audit variants, both outcome paths, duplicate/rejected events and reconnect tests.
- Test keyboard/touch simultaneously, pointer cancellation, focus, safe area, portrait/landscape, long text, audio off, reduced motion and color-independent cues.
- Real devices: on an Android phone, Ready and practice enter full screen and landscape; on an Android tablet with a keyboard, the joystick and key hints both show and both move the player; on an iPhone, portrait play works and the rotate hint can be dismissed; on a touchscreen laptop, key hints stay visible. Record browser versions.
- Test cold/warm join, cache eviction, Wi-Fi/mobile transition, background tab, expired invites and server restart. Load-test 1/5/10 rooms on separate machine; record tick p95, event loop lag, memory, egress and neighbor service latency. Check real network corrections and device thermals.
- Roll back variants independently; document sample, date, configuration, observations, failures and decision. No broad release until privacy, moderation and performance gates are reviewed.

## Stage-two experiment protocol

Use [advanced gameplay plan](advanced-gameplay-plan.md#dependency-aware-implementation-queue) for sequence. Start measurement before gameplay changes. Preserve the original idle-human fixture and report it separately. Expand with deterministic policies: idle, passive task-only, novice (occasional wrong route/missed cue), cooperator (responds to jobs), suspicious (observation/early audit), adversarial Smuggler (legitimate cover, opportunistic sabotage). These are scripted policies, not validated models of humans.

| Axis | Cases |
| --- | --- |
| Seats | 4/6/8 primary; 5/7 compatibility |
| Layout | Compact / Canal |
| Role assignment | Rotate all valid Smuggler seats |
| Difficulty | Easy / Normal / Hard |
| Human proxy | Idle, passive, novice, cooperative, suspicious, adversarial as appropriate |
| Audit | Never, evidence-triggered, strategic |
| Workload | baseline, scaled, one optional dependency |
| Seed | Paired fixed seeds; expand to dozens per focused cell as useful |

Avoid exhaustive Cartesian explosion: first smoke-test all critical combinations, then sweep one variable at fixed config, then targeted interactions/adversarial edges. Record commit, config, seed, controlled clock/input, results and event trace in reproducible report. Distinguish simulator determinism from network determinism. Verify both outcomes, timeout, ties, no-vote, reconnect, duplicate actions, invalid phases, deadlocks and role secrecy; not a substitute for playtesting.

Recruit initially small qualitative cohorts (e.g. 3 groups per condition at 4 seats, 2–3 at 6/8 each if practical), not statistical proof. Alternate order or separate newcomers to reduce learning effects; report actual n and recruitment limits. Separate all-human, solo+bot and mixed rooms. Capture unaided join, practice, both roles, result and voluntary rematch on real Android/iPhone/desktop; baseline with and without optional external voice. Moderator avoids coaching except to stop an unusable session; record interventions. Ask goal, hardest decision, idle/confused moments, suspicion and reason, most useful information, winner explanation, voluntary rematch. No raw voice recording by default.

Additional candidate measurements:
- Participation share: per-human confirmed meaningful action counts / team counts, report job type and duration so button spam isn't rewarded; bots separately.
- Job diversity: distinct meaningful job types by active human; 90% doing at least two is a proposed gate, not industry benchmark.
- Opportunity to witness: aggregate count of actions with another authorized observer, not raw location trails. Do not log hidden actor identities to client.
- Claim exchange: aggregate claim and response counts per round; qualitative usefulness/suspicion revision from consented interviews, not inferred certainty.
- Sabotage conversion: aggregate sabotage→discovery→repair or committed corruption (only variant), duration and counterplay.
- Audit information value: before/after reasoning via observation/interview; not assumed from number of audits.
- Post-arrival reaction p50/p95 per difficulty; role intro duration separate from shift; first action measured from actual shared start.
- Active human time without opportunity (distinguish watching, disconnected, deliberate waiting); flag unexplained >30s, don't punish strategic observation.

Preserve existing 80% role/outcome comprehension and first inspection target; evaluate role win distribution by seat/layout/policy (40–60% warning band only), route dominance, actual and intended voluntary rematch, player reasons. Deduction gate is qualitative: can people cite observation/evidence/claim contradiction rather than random guessing? Do not optimize duration alone. Report uncertainty and no-human-data limitations; promote variants only after review. Keep telemetry privacy-minimal, bounded retention and explicit consent where needed. Instrumentation changes get their own PR and must not alter gameplay.

## Stage-three meeting and spatial experiments

Use [M0–M4 and E1A–D](meeting-camera-research.md#experiment-order-metrics-and-implementation-gates). M0 vs M1 is a package change (protected stages and quick claims); optional M0b matches timing without claims to isolate communication. M2 changes only clock policy; M3 compares text on/off at identical duration then varies 30/45s separately (60s conditional); 45s discussion / 15s vote / 2s result is initial candidate; M4 tests Skip independently. Keep consequence and workload fixed. C2 world audit later. Geometry, camera and visibility isolated before combined topology; separate device and human/bot cohorts. Count meeting participants, claims/text/skip, wall time, ending reason, rate-limits, comprehension and qualitative evidence relevance (consented observation, not raw chat analytics). Measure station travel/wrong turns, encounters, witnessed/unseen opportunities, walking time and camera comfort. Proposed >=80% fact-vs-claim comprehension and navigation, >=70% meetings with two relevant human speakers for all-human groups, <15% observed route confusion; report denominators and uncertainty. Do not optimize message count or penalize quiet thinking. No promotion based solely on bot sims, duration or win rate. Validate reconnect, phase/clock, abuse, wire secrecy, Android/iPhone virtual keyboard/IME and reduced motion before rollout.

F0: evaluate 3D avatar front/side/back/diagonal recognition at actual play zoom with and without cargo; >=80% correct facing identification is a proposed gate, not a result. Compare old/new rig independently of camera. E1B: compare natural full-viewport elevated follow against current device-specific camera, optional mild perspective separately; ask about depth, camera comfort and route errors. No hard rectangular vision overlay. Retain server-authorized visibility as E1C.

## Owner feedback regression case

[OWNER-PLAY-001](review-owner-gameplay-2026-12-09.md) is a 15s displayed final delivery with a human Smuggler and reported bot Crew. Config unknown. G0d adds a role-specific meaningful opportunity and real-workflow review to G0 pacing. Record first/last deliveries, route/work/idle split, station queues, opportunity to act/sabotage/witness/recover, actual actions and outcomes for each role. Separate human Smuggler from Crew proxy and all-human cohorts, compare one factor with baseline, quantify early <30s finishes. Human fun/agency and comprehension are gates; no duration-only success or forced waiting. A3 baseline remains outstanding.

## G0d task-depth comparisons

Use [TL-X0–X7](research/maritime/reports/R-SYS-task-interactions.md): pin current defaults and exact bot/arrival/order/jobs/investigation/sabotage profiles, distinguish #33 etiquette, direct manifest vs optional staging, verify, cart, and later separate disruptions. Record meaningful alternatives, understanding, correction/recovery, human agency in both roles, work/walk/wait (do not count observing as boredom), voluntary replay and device/input/performance. Human A3 required; branch simulator durations and win rates do not establish fun. No production load testing without approval.
