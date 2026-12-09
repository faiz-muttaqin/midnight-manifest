# E1A-0: route and carry-slack audit of the current layouts

Status: measurement only. No runtime, rule, protocol or layout change. The audit is `experiments/route-audit.mts`; the bot-round figures use a small observation hook and one new suite in `experiments/bot-matrix.mts`. It is the prerequisite that [R-LEVEL section 3](research/maritime/reports/R-LEVEL-spatial-flow.md) names before any geometry experiment. Distances are game units (u), not metres. All timings are an ideal walker on the real collider, so a human is slower.

## Read this first: every replacement order is a West order

While preparing the bot rounds I found that the Port shift order stream is not split between the piers. `advancePort` draws each replacement order with `chooseDestinations(1)[0]`. That helper builds one pier per crate by alternating West and East and then shuffles, but a batch of one is never shuffled, so it returns West every time. Checked on the real class: 1,000 single draws gave 1,000 West. Only the first order in each slot (4 to 8 orders, split as evenly as the count allows) is mixed. Once a slot's crate is loaded and recycled, every later order in that slot is ordered to West Pier. This is in the shipped playtest default (`flow=port`, `orders=manifest`).

Consequences, none of which this PR changes:

- **East is rare in a Port shift today.** In 576 bot rounds East carries were 2 to 3% of all carries (table below). So the East/West asymmetry measured here matters little in the live default, and it is the reason the expiry comparison needs a counterfactual.
- **The quota table was calibrated on this all-West stream.** With replacement orders drawn West or East from the round seed (the intent of the helper's own comment, "as even a split as the count allows"), the same bot Crew serves fewer orders: median served is 3 to 13 below the current quota at every seat count and layout, and the Crew wins 1.4% of those 576 bot rounds against 26.6% as shipped (served per cell in the quota table of the expiry section). The live quota is therefore easier than the one that was measured against an even split.
- A fix is a one-line change in `market-room.ts` plus a recalibration, so it belongs to its own PR and a decision on the quota. I have not made it.

## Answers

1. **Is the destination asymmetry real after detours? Yes, and the detours barely change it.** On the Canal an East carry walks 9.0 s (p50) against 4.9 s for a West carry, a ratio of 1.84 (the straight-line scale-to-pier ratio is 3.19, diluted by the slot-to-scale leg, which both orders share). East is the longer carry from all 8 slots, by a median 4.2 s. On Compact it is 5.2 s against 3.1 s (ratio 1.66, East longer from 8 of 8 slots, by 2.0 s). The detours add 3 to 13% over the straight line to the edge of range. The shape of the asymmetry is the geometry, not a detour artefact.
2. **A straight-in carry never runs short.** No slot and destination pair leaves under 8 s, under any accounting (table below). The tightest pair is Canal slot 6 to East Pier: 13.6 s left with the scale pause and a full check, 10.3 s with no pause at all and the 3 s check counted. So expiries are not caused by the walk itself. They come from what a seat does on top of it (waiting, detours to other jobs, dropping and re-taking, bots stopping at 1.1 instead of 1.55).
3. **In bot rounds East carries expire about twice as often as West carries, on both layouts.** With a 50/50 order stream: Canal 1.9% against 0.9% of carries, Compact 1.1% against 0.5% (ratio 2.19 and 2.02). The absolute rates are small (about 2 expiries in 100 East carries on the Canal). The ratio is the same on Compact, where the walking gap is smaller, so the walk alone does not explain it. This is bot behaviour and not a human result.
4. **E1A-CS removes the asymmetry without lengthening the pickup leg.** With the Weighhouse at (0, 3.6) the East and West carry walks are both 6.0 s at p50 (East over West: 1.00 at p50, 1.07 at max; East is longer from 4 of 8 slots, by a median 0.7 s). West carries get 1.1 s longer (4.9 to 6.0 s) and East carries 3.0 s shorter (9.0 to 6.0 s); the mean of the two falls from 6.95 s to 6.0 s. The slot-to-scale leg gets shorter (p50 3.4 to 3.0 s, max 5.0 to 3.6 s), spawn-to-slot and pier-to-slot are untouched (the scale is not a collider and is not on those routes). The Warehouse-to-scale detour rises from 1.13 to 1.30 because the straight line now crosses the water. This is static geometry only: encounter density, the scale sitting 2.4 u from two spawn points, and the human feel of a central station are not measured here.
5. **E1A-BP changes no route.** Every route and carry figure for Canal BP only equals the current Canal, and E1A-CS+BP equals E1A-CS, for the ideal walker and for the bot walker. Widening the east bypass from 2.12 u to 2.72 u of centre clearance is not a bottleneck for a point-sized walker, so it cannot be justified by route time. It does remove the narrowest slit in the Canal (0.32 u between the east stall and the north-east stall, see reachability), which is a precision question for a human check and not a measured benefit.
6. **Reachability is clean.** Every cargo slot, spawn, station, stamp table and pier approach is reachable from every spawn in all five layouts. Each has one walkable component and no walkable area outside it. A dead end here means a walkable pocket cut off from the spawns, and there is none. Passages are narrower than they look on the Canal: see the first table.

## Method

- **Collider.** `walkable` and `step` from `src/shared/world.ts`, unchanged. The interaction range is 1.55 and a walk stops at the first 50 ms tick whose position is within range of the target.
- **Replayed `step` walk, not a grid length.** A reverse distance field (8-direction Dijkstra, no corner cutting, seeded with every cell within range of the target) steers; each tick the walker takes the one of the eight input masks whose next `step` position has the lowest field value. Lengths and ticks come from `step` itself. The bot walker is the real `headingTo` from `src/server/bot-navigation.ts` (4-neighbour flow field at 0.25, stop range 1.1). Both are ideal: no input latency, no other bodies, no queue.
- **Grid resolution.** Checked once, on both current layouts, at 0.25, 0.10 and 0.05 u (last table). Replayed carry length moves by at most 0.2 u (0.05 s) between resolutions at p50 and 0.6 u at the max, the clock used by at most 0.15 s, and grid length and replayed length agree within 3%. Figures in this document use 0.10.
- **Carry clock.** Copied from `MarketRoom`: 24 s from pickup. With the Port shift pause it stands still while the seat is within 2.55 (interaction range plus 1) of the scale holding a crate that still needs a check, and during the check job. A quick check leaves the crate needing a full check, so after a quick check the clock also stands still on the way out until the seat is beyond 2.55. Without the pause (the pre-1g.1 rule, and the counterfactual column) the check time and the time beside the scale count.
- **Start of the carry.** The slot centre (a conservative start: a player can stand on the crate). The pickup-at-range-edge column starts from the best cell within 1.55 of the slot and saves 0.4 to 0.5 s.
- **Static variants.** Temporary in-script copies of the Canal layout: E1A-CS moves the Weighhouse to (0, 3.6); E1A-BP narrows the east stall at (6.6, -1.85) to width 2.0 (R-LEVEL defines BP on top of CS, so "CS+BP" is that arm, and "BP only" is the same stall change on the current Canal). No `LayoutId` was added and `world.ts` is untouched.
- **Cargo slots.** All 8 slots of each layout are used, equally weighted. In a Port shift at 4 seats only the first 5 are in play.
- **Not measured:** human walking, other bodies, queue time (paused), the order stream's real mix (see the first section), encounter and witness density.

### Reachability and tight passages

| Layout | Unreachable key points | Walkable components | Walkable area outside the spawn component | Narrowest passages (centre clearance, u) |
| --- | --- | --- | --- | --- |
| Compact | none | 1 | 0 cells | 1.07 (block 1 (5.5, -2.85) to block 3 (4.2, 0.2)); 1.73 (block 1 (5.5, -2.85) to north edge); 2.01 (block 0 (-6.05, -2.7) to west edge); 2.06 (block 0 (-6.05, -2.7) to north edge) |
| Canal | none | 1 | 0 cells | 0.32 (stall 2 (6.6, -1.85) to stall 5 (9.7, -5.4)); 0.82 (canal 0 (0, -0.9) to stall 4 (3.15, 3.8)); 1.61 (stall 5 (9.7, -5.4) to north edge); 2.12 (canal 0 (0, -0.9) to stall 2 (6.6, -1.85)) |
| Canal E1A-CS | none | 1 | 0 cells | 0.32 (stall 2 (6.6, -1.85) to stall 5 (9.7, -5.4)); 0.82 (canal 0 (0, -0.9) to stall 4 (3.15, 3.8)); 1.61 (stall 5 (9.7, -5.4) to north edge); 2.12 (canal 0 (0, -0.9) to stall 2 (6.6, -1.85)) |
| Canal E1A-CS+BP | none | 1 | 0 cells | 0.82 (canal 0 (0, -0.9) to stall 4 (3.15, 3.8)); 1.61 (stall 5 (9.7, -5.4) to north edge); 2.62 (canal 0 (0, -0.9) to stall 1 (-6.8, -2.4)); 2.72 (canal 0 (0, -0.9) to stall 2 (6.6, -1.85)) |
| Canal BP only | none | 1 | 0 cells | 0.82 (canal 0 (0, -0.9) to stall 4 (3.15, 3.8)); 1.61 (stall 5 (9.7, -5.4) to north edge); 2.62 (canal 0 (0, -0.9) to stall 1 (-6.8, -2.4)); 2.72 (canal 0 (0, -0.9) to stall 2 (6.6, -1.85)) |

### Warehouse, scale and pier legs (replayed `step` walk, range 1.55)

Detour is the walked length against the straight line from the start to the edge of the interaction range (centre distance minus 1.55).

| Layout | Warehouse to scale u (s) | Detour | Scale to West pier u (s) | Detour | Scale to East pier u (s) | Detour | East / West time | Straight East / West (centres) | Slot to scale s: p50 / p90 / max |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Compact | 6.3 (1.70) | 1.09 | 5.0 (1.35) | 1.12 | 12.4 (3.35) | 1.08 | 2.48 | 2.68 | 1.8 / 2.9 / 2.9 |
| Canal | 12.9 (3.50) | 1.13 | 7.0 (1.90) | 1.03 | 22.4 (6.05) | 1.08 | 3.18 | 3.19 | 3.4 / 5.0 / 5.0 |
| Canal E1A-CS | 12.6 (3.40) | 1.30 | 8.7 (2.35) | 1.09 | 11.5 (3.10) | 1.09 | 1.32 | 1.00 | 3.0 / 3.6 / 3.6 |
| Canal E1A-CS+BP | 12.6 (3.40) | 1.30 | 8.7 (2.35) | 1.09 | 11.5 (3.10) | 1.09 | 1.32 | 1.00 | 3.0 / 3.6 / 3.6 |
| Canal BP only | 12.9 (3.50) | 1.13 | 7.0 (1.90) | 1.03 | 22.4 (6.05) | 1.08 | 3.18 | 3.19 | 3.4 / 5.0 / 5.0 |

### Spawn to cargo slot (every spawn to every slot, seconds)

| Layout | p50 | p90 | max | mean detour vs straight |
| --- | --- | --- | --- | --- |
| Compact | 2.05 | 2.45 | 2.85 | 0.88 |
| Canal | 3.55 | 4.20 | 4.95 | 0.98 |
| Canal E1A-CS | 3.55 | 4.20 | 4.95 | 0.98 |
| Canal E1A-CS+BP | 3.55 | 4.20 | 4.95 | 0.98 |
| Canal BP only | 3.55 | 4.20 | 4.95 | 0.98 |

### Carry leg by ordered destination (slot centre to scale to pier, all slots of the layout)

Walk is the walking time of the two legs. Left is the carry clock left out of 24 s: with the pause at the scale (Port shift, full check, then quick check) and without any pause (the check time and the time beside the scale count). Flagged pairs leave under 8 s.

| Layout | Order | Walk p50 / p90 / max (s) | Length p50 / max (u) | Left, paused, full: p50 / min | Left, paused, quick: min | Left, unpaused, full: min | Pairs under 8 s (paused / unpaused) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Compact | West | 3.1 / 4.2 / 4.2 | 11.5 / 15.5 | 21.4 / 20.1 | 21.1 | 16.8 | 0 / 0 of 8 |
| Compact | East | 5.2 / 6.3 / 6.3 | 19.1 / 23.1 | 19.4 / 18.1 | 18.6 | 14.8 | 0 / 0 of 8 |
| Canal | West | 4.9 / 6.6 / 6.6 | 18.1 / 24.4 | 19.6 / 17.6 | 18.3 | 14.4 | 0 / 0 of 8 |
| Canal | East | 9.0 / 10.7 / 10.7 | 33.3 / 39.6 | 15.3 / 13.6 | 13.8 | 10.3 | 0 / 0 of 8 |
| Canal E1A-CS | West | 6.0 / 6.3 / 6.3 | 22.2 / 23.1 | 18.3 / 18.0 | 18.8 | 14.8 | 0 / 0 of 8 |
| Canal E1A-CS | East | 6.0 / 6.7 / 6.7 | 22.2 / 24.8 | 18.7 / 17.6 | 18.8 | 14.3 | 0 / 0 of 8 |
| Canal E1A-CS+BP | West | 6.0 / 6.3 / 6.3 | 22.2 / 23.1 | 18.3 / 18.0 | 18.8 | 14.8 | 0 / 0 of 8 |
| Canal E1A-CS+BP | East | 6.0 / 6.7 / 6.7 | 22.2 / 24.8 | 18.7 / 17.6 | 18.8 | 14.3 | 0 / 0 of 8 |
| Canal BP only | West | 4.9 / 6.6 / 6.6 | 18.1 / 24.4 | 19.6 / 17.6 | 18.3 | 14.4 | 0 / 0 of 8 |
| Canal BP only | East | 9.0 / 10.7 / 10.7 | 33.3 / 39.6 | 15.3 / 13.6 | 13.8 | 10.3 | 0 / 0 of 8 |

### East against West after detours (carry walking time, slot centre)

| Layout | East p50 / West p50 | East max / West max | East minus West, median per slot (s) | Slots where East is the longer carry |
| --- | --- | --- | --- | --- |
| Compact | 1.66 | 1.49 | 2.0 | 8 of 8 |
| Canal | 1.84 | 1.62 | 4.2 | 8 of 8 |
| Canal E1A-CS | 1.00 | 1.07 | 0.7 | 4 of 8 |
| Canal E1A-CS+BP | 1.00 | 1.07 | 0.7 | 4 of 8 |
| Canal BP only | 1.84 | 1.62 | 4.2 | 8 of 8 |

### Full cycle and walkers (seconds of walking; cycle = pier back to the slot, then the carry from where the return stopped)

| Layout | Order | Cycle p50 / p90 / max (human ideal) | Carry walk p50 (human, slot centre) | Carry walk p50 (human, pickup at range edge) | Carry walk p50 (bot walker, stop 1.1) | Bot walk max |
| --- | --- | --- | --- | --- | --- | --- |
| Compact | West | 5.8 / 7.5 / 7.5 | 3.1 | 2.7 | 3.3 | 4.3 |
| Compact | East | 7.8 / 8.3 / 8.3 | 5.2 | 4.7 | 5.6 | 6.6 |
| Canal | West | 8.7 / 12.2 / 12.2 | 4.9 | 4.5 | 5.3 | 7.1 |
| Canal | East | 13.9 / 14.3 / 14.3 | 9.0 | 8.6 | 9.8 | 11.6 |
| Canal E1A-CS | West | 9.3 / 11.9 / 11.9 | 6.0 | 5.6 | 6.2 | 6.5 |
| Canal E1A-CS | East | 11.1 / 12.8 / 12.8 | 6.0 | 5.7 | 6.3 | 7.0 |
| Canal E1A-CS+BP | West | 9.3 / 11.9 / 11.9 | 6.0 | 5.6 | 6.2 | 6.5 |
| Canal E1A-CS+BP | East | 11.1 / 12.8 / 12.8 | 6.0 | 5.7 | 6.3 | 7.0 |
| Canal BP only | West | 8.7 / 12.2 / 12.2 | 4.9 | 4.5 | 5.3 | 7.1 |
| Canal BP only | East | 13.9 / 14.2 / 14.2 | 9.0 | 8.6 | 9.8 | 11.6 |

### Per slot (Compact and Canal, current layouts): carry walk in seconds, slot centre, human ideal

**Compact**

| Slot | Position | To scale (s) | West order: walk / left (paused, full) | East order: walk / left (paused, full) | East minus West (s) |
| --- | --- | --- | --- | --- | --- |
| slot 0 | (-2.9, -3.25) | 0.8 | 2.1 / 22.2 | 4.1 / 20.2 | 2.0 |
| slot 1 | (0, -3.25) | 1.6 | 2.9 / 21.4 | 5.0 / 19.4 | 2.1 |
| slot 2 | (2.9, -3.25) | 2.3 | 3.6 / 20.6 | 5.7 / 18.6 | 2.0 |
| slot 3 | (-1.45, -4.45) | 1.3 | 2.6 / 21.6 | 4.6 / 19.6 | 2.0 |
| slot 4 | (1.45, -4.45) | 2.0 | 3.4 / 20.9 | 5.4 / 18.9 | 2.0 |
| slot 5 | (-4.35, -4.45) | 0.8 | 2.3 / 22.1 | 4.3 / 20.1 | 2.0 |
| slot 6 | (4.35, -4.45) | 2.9 | 4.2 / 20.1 | 6.3 / 18.1 | 2.0 |
| slot 7 | (0, -5.1) | 1.8 | 3.1 / 21.2 | 5.2 / 19.1 | 2.1 |

**Canal**

| Slot | Position | To scale (s) | West order: walk / left (paused, full) | East order: walk / left (paused, full) | East minus West (s) |
| --- | --- | --- | --- | --- | --- |
| slot 0 | (-4.3, -6.4) | 2.3 | 4.1 / 20.2 | 8.3 / 16.1 | 4.2 |
| slot 1 | (0, -6.4) | 3.4 | 4.9 / 19.4 | 9.0 / 15.3 | 4.1 |
| slot 2 | (4.3, -6.4) | 4.5 | 6.0 / 18.2 | 10.1 / 14.2 | 4.0 |
| slot 3 | (-2.15, -7.3) | 2.9 | 4.8 / 19.6 | 8.9 / 15.3 | 4.2 |
| slot 4 | (2.15, -7.3) | 4.0 | 5.6 / 18.7 | 9.7 / 14.6 | 4.1 |
| slot 5 | (-6.45, -6.4) | 1.7 | 3.5 / 20.8 | 7.7 / 16.6 | 4.2 |
| slot 6 | (6.45, -6.4) | 5.0 | 6.6 / 17.6 | 10.7 / 13.6 | 4.1 |
| slot 7 | (-8.6, -6.4) | 1.4 | 3.3 / 21.0 | 7.5 / 16.8 | 4.2 |

### Grid resolution (replayed walk against grid length, all slots and both orders)

| Layout | Grid h (u) | Replayed carry length p50 / max (u) | Grid length p50 / max (u) | Carry clock used p50 / max (s, paused, full) |
| --- | --- | --- | --- | --- |
| Compact | 0.25 | 15.35 / 22.57 | 15.36 / 22.52 | 3.85 / 5.80 |
| Compact | 0.1 | 15.54 / 23.13 | 15.42 / 22.94 | 3.90 / 5.95 |
| Compact | 0.05 | 15.54 / 22.94 | 15.24 / 22.75 | 3.90 / 5.90 |
| Canal | 0.25 | 27.75 / 39.77 | 27.69 / 40.01 | 7.20 / 10.45 |
| Canal | 0.1 | 27.75 / 39.59 | 27.55 / 39.42 | 7.20 / 10.45 |
| Canal | 0.05 | 27.75 / 39.59 | 27.49 / 39.36 | 7.20 / 10.45 |


## Carry expiries by ordered destination, Port shift bot rounds

Suite `port-route` in `experiments/bot-matrix.mts`: the final Port shift preset (carry fix, two scales, checks, manifest orders, bot etiquette and share), both layouts, 4, 6 and 8 seats, Normal bots, idle and cooperative human-proxy policies, 8 paired seeds, 576 rounds per arm. The rounds record every pickup and carry-time expiry with the crate's ordered destination (observation only: the digest `b8c6de4f` is unchanged). The tables count Crew carriers; a carry is one pickup, so a crate taken again after an expiry or a drop counts again.

### As shipped (single replacement orders are always West)

Source: 576 Port shift rounds (suite port-route). Crew carriers only; the human-proxy seat is a Crew or the Smuggler seat as the suite sets it.

| Layout | Seats | Rounds | West: carries | West: expiries | West rate | East: carries | East: expiries | East rate | East / West rate |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Canal | 4 | 64 | 3241 | 29 | 0.9% | 106 | 0 | 0.0% | 0.00 |
| Canal | 6 | 96 | 8834 | 79 | 0.9% | 320 | 0 | 0.0% | 0.00 |
| Canal | 8 | 128 | 15629 | 116 | 0.7% | 455 | 0 | 0.0% | 0.00 |
| Compact | 4 | 64 | 4257 | 22 | 0.5% | 98 | 0 | 0.0% | 0.00 |
| Compact | 6 | 96 | 11238 | 53 | 0.5% | 300 | 0 | 0.0% | 0.00 |
| Compact | 8 | 128 | 19923 | 103 | 0.5% | 442 | 0 | 0.0% | 0.00 |
| Compact all | 4, 6, 8 | 288 | 35418 | 178 | 0.5% | 840 | 0 | 0.0% | 0.00 |
| Canal all | 4, 6, 8 | 288 | 27704 | 224 | 0.8% | 881 | 0 | 0.0% | 0.00 |

### Counterfactual: replacement orders drawn West or East from the round seed

Run with the audit's harness switch `E1A_BALANCED_ORDERS=1`, which G0 1g.3 replaced: the room now draws replacement orders West or East itself, so this stream is the default and `LEGACY_WEST_ORDERS=1` gives the as-shipped stream. Same seeds, same first batch of orders.

Source: 576 Port shift rounds (suite port-route). Crew carriers only; the human-proxy seat is a Crew or the Smuggler seat as the suite sets it.

| Layout | Seats | Rounds | West: carries | West: expiries | West rate | East: carries | East: expiries | East rate | East / West rate |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Canal | 4 | 64 | 1511 | 19 | 1.3% | 1520 | 38 | 2.5% | 1.99 |
| Canal | 6 | 96 | 4061 | 27 | 0.7% | 4184 | 75 | 1.8% | 2.70 |
| Canal | 8 | 128 | 7235 | 63 | 0.9% | 7369 | 131 | 1.8% | 2.04 |
| Compact | 4 | 64 | 2080 | 7 | 0.3% | 2033 | 22 | 1.1% | 3.22 |
| Compact | 6 | 96 | 5485 | 29 | 0.5% | 5486 | 60 | 1.1% | 2.07 |
| Compact | 8 | 128 | 9568 | 58 | 0.6% | 9633 | 108 | 1.1% | 1.85 |
| Compact all | 4, 6, 8 | 288 | 17133 | 94 | 0.5% | 17152 | 190 | 1.1% | 2.02 |
| Canal all | 4, 6, 8 | 288 | 12807 | 109 | 0.9% | 13073 | 244 | 1.9% | 2.19 |

By cargo slot, all seat counts (carries / expiries, West order then East order). Slot numbers follow `cargoSlots`.

**Compact**

| Slot | West carries | West expiries | East carries | East expiries |
| --- | --- | --- | --- | --- |
| 0 | 2374 | 10 | 2826 | 26 |
| 1 | 2388 | 12 | 2714 | 34 |
| 2 | 2492 | 20 | 2298 | 23 |
| 3 | 2032 | 11 | 2267 | 29 |
| 4 | 2239 | 10 | 2120 | 28 |
| 5 | 1836 | 3 | 2007 | 21 |
| 6 | 2038 | 21 | 1402 | 11 |
| 7 | 1734 | 7 | 1518 | 18 |

**Canal**

| Slot | West carries | West expiries | East carries | East expiries |
| --- | --- | --- | --- | --- |
| 0 | 1772 | 17 | 1872 | 41 |
| 1 | 1700 | 14 | 1821 | 29 |
| 2 | 1773 | 19 | 1670 | 25 |
| 3 | 1558 | 18 | 1647 | 36 |
| 4 | 1648 | 10 | 1676 | 34 |
| 5 | 1382 | 8 | 1598 | 32 |
| 6 | 1466 | 10 | 1243 | 16 |
| 7 | 1508 | 13 | 1546 | 31 |



### What the order mix does to the quota (bot Crew, median over the paired rounds)

| Layout | Seats | Quota | Served as shipped | Served with a 50/50 stream |
| --- | --- | --- | --- | --- |
| Compact | 4 | 91 | 91 | 88 |
| Compact | 6 | 140 | 142 | 136 |
| Compact | 8 | 174 | 177 | 166 |
| Canal | 4 | 68 | 71 | 63 |
| Canal | 6 | 111 | 110 | 98 |
| Canal | 8 | 137 | 139 | 124 |

Medians over 64 to 128 rounds per cell, including both human-proxy policies and both human roles. A Crew win needs served minus 4 per smuggled crate to reach the quota, so these are not win rates for human play.

## What to do with this

- **E1A-CS is the only arm with a route effect.** It is worth a playtest arm only after the order stream is fixed, because with an all-West stream the East side the change helps is almost never used.
- **Do not spend an experiment on E1A-BP for route reasons.** If it is wanted, test it for touch precision and the removal of the 0.32 u slit.
- **Fix the order draw first** (own PR, own quota recalibration, own decision). Until then, a Port shift playtest measures an all-West shift after the first few crates.
- The expiry ratio of about 2 between East and West is a bot result. The human telemetry from PR #61 (`seat_summary` expiries and seconds paused, by role) is the check that matters; it does not record the ordered destination, so a destination split of human expiries would need a new field.

## Reproduce

```sh
npx tsx experiments/route-audit.mts                          # the route tables above
npx tsx experiments/route-audit.mts --json                   # the same numbers as JSON
LEGACY_WEST_ORDERS=1 npx tsx experiments/bot-matrix.mts port-route > as-shipped.json   # the stream this audit found
npx tsx experiments/bot-matrix.mts port-route > balanced.json                              # after G0 1g.3 (E1A_BALANCED_ORDERS=1 before it)
npx tsx experiments/route-audit.mts --expiries=balanced.json # route tables, then the expiry tables
```
