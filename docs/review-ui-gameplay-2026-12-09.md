# UI and gameplay review: solo play with bots

Date: 2026-12-09. Build reviewed: `main` at `c1557f7`, plus PR #24 (F0) and PR #26 (E1B) run locally. Room: one human and three bots (`MIN_PLAYERS=4`), Canal market, Standard cargo, Standard jobs, Pier audit, Normal bots. Checked at desktop (800 x 500 and 1280 x 800), phone portrait (375 x 812) and phone landscape (740 x 360) in a desktop browser with device emulation. No real phones and no human playtest.

## Findings

| # | Priority | Area | Finding | Recommendation |
| --- | --- | --- | --- | --- |
| 1 | P0 | Gameplay | The shift ended at **0:27 of 6:00**. Bots loaded all three crates, and the Smuggler bot's swap was found, shared and fixed 15 seconds after it happened. The human loaded 0 crates and shared 0 findings. This matches the [simulation baseline](simulation-baseline.md): rounds last seconds, not minutes, and the Crew wins every round. | Treat solo pacing as the next P0 package (proposed **G0** below). |
| 2 | P1 | UI (E1B) | In phone landscape, station labels and bot name tags in the top band draw under the HUD pills and overlap each other ("Stamp table" on "Weighhouse"). Name tags clip at screen edges. At desktop the "↑ Warehouse" arrow sits on the "Canal Walk" label. | Sent back to the E1B session to fix before merge. |
| 3 | P2 | UI | Results show "Crates you loaded 0" and "Findings you shared 0" after a round the human had no chance to play. Zero rows read as failure. | Show only non-zero personal rows, with one neutral line when there are none ("You didn't load a crate this round"). No invented awards. |
| 4 | P2 | UI | During the shift the objective stays "Pick up a crate at the Warehouse" while the last crate is already carried by a bot, so the human walks to an empty Warehouse. | When no crate is free, say what is left ("Last crate is on its way; watch the piers") and point at public events. |
| 5 | P2 | UI | Public events (a crate loaded, a finding shared) appear only on the results timeline. In a fast round the human misses what happened. | A short in-round feed of public events already shown on the results timeline, rate-limited and dismissible. No private information. |

What works well:

- F0: characters read clearly as front, side or back at desktop and in landscape. The straw hat, cap and bun silhouettes stay distinct.
- E1B: at desktop the avatars are about twice the old size, and edge arrows make off-screen stations findable. The player stays centred between the HUD and the controls on phones.
- Lobby: experiment options are labelled "(experiment)", and bot seats say "· Bot" everywhere.

## Proposed package G0: solo pacing with bots

Goal: a human in a bot-filled room has meaningful actions for most of the shift, and the departure clock matters. Keep every change a lobby experiment and measure it with the harness and an active human proxy, one factor at a time, as the [plan](advanced-gameplay-plan.md) requires.

| Option | Change | Expected effect | Risk |
| --- | --- | --- | --- |
| G0a, bots share the work | While a human Crew seat has not yet completed a delivery step, Crew bots take at most one crate each, and do not start the last crate's chain for an opening grace period (for example 45 seconds). Bot policy only, after D1. | The human gets crates to work on. | Bots look idle. Use waiting behaviours (watching piers, preparing piers in the jobs variant). |
| G0b, cargo arrives over the shift | Crates become available in waves (for example at 0:20, 2:00 and 3:40) instead of all at the start. Rule variant. | Rounds last minutes, the clock matters, and the Smuggler gets several windows. | A slow middle phase. Pair it with jobs or observation tasks. |
| G0c, Smuggler leverage | Take E2 (one alternate sabotage and a budget comparison) earlier. | The Smuggler can win at all (0% so far). | Needs human comprehension checks before any default change. |

Suggested order: G0a first (bot behaviour only, no rule change), then G0b against Scaled cargo, then E2. Acceptance: in the harness with a cooperative human proxy, median round length above 2 minutes, the human proxy completes at least one delivery step in most rounds, and the Smuggler wins a measurable share at Normal difficulty.

## Follow-up owner session (2026-12-09)

[OWNER-PLAY-001](review-owner-gameplay-2026-12-09.md): human Smuggler reports bots finished all three loads at West Pier by the displayed 0:15 (0:10 / 0:12 / 0:15). Owner praises visuals, but describes a shallow delivery simulation and requests meaningful physical/operational obstacles. Exact config/build unconfirmed. Add G0d P0 core-loop review alongside G0a/b/c; investigate all-human workload and choices as well as bot pace. Longer waiting/walking alone is not a fix. See role-specific reproduction, obstacle candidates and human acceptance in the follow-up.
