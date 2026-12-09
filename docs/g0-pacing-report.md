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

## PR A: bounded bot share (bot policy, default-on candidate)

While an eligible human is working, a bot leaves that human crates and does not start a chain once its own share of the team's chains is above fair. The rule lives in `src/server/bots/share.ts`, is a fourth constructor argument (`share`, default on, off only in the harness), changes no reaction time and uses only what a client sees (which seats are bots, who carries which crate, which crates are loaded, rounded positions).

- **Eligible human:** an online human seat other than this one that moved within the last 8 s. A human who has not moved yet counts for the first 8 s of the shift, so an idle human holds bots back for at most that long.
- **Entitlement:** `ceil(crates / seats)` chains per eligible human (1 for every setting here), held back from the bots until the human has it, or 30 s have passed since the last cargo arrived.
- **Fair share:** a bot's first chain is always allowed. After that it needs `chains + 1 <= (team chains + 1) x (1 / seats + 0.25)`. A chain is a crate that is loaded and was last seen carried by that seat, or that the seat carries now.
- **When blocked:** the bot prepares a pier if pier prep is on, and otherwise waits where it is. Nothing is slowed.

### Results (`g0-share` suite, 3,456 rounds, Normal bots, 4/6/8 seats, both layouts, Standard and Scaled cargo, 3 seeds, paired across arms)

Human Crew, cooperative proxy, default rules (180 rounds per row). T2 is the proxy's share of the team's work (take, weigh, load, prepare) and "T2 ok" counts rounds where it reached at least half of 1/seats. T4 is the share of the proxy's approach events (within 4.5 units of a free crate and closing at 0.5 units a second) where a bot took that crate:

| Bots | Round p10 / median / p90 (s) | Under 30 s | Proxy meaningful step | T2 median | T2 ok | T4 pre-empted | Bot idle share |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Before G0 (no etiquette, no share) | 9 / 17 / 26 | 173 | 134 | 0.15 | 134 | 60% | 0.59 |
| Etiquette only (current default) | 9 / 17 / 25 | 174 | 180 | 0.33 | 180 | 41% | 0.59 |
| Share only | 12 / 17 / 25 | 173 | 180 | 0.27 | 180 | 54% | 0.61 |
| Etiquette and share | 9 / 17 / 25 | 177 | 180 | 0.33 | 180 | 40% | 0.60 |

Human Smuggler, cooperative proxy, default rules (36 rounds per row): median round 15 s before G0, 19 s with etiquette, 23 s with etiquette and share; T2 ok 4, 12, 12 of 36; the proxy took a crate with swaps left in 25, 36 and 36 rounds. With waves, share lifts T2 ok from 28 to 36 of 36 and cuts T4 from 63% to 11%, because a Smuggler seat that is not already nearest to a new wave is otherwise beaten to it.

Idle human, default rules: median 19 s without share, 21 s with it (the 8 s the bots hold a crate for a human who has not yet moved). Waves and idle humans: no change. The Crew won every round, and no action was refused.

What this says:

- **Etiquette already does most of the work in the default rules**: a nearer human gets the crate. Share adds little there (under 30 s: 174 to 177 of 180) but removes the dependence on who happens to be nearest, which shows for a Smuggler seat and for waves.
- **Share is not the fix for the short round.** Rounds stay at 17 s. It changes who works, not how much work there is.
- **T4 stays far from the 10% screening target (40%).** The detector counts any closing approach, including races a bot is already winning because it stood nearer. The rule never takes a crate from a nearer human, so what remains is mostly bot-nearest races. A lower bar needs the bots to hold back crates the human could reach sooner, which is a bigger step than this rule. Treat the number as a ceiling.
- **Cost:** an idle human delays the last chain by about 2 s, and a Smuggler human sees rounds about 4 s longer, because bots hold crates for them.
- Share on top of etiquette changes both defaults for a human who is working. Both are one constructor argument each to revert.

```sh
npx tsx experiments/bot-matrix.mts g0-share --summary

## PR B1: shared scale, capacity only (rule experiment, card P3 step 1)

One factor: a lobby option, "Weighhouse", with **Standard** (default, unchanged) or **Shared scale (experiment)**. The shared scale serves **one crate at a time**. An inspection becomes a 2 s timed job at the scale (the duration is fictional, the average of the 1 s and 3 s checks in the P3 card, so a later quick or full check can be compared with it). Everything else is today's rule: a mismatch still records a private finding, a second inspection replaces the seal, nothing changes about what may be loaded, and nobody gains a new way to win.

- **Occupancy and queue:** the HUD shows "Scale free" or who is inspecting with a countdown, and how many seats wait beside it with an uninspected crate.
- **Release:** the job ends by itself. A seat that walks away, loses the crate, disconnects, or is caught in an audit or meeting releases the scale at once, with no result applied. Start and commit both check reach (within the Weighhouse range), that the seat still carries the same crate, and the phase. A seat cannot start a second timer, and the result commits once.
- **Bots:** same rule and the same public information. A bot waits beside a busy scale and never tries it, and inspects as usual when it is free.
- Protocol version 11 (`scale`, `scaleState`, a `check` job, a `scale_busy` rejection reason).

### Results (`g0-scale` suite, 6,912 simulated rounds, Normal bots, etiquette on, 4/6/8 seats, both layouts, Standard and Scaled cargo, 3 seeds, scale single against shared, alone and with waves, orders and pier prep, idle and cooperative proxies, human Crew and Smuggler)

Human Crew, cooperative proxy, default cargo cadence (180 rounds per row). Queue wait is time blocked by another seat's inspection, per inspection (the R-OPS target is a p90 under 8 s). "Blocked" is seat-seconds per round, summed over seats:

| Cell | Round p10 / median / p90 (s) | Under 30 s | Queue wait p50 / p90 (s) | Blocked per round (s) | Actions per seat per minute | Bot idle share |
| --- | --- | --- | --- | --- | --- | --- |
| Default Weighhouse | 9 / 17 / 25 | 174 | none | 0 | 10.8 | 0.59 |
| Shared scale | 15 / 22 / 29 | 173 | 3.0 / 9.7 | 14.6 | 8.1 | 0.65 |
| Shared scale and orders | 15 / 24 / 34 | 147 | 3.0 / 9.1 | 14.2 | 7.4 | 0.63 |
| Waves, default Weighhouse | 167 / 170 / 179 | 0 | none | 0 | 1.0 | 0.95 |
| Waves and shared scale | 169 / 172 / 182 | 0 | 2.0 / 3.8 | 2.5 | 1.0 | 0.94 |

Idle human: median 19 s against 26 s, and 168 against 141 of 180 rounds under 30 s. T2 (the proxy's share of the team's work) is unchanged: 180 of 180 rounds reach half a fair share in both. Smuggler opportunities are unchanged (a bot Smuggler took a crate with swaps left in 126 of 180 rounds in both), the Smuggler still wins 0 of 6,912 rounds, and no action was refused.

By seats and cargo (start, any pier, cooperative proxy): with the default 3 crates the scale is rarely contended (queue p90 2 to 4 s, rounds +3 to 5 s). The one place it binds is **Scaled cargo with 6 to 8 seats**: 8 seats takes the median round from 19 s to 29 s, the queue p90 to 11.4 s, and seats lose 40 s per round to waiting. With pier prep on, blocked time hardly moves (14.6 to 13.5 s per round): bots in the queue are carrying a crate and do not take a prep job.

What this says:

- **Capacity alone does not break the three parallel chains at the default workload.** The round grows by 5 to 7 s and still ends under 30 s in 173 of 180 rounds. Three crates through a 2 s scale rarely collide.
- **It costs seat time without adding choice.** Actions per seat per minute fall (10.8 to 8.1) and seats spend about 15 s per round blocked with nothing else to do. That fails the R-BENCH P-08 rule (no seat idle without an alternative job) unless a second job exists. The p90 queue passes the 8 s target at the default cadence (9.7 s) and at 8 seats with Scaled cargo (11.4 s).
- **It leaves the Smuggler where it was.** No new opportunity, no new win path, as intended for a one-factor test.
- **Next:** the shared scale only matters with more crates than hands, or with a second reason to choose (card P3's quick or full check, which is a separate toggle, B2). Do not promote this alone.

### Limits

Simulated, Normal bots, 3 seeds per cell, a bot-brained proxy that is faster than a person. The 2 s service time is a placeholder: the queue numbers scale directly with it. "Idle while queued" counts a seat standing beside a busy scale with an uninspected crate; a human could choose to drop the crate and fetch another, which the bots do not.

```sh
npx tsx experiments/bot-matrix.mts g0-scale --summary
```

## PR B2: quick or full check, with a consequence (rule experiment, card P3 step 2; owner decision required)

Stacked on B1 and a separate lobby value of "Weighhouse": **Shared scale, quick or full check (experiment)**. It changes verification and the Smuggler's win condition, so it ships only as an experiment and only the owner can make it a default.

### Scoring and goal contract

| Item | Rule |
| --- | --- |
| Checks | The scale serves one crate at a time (as in B1). A **quick check** (1 s) lets the crate load and does not look at the seal. A **full check** (3 s) verifies the seal exactly as the Standard inspection does: a mismatch is a private finding, and a second full check replaces the seal. A quick-checked crate can be upgraded. A swap at a stamp table clears a crate's check, so it must pass the scale again. |
| Smuggled crate | A crate that is loaded with a swapped seal after only a quick check. It cannot happen after a full check (the mismatch is found first). |
| Goals | **Crew:** load every crate before departure with none smuggled aboard. **Smuggler:** the departure clock runs out, or the ship leaves with at least one smuggled crate aboard. A Crew win is never awarded while a smuggled crate is aboard. |
| What the Crew sees | The check log (crate, quick or full, who) is public, and the held-crate chip says "Quick check only". Anyone can read who skips full checks. A full check before loading reveals a swap privately, and the finding is shared as evidence as today. |
| Detect | The log; a full check; and a **quick-checked crate aboard is itself grounds to call an audit or meeting**, with no shared evidence needed (still one per round). |
| Recover (recall) | When an audit or meeting closes a pier and that pier's seal log shows swaps, every smuggled crate whose swap is logged there is **recalled**: it comes off the ship, returns to the Warehouse with its check cleared, and the Crew must fully check and load it again. The round story records it. A vote for the other pier recalls nothing and closes that pier for 20 s as usual. |
| What the Smuggler sees | The same screen as everyone, plus their own swap charges and the true seal of the crate they carry. They see the public log, learn a crate went aboard as "Quick check only", and learn of a recall from the public story, the pier closure and the crate leaving the boat. Nothing in the surface differs by role. |
| Bots | Same rules and information. Crew bots take a full check when nobody waits, when the crate has been in anyone else's hands, or when the carried seal looks wrong, and otherwise a quick check, once per crate. The Smuggler bot always takes a quick check, so its habit is public in the log. Bots do not call audits (D2). A suspicious proxy in the harness does. |
| Gate | Not the default and not promoted by simulation. Human sessions with both roles, a role-specific comprehension check and the owner's approval are needed first. |

Engineering contract (R-SYS): start and commit both validate reach, the held crate and the phase; a seat has one timer and cannot extend it; the result commits once; the scale releases on completion, leaving, losing the crate, disconnect, audit, meeting or a new round; no client computes any outcome. Protocol still 11 with additions (`check`, `scaleLog`, a `quick` interaction, a `recalled` story kind, `already_checked`).

### Results (`g0-checks` suite, 3,672 simulated rounds, Normal bots, etiquette on, 4/6/8 seats, both layouts, Standard and Scaled cargo, 3 seeds; single against shared (B1) against checks, with and without waves; idle, cooperative and suspicious Crew proxies)

Human Crew, default cadence, 180 rounds per row. "Suspicious" calls an audit as soon as it can (a quick-checked crate aboard, or shared evidence) and votes with the Crew bots' default (West):

| Weighhouse | Proxy | Round p10 / median / p90 (s) | Queue wait p50 / p90 (s) | Full-check share | Smuggler wins | Smuggled aboard at the end | Recalled |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Default | cooperative | 9 / 17 / 25 | none | none | 0 | 0 | 0 |
| B1 shared | cooperative | 15 / 22 / 29 | 3.0 / 9.7 | none | 0 | 0 | 0 |
| B2 checks | cooperative | 15 / 20 / 40 | 4.8 / 9.6 | 62% | **120** | 120 | 0 |
| B2 checks | suspicious | 17 / 22 / 46 | 4.1 / 10.1 | 63% | **101** | 106 | 26 |
| B2 checks with waves | cooperative | 170 / 173 / 177 | 3.0 / 5.5 | 81% | 106 | 109 | 0 |
| B2 checks with waves | suspicious | 170 / 173 / 177 | 3.0 / 5.5 | 83% | **64** | 68 | 47 |

Human Smuggler, cooperative proxy: wins 36 of 36 with checks, with and without waves. Idle human Crew: the Smuggler bot wins 138 of 180.

What this says:

- **The consequence works as a trade-off for the Smuggler, but the recall is too weak to balance it.** With checks, the Smuggler bot smuggles a crate in 97% of rounds where it swaps, because the carrier picks the check and the crate never changes hands. An audit that recalls it needs the Crew to call one and to vote for the pier of the swap's stamp table, which is a coin flip: with a suspicious proxy 99 of 180 rounds have an audit, 26 recalls happen, and the Smuggler still wins 101 of 180 (56%). With waves (longer rounds give time for an audit and a re-load) it falls to 64 of 180 (36%).
- **It does not lengthen the round.** Median 20 to 22 s against 17 s; 126 to 160 of 180 rounds still end under 30 s. The queue p90 is 9.6 to 10.1 s, above the 8 s target.
- **Mismatches found fall from 126 to 6** without an audit (the quick check hides them) and recover to 32 with one.
- **Where this could be tuned (not built):** a quick check allowed only when someone waits; a quick-checked crate another seat picks up needs a full check before loading; a log hit by either pier or a vote cost; or making the swap itself need a second station. Each needs its own seeded comparison.

### Limits

Simulated, one difficulty, 3 seeds, bot Smuggler without a counter model, so 56 to 100% is a ceiling and not a human result. The suspicious proxy always votes West. Bots do not call audits in production. The Smuggler win share is large and swings with who calls the audit, so a human session must test comprehension of the log and the recall before anything else.

```sh
npx tsx experiments/bot-matrix.mts g0-checks --summary
```

## Step 1g: the Port shift profile (experiment, owner decision required)

A lobby option **Shift**: *Standard* (default, unchanged: the ship leaves the moment the last crate is loaded) or *Port shift (experiment)*. Choosing Port shift sets the component options to the profile's values; choosing Standard puts them back to defaults. Every component stays a separate option afterwards, so any one can be compared alone. Protocol version 15.

### Why

Every earlier piece worked, but the default round still ended in 17 to 29 s, because the ship left when the last crate was loaded: speed was the only goal, so there was no room for audits, recalls or a second plan, and a human rarely acted. This changes the work, not the clock: the shift runs to departure (6:00), and there is always another order.

### Contract: orders, scoring and goals

| Item | Rule |
| --- | --- |
| Shift | Runs to the departure clock. Loading the last open order does not end it. A Harbor Meeting with the clock paused (M2) does not cost shift time. |
| Orders | The Warehouse has `ceil(1.25 x seats)` slots (at most 8, its capacity), so open orders per seat stay near 1.0 to 1.5 (1.1 at 4 seats, 1.2 at 6, 0.9 at 8 where the 8 slots cap it). `ceil(0.75 x seats)` orders are there at the start. A loaded order leaves its slot after 1.5 s and the slot takes the next order, which arrives no sooner than one gap after the last (at most 4.5 arrivals per seat per minute). Each order has a destination pier (manifest orders). Arrivals are silent: the orders on the dock are the cue. |
| Quota | A table by seat count and layout (1g.3: 4 seats 61 Canal, 85 Compact; 6: 100, 137; 8: 122, 164). Each value is the median clean throughput of the simulated bot Crew minus 4, recalibrated in 1g.3 on the corrected order stream. Measured at 4, 6 and 8 seats; the other counts follow a stated rule and are not measured. The HUD shows "Orders served / quota". |
| Score | Net = verified orders served minus 3 for every smuggled crate aboard, where a smuggled crate also counts as one served order and is worth nothing. One smuggled crate therefore costs 4 net. |
| Goals | **Crew:** net at least the quota at departure. **Smuggler:** the Crew misses the quota, by getting smuggled crates aboard (B2 checks), or by anything that makes the Crew miss it. A Crew win is never awarded on invalid cargo. |
| Smuggled crate | A swapped crate loaded after only a quick check (B2, unchanged). A swap clears a crate's check, so it must pass the scale again. |
| Detect | Public check log and "Quick check only" chip (B2). The number of quick-checked orders aboard is public. A quick-checked order aboard is grounds for one meeting per round, with no shared evidence needed. |
| Recover | The audit reads the harbour log of both piers: **every smuggled crate aboard is recalled, whatever the vote decided** (the vote only chooses which pier closes). A recalled crate stops counting as served and returns to a slot at once as an order with its swapped seal, so the Crew must check it fully and load it again. This replaces the coin-flip recall of B2 in the Port shift. |
| Roles' information | Both roles see the same HUD, log and quota. The Smuggler also sees their own charges and the true seal they carry. The Crew never learns how many smuggled crates are aboard until the recall or the result. |
| Bots | Crew bots call the one meeting for a **late sweep**, once a quick-checked order is aboard and the shift is in its last 90 s (not in the last 30 s). The Smuggler bot never calls it, works like Crew until a **strike time** (drawn once from its seed, uniformly between 150 s and 30 s left), then swaps seals. A swap before the sweep is recalled, so when to strike is the Smuggler's real decision. The 150/30 s window is a tuning knob (`PORT_STRIKE`), not a rule. Bot etiquette and bounded share stay on. |
| Gate | Experiment only. It changes the win condition (DEC-014): the owner decides, after human sessions with both roles. |

### What the preset contains, and what it does not

| Component | In the preset? | Evidence |
| --- | --- | --- |
| Manifest orders | Yes | The quota is calibrated with them; without them the Crew serves 2 more orders and the Smuggler share falls from 47% to 17%, so the balance is sensitive to a couple of orders. |
| Shared scale with quick or full checks (B2) | Yes | The only component that gives the Smuggler a lever and the Crew a decision. It also caps throughput near 105 orders (against 167 with the instant scale), which is what the quota is calibrated to. |
| Harbor Meeting, clock paused (M2) | Yes | The late sweep costs no shift time. The 25 s pier audit would freeze about 7% of the shift (an estimate, not measured), more than the margin. |
| Bot etiquette and bounded share | Yes (bot default) | T2 reaches half a fair share in 100% of rounds. |
| Station jam (E2) | **No** | It changes served orders by under 1% and cuts the Smuggler's win share from 47% to 12% (Crew proxy), because the bot spends points on jams that cost the Crew almost nothing. |
| Tide window (P6) | **No** | About 1 fewer order served (under 1%), and the 47% to 60% Smuggler share change is within the noise of 60 rounds. It adds no measurable decision here. |
| Cargo waves | No | The order stream replaces them. |

### Results (`port-control` and `port-arms` suites, 4/6/8 seats, both layouts, Normal bots, 2 seeds per cell, every Smuggler seat; idle and cooperative human proxies, human Crew and human Smuggler)

Default (control) against the Port shift preset (manifest orders, shared scale with checks, no jam, no tide, M2):

| Measure | Default | Port shift |
| --- | --- | --- |
| Round length | 17 to 29 s (median 20 s) | 360 s by design |
| Smuggler win share, human Crew with a cooperative proxy (60 rounds) | 0% | **47%** |
| Smuggler win share, human Smuggler with a cooperative proxy (12 rounds) | 0% | 50% |
| Smuggler win share, human Crew who never acts (60 rounds) | 0% | 67% |
| Open orders per seat | 0.4 | 1.1 |
| Seconds a seat had no job at all, per seat per shift | 6.0 | 1.1 |
| Bot idle share | 0.60 | 0.50 |
| Accepted actions per seat per minute | 8.2 | 7.9 (13.3 with the instant scale) |
| T2: rounds where the proxy reaches half a fair share of the work | 100% | 100% |
| T4: bot pre-emption of a human who is approaching a free crate | 47% | 14% (target 10%) |
| T13: rounds where the Smuggler took at least 2 crates with sabotage points left | 0% | 100% |
| Quick-checked orders: queue wait at the scale, p90 | none | 10.6 s (R-OPS target under 8 s) |
| Audits called (bot sweep) / smuggled crates aboard at departure, mean | 0% / none | 100% / 1.3 |
| Recalls per round, mean | 0 | 0.3 |

The Crew won every simulated round of the default. The win-share figures in the Port shift column come from calibrating the quota margin (net minus 4) to the simulated Normal bots, so they land in the 40 to 60% screening band by construction. They are not evidence about human balance, and one order either way moves them a lot.

What this says:

- **The goal is no longer speed.** A Port shift lasts the full six minutes, there is almost always a job (1.1 open orders per seat, 1.1 s with none), and the Smuggler has a decision (when to strike, relative to a sweep) and the Crew has one (full or quick check, when to call the meeting).
- **It did not raise actions per seat per minute.** They are 7.9, against 8.2 in the default, because the shared scale caps throughput. This is a pacing and agency result, not a workload one. The instant scale gives 13.3 and a Crew that always wins.
- **The quota is the weakest part.** It is calibrated to bots and to one layout and seat count at a time, it is large (65 to 109 orders), and a human at human pace will serve fewer orders than a bot. Expect to recalibrate it with human sessions.
- **The recall is no longer a coin flip, but the sweep is a fixed time.** Bots call it at 90 s left, so a late strike (or a human who learns the timing) beats it, and an early strike is recalled. That is intended, but the 150/30 s strike window is what sets the 47%.
- **Queue p90 is above the 8 s target** (10.6 s, as in B2), so a seat with a crate waits at the scale without another job.

### Limits

Simulated, one difficulty, 2 seeds per cell, bot proxies at bot pace. The cooperative proxy is a bot brain. Human Smuggler rows have 12 rounds. No result here says anything about fun, comprehension or human balance. The browser check could not move an avatar (see the PR).

```sh
npx tsx experiments/bot-matrix.mts port-control --summary
npx tsx experiments/bot-matrix.mts port-arms --summary   # 16 arms: orders, scale, sabotage, harbour
```

## Step 1g.1: Port shift fixes (experiment)

Three follow-ups from a play session as the Smuggler on Compact: the Smuggler carried an order for 24 s, walked to a scale that was always busy with bots, lost the crate to the carry limit, and a bot's full check found the swap. One factor at a time, paired seeds, human Crew and Smuggler, cooperative proxy (90 and 18 rounds), the Port shift preset, 4/6/8 seats, both layouts (`port-fix1` and `port-fix2`: 432 rounds each, `port-final`: 216; the table counts the cooperative-proxy rows).

| Step | Carry expiries per round (Smuggler / Crew) | Queue wait p90 | Served orders | Bot idle share | Full-check share | Smuggler win share (human Crew / human Smuggler) | T13 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| A. Before (1g) | 1.86 / 8.59 | 10.7 s | 104 | 0.51 | 81% | 46% / 50% | 100% |
| B. Carry time stands still while queued | 0.18 / 0.58 | 12.4 s | 107 | 0.52 | 80% | 32% / 22%, quota stale | 100% |
| C. B plus two scales | 0.17 / 0.67 | 3.1 s | 136 | 0.40 | 82% | 4% / 6%, quota stale | 100% |
| D. C with the quota recalibrated | 0.17 / 0.67 | 3.1 s | 136 | 0.40 | 82% | **60% / 44%** | 100% |

Rows B and C use the 1g quota, which was calibrated to throughput that the old expiries had depressed; their win shares only say the quota is stale. D recalibrates it (median clean throughput minus 4, as before), so its win share is a calibration result and not new evidence about balance.

### 1. Carry time and the queue

A crate's carry time stands still while its carrier is next to the shared scale needing a check for it, or is being checked. It runs normally everywhere else, and in the default Weighhouse there is no queue, so nothing changes there. A seat cannot freeze its time away from the scale, and it only freezes while it has a crate that still needs a check. Carry expiries per round fell from 1.9 to 0.2 for the Smuggler and from 8.6 to 0.6 for the Crew. The drop says most of the 8.6 Crew expiries came from the queue (I did not label each expiry's cause), and the lost crates also held back throughput (104 to 107 orders). The 0.6 that remain are not classified.

R-SYS recovery tests are in `port.test.ts`: after an expiry the crate is at its Warehouse slot, the same seat is held off for 12 s, any other seat may take it at once, and after 12 s the same seat may take it again.

### 2. Queue p90: two scales

The one soft-capacity change tried: the Weighhouse runs two checks at once (two scales). Checks still take 1 s and 3 s, the quick or full choice is untouched, and a seat is "waiting" only when both are in use (`scaleState.by` names a seat only then). Queue wait p90 fell from 12.4 s to 3.1 s (target 8 s), idle share fell from 0.52 to 0.40 (not raised), full checks stayed at 80% of checks, and T13 stayed at 100%. It also raised throughput by a quarter (107 to 136 orders at the same seats), most at 6 and 8 seats where one scale had capped it, so the quota table was recalibrated (4 seats: 68 Canal, 91 Compact; 6: 111, 140; 8: 137, 174). It is in the Port shift preset only (`PORT_SCALE_CAPACITY`); the lobby has no separate control. Not tried, per one change at a time: a shorter quick check, or a third scale.

### 3. Pace against the quota in the HUD

The Orders pill now shows pace as a symbol and text, never colour alone: `Orders 9/86 ▲ On pace`, `● Close`, `▼ Behind`, with the full sentence in the pill's accessible label ("Behind pace: on course for 70 of 86") and in the objective line. Pace needs 30 s of shift, projects served orders at the current rate over the six minutes, and counts "close" within 10% of the quota. The shift clock stands still in a paused meeting, so the rate is not distorted. It is a projection: the rate changes during a shift. Not measured with people.

### Limits

Simulated, Normal bots, 3 seeds per cell, 18 human-Smuggler rounds per row. Win shares in D follow from the calibration, and one order either way moves them. The idle human Crew now loses almost always (97%) because the recalibrated quota assumes every seat works. The HUD change has been checked visually only.

```sh
npx tsx experiments/bot-matrix.mts port-fix1 --summary   # carry fix off and on
npx tsx experiments/bot-matrix.mts port-fix2 --summary   # one and two scales
npx tsx experiments/bot-matrix.mts port-final --summary  # the result, with the new quota
```

## Step 1g.3: Port shift replacement orders to both piers (fix) and quota recalibration

**The bug.** `advancePort` drew each replacement order with `chooseDestinations(1)[0]`. That helper alternates West and East and then shuffles, but a batch of one is never shuffled, so it always returned West (1,000 of 1,000 draws on the real class). Only the first order in each slot was split between the piers. After that, 97% of carries were West orders: East carries were 2.4 to 2.8% of Crew carries in 576 bot rounds. It was found by the E1A-0 audit ([e1a-route-audit.md](e1a-route-audit.md)) and shipped in the playtest default; no human round had been recorded.

**The fix.** Each replacement order now draws West or East with equal chance through its own overridable hook, `chooseReplacement`, from the room's random source. The harness overrides it with a draw seeded from the round, so paired runs share their orders. The first batch is unchanged and the classic flow does not call it. Nothing else changed.

**The quota.** Recalibrated with the 1g.1 method: the median over cooperative-proxy rounds of served orders minus smuggled crates aboard, minus 4. The same filter on the old stream reproduces the old table within 1 (checked first), so the method is the one that made it. It is bot-calibrated like the table it replaces, and it was measured at 4, 6 and 8 seats only. For the other counts: 5 and 7 are the midpoint rounded up, 3 is three quarters of the 4-seat value and 2 is half of it less 2. That rule reproduces the old values at 2, 3, 5 and 7 exactly, and none of them is measured.

| Layout | Seats | Clean median, before | Quota, before | Clean median, after | Quota, after |
| --- | --- | --- | --- | --- | --- |
| Compact | 4 | 95 | 91 | 89 | **85** |
| Compact | 6 | 144 | 140 | 141 | **137** |
| Compact | 8 | 179 | 174 | 168 | **164** |
| Canal | 4 | 73 | 68 | 65 | **61** |
| Canal | 6 | 116 | 111 | 104 | **100** |
| Canal | 8 | 141 | 137 | 126 | **122** |

The Canal falls most (up to 15 orders at 8 seats) because an East carry there is 4 s longer than a West one (E1A-0). The 2, 3, 5 and 7 seat values are Compact 41, 64, 111, 151 and Canal 29, 46, 81, 111.

**Evidence.** Suite `port-route` (the final Port shift preset, both layouts, 4, 6 and 8 seats, Normal bots, 8 paired seeds, idle and cooperative human-proxy policies, 576 rounds per arm). Before is the old stream and the old quota (`LEGACY_WEST_ORDERS=1`), after is the fix and the new quota. The Smuggler win share is the share of rounds the Smuggler won, pooled over layouts and seat counts, so each row has a mix of 2 and 6 bot seats; it is a calibration result, not evidence of human balance.

| Human proxy | Policy | Rounds | Smuggler win share, before / after | Served (mean), before / after | T13 (2 takes), before / after | Queue wait p90, before / after | East share of Crew carries, before / after | Carry expiry rate West / East, before | Carry expiry rate West / East, after |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Crew | Cooperative | 240 | 52.9% / **57.1%** | 135.9 / 126.1 | 100% / 100% | 3.1 s / 3.0 s | 2.5% / **50.1%** | 0.6% / 0% | 0.7% / **1.5%** |
| Crew | Idle | 240 | 97.1% / 97.9% | 127.9 / 115.9 | 100% / 100% | 3.0 s / 2.9 s | 2.8% / 50.4% | 0.7% / 0% | 0.7% / 1.5% |
| Smuggler | Cooperative | 48 | 37.5% / **45.8%** | 126.7 / 117.5 | 100% / 100% | 3.0 s / 3.0 s | 2.4% / 50.0% | 0.7% / 0% | 0.6% / 1.1% |
| Smuggler | Idle | 48 | 93.8% / 95.8% | 114.0 / 103.7 | 0% / 0% | 3.1 s / 3.0 s | 2.8% / 50.1% | 0.6% / 0% | 0.5% / 1.3% |

- Served orders fall 7 to 9% on the even stream (cooperative Crew proxy 135.9 to 126.1), which is why the quota falls. Before, the old quota was met on average; the old quota against the new stream would have been missed in nearly every round (E1A-0: Crew wins 1.4%).
- East is now half of the carries, and East carries expire about twice as often as West ones (1.5% against 0.7% with a Crew proxy), a bot result that matches the E1A-0 audit. Expiries before the fix were all West because there were no East carries to expire.
- Queue wait p90 (3 s against a target of 8 s), T13 and the idle shares are unchanged within noise. The idle human Crew still loses almost always because the quota assumes every seat works; that is as before.
- The cooperative proxy rows are the ones that were calibrated: both roles land near the 40 to 60% screening band (57.1% and 45.8%), by construction. One order either way moves them.

Not checked: human play on the corrected stream (none yet), real phones. The quota still needs human sessions, and the destination split of human expiries is not recorded by the A3 telemetry.

```sh
LEGACY_WEST_ORDERS=1 npx tsx experiments/bot-matrix.mts port-route --summary   # before: the old stream (run it with the old quota)
npx tsx experiments/bot-matrix.mts port-route --summary                          # after
```
