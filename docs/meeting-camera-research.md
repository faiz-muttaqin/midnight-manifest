# Meeting, communication, map and camera — iteration 3

Decision record and implementation specification, 2026-12-09. Based on the completed third Deep Research report and review of [main at 405bfc9](https://github.com/faiz-muttaqin/midnight-manifest/commit/405bfc9884889e2ce7c3bf7683765f2f58b99ff5), through PR #18. **Proposals, not shipped rules.** See [product](product.md) for playable behavior and [advanced gameplay plan](advanced-gameplay-plan.md#dependency-aware-implementation-queue) for priority. A1/A2 and the simulation harness are implemented; B1 scaled cargo is a non-default experiment; active-human baseline remains outstanding. No new live visual inspection, human playtest, benchmark or simulation was run for this PR. External references are from the research report, not independently reopened here.

## Decisions and tradeoffs

Keep the original cooperative logistics mystery, private invites, 4–8 seats, one hidden Smuggler, no elimination and optional voice. Keep the stack. Make C0 a P0 **experiment**, not a mandatory new default. B2 remains parallel; do not change jobs, meetings and map together.

| Approach | Benefit | Risk / disposition |
| --- | --- | --- |
| Current audit | Short, simple, reproducible | No discussion; clock cost favors timeout role; control |
| Global evidence-gated Harbor Meeting | Protected time for conflicting claims, alibis and decisions | Interrupts work; bounded one per round; candidate |
| Unrestricted emergency meetings | Flexible player initiative | Spam and time manipulation; defer |
| Scheduled Werewolf-style meetings | Predictable discussion | Interrupts logistics even without evidence; defer |
| In-world Harbor Office | Continuous movement and local investigation | Less shared deliberation; C2 alternative, not replacement by assumption |
| Asynchronous quick claims | Low friction during play | Distraction, possible global information spill; C1 extension only after testing audience |

Among Us developer notes from 2018–2019 describe protected discussion, voting deadlines and emergency cooldowns. Town of Salem separates accusations and judgement; Project Winter demonstrates non-elimination access consequences within a game that also has lethal mechanics. Overcooked's shared-screen cooperation prioritizes readability, whereas private screens and incomplete spatial knowledge can support deduction here. These are precedents, not proof of fun or exact tuning. See [sources](research-sources.md#stage-three-meetings-map-and-camera).

Do not punish a suspect or lock their Stamp Table access in C0: currently only the Smuggler can stamp, so that restriction could reveal roles. Vote on investigation, not players. A later information consequence or non-elimination restriction requires legitimate uses for both roles and counterplay. Keep current pier log/closure until independently testing C2. Don't remove an opportunity for discussion merely because Harbor Office exists.

## C0 — Harbor Meeting

Server-owned feature flag/config fixed for each round; keep current audit as default until reviewed human evidence. Reuse the existing audit budget (one total audit OR meeting per round, not one of each). Trigger only in shift with shared evidence; atomically consume budget, reject duplicate/replayed calls, no unrestricted emergency button. Either role may call. No private clue/role revelation. Existing vote chooses East/West, ties/no votes leave both open, winning pier log and 20s closure. Existing audit freezes interaction and movement but departure clock runs; carry deadlines are extended. This is the control.

Candidate flow:

```text
lobby -> intro -> shift
                    |
        shared evidence + call
                    v
          discussion (protected)
                    v
              voting
                    v
            meeting_result
                    v
                  shift -> results
```

Owner feedback, 2026-12-09: 15s is too short for meaningful discussion. Start with **45s protected discussion, 15s vote, 2s result** as a candidate configuration, not a shipped default. Compare 30s and 60s discussion separately with fixed vote/result; 60s is conditional on evidence that 45s is insufficient. Do not use 15s as the initial discussion profile. No early exit from protected discussion. Ready is advisory during discussion, never a vote. Voting may finish early once every online eligible seat has submitted; disconnect/timeout must never deadlock. Use a fixed eligible round roster, freeze ballot identities by stable seat, preserve accepted votes across reconnect, don't double-vote; disconnected unvoted seats abstain at deadline. Reevaluate early completion on disconnect without removing accepted votes. Server resolves ties/no vote deterministically. First compare East/West; candidate Skip is an explicit abstain option: winning pier must strictly exceed other pier AND Skip count (plurality, not absolute majority; ties or Skip winning/tying leave both open). Introduce Skip as a separate ballot variant rather than changing control silently. Do not reveal individual ballots before resolution; show submitted count only. Apply closure on resume, not while reading result. Resume from the same positions; no elimination or forced teleport.

**Owner preference and tuning:** prioritize enough time to read evidence, compose an alibi and respond on a mobile keyboard. Candidate 45+15+2=62s wall-clock overhead; 30s and conditional 60s variants add 47s and 77s respectively. One meeting per round, visible independent clocks, paused gameplay candidate; retain current audit control. Keep the full protected discussion initially; if boredom emerges, test a minimum 30s then unanimous explicit Ready among connected eligible humans (never automatic bot-only shortening), with hard deadline and no deadlock, as a separate experiment. Treat timings as hypotheses; no claim of an optimal duration.

### Clock contract

Use independent wall/monotonic time for meeting deadlines, reconnect grace, rate limits and abuse/resource caps. For paused policy define effective gameplay time = monotonic elapsed minus accumulated/current meeting time. Freeze departure, carry expiry, pickup hold, existing closure, job progress, gameplay cooldowns, bot movement/deliberation during the meeting, resume once. Prefer one clock abstraction or explicit audited deadline adjustment, not both (avoid double-extending carry). Preserve remaining duration exactly across repeated tick, reconnect, and result transition. Movement masks and prediction cleared at entry/resume; use phase/epoch or equivalent input barrier to reject queued old shift actions; require fresh input after resume. Intro remains separate. Under continues policy preserve existing audit clock rules (including carry compensation) for the matched control; specify handling of every other timer explicitly and don't accidentally apply paused policy twice. Admission for continues must leave enough wall time for the maximum selected meeting stages or reject; define timeout precedence at boundaries server-side. Paused variant may admit with positive shift time if no result has committed. Cap wall duration independently (six minutes active shift plus intro and configured meeting cap, excluding lobby/reconnect lifetime). Client clock display derives from authorized phase and remaining times, never local pause decisions.

Suggested separate PRs: C0a phase/clock + control regression; C0b minimum quick claims, UI and validation; C0c optional private-room free text with moderation and keyboard checks. Each usable variant is tested behind flag; no default promotion just because code merges.

### Chat protocol and authority

Reuse reliable ordered Colyseus room messages over existing WebSocket (see [Rooms](https://docs.colyseus.io/room), [SDK](https://docs.colyseus.io/sdk), [RFC 6455](https://www.rfc-editor.org/rfc/rfc6455.html)). No separate chat service, database or LLM dependency. Check APIs against installed version. Current protocol VERSION is 6; bump incompatible versions and reject old clients with reload guidance. Server authenticates actor from seat, validates phase, meeting/round ID, payload shape, allowed references and permissions. Client cannot assign author, trusted timestamp, seq, verified flag or audience. Proposed schema (illustrative):

```ts
type ChatRequest = { meetingId: string; clientMsgId: string; text: string }
type ClaimRequest = {
  meetingId: string; clientMsgId: string;
  claim:
    | { kind: "saw"; subjectSlot: number; placeId: string }
    | { kind: "was_at"; placeId: string }
    | { kind: "cargo_mismatch"; crateId: number }
    | { kind: "need_witness"; placeId: string }
    | { kind: "suspect"; subjectSlot: number }
}
type MeetingEvent = {
  meetingId: string; msgId: string; seq: number;
  authorSlot: number; atShiftMs: number; atMeetingMs: number;
  content: { kind: "player_text"; text: string } |
    { kind: "player_claim"; claim: ClaimRequest["claim"] }
}
```

Use separate types and labels for immutable authorized system facts, private observations, and unverified claims/text. Don't expose true actor or hidden state through validation/lookup; a syntactically valid claim may be false. Templates use known room identities and static places, never privileged autocomplete. Server monotonically sequences accepted messages; ack/reject correlates clientMsgId. Deduplicate scoped by round/meeting/seat and bounded ID, including rejected/retried packets as appropriate; dedupe window independent of truncated visible history (cap total accepted messages per meeting/seat). Duplicate IDs do not add messages or bypass rate limits. Reconnect snapshot includes phase/deadline, own vote, authorized facts, bounded messages and high-water sequence; reconcile live events received concurrently, clear on round end/rematch and dispose. No cross-room delivery; never reuse a previous round's events. Keep vote/ready and world state separate from chat.

Free text is opt-in meeting discussion only in private invite rooms, never required. Quick claims always available in meeting; C1 may test constrained in-world audience later. Start with English UI labels as repository convention; template IDs support localization, Unicode text supports Indonesian/other languages. Proposed caps: 180 Unicode code points after NFC, 1 KiB encoded payload, bounded clientMsgId, reject control chars/invalid strings/empty text; handle bidi safely (dir=auto, prevent deceptive override controls without rejecting normal language). Render plain React text nodes, no HTML/Markdown/autolinks. Rate limit accepted messages across text/claim (1 per 1.25s, burst 3), also cap attempts/bytes for invalid traffic and reconnect abuse. Bounded visible history 50 messages; no raw chat telemetry, no persistent chat by default. Local mute by seat with accessible feedback; opt-in message-ID report flow with clearly defined recipient, purpose, access, retention and deletion before free-text rollout. An ID alone is not a moderation workflow; if no functioning handling exists, keep optional text restricted to controlled consented testing or disabled. No automatic raw transcript export. Public/stranger or minor cohorts require separately reviewed safety, moderation and jurisdiction-specific obligations. Keep voice separate and optional.

Illustrative egress: 8 senders × 45s / 2s ≈180 messages × 8 deliveries × 200–300 bytes ≈288–432 kB per meeting (~51–77 kb/s), excluding transport overhead, snapshots/retries; rate limiter/history differ from delivery count. Unicode worst case can be larger. Measure actual encoded bytes, room resource cap and lag; no measured need for another service.

### UX and bot participation

Full-screen or prominent meeting modal; world frozen, no movement joystick behind composer. Desktop/landscape: facts/roster left, scrollable discussion right, sticky timer and stage, bottom quick claims/composer; narrow portrait: compact/collapsible facts, readable chat, sticky timer/composer above virtual keyboard. Use dynamic viewport/safe-area/visualViewport where supported, test Android Chrome and iOS Safari with actual keyboard/fullscreen/orientation transitions, IME composition and focus. Avoid Enter sending while composing. Do not force scroll when reading history; accessible new-message cue. At vote show East/West/Skip when enabled, own selection, confirmed vote, remaining timer and submitted count. Clear claim vs fact distinction with labels/icons, not color alone. 44 CSS px targets, focus and announcements without reading every chat message aloud, reduced motion. Show clear resuming transition, preserve role privacy.

```text
HARBOR MEETING / DISCUSS     00:44
FACTS: Crate #4 seal mismatch (shared)
Ayu [CLAIM]: Saw Noor near East Stamp
Noor [CLAIM]: I was near East Pier
Bima [TEXT]: I passed Noor at the bridge
[ Saw... ] [ I was... ] [ Need witness ]
[ Message ...                        ][Send]
                 [Ready] (advisory only)
```

After timer: Choose audit target / East / West / Skip (variant); results display only authorized log and explain decision. Example: 4 seats discuss one mismatch and decide East or continue; 6 seats compare opposing alibis and independent jobs; 8 seats distinguish multiple witnesses with quick claims, avoid roster overload. Smuggler may truthfully help or plausibly mislead, never gets extra private chat or verified false facts.

D2 bots start with quick templates, same validation, seeded response timing and bounded observation memory, not arbitrary generated text. Current global snapshots/positions may not qualify as eyewitness observations. Before bot eyewitness claims ship, implement a shared authorized local observation policy for humans and bots (distance/occlusion/zone as an explicit experiment); until then restrict claims to own actions, public facts, questions and explicitly unverified suspicion. Do not derive an eyewitness claim from omniscient coordinates. Crew uses observed facts and uncertainty; Smuggler can choose plausible false claims based only on allowed knowledge. Role-neutral response timing/volume, no hidden logs or exact hidden actor positions, no mandatory LLM. Test bot-only and assisted separate from human cohorts; no simulated conversation is evidence of human enjoyment.

## E1 — map, camera, visibility

Separate geometry (routes/travel), camera (rendered viewport), visibility (authorized information), and knowledge UI (static landmarks vs live actors). Current code confirms Compact 18.8 x 11.2, Canal 28 x 16.5 (~2.19x bounding footprint), speed 3.7 units/s; Canal default. Current camera already hybrid: portrait width ~13 units, horizontal follow; short landscape with bottom inset zoom 1.25x and follow depth; wide screen fits dock. Smooth interpolation ~160ms in current code, fixed orthographic orientation. Offscreen station indicators already exist. Do not describe all current cameras as fixed. Current global movement snapshots give all online positions to clients, and bot inputs use these positions. Different screens may therefore give different information; renderer clipping is not authorization.

Report's approximate obstacle-expanded shortest-path estimates (not independently rerun, not measured gameplay, ignore interaction/reaction/other delays):

| Route | Compact | Canal |
| --- | ---: | ---: |
| Warehouse to Weighhouse | ~2.1s | ~3.9s |
| Weighhouse to West Pier | ~1.5s | ~2.0s |
| Weighhouse to East Pier | ~4.1s | ~6.5s |
| West to East Pier | ~3.7s | ~5.5s |

Compact may be crowded for 6–8, Canal may suffice without growing. Test before deciding. Larger footprints can add empty walking, not interesting choice. Keep landmark names/silhouettes and loops with short risky vs longer visible path; don't copy competitor layouts or assets.

| Graybox | Bounding size (candidate) | Seat hypothesis |
| --- | --- | --- |
| Compact (existing) | 18.8 x 11.2 | 4 / onboarding; control |
| Twin Loops (proposed) | ~24 x 14 | 4–6; two loops, social office hub, safe and concealed route |
| Canal (existing) | 28 x 16.5 | 6–8; default baseline |
| Three Quays (conditional) | ~28 x 18 | 8 only if Canal insufficient; three zones, two crossings and shortcut |

Twin Loops target common legs ~3–6s and cross-map ~6–9s, hypotheses at current movement speed. Three Quays should have fish market, office, tea stalls landmarks and independent paths to piers. Schematic only, not exact coordinates. Validate colliders, station reachability, spawn/cargo profiles, flow fields, route lengths, role opportunities and accessible navigation before final art. No automatic seat-based map switching.

### Camera candidate

Prefer fixed orientation orthographic bounded follow with dead zone, both X and Z as needed, no rotation; camera shifts only when avatar leaves dead zone, clamped to map, no camera-dependent movement speed/direction. Test 180–250ms smoothing, reduced-motion no/short easing, snap on teleport/reconnect/resize, local predicted pose where safe, prevent jitter. Starting visible projected horizontal widths: portrait 13–15u, short landscape 16–18u, desktop/tablet 18–20u on Canal, not full 28u; tune using actual projection/ground coverage and occlusion (width alone is not equal information across aspect ratios). Preserve offscreen static station labels, legible avatar and interaction feedback. Static map may show geometry/landmarks, not live hidden dots or cargo state. UI accessibility is independent of information budget. Fixed full-map is a useful control and possible practice/co-op mode, not default candidate for deduction. No fairness claim until server projection validated.

### Natural viewpoint and directional character readability (owner feedback)

Interpret natural POV as an elevated third-person 3/4 world view, not a drawn rectangular sight box or first-person requirement. The screen remains rectangular but the scene fills it; no visible viewport frame or abrupt rectangular visibility mask. Keep stable camera orientation and screen-relative joystick/keyboard mapping; bounded follow/dead zone, smooth framing, practical foreground occluder handling (roof/wall cutaway or fade when necessary without showing unauthorized actors). Start with existing orthographic projection for low effort; compare a mild perspective camera separately at matched apparent avatar size and ground coverage, starting around 35–45 degree vertical FOV and 40–55 degree downward pitch as tunable values, not mandatory settings. Existing pitch is about 41 degrees. No orbit following every turn, camera rotation, dramatic zoom, or first-person rewrite. Show landmarks/static edges without omniscient live markers. Visual lighting and fog may have soft radial/occlusion-shaped transitions, never a hard square; render only authorized actors, and don't imply that lighting equals security. E1C first compares isotropic range + occlusion (rear/side visibility remains); directional facing cone is a separate later rules hypothesis only if players understand it and stationary facing is server-authoritative for both humans and bots. No mandatory vision cone in first camera PR.

F0 (P1, modest readability pass) can run independently of E1B with the same map, camera, scale, collider and role information. Current `src/client/character.ts` already builds a volumetric procedural head/torso/arms/legs/headwear rig, eyes on +Z, sash and carry/walk/idle poses; `scene.ts` already faces `atan2(dx,dz)` while moving. Improve that rig rather than replace it: distinctive front/side/back silhouette (nose/face plane, feet/shoulders, hair and rear clothing), readable torso/head depth, front-held cargo, smooth shortest-arc yaw, retain last meaningful facing while stationary, avoid jitter and snap on respawn/reconnect or reduced motion. Improve readability at actual play zoom, not only portrait art. Cosmetic direction initially local render state, same for both roles; don't infer actual line of sight from animation. If later gameplay depends on facing, add authoritative facing state and authorized wire representation with version/tests (E1C follow-up), never use client animation as proof. No special Smuggler looks, hidden role tells, extra collider reach or movement changes. Optional non-color facing cue if silhouette alone fails.

**F0 status (implemented, awaiting human facing-recognition sampling):** `character.ts` adds a front plane (nose, larger eyes, belt buckle, sash), side cues (ears, hair or scarf wrapping the back and sides of the head, oval torso narrower than it is wide, long-toed feet), rear cues (cloth pack in the seat accent colour, hair nape) and a flat cream ground wedge ahead of the feet as the non-colour cue. All of it is identical for both roles and adds no collider, reach or scale change. `scene.ts` keeps a target facing per avatar, eases the yaw along the shorter arc (about 70 ms time constant), keeps the last facing while stopped, and sets facing directly under reduced motion, on respawn or reconnect (a one-frame jump over 2 units) and for newly seen avatars. The ground wedge and pack are not in the SVG portraits, which show the front only. The 80% facing-recognition sample and Android p95 frame check are not yet done.

**E1B status (implemented as an experiment, default on for the camera itself):** `scene.ts` now follows the local player on every screen with the same fixed orientation and ~41 degree orthographic pitch. Visible ground width is 13 units in portrait, 17 on short landscape (under 520 px tall) and 19 otherwise, so on the 28-unit Canal market the whole dock no longer shrinks onto a desktop screen; a map narrower than the view on an axis is centred on that axis. A dead zone (7% of the view width in X, 1 unit in Z) means the camera waits until the player leaves it, then eases after them (200 ms time constant, no easing under reduced motion), clamped to the dock edges and to the band the HUD leaves clear. The camera snaps on the first frame, on resize and when the local player jumps over 2 units (respawn, reconnect). Settings gains a Camera choice, Standard (default) or Perspective: a 38 degree vertical FOV at 46 degrees pitch, with the distance chosen so ground width at the screen centre matches the standard camera. Not done: foreground occluder fading, real-device comfort and navigation testing, and the matched-seed comparison against the old device-specific camera. Visibility is unchanged: clients still receive all positions, so the camera is not a secrecy boundary.

Acceptance: capture front, side, rear and diagonal poses on current desktop/mobile play view, with/without crates, walking/stopped and bot seats; check human observers can tell facing in at least 80% of sampled directions (hypothesis), no role leakage, collision/reach unchanged, clear station/cargo cues, p95 frame budget preserved on actual Android, reduced-motion and reconnect behavior. F0 is one small procedural rig/pose PR (`character.ts`, `scene.ts`, optional `ui/avatar.tsx` parity, tests/screenshots). Do not require authored GLB/skeleton/animation assets until core loop/graybox gates and performance evidence; that remains F. Perspective camera comparison may be a separate E1B follow-up if orthographic polish still feels board-like.

### Visibility candidate

Server defines authorized observation per seat from shared gameplay rules, independent of screen size/zoom: evaluate range + occlusion or zone connectivity, with explicit boundary hysteresis. Derive movement snapshots AND room views (hidden carriers/cargo position, player labels, actions, traces, logs, evidence, minimap, spectator/reconnect, bot memory). Keep explicit public facts public; don't leak hidden actors via derived state, counts, interpolation or debug messages. Stop updating hidden transforms and remove stale interpolation immediately; distinguish last-known markers if deliberately authorized. Test actual wire bytes and bots, including reconnect and reveal at results. Camera-only experiment still receives current global state; never market it as secure LOS. Human-visible authorized region and bot observations must match policy; if authorized view exceeds viewport, ensure intentional UX or narrow projection, not bot omniscience. Renderer culling is performance only. No client trust.

## Experiment order, metrics and implementation gates

Use [playtesting](playtesting.md) for core method. Candidate experiments are lobby flags/config IDs locked during round and reproducible; retain baseline and paired seeds. C0 work and B2 may proceed in parallel, A3 human baseline before promotion. Stage-two controls remain.

| ID | Change | Comparison / constants |
| --- | --- | --- |
| M0 | Existing audit | 25s West/East vote, movement frozen, clock continues, current log/closure |
| M0b | Matched meeting stages without claims/text | 45s protected wait, 15s vote, 2s result, same choices/clock/consequence as M1; only if needed to isolate communication from timing |
| M1 | Protected discussion + quick claims | 45/15/2s, clock continues, East/West, same consequence. M0 vs M1 is a package comparison, not a pure communication effect; M0b isolates channel |
| M2 | Paused gameplay clock | Identical M1 stages/choices/communication, change clock policy only |
| M3 | Optional free text | M2 vs M2+text at identical stage lengths; then 30 vs 45s discussion separately; 60s conditional |
| M4 | Skip option | Compare same meeting/clock/durations with vs without Skip; no player punishment |
| C2 | Harbor Office / consequence variant | Compare independently with stabilized C0 and original audit; 8–12s world interaction and partial log, no global freeze or forced closure |
| E1A | Geometry only | Compact vs Canal vs Twin Loops, same explicitly pinned camera and visibility, job config |
| E1B | Camera only | Same Canal geometry/global visibility, current device-specific camera vs natural full-viewport elevated bounded follow; mild perspective as a separate projection experiment |
| E1C | Visibility only | Same geometry/camera, global vs authorized projection |
| E1D | Combined topology | Only after separate comparisons; Three Quays conditional |

Do not conflate C0 roadmap ID with camera experiment IDs; use M*, E1* in telemetry. Measure 4/6/8 seats, check 5/7 compatibility, novice/returning, all-human/mixed/solo, optional external call/no voice, desktop/real Android/iPhone portrait and landscape. Avoid exhaustive Cartesian product; smoke critical edges then focused comparisons. Run deterministic bot/proxy policies for phase/deadline/secret leak and both outcomes, not human fun. Counterbalance human variant order, report sample sizes, cohort, build and exact configs. No raw chat/position/voice history by default; use aggregate counts and consented observation/interview, never claim automated proof of evidence relevance or deception.

Metrics: unique human participants, human claim/text counts (not contents), fact-vs-claim understanding, evidence-linked statements judged in consented observation, meeting wall duration, early finish/skip, idle/frustration, reasons for changed suspicion, voluntary rematch; map route time, wrong turns, encounters per active player-minute, distinct encounters, witnessed/unseen opportunities, walking-only time, station cue use, device frame p95 and camera comfort. Keep existing role outcome comprehension and performance targets. Proposed qualitative gates: >=80% distinguish fact/claim and reach named objective unaided; >=70% all-human meetings have at least two relevant human contributors; <15% observed route attempts show navigation confusion. Record denominator; exclude disconnected seats and distinguish thinking/reading from idle. Report duration by config; 45s protected discussion + 15s vote + 2s result is the starting candidate, not a mandatory live setting. Do not enforce silence quotas that penalize thinking, or optimize message spam. Both witnessed and unseen sabotage opportunities should occur; no forced 50/50 target. Ask players why they suspect someone, what is fact, when they want meeting, whether camera shows too much/too little, what they'd change on rematch. No default promotion based only on simulated win rate.

Implementation touch points:
- C0a shared/protocol.ts, shared/world.ts, server/market-room.ts, client/main.tsx, play.tsx, session.ts, world-board.tsx, ui/sheets.tsx, integration/bot tests, product.md. Use existing phase intro; introduce discussion/voting/result or explicit audit substate with equivalent gating.
- C0b/C0c shared/protocol.ts, proposed server/meeting.ts, client/ui/meeting.tsx and claims.tsx, session.ts, styles.css, settings.ts, telemetry.ts and tests. Server phase/roster/clock remains authoritative.
- E1A world.ts, scene.ts, bot-navigation.ts, integration tests, layout fixtures and product docs; E1B scene.ts, world-board.tsx, settings and responsive tests; E1C market-room.ts, protocol.ts, bot-controller.ts, client state/scene interpolation, tests inspecting recipient payloads.
- D2 bot claims depend on C0/C1 and authorized observation before eyewitness statements; E1C does not depend on completed D2, avoiding a cycle. D1 parity refactor independent.

Acceptance: phase rejects stale actions, duplicate budget/IDs/votes, spoofed sender, invalid/oversize messages; no private facts leak; pause/resume monotonic and correct across every gameplay timer, disconnect/reconnect/host leave, ready/early completion, timeout, ties, skip, both outcomes; mute/report safety before optional rollout; chat caps and no raw telemetry; real-device keyboard/IME/targets/reduced-motion; geometry/camera/visibility independently reproducible; hidden state absent in payloads and bots, stale transforms removed; run npm run check, npm test, npm run build on implementation PRs. Preserve default control, rollout/rollback, existing deployment gates. Research does not establish ideal duration, map size, LOS algorithm or player fun.
