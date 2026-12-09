# Gameplay design — cooperative logistics with deception

Status: hypothesis backlog; [product.md](product.md) remains current rules. Baseline: 4–8, 6 minutes, one Smuggler, three crates, two seal swaps, one 25s pier audit with 20s closure, no elimination, no in-game voice. Potential idle work, overly deterministic evidence, open visibility, limited sabotage and audit cost are inferred, not measured.

## Job loop

Fetch → verify seal/weight/manifest → choose route → prepare pier → load. Parallel jobs (station prep, route clearance, checking manifest, observation) should help the team, not be mandatory busywork. Crew and Smuggler perform legitimate work using similar animations. Each task needs a clear verb and state. Avoid forced class assignment at first.

| Players | Experimental workload |
| --- | --- |
| 4 | One chain plus one optional prep/observation job; avoid bottlenecks |
| 6 | Parallel cargo chain, route preparation, floating helper/observer, Smuggler blending in |
| 8 | Two concurrent orders or two pier preparation jobs; avoid waiting for one station |

Keep no elimination. The role must be fun even after sabotage resources run out: misdirection, route choices and claims remain relevant. Crew wins by loading target before departure; Smuggler wins by delaying. Keep these goals stable for first experiments.

## Sabotage economy (test against baseline)

Try budget 3–4 points, costs: seal swap 2; falsify manifest 1; jam stamp table 1; reroute marker 1. Prototype one alternative at a time. Every sabotage requires a believable opportunity, server-side eligibility and an observable but incomplete trace. Provide repair/alternate path, cooldown, maximum duration and bounded charges. Prevent lockouts, unbounded delays and accidental tells. Test if a single strategy dominates.

## Evidence and communication

Distinguish observation claims (player-authored, may be false), cargo evidence (a known seal mismatch), and system logs (verified station/time window). Example: a player claims they saw Noor near East Stamp; another finds a triangle crate with circle seal; an audit confirms stamp used in a time window, not the actor. Do not make verified facts editable or expose full truth via client state. Quick claims: Saw [player] near [place]; Crate [symbol] mismatched; I was at [place]. Include rate limits, clear author and reporting/mute controls before broader groups. No required free-text or voice. Keep current evidence share intact in baseline.

| Audit variant | Cost | Reward |
| --- | --- | --- |
| Baseline | clock runs during vote and closure | pier log |
| Team token | spend limited shared token; explicit timing rules | station time window |
| World audit | 8–12s proposed inspection at Harbor Office, world continues | partial log |

World audit is a promising experiment, not a replacement until tested. Clearly explain cost and effect; ensure audit does not disproportionately punish Crew. Voting need not eject people; compare suspect claims and pier decisions without eliminating players.

## Replayability

Test roughly 4–5, 5–7, 7–8 minute conditions as workload experiments, not universal ideal durations. Introduce at most 1–2 modifiers initially (eventually 2–3): fragile/oversized cargo, bridge closure, busy weighhouse, fog, missing manifest section, different departure pier, short lantern outage. Each must alter decisions and have readable counterplay; never obscure essential UI. Use server seed/config ID, deterministic tests, versioned room configuration, and clear start-of-round explanation. Avoid forcing repeat play with manipulative rewards; use voluntary rematch and memorable stories.

## Invariants and test cases

Server owns job progress, cargo ownership, proximity, valid role, charges, time, votes, evidence and outcomes. No duplicate loads or negative charges; reconnect restores current phase and held cargo; timeouts release abandoned jobs. Filter hidden data by recipient; results reveal roles only after round. Validate 4/6/8-player configurations, both win paths, ties, no-vote, disconnection, malicious or duplicate action and late action. Do not infer balance from one group or win rate alone. Compare baseline and one variation using [playtesting.md](playtesting.md).

## Stage-two design decisions

See [advanced gameplay plan](advanced-gameplay-plan.md) for the current sequence, concrete variants, failure modes and test dependencies. Keep existing round rules as baseline. Use shared pre-shift intro, then separately compare seat-scaled cargo count and optional job assistance. Keep timeout-only Smuggler win during these tests. The hybrid corrupted cargo condition is a later conditional experiment, requiring explicit provisional load/recovery/commit states because current load rejects invalid seals. The first communication candidate is C0 Harbor Meeting, compared against existing vote/closure; retain Harbor Office as C2 world-audit alternative. Claims are unverified; system facts are accurate within authorized scope. No new behavior is established by this plan.

## Stage-three meeting design

See [C0](meeting-camera-research.md#c0--harbor-meeting) for one evidence-gated meeting, protected discussion, quick claims, optional meeting-only private-room text, vote East/West (Skip tested separately), independently compared clock pause and no elimination. Keep the current audit consequence for initial comparisons. No suspect restriction until both roles have legitimate station use and counterplay. B2 remains parallel; compare each rules change separately. C1 extends quick claims, C2 tests investigation consequences/world audit.

## Reusable maritime interactions

See [reviewed task library](research/maritime/reports/R-SYS-task-interactions.md). Contextual pickup/drop/dispatch remain simple. Prototype destination matching (merged experiment #33), recoverable staging separately, bounded verify without bypassing seal checks, and shared cart only if justified. Same role-neutral work, recoverable errors, meaningful alternatives and solo fallback. Cargo waves require productive work between arrivals; no forced delay, partner lock or routine modal puzzles. Distinguish campaign scoring from deduction outcomes.
