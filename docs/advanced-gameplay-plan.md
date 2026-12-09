# Advanced gameplay and social deduction — iteration 2

Research synthesis and design review, 2026-12-09. Reviewed baseline: [main at 3e854a5](https://github.com/faiz-muttaqin/midnight-manifest/commit/3e854a5a87c3d5abac5fead1b6aa6d874ae5ea84). This is the **next-iteration decision and experiment plan**, not a report of implemented mechanics. [Product](product.md) and [engineering](engineering.md) remain the current playable contract. [Delivery](delivery.md) sets release gates. No new simulations, builds, live visual inspection or human sessions were performed for this documentation PR.

## Product decision and evidence

Midnight Manifest is a cooperative logistics mystery in an original fictional Southeast Asian lantern market. Work, movement, observation and conflicting claims create social deduction. Keep short browser sessions, private invitations, 4–8 total seats, one hidden Smuggler, no elimination, optional voice and server authority. Retain TypeScript, React, Vite, Three.js/WebGL2 and Colyseus/WebSocket. Do not migrate engines or require LLMs to solve a rules problem.

Every core activity SHOULD provide at least one of: dependency between players, meaningful tradeoff, useful incomplete information, or believable opportunity for deception. Never add a mechanic merely to consume round time. Prefer voluntary rematch and memorable social interactions over artificial retention pressure.

**Verified baseline:** the 60-round [idle-human evaluation](solo-bot-evaluation.md) found 60 Crew wins, 7.1–21.4s duration, no audit; in all 30 bot-Smuggler rounds one swap was used. Both layouts, three difficulty settings, two idle human roles, five seeds per combination. This is not active-human balance evidence or a fun measurement. At the historical baseline the shift clock started before role reveal, bot reaction could expire during travel and cargo was fixed at three. A1/A2 and B1 subsequently addressed these as described below. At PR #18 all online positions are still sent to clients, per-seat role/carry data is filtered, and audit has no discussion or chat.

**Design hypotheses:** parallel independent crate pipelines permit an objective race; scaled workload and soft cooperation may improve participation; visible/risky route tradeoffs and partial evidence may generate richer deduction. Neither the six-minute cap nor a 40–60% win band is an established ideal. Measure both roles, active humans and real devices.

**Review adjustments to research:** synchronize starts and repair bot pacing as isolated changes; put instrumentation and reproducible comparisons before major experiments; first test cargo count alone then optional preparation as a different variable. Keep timeout win rules while testing these. Corrupted cargo is a distinct, later rule experiment: current server rejects unverified/wrong seals at load, so it cannot be implemented by simply adding a second win condition. Audit alternatives and role complexity must not hide unresolved workload problems. Use the new plan's dependency ordering rather than the report's late instrumentation step.

## Mechanics → dynamics → experience

| Mechanic | Intended dynamic | Desired experience | Failure signal |
| --- | --- | --- | --- |
| Independent jobs with optional preparation | Voluntary help, delegation, witnesses | Teamwork and agency | One player does everything or waits |
| Visible long route vs concealed shortcut | Speed/safety choice, encounters | Tension, believable alibi | Shortcut always optimal |
| Bounded sabotage with repair | Disruption, response, suspicion | Fair surprise | Unavoidable stall or obvious role tell |
| Partial logs and claims | Competing explanations, revised beliefs | Discovery and bluffing | Database lookup or random guessing |
| Shared start and clear feedback | Equal opportunity to act | Comfort and fairness | Bots finish during role reveal |

MDA is an analytical framework, not empirical proof of these outcomes. See [research sources](research-sources.md#stage-two-advanced-game-design-and-ai).

## Dependency-aware implementation queue

Stage-three update (2026-12-09): [meeting, communication, map and camera](meeting-camera-research.md) adds C0 as a P0 experiment, keeps B2 parallel and splits E1. Current runtime baseline is PR #18, protocol VERSION 6; the original 60-round evaluation predates A1/A2/B1. The stage-three specification takes precedence for communication and topology.

IDs below are proposed work packages, not GitHub PR numbers. Each is separately reviewable; update product rules and tests whenever actual behavior changes. Keep versioned room configs fixed during a shift; default remains baseline until promoted after review.

| ID | Priority | Scope | Depends on | Gate |
| --- | --- | --- | --- | --- |
| A1 | P0 | Server-synchronized role_intro. **Implemented** as phase `intro` (3 s, protocol version 5). | None | Same start clock, no actor input/action advantage, reconnect and rematch tests |
| A2 | P0 | Arrival-based bot deliberation. **Implemented**, measured in [solo bot evaluation](solo-bot-evaluation.md#arrival-deliberation-a2). | None; compare on same intro policy | Paired seeds show distinct post-arrival reaction distributions without speed or role tell |
| A3 | P0 | Experiment harness, telemetry and first active human baseline. **Harness and simulated baseline implemented** ([simulation baseline](simulation-baseline.md)); the human baseline still needs recruited groups. | Start now; compare original and A1/A2 independently | Repeatable configs, all-human vs assisted separated, actionable observations |
| B1 | P0 | Seat-scaled cargo count only. **Implemented as the non-default "Scaled" lobby profile** (one crate per seat, 3–8); compared in [simulation baseline](simulation-baseline.md#b1-scaled-cargo). | A1, A3; fixed A2 policy in assisted comparison | Dynamic HUD/protocol/scene, 4/6/8 completion and participation |
| B2 | P0 | One optional soft dependency (pier preparation or manifest assist). **Pier preparation implemented as the non-default "Pier prep" jobs variant**; see [simulation baseline](simulation-baseline.md#b2-pier-prep). | B1 comparison | Meaningful help and solo fallback, no mandatory partner bottleneck |
| C0 | P0 experiment | Evidence-gated Harbor Meeting. **C0a and C0b implemented** as lobby variants M1/M2 (M0 audit stays default), with quick claims; C0c (free text) blocked on moderation. C0a phase/clock, C0b quick claims, C0c optional private-room text | A3 measurement; B2 parallel; human baseline before promotion | 45s discussion / 15s vote / 2s result candidate, 30/60s discussion comparisons, bounded pause/clock, validated communication, retain current audit |
| C1 | P1 | Extend structured claims beyond C0 minimum | C0b; stable job baseline | Authored claims distinct from facts, audience rules, mobile usability |
| C2 | P1 | Harbor Office / audit consequence alternatives | A3, C0/C1; same rules across comparison | Compare world audit without global freeze/closure, useful information without identifying culprit |
| D1 | P1 | Utility/FSM extraction with behavior parity | A2, A3 | Same observations, action trace parity where intended, bounded CPU |
| D2 | P1 | Bounded memory, audit initiation, meeting claims and decision difficulty | D1; C0/C1 for claims, C2 for office; authorized observation before eyewitness claims | No hidden data, both roles can initiate or decline audit, reproducible goal decisions |
| E1A | P1 | Geometry-only graybox comparison | A3; stable jobs/camera/visibility | Compact/Canal/medium route and encounter evidence |
| E1B | P1 | Natural elevated 3/4 full-viewport bounded follow; optional mild perspective comparison | A3; fixed geometry/visibility | Stable orientation, no visible square vision mask, mobile readability, navigation and comfort |
| E1C | P1 | Server-authorized visibility comparison | A3; fixed geometry/camera; does not require D2 completion | Recipient-filtered snapshots and all derived state; bot parity |
| E1D | P1 | Combined social topology | E1A/B/C isolated evidence | Meaningful encounters, fair routes and no information leaks |
| E2 | P1 | One alternate sabotage and budget comparison | B2, A3 | Trace, counterplay, bounded impact, no role tell |
| E3 | P2 / conditional | Active Smuggler win experiment | E2 and human comprehension gate | Explicit provisional/commit rules, recovery, no ambiguous result |
| F0 | P1 | Procedural 3D character directional readability (front/side/back, turn and carry pose) | Independent, existing rig; evaluate at E1B zoom too | Facing recognition, same collider/role visibility, frame budget |
| F | P1 | Game feel and authored asset pass | Core-loop and graybox gates for expensive art | Device FPS, legibility, motion/audio accessibility, collider alignment |
| Later | P2 | Additional maps/roles, voice, cosmetics, progression | Voluntary rematch and release gates | Separate moderation/privacy/performance evaluation |

Basic input fixes, accessibility and confirmed action feedback can happen throughout; don't defer bugs until F. A3 recruitment can run in parallel, and human baseline is required before changing default rules. D1 can be developed in parallel with B/C if it is truly parity-only. Keep feature flags independently reversible. No major GLB art production before core-loop and map gates.

## A1 — synchronized pre-shift

Propose phase lobby → role_intro → shift → audit (optional) → shift → results. Initial duration 3000ms (compare 3–4s); server owns deadline, private roles and shared transition. Assign role and spawn, send authorized role, lock movement, interactions, audit, bot goal advancement and round timer during intro. At transition reset masks/sequence as appropriate, start departure clock once, reset bot timers at the same transition; all seats gain control together. Local Skip may dismiss art but cannot start the clock or unlock movement early. Do not require every client acknowledgement (background/stalled clients could deadlock a room); reconnect receives current phase and remaining intro/shift time. Accessible persistent role card remains available; respect reduced motion.

Touch points: src/shared/protocol.ts (Phase, RoomView, VERSION compatibility), src/shared/world.ts (duration), src/server/market-room.ts (phase timer, handlers, tick), src/client/main.tsx, play.tsx, ui/role-reveal.tsx, world-board.tsx (mount/state and input gating), src/server/market-room.test.ts, bots.test.ts, telemetry.ts/test and docs/product.md. Test delayed/reconnecting clients, intro skip, queued movement packets, host departure, both roles, bot-assisted and all-human, rematch and clock expiry. Record intro separately from round duration and first-action latency.

## A2 — arrival deliberation

Current action cooldown can be consumed while traveling. Use goal identity (action + target) and state travelling → considering → action; start sampled reaction on arrival, reset on meaningful target invalidation or departure beyond hysteresis. Do not resample every tick or indefinitely postpone a moving target. Preserve action cooldown where needed; apply the maximum of cooldown and arrival deadline rather than unintentionally stacking delays. Share/vote are separate non-spatial actions. Keep seed stream reproducible, same movement speed and validation for both roles. Compare Easy/Normal/Hard post-arrival delay p50/p95, rejected actions, first human meaningful action and duration. Do not require a minimum round time by deliberately preventing legitimate wins.

Touch points: bot-controller.ts, bot-navigation.ts, bots.test.ts, experiments/solo-bot-evaluation.mts; [bot plan](bots.md) has broader design.

## B1/B2 — cooperative cargo

Separate baseline cargo count from a proposed scaled profile:

| Seats | Baseline | Candidate order equivalents | Concurrent job opportunities |
| --- | --- | --- | --- |
| 4 | 3 | 4 | 2 |
| 6 | 3 | 5–6 | 3 |
| 8 | 3 | 7–8 | 4 |

For odd seat counts define and test an explicit profile rather than silently rounding; initial candidate 5→5, 7→7. These are hypotheses, not production requirements. First choose one exact count per seat for a reproducible scaled variant. Preserve shared six-minute limit and two swaps for first comparison; balance sabotage separately. Count alone may merely add repetitive work. Measure job distribution and meaningful choices, not just duration.

Make CargoProfile versioned and immutable per round; maintain stable crate IDs and separate identity from array index, deterministic spawn points with collision checks on both layouts, dynamic target/delivered count on HUD, objective, role reveal, results, practice/scene and server win condition. Inventory/wire/view, crate meshes, evidence keys, bots, load logic, telemetry and tests must not assume three unique seal shapes or exactly three IDs. Repeated seal shapes need distinct cargo IDs/labels. Validate 4–8 seats, both win paths, carry timeout, drop, reconnect and duplicate deliveries. Existing baseline remains selectable. Relevant files: shared/world.ts, shared/protocol.ts, server/market-room.ts, server/bot-controller.ts, client/scene.ts, play.tsx, ui/hud.tsx, ui/role-reveal.tsx, main.tsx and tests.

Then compare one optional dependency: prep pier as a time-limited shared bonus to loading, or read manifest as a useful inspection assist. Both roles can perform the legitimate action; solo progress remains possible, with no hard requirement for another player. Server owns reservation, completion, expiry and cooldown. If physical cooperation is unhelpful or frustrating, revert. Do not add a job solely to occupy idle players.

## C1/C2 — information and audit

For the first communication experiment implement C0's minimum quick claims and protected meeting as specified in [iteration 3](meeting-camera-research.md#c0--harbor-meeting). C1 extends that work; C2 retains the world-audit comparison after communication baseline. The proposals below are not simultaneous changes.

Separate three categories visibly, in the protocol and in memory:
- System fact: immutable authenticated event with authorized fields, e.g. seal mismatch verified.
- Private observation: only authorized observer, e.g. player seen near station during a window.
- Player claim: intentionally unverified statement, may be false; never stamp as verified merely because server accepted its syntax.

Start with mobile-accessible structured claims: Saw PLAYER near PLACE; I was at PLACE; Cargo ID looked wrong; I verified CARGO; Need help at PLACE; Follow me; Suspect PLAYER. Start smaller if usability requires. Select from validated room entities/places, not arbitrary text; server assigns author slot, timestamp, event ID and audience, validates phase, limits rate and retained count, prevents spoofing, allows local mute/report as appropriate. Do not auto-check claim truth against hidden data or expose privileged autocomplete. Make author/claim type clear with text and symbols; no required voice/free-text. Private and shared observations remain distinct. Use existing per-seat views. Add protocol types and tests, server handler, proposed client/ui/claims.tsx, evidence sheet and mobile control layout; document UX in [UI/UX](game-ui-ux.md).

Compare current 25s voting/20s pier closure against Harbor Office interaction (candidate 8–12s, one authorized player, once per round, no global freeze or forced closure). Log returns a partial time window/station, not actor identity. A system fact can be exact within its authorized scope; don't fabricate misleading facts merely to make evidence ambiguous. Define cancellation if actor leaves range, disconnects or phase changes; no duplicate token/commit on retries. Both roles may investigate when eligible. Compare evidence-to-claim latency, audit use and decisions, repair opportunity and whether Crew is penalized for investigation. Later compare team token separately. Retain original audit as baseline. No elimination or unavoidable punishment.

## E2/E3 — proactive Smuggler

Keep legitimate work available to both roles; reward timing, opportunity and deception rather than obvious station camping. Test one new sabotage (manifest smudge, temporary pier jam, or misleading route marker), then a budget comparison (candidate 4 points, swap 2, alternate 1). Each requires opportunity, bounded duration, partial trace, recovery, cooldown and server authorization. Preserve neutral public animations. Check dominant strategies, intentional stalling, accidental role tells, and clarity of counterplay. Do not introduce all four abilities at once.

Conditional later hybrid win variant: timeout OR two unresolved corruption strikes. Define a provisional loaded state, a visible 15s candidate verification window with inspection/recovery, committed valid vs corrupted cargo, strike cap and mutually exclusive outcome precedence. Current load rule blocks invalid seals; deliberately specify revised validation, target count, recovery and atomic commit before implementing. Do not allow unverified cargo to count toward Crew victory; resolve simultaneous timeout/delivery/strike deterministically. Show why result occurred, test both wins, ties/edge timing, disconnect and replay. Reject variant if it makes onboarding or fairness worse. Not a P0 requirement.

## Example round (illustrative, not current gameplay)

After shared intro, Ayu fetches a crate while Bima reads manifest and Noor prepares a pier. Ayu takes a short route and sees Noor near a stamp. A later inspection exposes a mismatch, not a culprit. Ayu claims she saw Noor; Noor states she was preparing the pier. Bima spends time at Harbor Office and finds a station time window, not an identity. The group decides whether to shadow a suspect or continue cargo. Sari, actually Smuggler, did legitimate work earlier and used a quieter route for sabotage. Sari may make a false claim or support an audit that directs attention elsewhere. Both teams keep meaningful actions after suspicion arises; no player is eliminated. This example assumes multiple candidate variants together for explaining the experience, not for initial A/B tests.

## Release boundaries

See [playtesting](playtesting.md#stage-two-experiment-protocol), [bot plan](bots.md#stage-two-implementation-gates), [level design](level-design.md#stage-two-information-topology). Promote only measured improvements; retain original controls and settings, mobile targets, reconnect/role privacy, resource caps and rollbacks. No engine rewrite, WebGPU/WASM rewrite, LLM/RL production bots, mandatory voice, many new roles or large map packs absent a measured need.

## Parallel long-term research

[Maritime campaign research](research/maritime/README.md) proposes a shared-core campaign and deduction modes, world port history and richer cargo/assets, and 8–12 chapter progression research. It does not replace the current queue or promote experimental defaults. The implementation tracker records actual shipped status; research specialists produce separate evidence-backed reports, then orchestrator/owner decide prototype packages and cost.

## Owner gameplay review — G0d (P0)

[Owner play feedback](review-owner-gameplay-2026-12-09.md) records a separate human-Smuggler session with three West Pier deliveries at 10/12/15s. Positive visual feedback; logistics loop felt too quick and lacked real challenges. Review root causes beyond bot speed: parallel workload, route dominance, optional job capacity, inbound/outbound order flow, recoverable obstacles and Smuggler opportunity. G0d is a P0 design review complementary to G0a/b/c, A3, B2, E1A and E2, not a new default or a campaign dependency. Test one change at a time, no artificial waiting/empty walking, role-specific human opportunities and enjoyment before promotion.

## Task-depth review: G0d refinement

[Core-loop and Task Design Library](research/maritime/reports/R-SYS-task-interactions.md) refines G0d: choose meaningful destinations/priority/recovery rather than additional buttons or timers. TL-X1a direct manifest (validate merged #33), then optional staging TL-X1b, bounded verify TL-X2, conditional cart TL-X3; separate waves, capacity, geometry and sabotage. G0 #33 and E2 #34 evidence does not establish fun or role balance. Human A3 and one-factor comparison remain prerequisites to promotion. No new default or campaign release commitment.
