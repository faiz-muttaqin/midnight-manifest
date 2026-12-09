# Design and development blueprint

Research synthesis — 2026-12-09. **Proposed direction, not implemented rules.** The current playable contract remains [product.md](product.md) and [engineering.md](engineering.md). Baseline reviewed at commit fe23663478cefd3d44217042d86772d1e2140fea. No new human playtest, build, or device benchmark was performed as part of this research.

## Product promise

A short cooperative logistics mystery in a fictional Southeast Asian lantern market: move cargo, coordinate with friends, notice suspicious behavior, and decide what to investigate. One hidden Smuggler works alongside the Crew. Everyone stays involved until departure. Invite by browser link, no required installation or voice. Preserve the original setting, art and naming; borrow design principles, not competitor assets, maps, character silhouettes or UI.

## Conclusions

- **High confidence (architecture/documentation):** keep React, imperative Three.js, TypeScript, Vite and Colyseus for the next vertical slice. No demonstrated reason to migrate.
- **Medium confidence (design hypotheses):** the baseline three crates, two swaps and open dock may leave players idle and offer too little room for deception, especially at 6–8 players. More roles are not the first remedy.
- **Medium confidence:** interdependent jobs, alternative routes, partially hidden actions and incomplete evidence may make cooperation and deduction richer. Validate separately; no result is established.
- **Low confidence:** ideal round length and benefits of voice for the target cohorts. Test rather than assume.
- World first, HUD second. Improve input and usability before judging rules. Build graybox before committing to expensive assets.
- Favor voluntary rematches through interesting decisions and social stories, not daily streak pressure, pay-to-win or artificial friction.

## Guide

| Document | Deliverable |
| --- | --- |
| [Art direction](art-direction.md) | Visual system, palette, characters, accessibility |
| [Game UI/UX](game-ui-ux.md) | Screen anatomy, wireframes, states, implementation |
| [Game feel](game-feel.md) | Input, feedback, timing, netcode |
| [Gameplay design](gameplay-design.md) | Jobs, evidence, sabotage, round variation |
| [Level design](level-design.md) | Graybox, visibility, topology |
| [Asset pipeline](asset-pipeline.md) | Authoring, compression, budget, provenance |
| [Playtesting](playtesting.md) | Experiments, metrics, verification |
| [Research sources](research-sources.md) | References, rationale and limitations |
| [Advanced gameplay plan](advanced-gameplay-plan.md) | Stage-two research, ordered experiment queue and rule specifications |
| [Bots](bots.md) | Seat-filling bots: architecture, fairness, LLM option, learning and phases |
| [December review](review-2026-12-09.md) | Live UI and gameplay review, shipped fixes, and the ordered plan for rule experiments |

## Roadmap and gates

The table below records the first research iteration and completed foundation. For current implementation priority, follow the [updated dependency-aware queue](advanced-gameplay-plan.md#dependency-aware-implementation-queue) and [iteration-three meeting and camera spec](meeting-camera-research.md). A1/A2 and the simulation harness are implemented, B1 is a non-default experiment; P0 is active-human baseline, B2 and independently tested C0 communication.

| Priority / PR | Scope | Gate |
| --- | --- | --- |
| A / P0 | Research documentation (this proposal) | Baseline and hypotheses clearly separated |
| B / P0 | World-first HUD, touch input, accessible controls, movement/interaction feedback and minimal telemetry. **Built in the December 2026 alpha** (server-side telemetry only; client metrics and real-device measurements outstanding) | Keyboard and phone join-to-rematch; no rule changes; measure baseline |
| C / P0 | The Canal market graybox is available alongside Compact market. Cargo workload and sabotage, evidence, and audit variants are planned. | Compare layouts first, then test one rule change at a time. Check participation at 4/6/8 seats and credible choices for both roles. |
| Bots / P0 | Server-side seat filling, heuristics and reaction-time difficulty are implemented. Belief model and simulator tuning are planned. See [bots.md](bots.md). | One human completes a round with three labelled bots using the same per-seat views. Balance and style still require simulation and playtests. |
| D / P1 | First authored GLB map after graybox gate; asset pack and caching | Real-device transfer/frame budget; collision alignment and rollback |
| E / P1 | Character animation, VFX/audio, quick claims, selected round modifiers, settings | Readable feedback with sound off and reduced motion; repeated sessions |
| P2 | Optional voice, extra maps, cosmetics and progression; engine or WASM evaluation if measured | First map earns voluntary rematches; dedicated tests and moderation plan |

Accessibility is required from B onward, not a later retrofit. No need to wait for final art to test gameplay. Keep baseline and variant identifiers in telemetry; do not mix variants in an active room. Suggested targets and release checks are in [playtesting.md](playtesting.md).

## Module map

| Existing or proposed path | Responsibility |
| --- | --- |
| src/client/play.tsx, src/client/ui/ | HUD, role reveal, evidence sheet, audit, contextual actions |
| src/client/world-board.tsx | Keyboard and pointer control lifecycle |
| src/client/scene.ts | Avatar animation, markers, occlusion and renderer lifecycle |
| src/client/styles.css | Tokens, safe areas, responsive layout |
| src/shared/world.ts, src/shared/tuning.ts (new) | Shared map/collision and versioned tuning |
| src/shared/protocol.ts | Explicit claim types, authorized views, versioned movement if needed |
| src/server/market-room.ts | Authoritative job state, audit, sabotage and visibility |
| src/client/telemetry.ts (new) | Privacy-minimal metrics; distinguish client attempts from server-confirmed events |
| src/client/assets/ (existing; future GLB loaders) | GLB loaders, asset manifests and pack lifecycle |

Open questions: Are there enough meaningful decisions without overloading newcomers? Can both roles use multiple viable strategies? Is no-voice deduction satisfying? Do smaller screens hide important cues? Can the artwork meet the target on real Android and iOS hardware? Resolve these with the private playtest before wider alpha.
