# P6 tide window report: one seeded, warned pier closure

Date: 9 December 2026. Package P6 (card P6 in [R-OPS-01](research/maritime/reports/R-OPS-01.md), candidates P-04 and P-14 in [R-BENCH](research/maritime/reports/R-BENCH.md), section 7 of [R-LEARN](research/maritime/reports/R-LEARN.md)), step 1e of the [integrated plan](research/maritime/integrated-plan.md). Everything measured here is simulated with bot proxies. It screens the mechanic. It does not show that anyone finds it fun or fair. The default is unchanged: **Harbour events: None**.

## What was built

| Part | Behaviour |
| --- | --- |
| Lobby option | Harbour events: None (default) or Tide window (experiment). Host only, resets human ready states, fixed for the shift and rematch. |
| Schedule | The server picks one pier and one start time per shift, uniformly between 0:30 and 2:00 after the intro, and keeps both hidden until the warning. The closure never starts in the first 30 s, and always ends at least 30 s before departure. The Smuggler has no message that can start, move or cancel it. |
| Warning | A tide gauge banner 20 s ahead: icon, "Tide rising", the pier name and a countdown. A notice for every seat, a short vibration where the browser supports it (skipped when motion is reduced), a faint water sheet with wave lines on the pier, and an objective hint for a seat carrying a verified crate. No sound option yet. |
| Closure | The pier closes for 15 s through the existing audit closure state and barrier, so loading and preparing there are refused with the usual message and timed jobs there stop. The gauge turns solid and counts down to the automatic reopening. |
| Never an unavoidable loss | Crates in hand stay valid. Carry time stands still while the tide holds the pier shut, so a carry timer cannot run out because of it. The pier takes crates as normal during the warning. |
| Interplay | The closure waits for any audit closure to end. An audit or meeting that closes a pier during the tide replaces it, and the tide window ends early without a "reopened" line. A paused meeting (M2) holds the schedule. |
| Public and logged | The round story shows "The tide closed West Pier for 15 seconds. Nobody caused it" and "West Pier reopened after the tide" with timestamps and no seat credited. Telemetry gets `harbour` on `round_start` and a `harbour_event` event (`warning`, `closed`, `reopened`, with the pier). |
| Bots | No change to bot code. They read the same view: an unordered crate goes to the open pier, and a crate ordered to the closed pier walks there and waits, as for an audit closure. |

Protocol version is 12 (new `harbour` and `tide` fields on the room view, two story kinds).

## Method

`experiments/bot-matrix.mts` gains one config field (`harbour`) and the suites `p6`, `p6-probe-start` and `p6-probe-waves`, plus a `summariseP6` summary. Existing suites and their output are unchanged apart from the extra `harbour` field in each round. Seats 4, 6 and 8, both layouts, Normal bots with etiquette on, Standard cargo, every Smuggler seat, 3 seeds, an idle and a cooperative human proxy (human Crew and human Smuggler). Cells: arrival {start, waves} x orders {any, manifest} x harbour {none, tide}. Each tide round is paired with the same cell and seed without the tide (same cargo, orders and bot seeds), so the round-length delta compares like with like. The tide pier and start time come from their own seed, so they do not disturb the cargo and order seeds.

- `p6`: the rule's window, 30 to 120 s. 1,728 rounds.
- `p6-probe-start` and `p6-probe-waves`: **probes outside the rule**, with the closure at 20 to 35 s (all at start) and 65 to 100 s (waves), to show what the closure does when it lands during work. 864 rounds each. They exist because of the first finding below.

Metrics per fired round: the closure time, verified crates held while the pier was shut, what each did (reroute: an unordered crate loaded at the open pier before reopening; hold: an unordered crate loaded after reopening; forced hold: a crate ordered to the closed pier, which can only wait), seat-seconds spent standing at the closed pier with a verified crate, crates never loaded, swaps within 20 s before or during the closure, and whether an audit overlapped. A crate ordered to the open pier is not counted as a decision.

```sh
npx tsx experiments/bot-matrix.mts p6 --summary
npx tsx experiments/bot-matrix.mts p6-probe-start --summary
npx tsx experiments/bot-matrix.mts p6-probe-waves --summary
```

## Results

Round length (seconds, p10 / median / p90), pooled over seats, layouts, roles and proxies. The pooled percentiles with the tide on are the same, so the table shows the without-tide baseline once. The paired delta below is the sharper test.

| Arrival | Orders | Rounds per cell | Round length p10 / median / p90 | Under 30 s |
| --- | --- | --- | --- | --- |
| Start | Any | 216 | 8.9 / 14.0 / 23.4 | 210 |
| Start | Manifest | 216 | 10.1 / 16.5 / 24.2 | 208 |
| Waves | Any | 216 | 167.5 / 170.3 / 179.9 | 0 |
| Waves | Manifest | 216 | 167.5 / 170.4 / 179.3 | 0 |

### The rule's window (`p6`)

| Arrival | Orders | Closure fired | Rounds with a reroute or hold | Reroute | Hold | Forced hold | Seat-seconds waiting | Change in round length (fired rounds) | Closure near a seal change | Crates lost |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Start | Any | 0 of 216 | 0 | 0 | 0 | 0 | 0 | none | 0 | 0 |
| Start | Manifest | 0 of 216 | 0 | 0 | 0 | 0 | 0 | none | 0 | 0 |
| Waves | Any | 216 of 216 | 38 | 30 | 8 | 0 | 0 | mean 0.0 s, median 0 s, max 2 s | 8 | 0 |
| Waves | Manifest | 216 of 216 | 17 | 0 | 0 | 17 | 152.5 | mean 0.0 s, median 0 s, max 0 s | 8 | 0 |

Per seat count, the same pattern holds: all-at-start rounds never fire at 4, 6 or 8 seats, and wave rounds fire every time with a delta of 0 s. In wave rounds a decision appears in 8 of 48 rounds at 4 seats, 12 of 72 at 6 and 18 of 96 at 8 (any pier), and in 1, 4 and 12 rounds (manifest orders). No audit or meeting overlapped a closure, because the proxies and bots never called one in these cells.

### Probes: the closure placed inside the work

| Probe | Orders | Closure fired | Rounds with a decision | Reroute / hold / forced | Seat-seconds waiting | Change in round length (fired rounds) | Closure near a seal change | Crates lost |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Start, 20 to 35 s | Any | 14 of 216 (6%) | 10 | 0 / 10 / 0 | 1.7 | mean +7.1 s, median +4.9 s, max +15 s | 12 | 0 |
| Start, 20 to 35 s | Manifest | 20 of 216 (9%) | 6 | 0 / 0 / 6 | 67.9 | mean +6.4 s, median +7.7 s, max +15 s | 18 | 0 |
| Waves, 65 to 100 s | Any | 216 of 216 | 113 (52%) | 82 / 31 / 0 | 3.8 | mean 0.0 s, median 0 s, max +2 s | 33 | 0 |
| Waves, 65 to 100 s | Manifest | 216 of 216 | 69 (32%) | 0 / 0 / 69 | 459.2 | mean 0.0 s, median 0 s, max 0 s | 33 | 0 |

In the start probe, 20 of 34 fired rounds ended before the pier reopened, because the Crew finished first. Of the 34 fired rounds, 32 were on the Canal market and 2 on the Compact market, whose shifts end sooner.

## Findings

1. **As specified, the tide never happens in a default shift.** The closure cannot start before 30 s, and 97% of default-arrival rounds (418 of 432) finish in under 30 s. In 432 default-arrival rounds with the tide on, it fired 0 times. It is a no-op until the shift is longer.
2. **With waves it always happens, and it changes nothing about how long the round takes.** Round length is set by the last wave (160 s), and the closure lands mostly in the idle gaps between waves. Decisions occurred in 18% of rounds with any pier and 8% with manifest orders. The round-length delta was 0 s at the median and at p90, and at most 2 s.
3. **Where the closure overlaps work, the mechanic behaves as designed.** Placed at 65 to 100 s in wave rounds, 52% of rounds show a reroute or hold decision with any pier, and 32% show a forced wait with manifest orders. Placed at 20 to 35 s in all-at-start rounds it costs 7 s on average (never more than the closure's 15 s). Both are probes, not the rule.
4. **No crate was lost to the closure in any of the 3,456 simulated rounds** (the three suites together, which repeat the baseline cells), and every round was a Crew win, as in the G0 and E2 suites (the Smuggler won 0 of 3,456). The tide gives the Smuggler a little cover in a minority of rounds (a seal change within the closure window in 4% of wave rounds under the rule, 15% in the probe), but it adds no new Smuggler lever.
5. **It reads as a harbour problem, not a trap**: public warning and notice, text plus icon plus countdown, two pier visuals (barrier and water sheet), and the same closed-pier handling the Crew already know from the audit.

## What this means for the plan

- P6 is not a pacing fix (design principle DP1), and these runs agree: it does not lengthen a round. It is one more visible reason to change plans, and that only pays off once rounds have sustained work.
- Before judging it again, wait for the packages that lengthen the work itself (1c bounded share, 1d shared scale, 1f lot tags), then re-run `p6` on top of them. The harness cells are ready.
- Open design question for the orchestrator and owner: keep the rule's fixed 30 to 120 s window, or schedule the closure against the work (for example, once the first crate has been verified), still seeded and public. The second is more likely to be felt, and it needs its own paired comparison. This PR does not do it.
- Open question: the card says the warning can use sound or vibration. Vibration is in; there is no sound option.

## Limits

- Bot proxies only. No all-human data, no human Smuggler who tries to use the tide for cover, no real-device test of vibration, full screen or touch.
- Time lost is measured as seat-seconds standing at the closed pier plus the paired round-length delta. Extra walking to the other pier is not measured separately.
- Browser checks (desktop 800x600, phone landscape 740x360 and portrait 390x800) covered the lobby option, the warning, the closed state, the reopened notice and banner layout. The results-screen story lines were not looked at in a browser. The browser pane ran with the tide fixed to 28 s by a scratch server that is not part of the PR.
- Both closed-pier markers (barrier and water sheet) are small at game zoom. The water sheet is faint on purpose and carries no meaning that the banner and barrier do not.
