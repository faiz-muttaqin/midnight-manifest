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

## Step 1g: the Port shift profile

The `port-control` and `port-arms` suites run rounds to the six-minute departure and add orders-stream, quota and Smuggler-opportunity metrics. The default still ends in 17 to 29 s with a 0% Smuggler win share. The Port shift preset runs the full six minutes with 1.1 open orders per seat, 1.1 s per seat with no job, and a simulated Smuggler win share of 47% (human Crew, cooperative proxy), tuned by the quota margin and not evidence about people. Method, contract, component evidence and limits are in the [G0 pacing report](g0-pacing-report.md#step-1g-the-port-shift-profile-experiment-owner-decision-required).

## What this supports

- Under the current rules no tested Smuggler policy comes close to winning. Rounds last seconds, not minutes, at every seat count. This supports moving to **B1 (seat-scaled cargo count)** as the next comparison, run against this baseline with the same suites.
- Participation falls as seats rise, and the Smuggler often has no crate to swap at 6 and 8 seats. Report `seatsThatLoaded` and swaps per round for every B1 variant.
- The audit is cheap in a bot-filled room and rarely matters. Revisit it in C2 once claims exist, not before.

## Limits

Policies are scripts, not models of people. Bots vote fast, so the audit cost here is a lower bound for human rooms. The simulator is deterministic for a given commit, seed and config, but it does not model network delay or human reaction time. No result here estimates fun, comprehension or real role balance. The paired seeds give comparisons, not statistics.

## Human baseline

A3's other half is the first active human baseline: 4-seat groups on desktop and real Android and iPhone devices, all-human and solo with bots, on both layouts in alternating order. Use the [playtest protocol](playtesting.md#stage-two-experiment-protocol) and the telemetry already recorded on the server (`round_start` with `introMs`, layout and bot fields). This needs recruited players. It has not been run.

## E2: station jam

The `jam` suite compares the current seal swaps with swaps plus the station jam ([rules](product.md)), paired by seed, seat count, layout, Smuggler seat and proxy policy: 4, 6 and 8 seats, both layouts, Normal, 5 seeds, every Smuggler seat and every proxy policy, 1,080 rounds. No action was refused and no round was a Smuggler win, in either mode. Run on the E2 branch (protocol version 10, repeated after the G0 merge with identical results).

```sh
npx tsx experiments/bot-matrix.mts jam > /tmp/matrix-jam.json                      # every round, with jam logs and stories
npx tsx experiments/bot-matrix.mts jam --jam-table > /tmp/matrix-jam.md            # the evidence tables
npx tsx experiments/bot-matrix.mts jam --jam-tier=28 --jam-table                   # ablation: Smuggler bot jams below fetching
```

Each round also records `jams`, `jamAttempts`, `jamOpportunities` (episodes where the Smuggler seat stood at a station with empty hands, budget and no cooldown), `unobservedOpportunities` (no other seat within 6 units), `repairLatencyS`, `jamLifetimeS`, `refusedAtJam` and `repairSeatSeconds`. The default rules are unchanged: the parity suite gives the same digest (`b8c6de4f`) and the same per-difficulty table as `main`.

Cooperative proxy (a bot brain at Normal pace) in both roles, seconds. The change is jam minus seals for the same seed:

| Proxy is | Seats | Layout | Pairs | Round p10 / median / p90, seals | Round p10 / median / p90, jam | Change, median / mean | Smuggler wins, jam | Jams repaired | Repair latency, median | Repair seat-seconds per jam |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Crew | 4 | compact | 15 | 10.8 / 14.1 / 19.6 | 11.2 / 11.7 / 12.4 | -2.2 / -3.1 | 0 of 15 | 15 of 15 | 5.6 | 4.7 |
| Crew | 4 | canals | 15 | 15.2 / 18.9 / 26.6 | 15.2 / 15.4 / 16.1 | -3.5 / -5.0 | 0 of 15 | 15 of 15 | 8.3 | 4.8 |
| Crew | 6 | compact | 25 | 8.6 / 9.1 / 17.1 | 8.8 / 11.1 / 11.6 | +0.0 / -1.4 | 0 of 25 | 15 of 25 | 5.6 | 7.5 |
| Crew | 6 | canals | 25 | 13.8 / 14.4 / 25.6 | 14.1 / 14.7 / 15.2 | +0.0 / -3.3 | 0 of 25 | 19 of 25 | 8.3 | 6.3 |
| Crew | 8 | compact | 35 | 8.3 / 8.8 / 16.4 | 8.3 / 8.9 / 11.6 | +0.0 / -1.1 | 0 of 35 | 15 of 35 | 5.6 | 7.8 |
| Crew | 8 | canals | 35 | 12.3 / 12.7 / 38.1 | 12.4 / 13.2 / 14.4 | +0.0 / -4.2 | 0 of 35 | 23 of 35 | 8.0 | 10.8 |
| Smuggler | 4 | compact | 5 | 10.9 / 14.3 / 20.1 | 10.9 / 11.6 / 11.8 | -2.7 / -3.2 | 0 of 5 | 5 of 5 | 6.0 | 5.3 |
| Smuggler | 4 | canals | 5 | 14.9 / 18.4 / 19.4 | 14.9 / 15.3 / 15.6 | -3.1 / -2.2 | 0 of 5 | 5 of 5 | 9.5 | 5.2 |
| Smuggler | 6 | compact | 5 | 8.8 / 12.8 / 14.1 | 11.1 / 11.2 / 11.7 | -1.2 / -0.3 | 0 of 5 | 5 of 5 | 5.7 | 11.0 |
| Smuggler | 6 | canals | 5 | 14.4 / 18.4 / 19.4 | 14.7 / 14.9 / 15.3 | -3.4 / -2.2 | 0 of 5 | 5 of 5 | 9.5 | 8.2 |
| Smuggler | 8 | compact | 5 | 8.8 / 12.4 / 14.1 | 11.1 / 11.2 / 11.7 | -0.9 / -0.2 | 0 of 5 | 5 of 5 | 5.7 | 14.9 |
| Smuggler | 8 | canals | 5 | 12.7 / 18.4 / 19.4 | 13.6 / 14.1 / 14.3 | -4.8 / -2.6 | 0 of 5 | 5 of 5 | 8.2 | 12.8 |

Reading the table:

- **Opportunities, attempts and jams.** With the jam-first bot every round has exactly one opportunity, one attempt and one jam, in the opening seconds, when the nearest station is out of sight. A second jam never happens: the 25 s cooldown is longer than any round here (median 8.9 to 15.4 s). No attempt was refused. A jam never lasted longer than 10.3 s on the departure clock.
- **Recovery.** Jams are cleared by a repair in 7.9 s (Crew proxy) and 7.1 s (Smuggler proxy) at the median, mostly walking time. 102 of 150 jams in rounds with a Crew proxy were repaired. The rest outlived the round. Time lost per jam is small: no Crew seat was refused at a jammed station, and the paired round-length change is a median of 0.0 to -4.8 s and a mean of -0.2 to -5.0 s.
- **A jam is weaker than a swap here.** Against a Smuggler that does no sabotage (paired, 5 seeds per row), a swap adds 3.1 to 6.0 s at the median (mean 2.4 to 3.9 s). A jam adds 0.0 to 2.3 s (mean 0.2 to 2.6 s). Because the bot spends its first action on a jam, it makes no swap in jam mode (0.00 swaps per round, against 0.47 with seals), so rounds get shorter, not longer.
- **Why so few chances.** Every station is within six units of a seat that is fetching or carrying for most of a round. The opening is the only moment a station is unwatched. Requiring a crate to be in transit before jamming (a temporary variant, not kept) gave zero jams in all 540 jam-mode rounds. Under the fetch-first ordering (`--jam-tier=28`) there were 0.03 jams per Crew-proxy round (4 of 150), none repaired before the round ended, and rounds equal the seals mode.
- **Idle and hoarding proxies.** An idle or hoarding Smuggler proxy never jams, so those rows equal the seals rows. An idle Crew proxy at 4 seats on Canal market lengthened the median round from 19.3 s to 31.1 s, because no seat repaired the jam and the three bots waited it out. At 4 seats on Compact market it added 2.4 s at the median. At 6 and 8 seats other bots repaired the jam and the median change was 0.0 to -4.7 s.
- **Wave profile.** Cargo waves and manifest orders were not on `main` when this suite was first run. They are measured in [E2 with cargo waves](#e2-with-cargo-waves-and-manifest-orders). After merging them the `jam` suite above gives the same result for all 1,080 rounds, and the parity digest is still `b8c6de4f`.

This is simulation with scripted seats, not evidence about people. Whether a watching crew, a repair detour and a station log create suspicion and counterplay is a question for human sessions.

### E2 with cargo waves and manifest orders

The `jam-g0` suite runs the jam and seal swaps under **Waves** with **Any pier** and with **Manifest orders** (G0). It covers 4, 6 and 8 seats, both layouts, Normal, 5 seeds, every Smuggler seat, and an idle and a cooperative proxy: 1,440 rounds, paired by seed. No Smuggler won, and no action was refused except jam refusals (122, see below). Protocol version 11.

```sh
npx tsx experiments/bot-matrix.mts jam-g0 --jam-table > /tmp/matrix-jam-g0.md                  # tables per profile
npx tsx experiments/bot-matrix.mts jam-g0 --jam-cooldown=45000 --jam-table                      # ablation (also --jam-ms=, --jam-tier=)
```

Cooperative proxy, jam mode, 4/6/8 seats and both layouts together (150 rounds with a Crew proxy, 30 with a Smuggler proxy per row). Round length is gated by the last wave at 160 s, so "time lost" is also measured as the time from the last wave to the last load:

| Profile | Cooldown / duration | Proxy | Round median (p10 to p90), s | Change vs seals, median (mean), s | Jams / round | Rounds with 2+ jams | Repair latency, median | Jammed share of the clock | Rounds with 2+ opportunities | Smuggler wins |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Waves, any pier | 25 s / 20 s (current) | Crew | 173 (169 to 174) | +2.2 (+0.6) | 4.00 | 100% | 7.1 s | 17% | 100% | 0 of 150 |
| Waves, any pier | 25 s / 20 s (current) | Smuggler | 173 (169 to 180) | -0.7 (-0.7) | 4.00 | 100% | 7.2 s | 16% | 100% | 0 of 30 |
| Waves, manifest | 25 s / 20 s (current) | Crew | 173 (169 to 178) | +1.9 (+1.2) | 3.94 | 100% | 7.1 s | 17% | 100% | 0 of 150 |
| Waves, manifest | 25 s / 20 s (current) | Smuggler | 176 (169 to 180) | +1.8 (0.0) | 3.90 | 100% | 7.3 s | 16% | 100% | 0 of 30 |
| Waves, any pier | 45 s / 20 s | Crew | 173 (169 to 175) | +1.7 (+1.1) | 3.13 | 100% | 7.2 s | 13% | 100% | 0 of 150 |
| Waves, manifest | 45 s / 20 s | Crew | 173 (169 to 179) | +1.7 (+1.3) | 3.19 | 100% | 7.2 s | 13% | 100% | 0 of 150 |
| Waves, any pier | 60 s / 20 s | Crew | 174 (169 to 176) | +3.8 (+1.8) | 3.00 | 100% | 8.7 s | 15% | 100% | 0 of 150 |
| Waves, manifest | 60 s / 20 s | Crew | 173 (169 to 177) | +2.0 (+1.1) | 2.99 | 100% | 8.5 s | 15% | 100% | 0 of 150 |
| Waves, any pier | 25 s / 10 s | Crew | 173 (169 to 174) | +2.2 (+0.6) | 4.00 | 100% | 7.1 s | 17% | 100% | 0 of 150 |

- **Disruptive opportunities (R-LEARN T13).** With seal swaps alone under waves the Smuggler seat has 0.44 opportunities per round with a Crew proxy and 0% of rounds have two or more (33% and 26% with a Smuggler proxy). With the jam, every round has two or more, in every arm above. The bot Smuggler spends all four points on jams (4.00 jams, 0.00 swaps) because the jam goal outranks fetching, so this reflects the bot, not people.
- **Time lost per jam is small.** Last load minus last wave arrival rises from a median of 10.3 s (seals, p90 20.8 s) to 12.8 s (jam, p90 14.2 s). Only 5% of jams (31 of 600) ever refused a Crew action, because bots repair a blocking jam first. Repairs took 13 seat-seconds per jam: idle bots join in. Bot idle share falls from 0.95 (seals) to 0.80 (jam), so the jam also gives the quiet time between waves something to do.
- **Not constant crisis.** At 25 s cooldown a station is jammed for 17% of the departure clock, about one jam every 40 s, each cleared in about 7 s. A 45 s cooldown gives 3.1 jams (13%). R-BENCH P-14 asks for quiet windows: both leave at least 35 s between jams.
- **The 20 s duration is not what binds.** Bots repair in 7 s, so a 10 s duration gives identical results. The duration only matters for slower human repairs. The cooldown and the 4 point budget set how many jams happen, and 25 s already ends the supply at about 2 minutes.
- **Fetch-first ordering** (`--jam-tier=28`) gives 3.8 jams per round with a Crew proxy and 2.8 with a Smuggler proxy, 0.60 swaps per round with a Smuggler proxy, and the same round lengths. The Smuggler proxy finishes a median 6.0 s sooner than with seals under waves, any pier, because swaps are displaced.
- **Verdict.** Keep 25 s and 20 s for the experiment. The data cannot separate 25 s from 45 s: round length, repair time and T13 are the same within a second. If human sessions find jams too frequent, test 45 s as the single change. Do not shorten the duration without human repair times. The jam did not make a Smuggler win possible in any profile, because the clock has about 190 s of slack after the last wave. A winning Smuggler needs something other than delay (E3).
- **Bot etiquette.** The tables above use the pre-G0 bot rule (`etiquette` off, the suite default). The live game has it on. The `jam-g0e` suite (waves, any pier, etiquette on, 720 rounds) agrees: the jam costs a median 0.4 s on the last-wave tail (9.9 to 10.3 s) with a Crew proxy, 3.75 jams per round, no refused action, 100% of rounds with two or more opportunities (seals alone: 0% with a Crew proxy, 46% with a Smuggler proxy), and no Smuggler win.
- **Manifest orders.** Crew bots repair the pier their crate is ordered to, not just the nearest one. Orders add no wrong-pier refusals to jam rounds.

