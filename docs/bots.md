# Bot design plan

**Current build.** The room can seat and label bots, fill a solo lobby to the minimum, and keep its fill preference for rematches. A full integration test runs one human and three bots through a Canal market shift with sabotage, a finding, an audit, delivery, and a rematch. The bots use the same projected seat view, rounded positions, collision, and action validation as humans. They route through cached flow fields on both layouts, use the two roles, share evidence when playing Crew, and vote when a player calls an audit.

The controller is a utility-scored goal selector over small per-goal state machines (D1, `src/server/bots/`), with behaviour identical to the earlier priority list: see [Goal selector and state machines](#goal-selector-and-state-machines-d1). The host can choose Easy, Normal or Hard. These settings change reaction time for both roles, including audit votes. They share the same movement speed and game information. The remaining sections record the December 2026 research and proposed improvements. Belief modelling, a headless simulator, bot timing targets, and policy tuning still need implementation or evaluation. [Product rules](product.md) and [engineering](engineering.md) describe the running game.

## Goals and non-goals

Goals:

- One person can open a room and start a round immediately, with bots in the empty seats.
- Bots move their own avatar, read the same game state a human would, and use the same validated actions.
- Bots play Crew and Smuggler credibly, so a human cannot tell the role from the bot's movement alone.
- Bots can be tested deterministically and improved over time from measured results.
- Bots are labelled, tunable by difficulty, and never receive hidden information.

Non-goals:

- No change to the round rules, the 4 to 8 player range or the no-chat design.
- No bot that out-plays strong humans. The aim is a credible seat-filler, not a champion.
- No runtime free-text or voice generation in the current bot. C0/C1/D2 propose bounded template claims; optional human text does not require LLM bots.
- No training on human play without consent (see [Fairness, ethics and privacy](#fairness-ethics-and-privacy)).

## Recommendation on MIN_PLAYERS

Keep 4 total seats as the minimum. The rules (one Smuggler, three crates, two swaps) were sized for 4 or more, and fewer seats would change balance. Fill empty seats with bots so one human can start.

| Item | Proposal |
| --- | --- |
| Start rule | `humans + bots >= minimumPlayers` (default 4, unchanged). `MIN_PLAYERS` keeps its meaning as total seats. |
| Host controls | The lobby has a "Fill open seats with bots" toggle and an Easy, Normal or Hard reaction setting. Automatic fill is on for a solo host and off when a second human joins unless the host has chosen a setting. |
| Seat rules | Humans have priority. A joining human replaces the last-added bot. Total seats never exceed `MAX_PLAYERS` (8). Bots never hold the host seat. |
| Ready | Bots are ready as soon as they are seated, so "everyone ready" depends on humans only. |
| Rematch | Bots stay seated with the same difficulty. Roles are re-rolled across all seats, so a human is the Smuggler about 1 in 4 rounds in a 1 human, 3 bot room. |
| Empty of humans | A room with no online human is disposed, as today. Bot-only rooms exist only in the simulator. |

## Architecture recommendation

Use a deterministic bot on the server, built as a utility-scored goal selector over small per-goal state machines, with flow-field navigation and a belief model. Add an LLM later only as an optional, slow advisor for audit decisions, never in the movement loop.

```
                        MarketRoom.tick()  every 50 ms
                                 |
        for each bot seat:  BotController.step(now)
                                 |
   +-----------------+   +--------------+   +-------------------+
   | Observation     |-->| Belief model |-->| Goal selector     |
   | builder         |   | (who is the  |   | (utility scores)  |
   | RoomView + all  |   |  Smuggler?)  |   +---------+---------+
   | visible slots   |   +--------------+             |
   +-----------------+                       +--------v---------+
            ^                                | Goal state       |
            |                                | machines         |
   same view a human would get               | (fetch, weigh,   |
   (per recipient, no server truth)          |  load, stamp...) |
                                             +--------+---------+
                                                      |
              +---------------------+     +-----------v-----------+
              | Optional LLM advisor|---->| Intent: mask + action |
              | audit and vote only |     | (humanised timing)    |
              | timeout, fallback   |     +-----------+-----------+
              +---------------------+                 |
                                          same validated methods as
                                          human messages (interact,
                                          share, audit, vote, input)
```

### Why this fit

The tick is 50 ms, the map is 18.8 by 11.2 units with four obstacles, and there are about a dozen verbs (move, take, weigh, stamp, load, drop, share, audit, vote). The plan for any one crate is a chain of three steps, so a planner has little to search.

| Architecture | Fit for this game |
| --- | --- |
| Finite state machine | Fine for one goal's steps. Alone it scales poorly as behaviours are added, which is the usual reason games moved to behaviour trees [S1]. |
| Behaviour tree | Good for readable priorities and interrupts [S1]. A valid alternative to the goal selector. |
| Utility AI | Scores each goal with response curves and weighted randomness [S3]. Its weights are plain numbers, which suits parameter sweeps. Chosen for goal selection. |
| GOAP | Plans action sequences with A* over world facts [S2]. Over-powered when the plan is fetch, weigh, load. |
| HTN | Decomposes tasks and has shipped in bot systems [S4]. Possible for the Smuggler's sabotage plan, but a short script is simpler. |

### Options compared

Ratings are relative and qualitative. No latency or cost number is claimed except where cited in [LLM latency and cost envelope](#llm-latency-and-cost-envelope).

| Option | Latency | Cost per round | Determinism and testing | Credible deception | Effort |
| --- | --- | --- | --- | --- | --- |
| Rule-based or utility AI | Under one tick, in process | Server CPU only | Full. Seeded runs reproduce exactly. | Medium. Tunable and varied by sampled personas. | Low to medium |
| Behaviour tree | Under one tick | Server CPU only | Full | Medium. Less natural to tune than weights. | Low to medium |
| LLM in the loop (every action) | Provider round trip, far above one tick (**Assumption**, measure) | Highest, grows with ticks | Low. Output varies and cannot be replayed. | Unproven here. Public studies show weak deception [S6]. | Medium, plus ongoing operations |
| LLM planner over deterministic executor | Seconds, off the tick path | Low if calls are event-driven | Medium. Executor is exact, planner is replayed from logs. | Medium. Gain is unproven for a game with no chat. | Medium |
| RL policy (self-play) | Under one tick at inference | Training cost only | Medium. Fixed weights replay exactly. | Potentially high. Behaviour can look odd. | High |

Recommendation: ship the first row. Treat the fourth row as an optional experiment and the last as research.

## Server design in this codebase

The server stays authoritative. A bot is a seat inside `MarketRoom`, with no WebSocket and no `Client`.

### Seats and handlers

- Extend the `Player` record with `bot: boolean` and an optional `BotController`. Key bot seats in `players` as `bot:<slot>` so they never collide with Colyseus session IDs. Bots are `online` for the whole round and never go through `onDrop` or reconnection.
- Handlers today take a `Client` only to find the player and to send a notice. Refactor `interact`, `weigh`, `stamp`, `load`, `shareEvidence`, `startAudit` and `vote` to take a `Player` plus a small `reply(notice)` callback. Humans pass the client's `send`, bots pass a no-op. Validation (proximity, carry state, role, phase, 180 ms action gap) stays in one place, so a bot cannot do anything a human cannot.
- `maxClients` counts clients only, so seat capacity must be checked as `humans + bots <= MAX_PLAYERS` in `onJoin`. Verify the Colyseus admission behaviour on the pinned version (**Assumption**).
- `startRound` already counts the whole roster, so bots join the Smuggler draw. Add a seeded RNG option so tests can fix the role.
- Protocol: add `bot: boolean` to `PlayerView` so every client can label bot seats. Add a host-only `bots` message for the toggle and difficulty, and show both in `RoomView` for the lobby. Client work for the label and toggle belongs in `src/client` and is a separate change.

### Observation builder

Fairness rests on one rule: the bot's input is exactly what a human in that seat receives.

- Factor the body of `sendView` into `viewFor(player): RoomView`. Humans get it by `client.send("view", ...)`, bots get the same object in process. There is then one code path for what a seat may see: private role only for self, evidence only after sharing, no other player's `found`, `carry` or charges.
- Visible positions come from the same list that `tick()` encodes into the movement snapshot (all online players, every second tick, quantised to 1 cm). The bot sees positions at the same 10 Hz rate and the same precision as a client.
- `BotObservation = { view: RoomView; positions: Movement[]; now: number }`. The type has no field for server-only truth (`Cargo.seal`, `alteredAt`, `sealLog`, other roles). A bot that is not holding a crate cannot read its current seal, as for humans.
- The controller keeps its own memory (where each slot was, who carried which crate when). That memory is built only from observations.

### Actions and movement

- Output is an intent: a movement mask plus at most one action (`take`, `weigh`, `stamp`, `load`, `drop`, `share`, `audit`, `vote`).
- Each tick the room sets `player.mask` and `player.movedAt = now` for the bot (the movement step is skipped when `movedAt` is older than 350 ms), then `step()` applies it with the same speed (3.7 units per second), collision and bounds. Bots get no speed bonus.
- Actions go through the same methods as human messages. A rejected action is counted per bot and not sent to telemetry as `interaction_rejected`, so human metrics stay clean.

### Navigation

- Export the walkable test from `world.ts` (it is private today) and build a grid at module load. A cell size of 0.25 units gives about 3,400 cells. Block cells within `PLAYER_RADIUS` of `OBSTACLES` and `BOUNDS`.
- Precompute one flow field (breadth-first distance) per fixed target: three crates, Weighhouse, two stamp tables, two piers, spawn slots. A bot descends the gradient each tick in constant time. Use A* [S22] on demand for arbitrary targets such as watching another player.
- Map the heading to the 4-bit mask by thresholding each axis with hysteresis (the existing test helper uses 0.33 units). Diagonal masks are normalised by `step()`.
- Stop at about 1.2 units from a station, inside `INTERACT_RANGE` (1.55), then act.
- Stuck detection: if progress is under 0.1 units over 1 second while a goal is active, add a temporary side-step, replan, and after 3 failures drop the goal and count a `bot_stuck` event in the simulator.
- Carry timer: a held crate returns to the Warehouse after 24 seconds, so the goal machine abandons a route it cannot finish in time.

### Human-like timing

- Implemented: bots start with everyone else when the server ends the shared role intro (A1). Each spatial goal (action plus target) goes travelling → considering → acting: the reaction delay is sampled once on arrival, waits for the later of that delay and any action cooldown, and resets on a new target or after drifting 0.4 units past reach (A2). The bot Smuggler sets a swapped crate down near the Weighhouse instead of at the stamp table. Results are in the [solo bot evaluation](solo-bot-evaluation.md#pacing-change).
- Pier prep (B2): with nothing to carry, a bot prepares the nearest open, unprepared pier. When carrying a verified crate, it picks the pier with the lower expected walk time plus the 3 s timed load at an unprepared pier. Both roles use the same rule. A bot waits in place while its timed job runs.
- Station jam (E2, `src/server/bots/sabotage.ts`): two goals, active only when the room runs **Swaps and station jam**. `jam` (tier 35, above fetch) is for the Smuggler: with empty hands, a jam point and no cooldown it walks to the nearest jammable station (the Weighhouse first when another seat is carrying a crate), stands still while any other seat is within 6 units of it, gives up on that station after 6 s for 15 s, and acts only when unwatched. Other seats' positions are the same rounded snapshot a client gets. `repair` is for Crew: tier 55 when a jam blocks the station the seat needs next (the Weighhouse with an unverified crate, the nearest open pier with a verified one), tier 25 with empty hands and nothing to fetch. The Smuggler bot keeps one point back for a jam, so a budget of 4 plans one swap and two jams. It never repairs. In the default mode both goals score zero and the parity digest is unchanged (`b8c6de4f`). The harness-only switch `TUNING.jamTier` compares jam-first (35) with fetch-first (28).
- Reaction delay before a new goal or an action: sampled per bot, 200 to 600 ms by default (**Assumption**, tune against playtests). Honour the 180 ms action gap.
- Short pauses at stations, small path wobble (alternate between two equivalent headings), occasional "look around" stop of 0.5 to 2 seconds. Use the same distributions for both roles so pauses do not reveal the Smuggler.
- Think at 5 to 10 Hz with a jittered offset per bot, but recompute the movement mask every tick from the flow field.
- A per-round "persona" (pace, caution, sociability) is sampled from a seeded distribution so three bots do not move alike.

### Goal selector and state machines (D1)

`BotController` (`src/server/bot-controller.ts`) is a thin facade. Its `decide()` senses the observation, scores every goal, runs the winner and returns one intent. The pieces live in `src/server/bots/`:

| File | Responsibility |
| --- | --- |
| `types.ts` | `BotObservation`, `BotIntent`, `DeliberationSample`, and the per-tick `Context` (stage `vote`, `shift` or `off`). |
| `pacer.ts` | The seat's reaction clock: one seeded sampler and one action cooldown. The order of draws is part of the contract. |
| `station.ts` | `StationFsm`, the travelling, considering, acting machine every spatial goal shares (arrival-based delay, hysteresis, retry after a fresh delay). |
| `memory.ts` | Per-seat memory built only from observations: target crate, recently dropped crates, last carry, pending share and vote timers, role. D2 adds bounded belief here. |
| `goals.ts` | The goals, their tiers and `selectGoal`. |

Goals, from highest tier to lowest. A goal scores zero when it does not apply, and the highest score wins:

| Tier | Goal | Applies when | State machine |
| --- | --- | --- | --- |
| 100 | `vote` | Pier audit, or the voting stage of a Harbor Meeting | Seen, then vote after one reaction delay |
| 90 | `share` | Crew with a finding that is not in the shared evidence | Seen, then share after the shared cooldown |
| 80 | `hold` | A timed pier job is running (B2) | Wait in place |
| 70 | `dispose` | Smuggler carrying a swapped crate, or the last crate with no swaps left | Station: walk towards the Weighhouse, set the crate down within 3.2 units |
| 65 | `sabotage` | Smuggler carrying with swaps left | Station: nearer stamp table |
| 50 | `weigh` | Carrying a crate not yet weighed | Station: Weighhouse |
| 40 | `load` | Carrying a weighed crate | Station: pier with the lowest expected time (walk plus the 3 s timed load at an unprepared pier) |
| 30 | `fetch` | Empty-handed and a free crate exists | Station: keep the same crate while it stays free, else the nearest |
| 20 | `prep` | Empty-handed, no free crate, an open pier is unprepared (B2) | Station: nearest such pier |
| 5 | `strand` | Carrying a crate the view does not list | Wait |
| 1 | `idle` | Empty-handed with nothing to do | Wait |

In D1 every score is a constant tier, so selection equals the old priority order and behaviour is unchanged. D2 can replace a constant with a response curve (distance, time left, belief) without touching a goal's state machine, and add goals (call an audit, claim) as new entries. Rules that hold for every goal: the observation has no server-only field, both roles draw delays from the same pacer in the same order (no timing tell), and any action goes through the room's validated handlers. A goal's `release` hook clears state that only makes sense while it is active (for example the vote timer, or a pending share that a live shift cancels but a meeting pause keeps).

G0 changes to the goals, with no reaction-time change: bots never target a crate that has not arrived (cargo waves); a bot carrying a verified crate with a manifest order goes to its ordered pier, and waits there while an audit has closed it instead of trying to load; and **teammate etiquette** makes `fetch` skip a free crate that a human seat is nearer to and walking towards (nearer than the bot, and closer than on the previous decision, and not already carrying). Etiquette reads only which seats are bots and the rounded positions, applies to both roles so it is no tell, and is a constructor argument (`etiquette`, default on) so the simulator can measure it. See the [G0 pacing report](g0-pacing-report.md).

**Bounded share** (`bots/share.ts`, PR A) holds crates back for a working human and caps a bot's share of the team's chains, as described in the [G0 pacing report](g0-pacing-report.md#pr-a-bounded-bot-share-bot-policy-default-on-candidate). It reads the same view a human has, adds memory of who carried which crate, and changes no delay.

At the **shared scale** (G0 card P3, B1) a bot waits beside a busy scale instead of trying it and inspects as usual when it is free, using the same public state a human sees. Details in the [G0 pacing report](g0-pacing-report.md#pr-b1-shared-scale-capacity-only-rule-experiment-card-p3-step-1).

With quick or full checks (B2) bots choose a check once per crate (the Smuggler always quick; Crew full when nobody waits, when the crate has been in other hands, or when the carried seal looks wrong), and the Smuggler bot checks and loads a swapped crate instead of setting it down. Bots do not call audits. See the [G0 pacing report](g0-pacing-report.md#pr-b2-quick-or-full-check-with-a-consequence-rule-experiment-card-p3-step-2-owner-decision-required).

In a Port shift (G0 step 1g) a Crew bot also has an `audit` goal: once a quick-checked order is aboard and the shift is in its last 90 s (not its last 30 s), it calls the one meeting for a late sweep. The Smuggler bot never does, and does not swap seals until its strike time (drawn once from its seed, between 150 s and 30 s left on the clock), so until then it works like Crew. Both use only the view. See the [G0 pacing report](g0-pacing-report.md#step-1g-the-port-shift-profile-experiment-owner-decision-required).

Parity evidence for the refactor (5,184 rounds, every intent identical) is in the [simulation baseline](simulation-baseline.md#d1-bot-refactor-parity).

### Crew belief model

The Smuggler is one of at most 8 seats, so exact Bayesian filtering is cheap: hold a probability for each hypothesis "slot i is the Smuggler". This is much smaller than the joint role belief in Avalon work [S9] and needs no search.

- Prior: uniform over other seats (a Crew bot knows it is not the Smuggler).
- Evidence the bot can actually observe:
  - Dwell near a stamp table while carrying a crate (position within `INTERACT_RANGE` of `STAMPS`, with `crates[].carrier` showing the carrier). Only dwell counts, not a pass. From the coordinates, the straight path from the Weighhouse to the West Pier passes about 1.3 units from the West stamp table, so a brief pass is ambiguous (computed, not play-tested).
  - Who carried a crate in the minutes before a shared finding names it, and whether they were near the stamp table of the named pier.
  - Work rate: seats that rarely carry, weigh or load for long periods (`delivered` and `crates` over time).
  - Seats that completed verified loads lower their score a little. A Smuggler can blend, so the weight is small.
- Update in log-odds with likelihood ratios, then normalise. Initial ratios are hand-set and later fitted on simulator data (labels are known there). Noise on the weights provides difficulty.
- Use: pick which seat to shadow, whether to stay near a stamp table while idle, and when to prefer another route. The audit vote is for a pier, not a player, so the belief affects it only indirectly. Individual accusations need the quick-claims proposal in [gameplay-design.md](gameplay-design.md).
- Evidence in the room is server-generated and truthful (a finding names a crate and pier, not a person). The bot never treats a `reporter` as guilty or innocent on that alone.

### Audit policy for Crew bots

Reading the code, an audit freezes all movement for up to 25 seconds (it ends early once every online seat has voted), keeps the clock running, and closes one pier for 20 seconds. It confirms swaps at a pier but does not name the Smuggler. The value of calling it is therefore unclear. The bot's audit rule is a tunable and the simulator should measure whether calling ever raises Crew win rate. Bots vote within 1 to 4 seconds so they do not stretch the vote window for humans. Votes go to the pier named by shared evidence. This is an open question for the rules owner (see [Risks and open questions](#risks-and-open-questions)).

### Smuggler policy

- Blend in: do the Crew chain (take, weigh, load) at a work rate matched to the Crew bots' average, which the simulator sets. Idle time is a tell.
- Never load the third verified crate (a Smuggler load at `delivered == 2` hands Crew the win). A swapped crate cannot be loaded anyway because it fails verification.
- Sabotage timing: two swaps. Swap one early to blend while Crew is spread out. Swap two when the clock or delivered count makes extra Crew trips costly. Both are weights to tune.
- "Unobserved": all positions are public today, so unobserved means no other seat within a watch radius of the stamp table (start at 4 units, **Assumption**) and no seat facing it with a crate. If line of sight is added later, filter on the server as [engineering.md](engineering.md) says.
- After a swap, hold the crate until its 24 second timer returns it, or drop it away from the stamp table. A second stamp on an altered crate is refused (`seal_locked`), so the bot must not try.
- Misdirection: audit votes are secret, so the bot may vote for the pier with the fewest of its own swaps, sampled with a probability so it does not always oppose shared evidence.
- The Smuggler bot knows its own role and charges (`me.sabotageLeft`) and nothing else hidden.

## Optional LLM layer

### What it would decide

Only slow, structured choices, with the heuristic as fallback:

1. Whether to call the audit (once per round, and only after evidence is shared).
2. Which pier to vote for.
3. Later, which quick claim to make, if [gameplay-design.md](gameplay-design.md) quick claims ship.

It never moves the avatar. CICERO is the closest published pattern: strategy sat in a planning engine and language in a separate model, with a filter on bad outputs [S8]. The same split applies here: the executor is exact and the model proposes.

### Tool interface

Use function calling with a forced tool choice and strict schemas, so the reply is always a legal action [S15][S16]. Validate again on the server against the legal set and discard anything else.

```json
{ "name": "decide_audit", "input_schema": { "type": "object", "additionalProperties": false,
  "properties": { "action": { "enum": ["call_audit", "wait"] },
                  "reason": { "enum": ["evidence_pier", "clock_pressure", "no_clear_signal"] } },
  "required": ["action", "reason"] } }
{ "name": "cast_vote", "input_schema": { "type": "object", "additionalProperties": false,
  "properties": { "pier": { "enum": ["west", "east"] } }, "required": ["pier"] } }
```

### Prompt inputs and privacy

- Built from the bot's `BotObservation` and its own memory only: own role, clock, evidence list (crate, pier, preset reporter name), crate states, and short derived facts such as "Noor was near the East stamp table for 6 s while carrying crate 2".
- No player-entered text, session IDs, IP addresses, join codes or telemetry room tags. Names are the preset names from `NAMES` only.
- Never send another seat's role. A Crew bot's prompt cannot contain it because it is not in the observation.

### Budget, timeout and fallback

- Provider keys live in server environment variables only, never in `src/client`, never in logs or telemetry. Suggested flags: `BOT_LLM=off|shadow|on` (default off), plus a per-room call cap and a daily spend cap.
- Timeout for a vote: about 6 seconds, well inside the 25 second window (**Assumption**). On timeout, error, invalid output or cap hit, the heuristic decides and `bot_llm_fallback` is counted.
- Provider docs list model choice, shorter prompts and streaming as the levers for latency and publish no fixed latency figures [S14]. Measure round trips from the real host before setting any timeout.

### LLM latency and cost envelope

Prices change, so this plan does not copy them. Read current per-token prices from the provider's pricing page [S13] at decision time. Latency: **no official latency figure was found**, so none is claimed. Measure round trips from the real host.

Cost per round = calls per round x (input tokens x input price + output tokens x output price). Tool use adds a fixed tool system prompt plus the schema tokens to every call [S13].

The call count matters more than the model choice:

| Pattern | Calls per round (3 bots, 6 minutes) | Use |
| --- | ---: | --- |
| Event-driven advisor (audit call and vote, up to 4 decisions per bot) | about 12 | Recommended if an LLM is used at all |
| Planner polled every 5 seconds | about 216 | About 18 times the calls of the advisor. Avoid. |

- Size prompts at about 2,000 input and 200 output tokens per call as a starting **Assumption**, then measure real token counts in shadow mode before enabling `on`.
- Prompt caching can cut repeated prefix cost, and batch processing is cheaper for offline evaluation but cannot serve live votes [S13].
- Record the model ID, token counts and spend per room so the daily cap is enforced from measured numbers.

### Is an LLM a good fit?

Not as the controller. Reasons:

- Movement needs a decision every 50 ms. A model call is not designed for that cadence, and cost scales with ticks.
- Published social-deduction work uses free chat, where language is the main skill. ReCon adds first and second-order belief reasoning on top of speech [S5]. AmongAgents found models follow the rules well but are weaker at deception [S6]. A later Among Us sandbox found RL-trained models better at deceiving than detecting [S7]. These results are for text games and may not transfer to behaviour-only deception.
- AvalonBench reported a ChatGPT good-role agent winning 22.2% against rule-based evil bots, below a good-role bot at 38.2% [S10]. It used a 2023 model, so treat it as a caution about untested LLM agents, not a current ranking.
- Combining an LLM with a learned action selector improved Werewolf play in one study, partly to reduce the model's action bias [S11].
- Our deception is positional and our evidence is structured, so there is little language for a model to exploit.

Verdict: a deterministic bot plus belief model first. An LLM advisor is worth a flagged experiment only if the heuristic audit and vote behaviour proves weak.

### Evaluation against the heuristic bot

1. Replay recorded audit states (from the simulator) offline to both policies. Compare vote choice, agreement and cost. Use the Batch API for the offline set [S13].
2. Run `shadow` mode in live rooms: the LLM proposes, the heuristic acts, and agreement and latency are logged without affecting play.
3. Run bot-vs-bot arenas with the same seeds and swapped seats. Compare role win rate, audit outcomes, fallback rate, p95 latency and cost per round, with confidence intervals.
4. Blind human playtest, one factor per comparison as in [playtesting.md](playtesting.md): ask whether the bot's behaviour felt natural, not whether it was an LLM.

## Learning plan

### Headless simulator

- Extract the round rules from `MarketRoom` into a pure engine (`src/server/engine.ts`, **proposed**): state, `step(actions, dtMs)`, an injected clock instead of `performance.now()` and an injected seeded RNG instead of `randomInt`. `MarketRoom` becomes a thin Colyseus shell over it, and the simulator uses the same engine, so rules cannot drift.
- Run accelerated: a 6 minute round is 7,200 ticks of 50 ms, with no wall clock or sockets. Throughput is unmeasured; expect thousands of rounds per minute on one core only after a benchmark (**Assumption**).
- Fixed seeds give exact replays. Compare two policies on the same seeds (paired comparison) to cut noise.
- Use `bot-vs-bot` batches for every change that touches decisions or weights, run in CI at a small size and nightly at a large one.

### Metrics

| Metric | Definition |
| --- | --- |
| Role win rate | Crew and Smuggler wins per 1,000 rounds. Compare with the 40 to 60% exploratory band in [playtesting.md](playtesting.md). |
| Time to first action | Round start to first server-confirmed pickup, per seat. |
| Idle time | Share of active seconds with no movement and no action, per seat and role. |
| Evidence latency | Swap, then first finding, then share, in seconds. |
| Suspect accuracy | Share of rounds where the Crew belief ranks the real Smuggler first, against the 1 in (n-1) chance level. |
| Role tell score | Accuracy of a classifier that guesses the Smuggler from movement traces only. Aim for near chance (target below 0.65 AUC, **Assumption**). |
| Stuck and fallback counts | `bot_stuck` events and LLM fallbacks per round. |

### Weight tuning

- Parameters: goal weights, reaction delays, watch radius, swap timing, belief likelihood ratios, audit thresholds.
- Method: random search first, then CMA-ES for continuous weights [S21], scored by distance from a 50% win rate while keeping the tell score and idle time within bounds. Guard against overfitting to one map or player count by sweeping 4, 6 and 8 seats.
- Difficulty is a named parameter set (reaction time, belief noise, sabotage timing, mistake rate). It never changes speed or rules.
- Keep tuned parameter files versioned in the repository, with the sweep seed and the metrics that selected them.

### Later: reinforcement learning

Realistic scope for a small team: a time-boxed spike, after Phases 1 to 3.

- Wrap the engine as a multi-agent, partially observable environment with a PettingZoo-style API [S17] and a Gymnasium-style reset and step contract [S18]. Run the Node engine as a subprocess with a line-based bridge, or port the rules to Python and check parity with recorded seeds (drift risk).
- Use macro actions (go to station, interact, vote) with navigation from the flow fields, so the horizon is tens of decisions, not 7,200 ticks.
- Train Crew and Smuggler by self-play against a population of past policies and the heuristic bots, to avoid cycling. The Werewolf paper pairs an RL policy with LLM-proposed candidates [S11], and its arXiv listing describes population-based training (not verified in the full text). A DeepMind two-team deduction game reported RL agents learning partnering and voting without language [S12].
- We found no sourced compute estimate for this task, so none is given. Cap the spike by calendar time and judge it by the same metrics against the heuristic bot.
- Imitation of human play: behavioural cloning and DAgger-style correction are established methods [S19][S20], but they need position traces that [playtesting.md](playtesting.md) says are not collected by default. This needs a separate opt-in dataset, so it is not planned before consent and retention are agreed.

## Fairness, ethics and privacy

- Same view as a human. Bots use `viewFor(player)` and the public movement list only. A test compares a bot's observation with the message a socket client in the same seat would get.
- Labelled bots. Every bot seat shows a "Bot" badge in the lobby, HUD and results. Bots keep preset names. The reveal screen names the Smuggler and notes if it was a bot.
- Difficulty levels. Easy, Normal and Hard change reaction time, belief noise and sabotage timing only.
- No domination. Target role win rates inside the 40 to 60% band at Normal in simulation. A bot never beats a human by faster movement or earlier information.
- No role tells. Same pause and pace distributions for both roles, sampled personas, and the role tell score above.
- Data. Bots add no personal data. Telemetry gets a bot count on `round_start` and excludes bot-originated rejections. Bot rooms are segmented from human-only rooms in analysis. Telemetry fields are a closed schema in `telemetry.ts`, so any new field needs a schema change.
- Third-party model use. An LLM advisor sends game state to an outside provider. Send only the derived inputs above and review the provider's terms and data handling with the team's legal and privacy adviser before enabling it. Do not conclude on regulatory questions here. Keep family and school cohorts and minors out of any human-trace collection.

## Testing

- Unit, deterministic, no sockets:
  - Navigation: from each spawn to each fixed target, the flow-field walk reaches interact range, never enters an obstacle, and finishes within a bound. Fuzz random start points.
  - Mask mapping: 8 headings map to the right 4-bit masks.
  - Decisions: given a fixed `BotObservation` fixture, the goal selector picks the expected goal. Smuggler never loads the third crate, never stamps an altered crate, never takes a hidden-info field.
  - Belief: a scripted observation sequence raises the right seat above chance.
  - Fairness: the observation type contains no server-only field, and a property test compares bot views with client views over a simulated round.
- Integration (extends `market-room.test.ts`): one `@colyseus/sdk` human client joins, enables fill, sees three labelled bot seats auto-ready, starts, and the round completes. Use a test seed to fix the Smuggler role once as Crew and once as Smuggler. Assert bots pick up and load crates, an audit resolves when the human votes, and a rematch keeps bots.
- Soak: 1,000 or more simulated rounds per CI night with random seat counts and difficulties: no exception, no stuck bot over 5 seconds, no crate lost, bounded memory. A live soak with several rooms on one process measures tick p95, as the load tests in [engineering.md](engineering.md) already plan.
- Regression: golden replays of a few seeds for decisions, updated only on intentional behaviour change. Implemented for D1: `bots.test.ts` replays a scripted crate cycle and audit vote for both roles at every difficulty and compares an FNV-1a digest of each decision with the digests recorded from the pre-refactor controller. The harness (`experiments/bot-matrix.mts parity`) records the same kind of digest per simulated round (`trace`), so any build can be compared against any other on fixed seeds.

## Phased roadmap

Each phase is one pull request, or two where noted.

| Phase | Scope | Acceptance criteria |
| --- | --- | --- |
| 0. Refactor | Implemented per-seat view projection, player-based action handlers, overridable time and role selection, and shared collision queries. | The existing human-room integration test passes. |
| 1. Heuristic bots fill seats | Implemented bot goals, navigation on both layouts, labelled seats, host toggle, automatic ready and rematches. | One human finishes a Canal market shift with three bots. Tests cover seat priority, bot movement and actions, human-only individual telemetry and room disposal. Measure rejection rates in a simulator before tuning. |
| 2. Belief model and difficulty | Bayesian suspect model, Smuggler blending and timing, personas, Easy, Normal and Hard sets. | Crew suspect accuracy beats chance in fixed-seed tests. Smuggler never makes illegal calls. Difficulty changes only the listed parameters. |
| 3. Simulator and tuning | Pure engine, bot-vs-bot runner, metrics, random search or CMA-ES, versioned parameter files. | Reproducible results from a seed. Normal difficulty role win rates within 40 to 60% at 4, 6 and 8 seats. Role tell score reported and within target. |
| 4. LLM advisor behind a flag | `BOT_LLM` flag, tool schemas, timeout, caps, fallback, shadow mode, cost log. | Off by default. Shadow runs give agreement, p95 latency and cost per round. Fallback rate and spend are within caps. Go or no-go against the heuristic bot is written down. |
| 5. RL experiment | Environment wrapper, macro actions, self-play spike. | Time-boxed. Reported against the heuristic with the same metrics. Merge only if it beats the heuristic without raising the tell score. |

## Risks and open questions

- Rules coupling. The audit may be a net cost for Crew today (see Audit policy). If rules change under the [gameplay design](gameplay-design.md) experiments, bot goals and belief features change too. Keep rule knowledge behind the engine, not in the weights.
- Bots as a crutch or a spoiler. Bot-filled rooms may teach habits that do not transfer to human rooms. Segment metrics and ask playtesters.
- Detectable bots. Humans may learn to spot bot movement. Personas and the tell score reduce this, and labelling already removes surprise.
- Positions are public. Credible concealment is limited until a visibility rule exists. The Smuggler bot works within the current open map.
- Capacity. Bot logic runs on the same process as rooms. Cost per bot tick is unmeasured; confirm it against `MAX_ROOMS` using the soak test.
- Colyseus seat accounting for bots needs checking on the pinned version.
- Telemetry schema is closed, so bot fields need a reviewed schema change.
- LLM operations. Keys, spend caps, provider outages, data handling review and model deprecation. Mitigated by the off-by-default flag and deterministic fallback.
- Open questions:
  - Should the host see which seats are bots before assigning roles, and should results say if the Smuggler was a bot?
  - Should a solo player's round count in analytics as a normal round?
  - Does audit calling ever help Crew in simulation, and should the rules change?
  - Is an opt-in trace dataset for imitation learning worth the consent and retention work?

## Sources

- [S1] Iovino, Scukins, Styrud, Ögren, Smith. A Survey of Behavior Trees in Robotics and AI. https://arxiv.org/abs/2005.05842 (FSM comparison taken from search excerpts, not the full text).
- [S2] Orkin. Three States and a Plan: The A.I. of F.E.A.R. (GDC 2006). https://gdcvault.com/play/1013394/Three-States-and-a-Plan
- [S3] Mark, Dill. Improving AI Decision Modeling Through Utility Theory (GDC 2010). https://gdcvault.com/play/1012841/Improving-AI-Decision-Modeling-Through
- [S4] Verweij. Hierarchically Layered Multiplayer Bot System (Killzone 2, Guerrilla Games). https://www.guerrilla-games.com/media/News/Files/VUA07_Verweij_Hierarchically-Layered-MP-Bot_System.pdf
- [S5] Wang et al. Avalon's Game of Thoughts: Battle Against Deception through Recursive Contemplation (ReCon). https://arxiv.org/abs/2310.01320
- [S6] Chi, Mao, Tang. AmongAgents: Evaluating Large Language Models in the Interactive Text-Based Social Deduction Game. https://arxiv.org/abs/2407.16521
- [S7] Golechha, Garriga-Alonso. Among Us: A Sandbox for Measuring and Detecting Agentic Deception. https://arxiv.org/abs/2504.04072
- [S8] Bakhtin et al. Human-level play in the game of Diplomacy by combining language models with strategic reasoning (CICERO), Science 2022. https://pubmed.ncbi.nlm.nih.gov/36413172/ . Criticism of message consistency: USC ICT, AI learns the art of Diplomacy. https://ict.usc.edu/news/ai-learns-the-art-of-diplomacy/
- [S9] Serrino et al. Finding Friend and Foe in Multi-Agent Games (DeepRole). https://arxiv.org/abs/1906.02330
- [S10] Light et al. AvalonBench: Evaluating LLMs Playing the Game of Avalon. https://arxiv.org/abs/2310.05036
- [S11] Xu et al. Language Agents with Reinforcement Learning for Strategic Play in the Werewolf Game. https://arxiv.org/abs/2310.18940 . Also Xu et al. Exploring Large Language Models for Communication Games: An Empirical Study on Werewolf. https://arxiv.org/abs/2309.04658
- [S12] Kopparapu et al. Hidden Agenda: a Social Deduction Game with Diverse Learned Equilibria. https://arxiv.org/abs/2201.01816
- [S13] Anthropic. Pricing. https://platform.claude.com/docs/en/about-claude/pricing
- [S14] Anthropic. Reducing latency. https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency
- [S15] Anthropic. Tool use with Claude (tool_choice, strict tool use). https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview
- [S16] OpenAI. Function calling. https://developers.openai.com/api/docs/guides/function-calling
- [S17] Terry et al. PettingZoo: Gym for Multi-Agent Reinforcement Learning. https://arxiv.org/abs/2009.14471
- [S18] Farama Foundation. Gymnasium Env API. https://gymnasium.farama.org/api/env/
- [S19] Ross, Gordon, Bagnell. A Reduction of Imitation Learning and Structured Prediction to No-Regret Online Learning (DAgger). https://arxiv.org/abs/1011.0686
- [S20] Pearce, Zhu. Counter-Strike Deathmatch with Large-Scale Behavioural Cloning. https://arxiv.org/abs/2104.04258
- [S21] Hansen. The CMA Evolution Strategy: A Tutorial. https://arxiv.org/abs/1604.00772
- [S22] Red Blob Games. Introduction to the A* algorithm. https://www.redblobgames.com/pathfinding/a-star/introduction.html

## Stage-two implementation gates

[Advanced gameplay plan](advanced-gameplay-plan.md#dependency-aware-implementation-queue) supersedes the ordering of earlier proposed phases. First fix arrival-based reaction and synchronized start; expand the existing 60-round harness before tuning, not after. Keep navigation speed and observation parity. Extract utility goal selection and per-goal FSM with current behavior parity before adding belief or new goals. Goal identity includes action and target, state transitions are deterministic, near-ties use seeded weighted choice with a commitment/hysteresis period, and invalid goals are re-evaluated without per-tick random thrashing.

Use bounded per-seat memory: suspicion score and confidence in [0,1], last authorized sighting, recent claims with author/time and bounded TTL (initial experiment 45s). Never treat claims as verified, or a score as calibrated probability. Example tuning only: witnessed player near later mismatch +0.20 suspicion; claim contradicted by authorized log +0.30; verified legitimate delivery −0.05; decay confidence with age. Clamp and deduplicate evidence, clear at rematch, distinguish absence of evidence from evidence of absence. Observation must match the human view including any future LOS rules. No hidden roles, exact hidden positions or private logs.

Proposed selector factors (normalized; hard eligibility first):
- Deliver: urgency × reachable distance factor × team need × cooperation.
- Investigate: observed opportunity × evidence need × remaining-time safety.
- Sabotage: opportunity × concealment × expected delay × budget availability × cover plausibility.
- Audit: candidate weighted sum 0.35 evidence strength + 0.20 suspicion gap + 0.20 cargo risk + 0.15 time safety + 0.10 social support. Compare thresholds and actual information value; both roles may initiate or decline where eligible. Smuggler may favor a misleading audit if it is advantageous from authorized observations.

Start with current cargo parity, then add audit initiation using normal server validation (currently bot intent supports voting but not calling). For Harbor Office use spatial goal and progress cancellation. No API exposing hidden truth. Later add claim consistency and goal variety; avoid deterministic role-specific movement or timing tells. Difficulty changes bounded memory horizon, reaction/hesitation, evidence integration, planning horizon and mistake rate; movement speed and information access stay equal. Keep reaction-only variant as comparison. No intentional bot mistakes that break validation or force a loss.

Module split: done for D1 as `server/bots/{types,pacer,station,memory,goals}.ts`; observation building stays in the controller's `sense()` until belief needs its own file. Keep existing bot-controller.ts facade, bot-navigation.ts flow fields and current authoritative handlers. Score on meaningful changes or bounded cadence, not an external request per 50ms tick. Record sampled goal transitions in offline simulator only, not secret production telemetry. Gate on deterministic replay (seed + config + controlled inputs/clock), trace parity for refactor, both role win paths reachable, no stalls or secret leakage, budgeted tick cost, active-human comfort. Defer LLM and RL to optional offline research/advisor evaluation, not production runtime.

## Stage-three meeting claims

[C0 meeting and E1 visibility](meeting-camera-research.md) revise the order: D1 parity can proceed independently, D2 may add own-action/public-fact claims and normal audit/meeting decisions after C0b. Eyewitness claims require a shared authorized local observation policy, not current server-global positions. Until then no bot claims of seeing actors based on global coordinates. Record bounded authorized observations (own action, saw player/cargo, shared fact, time window, confidence); role-neutral timing and claim volume; Smuggler may make plausible unverified false claims based on allowed knowledge only. Both roles use the same validation, meeting budget, rate limits and vote phases; freeze gameplay deliberation on paused clock, meeting-specific response timers use monotonic wall time. E1C can precede D2, avoiding a dependency cycle. No LLM/voice required; test deterministic template decisions and human-assisted comfort separately.
