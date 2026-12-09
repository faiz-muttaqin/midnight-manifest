# G0 pacing report: cargo waves, manifest orders and bot etiquette

Date: 9 December 2026. Package G0 (candidates O1 and O2 from [OWNER-PLAY-001](review-owner-gameplay-2026-12-09.md), plus bot etiquette), measured with the A3 harness. Everything here is simulated. It screens ideas; it does not show that any of them is fun. Defaults are unchanged: Cargo arrival is "All at start", Orders is "Any pier", and nothing is promoted until the owner has seen human sessions.

## What was built

| Option | Default | Experiment | Where |
| --- | --- | --- | --- |
| Cargo arrival (O1) | All at start | Waves: the crates split across three waves at 0:00, 1:20 and 2:40 after the intro, earlier waves taking the extra crate. Total crates follow the cargo profile. A countdown pill shows the next wave and its size, and everyone gets a notice when cargo arrives. A crate that has not arrived cannot be seen or taken, and the round cannot be won until every crate is loaded. A paused meeting (M2) also pauses the countdown. | Lobby "Cargo arrival" |
| Orders (O2) | Any pier | Manifest orders: each crate is ordered to West or East Pier (an even split, shuffled per shift). The destination shows as an arrow and text on the held-crate chip, as an arrow on the crate in the world, and in the objective line. The other pier refuses the crate with the reason ("This crate is ordered to West Pier. East Pier cannot take it."). | Lobby "Orders" |
| Bot etiquette | On | A bot does not take a free crate that a human seat is nearer to and walking towards. It uses only what a client sees (which seats are bots, and rounded positions). No reaction time changed. It applies to both roles, so it is not a role tell. | `BotController` third argument, off only in the harness |

The two lobby options are independent, are fixed for the shift and the rematch, and are host-only. Both roles see the same destinations. Bots follow orders for both roles and wait at an ordered pier that an audit has closed, rather than trying it. Protocol version is 10.

Two judgement calls to review:

- **Etiquette is on by default**, as asked, but it is the only change here that alters default play: with a human who is actively heading for a crate, bots now leave it. It is one constructor argument to revert. It has no effect on all-bot rounds or on an idle human.
- **Etiquette applies to both roles.** The brief said Crew bots. A Smuggler bot that grabbed the crate a human was walking to would be a visible tell.

"At most one active job" needed no code: a bot already carries one crate, runs one goal at a time, and only prepares a pier when no free crate is left.

## Method

`experiments/bot-matrix.mts g0` runs the live `MarketRoom` and `BotController` on a simulated 50 ms clock at commit `a91aa43` plus this branch. 3,456 rounds: 4, 6 and 8 seats, both layouts, Normal bots, Standard and Scaled cargo, every Smuggler seat, 3 seeds, an idle and a cooperative human proxy, arrival {start, waves} x orders {any, manifest} x bot etiquette {off, on}. The "default" cell is arrival start, orders any, etiquette off, which reproduces the pre-G0 behaviour: the 5,184-round D1 parity suite still gives trace digest `b8c6de4f` on this branch.

- **Idle proxy**: a human who never acts. **Cooperative proxy**: a human seat that plays with a bot brain at Normal pace. Other seats' views show it as a human, so etiquette applies to it. It is faster and more direct than a real person, so treat its numbers as optimistic.
- **Human Crew** is 180 rounds per cell and policy (3 non-Smuggler seat counts x seats x layouts x cargo x seeds). **Human Smuggler** is 36.
- Metrics added to the harness: time to first action per seat, first and last load, active against idle time per seat (idle means not moving, not in a timed job and not acting), work distribution, rounds under 30 s, Smuggler crate pickups with swaps left ("opportunities"), stamp attempts and swaps, and p10 / median / p90 round length. A "meaningful step" for the proxy is a weigh, a load, a pier preparation or a swap.

```sh
npx tsx experiments/bot-matrix.mts g0 --summary      # one row per cell, plus the baseline timing breakdown
npx tsx experiments/bot-matrix.mts g0 > rounds.json  # every round with its event timeline
npx tsx experiments/bot-matrix.mts g0-prep --summary # waves and orders with pier prep (B2)
```

## Verified timing of the default

From 432 default rounds (every seat, all counts, both layouts). All times are from the start of the shift, after the shared intro.

| Step | p10 | Median | p90 |
| --- | --- | --- | --- |
| Start to first crate taken | 2.5 s | 4.0 s | 4.3 s |
| Crate taken to weighed (per crate) | 1.7 s | 3.2 s | 5.4 s |
| Weighed to loaded (per crate) | 2.2 s | 2.6 s | 2.9 s |
| Start to first load | 6.8 s | 10.2 s | 11.2 s |
| Start to last load | 8.9 s | 17.9 s | 25.9 s |

This matches the owner's screenshot (loads at 0:10, 0:12, 0:15). The causes are visible in the table: every crate exists at 0:00, each chain is about 6 seconds of work plus walking, bots run all chains in parallel, and either pier takes any crate. With an idle human, the median round is 18.6 s and 168 of 180 rounds finish in under 30 s.

## Results

Human Crew, cooperative proxy (180 rounds per row). "Proxy steps" is the share of rounds where the proxy completed at least one meaningful step. Idle share is the share of shift time a seat was not moving, working or acting.

| Cell | p10 / median / p90 (s) | Under 30 s | Last load (s) | Proxy steps | Proxy first action (s) | Bot idle share | Rounds where the bot Smuggler took a crate |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Default | 8.9 / 17.4 / 25.6 | 173 | 17.8 | 134 of 180 | 4.2 | 0.59 | 137 |
| Etiquette only | 8.9 / 16.9 / 24.8 | 174 | 17.4 | 180 of 180 | 4.2 | 0.59 | 126 |
| Orders only | 11.2 / 18.4 / 27.8 | 170 | 19.7 | 135 of 180 | 4.2 | 0.58 | 137 |
| Waves only | 167.4 / 170.3 / 176.8 | 0 | 171.6 | 131 of 180 | 9.0 | 0.94 | 114 |
| Waves and orders | 167.7 / 171.6 / 177.7 | 0 | 172.3 | 134 of 180 | 11.3 | 0.93 | 115 |
| Waves, orders and etiquette | 167.7 / 171.3 / 178.2 | 0 | 172.8 | 178 of 180 | 4.2 | 0.95 | 104 |

Human Crew, idle proxy (180 rounds per row). Etiquette cannot change these, since an idle human never walks towards a crate.

| Cell | p10 / median / p90 (s) | Under 30 s | Last load (s) |
| --- | --- | --- | --- |
| Default | 12.4 / 18.6 / 26.9 | 168 | 19.7 |
| Orders only | 13.2 / 21.8 / 32.4 | 155 | 22.3 |
| Waves only | 167.4 / 170.8 / 179.8 | 0 | 172.5 |
| Waves and orders | 167.8 / 173.1 / 179.8 | 0 | 173.6 |

Human Smuggler (36 rounds per row), cooperative proxy:

| Cell | Median round (s) | Rounds where the proxy took a crate with swaps left | Mean stamp attempts | Mean swaps |
| --- | --- | --- | --- | --- |
| Default | 14.6 | 25 of 36 | 0.69 | 0.69 |
| Etiquette only | 18.6 | 36 of 36 | 1.00 | 1.00 |
| Orders only | 17.4 | 25 of 36 | 0.69 | 0.69 |
| Waves only | 174.9 | 30 of 36 | 1.08 | 1.08 |
| Waves, orders and etiquette | 173.3 | 36 of 36 | 1.47 | 1.47 |

Idle human Smuggler rows have no opportunities by construction. **The Crew won every one of the 3,456 rounds.** No action was refused, and no bot ever tried the wrong pier (wrong-pier refusals: 0).

By seat count (Standard cargo, cooperative proxy, default against orders only, medians): 4 seats 19 / 20 s, 6 seats 14 / 17 s, 8 seats 13 / 16 s. Under waves every seat count lands at 169 to 177 s. With Scaled cargo, orders alone lengthen the idle-human round more (4 seats 25 to 33 s), because more crates give more distance to cover to the ordered pier.

### What this says against the screening targets

These are hypotheses from the owner review, not proof of fun.

| Target | Result |
| --- | --- |
| Median active round above 2 minutes with a cooperative proxy | Met only by waves (about 170 s), and only because the schedule sets the end: the last wave lands at 160 s. Seat time is 93 to 95% idle. Orders and etiquette stay near 17 to 19 s. |
| The human proxy completes a meaningful step in most rounds | Already 74% for this fast proxy in the default, because bots take every crate at once. Etiquette lifts it to 100% (178 of 180 with waves) and raises steps per round from 2.0 to 3.3. This is the one change that directly gives a human something to do. |
| Smuggler opportunities exist | The bot Smuggler took a crate with swaps left in 58 to 80% of human-Crew rounds, and the proxy Smuggler in 69 to 100%. Waves add about 0.4 swaps on average, but the Smuggler still never wins: the clock does not run out. |

### What each option does and does not do

- **Etiquette** is the strongest result for the owner's complaint (the human could do nothing). It changes who gets the work, not how long the round is. It costs the bot Smuggler some pickups (137 to 126 rounds), as expected when a human is nearer.
- **Orders alone** adds a routing decision but little time: +1 to 3 s at Standard cargo, with 155 to 170 of 180 rounds still under 30 s. Bots route correctly every time, so the decision costs them walking only. Orders pay off when something makes the two piers differ (closure, preparation, queues), which this change does not add.
- **Waves alone** stretches the round to about 170 s, but it does not add decisions. Nobody has anything to do between waves: with 3 crates, each wave is one crate and the other seats wait. Adding Scaled cargo or more seats makes waves larger but not busier. This is the "empty waiting" the owner warned against, so it should not be promoted on duration alone.
- **Waves with pier prep (B2)** gives bots something to do (idle share falls from 0.95 to 0.74), but it is busywork. In 180 rounds per row, bots prepared a pier 31 to 32 times per round, against 3 crates to load. Prep is not a good filler for the gap.

## Limits

- Simulated policies, one bot difficulty (Normal), 3 seeds per cell, no human data. Counts are screening numbers, not statistics. The cooperative proxy is a bot brain, so it overstates how fast a person acts.
- The wave schedule (0:00, 1:20, 2:40) is a choice, not a finding. A tighter or front-loaded schedule would change the numbers; it was not varied, to keep one factor at a time.
- Idle share counts a seat that waits for a wave as idle; that is the point, but it also counts a bot standing at a station during its reaction delay.
- The destination split is random per shift (seeded in the harness). The held-crate chip and the crate arrow were not exercised with a moving avatar in the browser; the lobby options, wave countdown, arrival notice, objective text and phone landscape layout were.

## Suggested next steps

1. Keep etiquette on and confirm it in the next human session (does the human feel they have crates to work?).
2. Do not promote waves on duration. If cargo should arrive over time, give each wave work that needs more than one seat or a shared resource (the O3 station capacity candidate), so the gap holds decisions. Then re-run this harness with the schedule as a variable.
3. Pair orders with something that makes the piers differ (a closure from a real audit already does, and the bots handle it). Test that in human sessions before tuning.
4. Take E2 (an alternate sabotage and a budget) for the Smuggler, because no option here changes the Smuggler's win rate (0 of 3,456).
5. Human sessions per the [playtest protocol](playtesting.md#stage-two-experiment-protocol), with waves and orders as separate arms.

## PR B: shared scale with quick or full check (rule experiment, card P3)

A lobby option, "Weighhouse": **Standard** (default, unchanged) or **Shared scale (experiment)**. In the shared scale:

- The Weighhouse serves **one crate at a time**. A check is a timed job at the scale, so it frees itself when it ends and nobody can camp: a **quick check** takes 1 s and lets the crate load without looking at the seal; a **full check** takes 3 s and also verifies the seal, exactly as the Standard inspection does (a mismatch is evidence, and a second full check replaces the seal). A quick-checked crate can later be upgraded with a full check.
- The HUD shows who is using the scale, the time left and how many seats wait beside it with an unfinished crate. A **public check log** lists the last checks (crate, quick or full, who). Every seat sees the same.
- **Consequence (flag for owner decision, touches the win condition, package E3):** a crate whose seal was swapped and that is then loaded after only a quick check is **smuggled aboard**. When the ship leaves with every crate loaded, the Smuggler wins if any smuggled crate is aboard; otherwise the Crew wins. A swap still resets a crate's check, so it must pass the scale again; the carrier chooses the check. The Crew's lever is the full check, and the log shows who skipped it.
- **Bots** use the same rules and information. Crew bots choose a full check when nobody waits, when the crate has been in anyone else's hands, or when the carrier's seal looks wrong, and otherwise a quick check; the choice is made once per crate. The Smuggler bot always takes a quick check, so a swapped crate is checked and loaded instead of being set down (as it is in the Standard Weighhouse). Bots wait beside a busy scale and never try it. That quick-check habit is public in the log; a human can read it.

Protocol version 11 (new `check`, `scale`, `scaleState`, `scaleLog` view fields; a `quick` interaction; two rejection reasons).

### Results (`g0-scale` suite, 3,456 simulated rounds, Normal bots, etiquette on, 4/6/8 seats, both layouts, Standard and Scaled cargo, 3 seeds; scale single against shared, alone and with waves and orders)

Human Crew, cooperative proxy, 180 rounds per row. Queue wait is time blocked by another seat's check, per check (the R-OPS target is a p90 under 8 s). The Smuggler is a bot:

| Cell | Round p10 / median / p90 (s) | Under 30 s | Queue wait p50 / p90 (s) | Full-check share | Smuggler wins | Mismatches caught |
| --- | --- | --- | --- | --- | --- | --- |
| Default Weighhouse | 9 / 17 / 25 | 174 | none | none | 0 | 126 |
| Shared scale | 15 / 20 / 40 | 160 | 4.8 / 9.6 | 62% | 120 | 6 |
| Shared scale and orders | 17 / 21 / 40 | 150 | 4.8 / 9.6 | 61% | 122 | 6 |
| Waves, default Weighhouse | 167 / 170 / 179 | 0 | none | none | 0 | 116 |
| Waves and shared scale | 170 / 173 / 177 | 0 | 3.0 / 5.5 | 81% | 106 | 4 |

By seat count (shared scale, no waves, cooperative proxy): queue p90 4.9 s at 4 seats, 8.2 s at 6 and 10.5 s at 8. Idle human: 19 s against 21 s. Human Smuggler (cooperative proxy, 36 rounds): the proxy wins 36 of 36 with the shared scale, in every combination.

What this says, plainly:

- **The shared scale makes the Smuggler win, not the round last longer.** In 1,031 shared-scale rounds where the Smuggler swapped a crate, 1,001 smuggled it aboard (97%), because the carrier chooses the check and nothing makes the Smuggler take a full one. The Smuggler bot wins 67% (120 of 180) of default-cadence rounds and 59% with waves. Crew bots cannot stop it: the swapped crate never changes hands. That is a large, unbalanced swing in the win condition, so it should not ship without the owner's decision and a counter-lever.
- **Round length barely moves.** With the Smuggler not swapping, the round is about 8 s longer (12 s to 20 s median) and 160 of 180 rounds still finish under 30 s. The queue costs seat time (about 16 to 19 s of blocked time per round summed over seats) without lengthening the work much, since the chains are short.
- **The queue is a mild failure of the R-BENCH P-08 rule.** Seats blocked at the scale have no alternative job unless pier prep is on, and the p90 wait passes 8 s at 6 and 8 seats. Waves relieve it (p90 5.5 s) but waves alone had no work in them.
- **The check mix is in range.** Full checks are 58 to 94% of checks, inside the 30 to 90% target except in waves rounds. No bot was refused (the bots wait instead of trying a busy scale).
- **Mismatches caught fall from 126 to 6.** In the Standard Weighhouse every swap is caught the next time the crate is weighed. Here the quick check hides it.

Ways to give the Crew a lever, for the owner to pick (none is built): (1) a quick-checked crate that another seat picks up must get a full check before it can load; (2) a swap needs two steps at different stations (stamp, then a clean look), so the quick check cannot follow it directly; (3) an audit's seal-log hit makes quick-checked crates from that pier fail the departure inspection; (4) the Smuggler's quick check is allowed only when a queue is waiting. Each needs its own seeded comparison.

### Limits

Simulated, one difficulty, 3 seeds per cell. The Smuggler bot has no counter-play to model and always takes a quick check, so its 67% is a ceiling, not a human result. A human Smuggler would also be seen in the log. The proxy Smuggler is a bot brain. Queue waits include only time blocked by another seat. The client was exercised in a browser for the lobby option, the scale pill and the check log; the quick-check button and held-crate chip with a moving avatar were not (the pane was hidden).

```sh
npx tsx experiments/bot-matrix.mts g0-scale --summary
```
