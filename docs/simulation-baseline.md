# Simulation baseline (A3) — 9 December 2026

Work package A3 from the [advanced gameplay plan](advanced-gameplay-plan.md#dependency-aware-implementation-queue). This is a reproducible baseline of the current rules (protocol version 5, with the shared intro from A1 and arrival deliberation from A2) before any workload or audit variant. It used simulated policies, not people. The human baseline is still to come: see [Human baseline](#human-baseline).

## Method

`experiments/bot-matrix.mts` runs the real `MarketRoom` and `BotController` with a simulated 50 ms clock. It starts one worker process for each seat count, because `MIN_PLAYERS` is read at import. One seat is a scripted **human proxy**. The other seats are bots. The script runs each round through the shared intro (excluded from durations), up to six minutes, and records:

- winner, duration and first delivery;
- swaps, findings, shares, audits and carry timeouts;
- how many seats loaded a crate, and how many loads the proxy made;
- refused actions;
- the full round story.

| Axis | Values |
| --- | --- |
| Seats | `smoke`: 4, 5, 6, 7, 8. `baseline`: 4, 6, 8. `difficulty`: 4 |
| Layout | Compact, Canal (`difficulty` suite: Canal only) |
| Bot difficulty | Normal; `difficulty` suite: Easy, Normal, Hard |
| Smuggler seat | Rotated across every seat |
| Crew proxy | `idle`; `cooperative` (bot brain at Normal pace); `suspicious` (cooperative, and calls an audit as soon as evidence is shared) |
| Smuggler proxy | `idle`; `cooperative` (bot Smuggler); `hoarder` (always carries a free crate, sets it down a second before the carry limit, takes another) |
| Cargo | Standard; `smoke` and `cargo` suites: Standard and Scaled |
| Seeds | Paired across policies: 1 (`smoke`), 3 (`baseline`, `cargo`), 5 (`difficulty`) |

Commands, from the repository root, at commit `0fa449a70734` on Node 24.19.0:

```sh
npx tsx experiments/bot-matrix.mts smoke > /tmp/matrix-smoke.json            # 180 rounds, 4–8 seats
npx tsx experiments/bot-matrix.mts baseline > /tmp/matrix-baseline.json      # 324 rounds
npx tsx experiments/bot-matrix.mts difficulty > /tmp/matrix-difficulty.json  # 180 rounds
npx tsx experiments/bot-matrix.mts cargo > /tmp/matrix-cargo.json            # 648 rounds, both cargo profiles (B1)
npx tsx experiments/bot-matrix.mts meeting > /tmp/matrix-meeting.json        # 972 rounds, M0 / M1 / M2 (C0a)
npx tsx experiments/bot-matrix.mts jobs > /tmp/matrix-jobs.json              # 1,296 rounds, Standard vs Pier prep jobs (B2)
npx tsx experiments/bot-matrix.mts parity --summary                          # 5,184 rounds, every difficulty and variant (D1)
```

Each output file records the suite, the commit, the Node version and every round with its story. All three suites together run in well under a minute.

## Results

**Every one of the 684 rounds was a Crew win, and no action was refused.** The smoke suite completed at 5 and 7 seats as well. The tables cover the 504 rounds in the `baseline` and `difficulty` suites.

### Seats and layout, Crew proxy with a bot Smuggler

| Seats | Layout | Rounds | Median duration | Range | Seats that loaded a crate (mean) | Swaps per round (mean) | Rounds without a swap |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 4 | Compact | 27 | 15.2 s | 10.6–21.9 s | 2.3 of 4 | 0.85 | 4 |
| 4 | Canal | 27 | 24.4 s | 15.2–27.9 s | 2.1 of 4 | 0.93 | 2 |
| 6 | Compact | 45 | 13.3 s | 8.6–19.1 s | 2.8 of 6 | 0.56 | 20 |
| 6 | Canal | 45 | 18.6 s | 13.8–27.6 s | 2.4 of 6 | 0.56 | 20 |
| 8 | Compact | 63 | 8.9 s | 8.7–18.6 s | 2.9 of 8 | 0.40 | 38 |
| 8 | Canal | 63 | 13.2 s | 12.4–40.6 s | 2.7 of 8 | 0.40 | 38 |

More seats make the round shorter. They also reduce the share of seats that do any cargo work, and the Smuggler often never touches a crate. At 8 seats, more than five seats never load anything and 60% of rounds have no swap at all.

### Smuggler proxy (4, 6 and 8 seats)

| Policy | Layout | Rounds | Median duration | Range | Crew wins |
| --- | --- | --- | --- | --- | --- |
| Idle | Compact | 9 | 8.9 s | 8.6–11.2 s | 9 |
| Idle | Canal | 9 | 14.4 s | 12.4–15.3 s | 9 |
| Cooperative (bot Smuggler) | Compact | 9 | 10.9 s | 8.8–20.1 s | 9 |
| Cooperative (bot Smuggler) | Canal | 9 | 14.9 s | 12.7–19.4 s | 9 |
| Hoarder | Compact | 9 | 31.4 s | 30.6–32.1 s | 9 |
| Hoarder | Canal | 9 | 35.5 s | 34.1–36.0 s | 9 |

Holding crates is the strongest delay among these policies, and it buys about 20 seconds against a six-minute clock. The 12 second re-pickup hold from the [December review](review-2026-12-09.md) works: a freed crate goes to another seat.

### Audit cost

Paired with the same seeds and Smuggler seat, a suspicious proxy that called an audit lengthened the round by a median of 2.8–5.8 seconds. The vote ends early once every seat has voted, and bots vote within their reaction time. Audits never changed the winner.

### Difficulty (4 seats, Canal, idle Crew proxy)

| Difficulty | Median duration | Range | Median first delivery |
| --- | --- | --- | --- |
| Easy | 27.1 s | 26.1–36.2 s | 14.8 s |
| Normal | 19.2 s | 17.9–26.9 s | 11.2 s |
| Hard | 15.2 s | 14.1–22.8 s | 9.3 s |

## B1: scaled cargo

The `cargo` suite repeats the baseline suite (4, 6 and 8 seats, both layouts, Normal, 3 seeds, every Smuggler seat and proxy) with both cargo profiles, paired by seed. It ran on the B1 branch with the same harness: 648 rounds, all Crew wins, no refused actions. The `smoke` suite also passed at 5 and 7 seats, with 3 to 8 crates.

Crew proxy with a bot Smuggler:

| Seats | Layout | Median duration, Standard → Scaled | Seats that loaded, Standard → Scaled | Swaps per round, Standard → Scaled | Rounds without a swap, Standard → Scaled |
| --- | --- | --- | --- | --- | --- |
| 4 | Compact | 15.2 → 19.1 s | 2.3 → 2.7 of 4 | 0.85 → 1.15 | 4 → 0 of 27 |
| 4 | Canal | 24.4 → 27.1 s | 2.1 → 2.7 of 4 | 0.93 → 1.19 | 2 → 0 of 27 |
| 6 | Compact | 13.3 → 17.9 s | 2.8 → 4.7 of 6 | 0.56 → 1.11 | 20 → 0 of 45 |
| 6 | Canal | 18.6 → 25.4 s | 2.4 → 4.7 of 6 | 0.56 → 1.11 | 20 → 0 of 45 |
| 8 | Compact | 8.9 → 18.6 s | 2.9 → 6.7 of 8 | 0.40 → 1.06 | 38 → 0 of 63 |
| 8 | Canal | 13.2 → 24.9 s | 2.7 → 6.7 of 8 | 0.40 → 1.08 | 38 → 0 of 63 |

Scaled cargo meets its participation goal: most seats load a crate, and the Smuggler always gets a chance to swap. It does not fix pacing: rounds stay under 45 seconds and the Crew still wins every round. A hoarding Smuggler still buys only about 20 seconds (median 33.1 s with Standard, 34.2 s with Scaled). As the plan warned, more crates alone mostly add parallel trips. Keep Standard as the default until human sessions compare both profiles, and take on B2 (one optional dependency) as a separate comparison.

## C0a: Harbor Meeting

The `meeting` suite repeats the baseline axes (4, 6 and 8 seats, both layouts, Normal, 3 seeds, every Smuggler seat and proxy) for M0, M1 and M2: 972 rounds, all Crew wins, no refused actions. Bots wait through discussion and vote as soon as voting opens. When the suspicious proxy called an investigation (47 of 90 rounds per variant):

| Variant | Median investigation length | Median time added to the round (paired) | Crew wins |
| --- | --- | --- | --- |
| M0 pier audit | 1.4 s | 4.0 s | 90 / 90 |
| M1 meeting, clock running | 48.4 s | 51.0 s | 90 / 90 |
| M2 meeting, clock paused | 48.4 s | 51.0 s | 90 / 90 |

Wall time is the same for M1 and M2, because these rounds end long before departure. Bots do not discuss, so this measures cost and correctness only, not the value of discussion. That needs C0b claims and human groups.

## B2: pier prep

The `jobs` suite runs 4, 6 and 8 seats on both layouts at Normal, with 3 seeds, every Smuggler seat and every proxy. It covers Standard and Pier prep jobs under both cargo profiles: 1,296 rounds, all Crew wins, no refused actions. Crew proxy with a bot Smuggler:

| Cargo | Seats | Median duration, Standard → Pier prep | Seats that loaded or prepared, Standard → Pier prep | Preparations followed by a load there within 40 s |
| --- | --- | --- | --- | --- |
| Standard | 4 | 19.0 → 21.0 s | 2.2 → 3.2 of 4 | 78% |
| Standard | 6 | 14.4 → 17.4 s | 2.6 → 5.2 of 6 | 54% |
| Standard | 8 | 12.7 → 14.8 s | 2.8 → 7.3 of 8 | 46% |
| Scaled | 4 | 22.1 → 26.2 s | 2.7 → 3.3 of 4 | 74% |
| Scaled | 6 | 20.1 → 23.9 s | 4.7 → 5.3 of 6 | 90% |
| Scaled | 8 | 20.8 → 24.4 s | 6.7 → 7.3 of 8 | 87% |

Pier prep spreads work across almost every seat. With three crates at 8 seats, though, more than half of the preparations go unused. Idle bots keep preparing piers, which the plan warns is busywork. With Scaled cargo most preparations pay off. The hoarding Smuggler proxy still loses every round (median 34.8 s). Pacing and role balance do not change. Compare Pier prep with Scaled cargo in human sessions before deciding anything. If people find it a chore, revert it.

## D1: bot refactor parity

D1 restructured the bots into a utility-scored goal selector over small per-goal state machines ([goal selector](bots.md#goal-selector-and-state-machines-d1)) with no intended behaviour change. The check is the A3 harness on fixed seeds, run on the commit before the refactor (`c1557f76beb2`, Node 22.22.2) and after it. The harness gained trace output for this: every round records `trace` (an FNV-1a digest of every bot intent in order, with its timestamp), `waits` (each decision's wait since arrival or trigger), `stuckSeconds` and the refused-action count, and `--summary` prints the table below.

```sh
npx tsx experiments/bot-matrix.mts parity --summary   # aggregate table, with a digest over all rounds
npx tsx experiments/bot-matrix.mts parity > /tmp/parity.json   # every round, including traces and stories
npx tsx experiments/solo-bot-evaluation.mts > /tmp/solo.json   # the 60 idle-human rounds, with traces
```

The `parity` suite is 5,184 rounds: 4, 6 and 8 seats, both layouts, Easy, Normal and Hard, both cargo profiles, M0 pier audit and M2 meeting, Standard and Pier prep jobs, every Smuggler seat and proxy policy, 2 seeds. It exercises every goal: take, weigh, stamp, drop, load, prep, share and vote.

**Pass thresholds** (set before the run, for any later change that claims parity). Exact equality is the goal, so a trace digest that differs on any round is investigated. A change that is meant to alter behaviour must instead stay within: role win counts equal; median round duration within 0.5 s; station wait p50 within 100 ms and p95 within 150 ms; mean seats that loaded and mean swaps within 0.05; stuck seconds within 10%; refused actions zero.

**Result.** Before and after are identical: the digest over all rounds is `b8c6de4f` on both builds, and a field-by-field comparison of the 5,184 rounds (winner, durations, swaps, findings, shares, loads, preparations, round story, every wait sample, every intent digest, stuck seconds, refused actions) found no difference. The 60-round solo evaluation (690 deliberation samples) is also identical. Every difference against the thresholds is therefore zero.

| Difficulty | Rounds | Crew wins | Median round | Seats that loaded (mean) | Swaps (mean) | Shares (mean) | Preparations (mean) | Carry timeouts |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Easy | 1,728 | 1,728 | 25.95 s | 3.86 | 0.74 | 0.74 | 1.59 | 51 |
| Normal | 1,728 | 1,728 | 19.95 s | 3.94 | 0.76 | 0.76 | 1.77 | 74 |
| Hard | 1,728 | 1,728 | 15.90 s | 3.87 | 0.78 | 0.78 | 1.68 | 157 |

Arrival-to-action timings, in milliseconds, identical before and after (compare the [A2 table](solo-bot-evaluation.md#arrival-deliberation-a2), which used 60 rounds):

| Difficulty | Station actions | Station wait p50 / p95 | Share wait p50 | Vote wait p50 | Stuck seconds | Refused actions |
| --- | --- | --- | --- | --- | --- | --- |
| Easy | 33,126 | 2,000 / 2,600 | 1,800 | 2,000 | 318 | 0 |
| Normal | 33,548 | 1,000 / 1,300 | 1,000 | 1,000 | 1,169 | 0 |
| Hard | 33,435 | 500 / 1,000 | 400 | 500 | 968 | 0 |

A stuck second is a one-second window in which a bot held a movement mask and a shift was running but it moved less than 0.1 units. It is a pre-existing baseline, not a measure introduced by D1: a bot that waits for another seat to clear a station counts. D1 neither adds nor removes any. Bot CPU per decision is about 0.9 to 1.0 microseconds before and after (300,000 decisions, one bot walking), which is negligible next to the 50 ms tick.

Limits: parity on simulated policies shows the refactor kept the same decisions on these seeds and configurations. It does not show the bots are good, and every simulated round is still a Crew win. The hidden-information boundary is unchanged: the controller still receives only `BotObservation`, and no new field was added to it.

## G0: cargo waves, manifest orders and bot etiquette

The `g0` suite (3,456 rounds) measures cargo waves (O1), manifest orders (O2) and bot teammate etiquette alone and combined, with idle and cooperative human proxies, human Crew and human Smuggler. Full tables, method, limits and the verified timing breakdown of the default are in the [G0 pacing report](g0-pacing-report.md). Headlines, human Crew with a cooperative proxy, medians:

| Cell | Round | Rounds under 30 s | Proxy completes a meaningful step |
| --- | --- | --- | --- |
| Default | 17.4 s | 173 of 180 | 134 of 180 |
| Etiquette only | 16.9 s | 174 of 180 | 180 of 180 |
| Orders only | 18.4 s | 170 of 180 | 135 of 180 |
| Waves only | 170.3 s | 0 of 180 | 131 of 180 |
| Waves, orders and etiquette | 171.3 s | 0 of 180 | 178 of 180 |

Waves set the round length (the last wave lands at 2:40) but seat time stays 93 to 95% idle. Etiquette gives the human work. Orders add little time. The Crew still won every round. The `parity` suite still gives digest `b8c6de4f` with etiquette off, so the default bot behaviour is unchanged.

## What this supports

- Under the current rules no tested Smuggler policy comes close to winning. Rounds last seconds, not minutes, at every seat count. This supports moving to **B1 (seat-scaled cargo count)** as the next comparison, run against this baseline with the same suites.
- Participation falls as seats rise, and the Smuggler often has no crate to swap at 6 and 8 seats. Report `seatsThatLoaded` and swaps per round for every B1 variant.
- The audit is cheap in a bot-filled room and rarely matters. Revisit it in C2 once claims exist, not before.

## Limits

Policies are scripts, not models of people. Bots vote fast, so the audit cost here is a lower bound for human rooms. The simulator is deterministic for a given commit, seed and config, but it does not model network delay or human reaction time. No result here estimates fun, comprehension or real role balance. The paired seeds give comparisons, not statistics.

## Human baseline

A3's other half is the first active human baseline: 4-seat groups on desktop and real Android and iPhone devices, all-human and solo with bots, on both layouts in alternating order. Use the [playtest protocol](playtesting.md#stage-two-experiment-protocol) and the telemetry already recorded on the server (`round_start` with `introMs`, layout and bot fields). This needs recruited players. It has not been run.
