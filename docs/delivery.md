# Delivery plan

| Stage | Scope | Acceptance |
| --- | --- | --- |
| Research and storyboard | English scene flow, round rules, wire experiment, optional voice plan | The clickable prototype covers invitation through rematch and both scripted outcomes |
| Playable build | One 3D map, private invites, ready lobby, roles, cargo work, sabotage, audit, results, reconnect and rematch | Four clients complete a real round and see the correct private and public state |
| Private playtest | Short sessions with coworkers across ASEAN markets and separate tests with families or school groups | Players join and understand the first action without coaching, and can explain why the winning team won |
| Hosted alpha | TLS, load tests, real phone coverage, resource caps, deployment and rollback | The selected room cap is backed by measured latency and resource usage while other services are running |
| Bots | Server-side bots fill empty seats up to the 4-seat minimum, with host toggle and difficulty ([plan](bots.md)) | One human starts alone and completes a round; bots use only their seat's view and are labelled |
| Asset packs and optional voice | Versioned authored maps and, separately, opt-in audio trials | Warm starts reuse unchanged files. An audio failure leaves the game playable. |

## Next playtest work

- Compare audit rules and the two-swap budget for groups of four and eight. Check whether both roles can make meaningful choices throughout the round.
- Test touch controls, legibility and result clarity on a real Android phone and an iPhone, including full screen and landscape on Android, the iPhone rotate hint, and a tablet with a keyboard. Capture cold and warm join times.
- Verify the browser switch from Wi-Fi to mobile data, return from a background tab, expired invitations, and room reset after a server restart.
- Add localization, more maps and progression after the core loop earns rematches. Decide on WASM and a more complex transport from measured bottlenecks.

See the [product playtest plan](product.md#playtest) and [voice plan](voice.md).

## Research-informed next stages

The [design blueprint](design-blueprint.md#roadmap-and-gates) defines staged PRs: documentation; HUD, touch, feedback and telemetry; feature-flagged graybox gameplay experiments; authored asset pipeline; polish. Use the [playtest protocol](playtesting.md) to validate one variable at a time. Complete graybox and core-loop gates before commissioning final map art. Proposed targets are not measured results. Existing hosted-alpha and optional-voice verification remains in scope.
