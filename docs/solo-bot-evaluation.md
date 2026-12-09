# Solo bot evaluation — 9 December 2026

This automated evaluation found that a round with an idle human can finish within 7–21 seconds, even though the departure timer is six minutes. The current solo mode needs a pacing experiment before it can provide the intended short social-deduction session.

## Method

The evaluation ran the actual `MarketRoom` and `BotController` with a simulated 50 ms clock and the production game rules from commit `50cca3232b28`. A local Colyseus server provided one connected human seat. The human sent no movement, cargo, evidence or audit actions after starting. Three bots occupied the other seats.

The run covered Compact and Canal market, Easy, Normal and Hard, and both an idle human Smuggler and an idle human Crew member. Each combination ran five fixed bot seeds, for 60 rounds total. When the human was Crew, the Smuggler was fixed to the same bot seat. The script sets bot seeds after seating. No round called an audit.

To reproduce from the repository root:

```sh
npx tsx experiments/solo-bot-evaluation.mts > /tmp/midnight-results.json
```

A second run produced the same 60 per-round results on Node 24.19.0. The harness accesses internal room methods to advance the clock quickly, so verify its assumptions when room internals change. This is an automated single-host simulation of an inactive human, not a browser, network, real-device or human playtest.

## Results

| Layout | Difficulty | Idle human role | Crew wins / rounds | Round duration range | Mean first delivery | Rounds with evidence |
| --- | --- | --- | --- | --- | --- | --- |
| Compact | Easy | Smuggler | 5 / 5 | 7.4–8.2 s | 6.1 s | 0 / 5 |
| Compact | Normal | Smuggler | 5 / 5 | 7.1 s | 4.4 s | 0 / 5 |
| Compact | Hard | Smuggler | 5 / 5 | 7.1 s | 4.2 s | 0 / 5 |
| Compact | Easy | Crew | 5 / 5 | 16.8–21.0 s | 6.2 s | 5 / 5 |
| Compact | Normal | Crew | 5 / 5 | 9.6–10.6 s | 5.0 s | 5 / 5 |
| Compact | Hard | Crew | 5 / 5 | 8.0–8.2 s | 5.0 s | 5 / 5 |
| Canal | Easy | Smuggler | 5 / 5 | 11.3–11.8 s | 8.2 s | 0 / 5 |
| Canal | Normal | Smuggler | 5 / 5 | 11.3 s | 7.9 s | 0 / 5 |
| Canal | Hard | Smuggler | 5 / 5 | 11.3 s | 7.9 s | 0 / 5 |
| Canal | Easy | Crew | 5 / 5 | 18.6–21.4 s | 9.1 s | 5 / 5 |
| Canal | Normal | Crew | 5 / 5 | 13.9–14.8 s | 8.7 s | 5 / 5 |
| Canal | Hard | Crew | 5 / 5 | 12.8–13.2 s | 8.7 s | 5 / 5 |

When the human was the Smuggler, no sabotage occurred because that seat was idle. When a bot was the Smuggler, it used one of its two swaps in all 30 rounds. Every mismatch was shared by a Crew bot. No human intervened, so the results do not estimate the skill or success rate of a human Smuggler.

The larger Canal layout increased the time to the first delivery in this scenario. The current difficulty setting had little effect on the shortest rounds, because bots can travel to a station while their action delay is running. The results do not establish real-world fun, bot fairness, or win rates for active groups.

## Pacing change

After the [9 December review](review-2026-12-09.md), bots waited 2.5 seconds for the role card (since replaced by the server's shared intro, which the harness skips so durations exclude it), start their reaction delay when they arrive at a station instead of while walking, and the bot Smuggler sets a swapped crate down near the Weighhouse instead of at the stamp table. The same 60-round script, with the same seeds, then gave:

| Layout | Idle human role | Easy | Normal | Hard |
| --- | --- | --- | --- | --- |
| Compact | Smuggler | 16.8–19.0 s | 13.4–13.7 s | 11.2–11.6 s |
| Compact | Crew | 25.9–31.5 s | 17.0–18.6 s | 12.9–13.4 s |
| Canal | Smuggler | 21.3–23.2 s | 17.2–17.8 s | 15.4–15.8 s |
| Canal | Crew | 30.7–33.1 s | 21.8–22.8 s | 17.9–18.7 s |

The Crew still won all 60 rounds. The bot Smuggler swapped once in each of its 30 rounds and a Crew bot shared every mismatch. Difficulty now changes round length: Easy takes about 1.5 to 2 times as long as Hard. Rounds are still far shorter than the six-minute clock, so pacing bots cannot fix this alone. The workload and clock experiment in the review plan is the next step.

## Arrival deliberation (A2)

Bots now work through three states for each spatial goal: travelling, considering and acting. The goal is identified by its action and target. The reaction delay is sampled once, on arrival. The bot waits for the later of that delay and any earlier action cooldown, not both added together. It goes back to travelling only after drifting 0.4 units past its reach. The harness records each decision through an offline hook (`onDeliberation`) and counts refused actions. Durations exclude the 3 second shared intro (A1). Run on the same 60 rounds and seeds:

| Difficulty | Station actions, p50 / p95 after arrival | Share, p50 / p95 after the finding | Round range, Compact | Round range, Canal |
| --- | --- | --- | --- | --- |
| Easy | 2.2 / 2.6 s (n = 220) | 2.1 / 2.5 s (n = 10) | 14.3–29.2 s | 18.9–28.2 s |
| Normal | 1.1 / 1.3 s (n = 220) | 0.8 / 1.2 s (n = 10) | 10.9–15.2 s | 14.8–19.4 s |
| Hard | 0.5 / 0.7 s (n = 220) | 0.5 / 0.5 s (n = 10) | 8.8–10.8 s | 12.9–15.8 s |

No action was refused in any round. Crew and Smuggler bots with the same seed act at identical times (unit test). The few Crew waits above the sampled range come from retrying after another seat took the same crate. Movement speed is unchanged. These rounds still end long before the clock, and no human acted, so they say nothing about balance. See the next work packages in the [advanced gameplay plan](advanced-gameplay-plan.md#dependency-aware-implementation-queue).

## Development decisions

1. **P0 — Give players time to participate.** First change shipped, see [Pacing change](#pacing-change). Instrument round duration and first meaningful action in bot-assisted sessions, then test a bot pacing change against the existing rules. Evaluate a delay when a bot arrives at a new objective and a shared work cadence. Keep server validation and the same movement speed. Verify both roles, both maps and reconnect. Do not declare a target duration achieved from an idle-player scenario alone.
2. **P0 — Make difficulty visibly meaningful.** Measure action and vote delay distributions at each level with paired seeds. Tune Easy, Normal and Hard after the pacing change. Keep role timing comparable so the Smuggler is not identified by timing alone.
3. **P0 — Assess active play.** Recruit groups of four humans and solo players on desktop and physical Android/iPhone devices. Compare Compact and Canal in alternating order. Record time to first action, missed turns, travel time, role understanding and whether people choose a rematch. Keep bot-assisted and all-human results separate.
4. **P1 — Expand the simulator.** Done for A3 in the [simulation baseline](simulation-baseline.md): 4–8 seats, rotated Smuggler seats, scripted human proxies and audits. Cover active human-like policies, different Smuggler seats, 4/6/8 players, timeouts, both win paths and audits. Measure role win rate and rejected actions across more seeds. Keep the same authoritative logic and avoid deriving balance from the five-seed sample.
5. **P1 — Compare a cargo workload variant.** After pacing and an all-human baseline are measured, test one feature-flagged workload change at a time on each map. Preserve the existing layout and rules as a comparison.

The wider release checklist, network/load measurements, and optional voice roadmap remain in [playtesting](playtesting.md) and [delivery](delivery.md).

## Stage-two follow-up (proposal; historical results unchanged)

The [advanced gameplay plan](advanced-gameplay-plan.md) extends the decisions above: synchronize role intro before clock starts, compare arrival-based reaction timing separately, and expand the measurement harness before scaling cargo count or optional job dependencies. The original 60-round idle-human result remains a regression fixture, not an estimate of active human role balance. Record paired seeds, per-seat active policies and post-arrival timing; keep human and bot metrics separate. Do not label the issue fixed just because the simulated duration increases.
