# First Catch visual and level plan

**Status.** First Catch art direction and level design are underway. The first implementation uses varied dockworker appearances with a local yellow control ring. The live game at base `7f3bbe2` has Compact and Canal, the follow camera, procedural workers, and the Warehouse Preview from [#73](https://github.com/faiz-muttaqin/midnight-manifest/pull/73). The campaign, unlocks and authored chapter maps are pre-production. Existing candidates live in the [campaign design draft](../research/maritime/game-design-draft.md), [level matrix](../research/maritime/level-matrix.csv), and [spatial flow review](../research/maritime/reports/R-LEVEL-spatial-flow.md).

## Gameplay-camera target

[Open the original First Catch rendering target](first-catch-game-camera-target.png). The image frames the warehouse, weighhouse and loading pier from an elevated camera. Its station scale and lane markings are concept choices. Use the current Compact coordinates, actual camera and existing station reaches when authoring the first playable 3D scene.

| Target from the image | First in-game translation |
| --- | --- |
| Warm lantern pools on dark timber against cool water | Bake inexpensive ground light shapes into the scene with existing unlit materials. Compare against the current scene before adding dynamic lights, shadows or materials that require a new render pass. |
| Three landmarks with strong silhouettes | Build a large reading scale beam and pan on the existing Weighhouse footprint. Then shape the moored boat and cargo loading edge. Reuse the jade-roof Warehouse Preview. |
| Large symbols and clear circulation | Pair cargo and destination shapes with English labels. Put decorative clutter behind pickup and navigation lanes. Keep the real footprint and default routes for the first art comparison. |
| Varied dockworkers | Retain the per-seat colours and headwear shown in the gameplay reference. The viewer alone sees a yellow ring under the avatar they control. The interaction highlight uses ivory. |

The image was generated on 2026-12-09 UTC with the built-in OpenAI ImageGen tool from the repository's [original title art](../../public/og-image.jpg) as a mood reference. See the [exact prompt](imagegen-prompt.txt) and [checksums](SHA256SUMS). The image is a design reference outside the runtime bundle. It depicts a fictional harbor and supplies visual cues for assets, lighting and presentation.

## UI to build in the playable slice

| Moment | Player sees | Acceptance |
| --- | --- | --- |
| Lobby and level selection | Create or Join for the social game. A separate Play First Catch entry when the tutorial is ready. Later, one row per available level with a preview and completion state. | A guest can reach play without selecting a cosmetic or creating an account. |
| First interaction | A short contextual verb beside the primary action and a visible station cue in the world. Begin with the yellow control ring and one active pickup. | A new player can identify the controlled avatar, take a crate and reach the first station without reading a wall of instructions. |
| Live shift | Compact order count and clock, one objective near the current context, thumb-zone movement and action, optional detail in a sheet. | Test desktop, landscape and portrait. Keep current keyboard and touch actions, 44 CSS px touch targets, safe areas and reduced motion. The world and pickup cues remain readable while carrying. |
| Results and replay | Outcome, orders completed and a one-tap way to play again. Use a short warm visual flourish with a static reduced-motion equivalent. | The result reads at a glance with shape and text. The next action stays in reach on a phone. |

The existing varied appearances accompany the HUD redesign. A skin selector is a distinct later feature with optional player choice, preview, a shared default and a way to restore it. It affects presentation only and uses the same visibility and gameplay rules for every skin.

The owner clarified that the current multiplayer game is the primary product. The [harbor task plan](../harbor-task-variety.md) adds varied work to that game and describes how later levels can reuse it.

## Delivery order

| When work starts | Deliverable | Completion check |
| --- | --- | --- |
| This change | Varied dockworkers, local control marker, selected art target, three-level brief. | Live-camera comparisons on both existing layouts. The 3D models and public portraits use matching per-seat appearances, and only the controlled avatar has a yellow ring. |
| Next visual implementation PR | First Catch vertical slice over Compact. Author the Weighhouse silhouette, localized lighting and the core carry/use HUD. Add the loading-edge treatment in its own art PR if needed. | A playable desk-and-phone comparison from pickup through load, with matched captures, V0 render deltas, mobile cue recognition and authoring provenance. |
| Parallel graybox design, followed by the first map PR | Use Compact as the training baseline and test a distinct Canal route. Then author a third map, **Twin Wharves** as a working name, with two genuinely useful approaches and a readable return path. | Compare route choices, travel time, cargo expiry and onboarding comprehension. Run reachability at all legal pickup slots, station approaches and spawn points for 4–8 seats. Keep authoritative layout changes separate from visuals. |
| Once the first level can be played and replayed | Turn three test scenarios into versioned level definitions. Add explicit Complete, Retry and Next, then save chapter progress for solo play. | A returning player can resume after reload and replay completed levels. Local progress can unlock solo practice. Multiplayer progression needs a separate server-verified model. |
| After the three-level test | Address playtest findings and decide the next map pack and chapter size. | Human sessions show understandable goals, good routes and voluntary replay, with acceptable load and rendering costs. The 80–120 research slots remain a long-term planning range. |

### Three playable scenarios

1. **First Catch** uses the Compact training wharf and an introductory pick up → inspect → load sequence, with clear signs and low pressure. Start by reusing the existing interaction verbs.
2. **Morning Market** uses a Canal layout to teach destination choice and an alternate route. Keep the first experiment to routing and make the order symbol easy to read from a phone.
3. **Mixed Catch** combines destination choice and inspection on a Twin Wharves graybox. Start with existing cargo and check types. Test optional staging separately after the base scenario works.

A level is a scenario with a map, objective, allowed actions and completion rule. One map can support several levels. Build the new maps around different route decisions, usable space and readable landmarks. Expand the campaign after assessing the first three scenarios.

## Engineering boundary

Use the repository's Three.js, existing camera, input and Colyseus server authority. Each art and UI comparison preserves the current colliders, interaction reach, cargo placement and rules. Map topology, level rules and progression ship as separate changes with explicit IDs, versioned configs and appropriate tests. Keep match and download performance visible in every implementation PR. Serve art packs as versioned, content-hashed assets and reuse the existing map and UI chunks in the early prototype. Defer persistent asset caching until measured pack sizes justify it.

## Appearance correction

The owner confirmed that the varied character appearances in the original gameplay captures should be retained. The shared green appearance introduced in #74 was reverted. The yellow ring remains on the controlled avatar, with an ivory interaction highlight.
