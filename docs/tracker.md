# Work tracker

What is done and what is not, for every work package in the [advanced gameplay plan](advanced-gameplay-plan.md#dependency-aware-implementation-queue) and the [meeting, map and camera plan](meeting-camera-research.md#experiment-order-metrics-and-implementation-gates). Update this file in the same pull request that changes a package's status. Plans hold the specifications; this file holds status and evidence.

Last updated: 2026-12-09, with PR #38 (bounded bot share). Live build: `main`, deployed with `deploy/deploy.sh origin/main` after every merge.

Status values:

- **Done**: merged and deployed.
- **Done (experiment)**: merged behind a lobby option. The default rules are unchanged.
- **In progress**
- **Not started**
- **Blocked**: the Notes column says on what.

## Shipped

| ID | Scope | Status | PR | Evidence and notes |
| --- | --- | --- | --- | --- |
| Review | Crate stall, round story, phone camera and labels, one-tap host start | Done | #14 | [December review](review-2026-12-09.md). A dropped crate has a 12 s re-pickup hold. |
| A1 | Server-synchronized 3 s role intro | Done | #15 | Integration test: no input or actions during the intro, reconnect during the intro. |
| A2 | Arrival-based bot deliberation | Done | #16 | p50 after arrival: Easy 2.2 s, Normal 1.1 s, Hard 0.5 s. No role timing difference. ([solo bot evaluation](solo-bot-evaluation.md#arrival-deliberation-a2)) |
| A3 (harness) | Simulation matrix: seats, layouts, Smuggler seats, human proxies | Done | #17 | `experiments/bot-matrix.mts`, [simulation baseline](simulation-baseline.md). |
| B1 | Seat-scaled cargo ("Scaled" profile) | Done (experiment) | #18 | Participation up (8 seats: 2.9 → 6.7 seats load). Pacing unchanged, Crew wins every simulated round. |
| C0a | Harbor Meeting phase and clock: 45 s discussion, 15 s vote, 2 s result. M1 keeps the clock running, M2 pauses it. M0 pier audit stays the default. | Done (experiment) | #21 | Simulated-clock tests: clock policy, early finish, abstaining absent seats, boundary, one per round. 972-round `meeting` suite. No chat or claims yet. |
| C0b | Quick claims in meetings: was at, saw, crate looked wrong, need witness, suspect. Server-set author, reference validation, burst 3 then 1 per 1.25 s, 20 per seat, history of 50, dedupe by message ID, local mute, telemetry counts kinds only. | Done (experiment) | #22 | Simulated-clock tests cover validation, spoofed fields, rate limit, dedupe, stage gating and caps. Checked visually on desktop and phone. Bots do not claim yet (D2). |
| B2 | Pier prep jobs variant: 3 s timed load at an unprepared pier, and a 3 s preparation by any empty-handed player that gives instant loading for 40 s. Optional, both roles, cancelled by leaving, closure or investigation, paused by M2. Bots prep when idle. | Done (experiment) | #23 | Simulated-clock tests. 1,296-round `jobs` suite: 8 seats, Standard cargo, 2.8 → 7.3 seats contribute; 46% of preps are used with 3 crates and 87% with Scaled cargo. Crew still wins every round. |
| D1 | Utility and FSM bot refactor: goal tiers, one pacer, one station FSM in `src/server/bots/`. No behaviour change and no new bot information. | Done | #25 | `parity` suite, 5,184 rounds: every round identical before (`c1557f76beb2`) and after, including the per-intent trace digest, wait samples and stuck seconds. Reproduced independently by the integrator. 60-round solo evaluation identical. 25 tests pass. See [simulation baseline](simulation-baseline.md). |
| F0 | Directional readability for the procedural 3D character: nose, ears, hair, pack, belt, ground wedge, eased turning that keeps the last facing. Same for both roles, no collider, scale or movement change. | Done | #24 | `src/client/character.ts` and `scene.ts` only. 25 tests pass, build passes. Worker checked all eight directions with and without crates, and solo practice on desktop, phone portrait and phone landscape. Not verified: a second human tab, real Android or iPhone, p95 frame time, the 80% facing-recognition hypothesis. At desktop zoom avatars are about 25 px tall, so the wedge carries side facing until E1B. |
| E1B | Natural elevated follow camera on every screen: about 41 degree orthographic pitch, dead zone, eased and clamped follow, snap on respawn. New **Camera** setting, Standard (default) or Perspective. Station labels and name tags stay clear of the HUD and each other. Camera only: no server, shared or rule change, and not a secrecy boundary. | Done | #26 | Client only (`scene.ts`, `settings.ts`, `settings-dialog.tsx`). 25 tests, check and build pass after merging `main`. Reviewed in a one-human, three-bot Canal shift at 740 x 360, 375 x 812 and 800 x 500: no label or name tag under the HUD, overlapping or clipped. At desktop avatars are about twice their old size. Not verified: real Android or iPhone, p95 frame time, comfort and navigation testing, a matched-seed comparison with the old camera. Foreground occluder fading is not implemented. All tuning values are hypotheses. |
| G0 v1 | Cargo arrival "Waves" (three waves at 0:00, 1:20 and 2:40) and "Manifest orders" (each crate ordered to West or East) as two non-default lobby options, plus bot teammate etiquette: a bot leaves a free crate to a nearer human walking towards it. Etiquette is on by default for both roles and reads only bot flags and rounded positions. Protocol version 10. | Done (experiment) | #33 | Defaults for cargo arrival and orders are unchanged. 38 tests, check and build pass. Default parity: the 5,184-round `parity` suite gives trace digest `b8c6de4f`, identical to D1, reproduced by the integrator. [G0 pacing report](g0-pacing-report.md), 3,456 simulated rounds: default rounds 15 to 24 s. Etiquette raises the cooperative human Crew proxy from a meaningful step in 74% to 100% of rounds. Waves give about 170 s but seats are 93 to 95% idle, so they add waiting, not decisions. Orders add 1 to 3 s. The Smuggler wins 0 of 3,456 rounds. In the browser the default still ends at 0:14 for a human Smuggler. **This is not the gameplay fix**: the core loop is still too short. Not checked: the held-crate chip and crate arrow with a moving avatar, real phones. |
| G0 share | Bounded bot share while a human works, on by default: a bot leaves an eligible human a crate (entitlement `ceil(crates/seats)`, released after 30 s without a take) and does not start a new chain above its fair share (`1/seats + 0.25`). Bot policy only. No reaction-time change and no new information for bots. Revert is one constructor argument. | Done | #38 | 41 tests, check and build pass. The `parity` suite still gives digest `b8c6de4f` with share off, reproduced by the integrator. `g0-share` suite, 3,456 simulated rounds, reproduced: with a cooperative human Crew proxy the meaningful step rate stays 180 of 180 and rounds stay about 17 s, so it changes who works, not how much work there is. It helps a human Smuggler seat and waves most. Cost: idle human about +2 s. Default ON approved by the orchestrator after browser play (the last crate waited for a slower human until 0:29, not 0:14). **Evidence status:** R-QA-01 classes bounded share as a proposal with no external source. The evidence is our harness and play only. |

## Queue

| ID | Priority | Scope | Status | Depends on | Next step |
| --- | --- | --- | --- | --- | --- |
| G0 | P0 | Solo pacing with bots. G0a: Crew bots share the work with a human seat (bot policy, no rule change). G0b: cargo arrives in waves over the shift (rule variant, non-default). G0c: take E2 earlier for Smuggler leverage. | In progress | G0a: D1 (done). G0b: B1 (done), compare against Scaled cargo. G0c: E2. | G0 v1 shipped (PR #33): etiquette is on by default, waves and orders are experiments. The core loop is still too short, so G0 v2 is in progress. Order: G0a, then G0b, then E2, one factor at a time. Acceptance in the harness with a cooperative human proxy: median round above 2 minutes, the proxy completes at least one delivery step in most rounds, and the Smuggler wins a measurable share at Normal difficulty. Specified in the [UI and gameplay review](review-ui-gameplay-2026-12-09.md#proposed-package-g0-solo-pacing-with-bots). Next steps are in the [integrated plan](research/maritime/integrated-plan.md). |
| G0d | P0 review | Meaningful logistics loop and physical/operational obstacles; owner 15s result (OWNER-PLAY-001) | Not started | G0/A3 baseline; existing B2/E1A/E2; research parallel | [Owner gameplay review](review-owner-gameplay-2026-12-09.md): diagnose short parallel jobs, compare one obstacle/workflow variable at a time, both human roles and all-human; not artificial delays. |
| A3 (human) | P0 | First active human baseline | Not started | Recruited groups, real devices | Run 4-seat sessions on desktop, Android and iPhone using [playtesting](playtesting.md#stage-two-experiment-protocol). Required before any default rule change. |
| C0c | P0 experiment | Optional free text in private-room meetings | Blocked | C0b (done), a working moderation and report workflow | Keep disabled until report handling, retention and consent are defined. |
| M0b / M3 / M4 | P0 experiment | Matched meeting without communication; text variant; Skip ballot | Not started | C0b (done); M3 also needs C0c | M0b and M4 can be added as investigation variants. Both need human sessions to mean anything. |
| C1 | P1 | Extend structured claims beyond meetings | Not started | C0b (done) | Decide the audience rules for in-world claims. |
| C2 | P1 | Harbor Office world audit and consequence alternatives | Not started | A3, C0/C1 | |
| D2 | P1 | Bot memory, calling audits and meetings, template claims | Not started | D1 (done), C0b (done); authorized observation (E1C) before eyewitness claims | Bots currently vote but never call an audit or meeting. |
| E1A | P1 | Geometry-only graybox comparison (Twin Loops) | Not started | A3 | |
| E1C | P1 | Server-authorized visibility | Not started | A3 | All online positions are still sent to every client. |
| E1D | P1 | Combined social topology | Not started | E1A, E1B (done), E1C | |
| E2 | P1 | One alternate sabotage and a budget comparison | Not started | B2 (done), A3 | The next rules lever for Smuggler win chances, which are 0 in every simulated round so far. |
| E3 | P2 | Active Smuggler win condition | Not started | E2, human comprehension gate | |
| F | P1 | Game feel and authored assets | Not started | Core-loop and graybox gates | |

## Verification still outstanding

These are not code packages, but releases and promotions depend on them.

- No human playtests yet: no comprehension, fun or role-balance data. Every simulated round so far is a Crew win.
- Phone layouts are checked only in a headless browser. Real Android and iPhone checks are pending: full screen, landscape, keyboard and IME, frame time.
- Load test of 1, 5 and 10 rooms: the harness (`experiments/load-test.mts`) and a local baseline are done (PR #28, [load test](load-test.md)). The baseline ran on a laptop and does not represent the VPS. The production run is pending the owner's approval and an idle window. Do not set `METRICS=1` on the host or run the harness against production until then.
- Client-side telemetry is not built. Server telemetry records layout, cargo profile, investigation variant, intro and bot fields.

## Parallel research (not shipped work)

[Maritime research tracker](research/maritime/tracker.md) tracks the owner-directed campaign/port-history/asset research separately. Draft, catalog and role briefs are seeded; specialist work is unassigned. No new gameplay packages are authorized by that draft. Keep the existing queue and verification gates; orchestrator integrates accepted findings and owner-approved prototype scope in later PRs.

## G0d task interaction research (proposal)

[Core-loop and Task Design Library](research/maritime/reports/R-SYS-task-interactions.md) reviews both recent Deep Research directions, merged specialist reports #30–32, G0 v1 #33 and open E2 #34. At cfa05cf, R-INT #35 is merged and owns canonical ordering and research assignments. G0d remains a review/prototype hypothesis, not shipped behaviour. Validate manifest orders rather than implement again; isolate optional staging, verification, shared capacity, cart, waves and disruption. No promotion based only on duration; A3 human evidence remains required. See latest reconciliation in the report. No status promotion here.
