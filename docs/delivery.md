# Delivery plan

| Stage | Scope | Acceptance |
| --- | --- | --- |
| Research and storyboard | English scene flow, round rules, wire experiment, optional voice plan | The clickable prototype covers invitation through rematch and both scripted outcomes |
| Playable build | One 3D map, private invites, ready lobby, roles, cargo work, sabotage, audit, results, reconnect and rematch | Four clients complete a real round and see the correct private and public state |
| Private playtest | Short sessions with coworkers across ASEAN markets and separate tests with families or school groups | Players join and understand the first action without coaching, and can explain why the winning team won |
| Hosted alpha | TLS, load tests, real phone coverage, resource caps, deployment and rollback | The selected room cap is backed by measured latency and resource usage while other services are running |
| Bots | Seat filling, Crew/Smuggler heuristics and reaction-time difficulty implemented. Simulator tuning is planned. | The solo integration test completes a shift with three labelled bots using per-seat observations. |
| Map graybox | Canal market with two crossings and a lobby choice to compare it with Compact market | Automated paths and end-to-end shifts pass on both layouts. Check route choice, pace, and rematches with human groups. |
| Asset packs and optional voice | Versioned authored maps and, separately, opt-in audio trials | Warm starts reuse unchanged files. An audio failure leaves the game playable. |

## Priority from the solo bot evaluation and the December review

The [60-round evaluation](solo-bot-evaluation.md) found Crew wins in 7–21 seconds with an idle human, before most human decisions can occur. The [9 December review](review-2026-12-09.md) closed a crate stall that let a human Smuggler win every round, added a round story to results, fixed phone and lobby layout problems, and shipped a first arrival-based bot delay (rounds now 11–33 seconds). Next, follow the [advanced gameplay plan](advanced-gameplay-plan.md#dependency-aware-implementation-queue): synchronized start and arrival pacing as isolated changes, a reproducible baseline and active humans, then workload count and optional job dependency separately. Do not add idle delays solely to extend a round.

## Next playtest work

- Compare audit rules and the two-swap budget for groups of four and eight. Check whether both roles can make meaningful choices throughout the round.
- Test touch controls, legibility and result clarity on a real Android phone and an iPhone, including full screen and landscape on Android, the iPhone rotate hint, and a tablet with a keyboard. Capture cold and warm join times.
- Verify the browser switch from Wi-Fi to mobile data, return from a background tab, expired invitations, and room reset after a server restart.
- Add localization, more maps and progression after the core loop earns rematches. Decide on WASM and a more complex transport from measured bottlenecks.

See the [product playtest plan](product.md#playtest) and [voice plan](voice.md).

## Research-informed next stages

The [advanced gameplay plan](advanced-gameplay-plan.md#dependency-aware-implementation-queue) supersedes the first [design blueprint](design-blueprint.md#roadmap-and-gates) ordering: synchronized start, arrival pacing, measurement and baseline; scaled workload then optional job dependency; C0 meeting/communication (parallel with B2), C1 claims and C2 partial audit; utility bot parity then belief/audit; separate geometry/camera/visibility and sabotage experiments; authored art after the gates. Use the [playtest protocol](playtesting.md) to validate one variable at a time. Complete graybox and core-loop gates before commissioning final map art. Proposed targets are not measured results. Existing hosted-alpha and optional-voice verification remains in scope.

## Stage-three next work

[Meeting, map and camera spec](meeting-camera-research.md) adds C0a/b/c Harbor Meeting experiments at P0 alongside B2. A3 human baseline is still required before promoting any rules. C1 extends claims; C2 compares world audit and consequences. D2 eyewitness claims need authorized observation, not global positions. E1A geometry, E1B camera and E1C server visibility are separate comparisons before E1D combines them. Keep Compact and Canal, current audit and cargo profiles as controls. No default change or expensive map art until reviewed human/device evidence.

Owner refinement (2026-12-09): C0 initial experiment 45s protected discussion + 15s vote + 2s result, 30s and conditional 60s discussion comparisons, no 15s initial profile. E1B natural elevated full-viewport follow, optional perspective variant; F0 modest directional 3D character polish on existing rig can proceed independently before expensive art. Keep no hard square vision mask, no new assets requirement, and E1C server-authorized visibility separate.
