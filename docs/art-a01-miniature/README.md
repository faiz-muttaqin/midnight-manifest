# ART-A01 warehouse miniature polish

This follow-up to [Warehouse Preview #69](https://github.com/faiz-muttaqin/midnight-manifest/pull/69) keeps the building behind the existing **Scenery → Preview** setting. The baseline is main at `4b8e077`. The handoff and internal mood board are in [visual production guidelines #71](https://github.com/faiz-muttaqin/midnight-manifest/pull/71). Measurements use [V0 from #70](../render-baseline.md).

## Design

| Original thumbnail | Shape and material | Decision at game scale |
| --- | --- | --- |
| Low brick canopy `▰┯━┯▰` | Orange clay cap over square openings | Warm roof merged with the planks in the existing V1 camera crop. |
| Braced slate warehouse `▱╲┳╱▱` | Three jade slate courses, timber knee braces, amber lanterns | Selected for the long silhouette, open bays and separation from the playable deck. |
| Cloth market canopy `⌒╷╷⌒` | Soft ochre valance with narrow uprights | The loose silhouette suggested a market stall. The cargo station needs a more permanent structure. |

The existing lantern-harbor illustration informed the jade roof, warm fascia and staggered lights. Slate (`#35554f`, `#3b5c53`, `#40645b`), timber (`#876047`, `#946548`), amber glass (`#ffd58b`) and muted cloth (`#9b8b6b`, `#748879`) use the existing map lighting. Dark lantern caps and a slim light edge give the glass and eave geometric outlines. Tied sacks, wide strapped bales and low slate bins carry no active seal or destination mark. An empty fourth bay breaks the repeat.

[Front, end and top study](warehouse-study.jpg) shows the authored Compact model and a material key. Gameplay views below use the shipped camera and HUD. The dock edge is `frontZ`. The model fits the V1 envelope bounded by `frontZ + 0.08` to `frontZ - 1.51` and under `y = 2.12`. The north bay is approached from the dock. The eight existing legal cargo positions stay in the foreground, and every stock component stays at least 1.2 map units from each slot.

## Matched gameplay captures

| Layout and viewport | Seats | Current | #69 Preview | Candidate Preview |
| --- | ---: | --- | --- | --- |
| Compact · 1280×800 | 8 | [Current](compact-1280x800-8-current.jpg) | [Before](compact-1280x800-8-before.jpg) | [After](compact-1280x800-8-after.jpg) |
| Canal · 740×360 landscape | 8 | [Current](canals-740x360-8-current.jpg) | [Before](canals-740x360-8-before.jpg) | [After](canals-740x360-8-after.jpg) |
| Canal · 1280×800 | 8 | | [Before](canals-1280x800-8-before.jpg) | [After](canals-1280x800-8-after.jpg) |
| Compact · 740×360 landscape | 8 | | [Before](compact-740x360-8-before.jpg) | [After](compact-740x360-8-after.jpg) |
| Compact · 390×844 portrait | 4 | | [Before](compact-390x844-4-before.jpg) | [After](compact-390x844-4-after.jpg) |
| Canal · 1280×800 | 4 | | [Before](canals-1280x800-4-before.jpg) | [After](canals-1280x800-4-after.jpg) |

| Landscape label-off study | #69 Preview | Candidate Preview |
| --- | --- | --- |
| Compact | [Before](compact-740x360-8-before-label-off.jpg) | [After](compact-740x360-8-after-label-off.jpg) |
| Canal | [Before](canals-740x360-8-before-label-off.jpg) | [After](canals-740x360-8-after-label-off.jpg) |

**Capture recipe.** Local Port shift with bots. Standard follow camera, unchanged scene lighting, reduced motion on, fullscreen off. A temporary browser-only renderer fixture passed the same public geometry to `MarketScene.render` in each build. The viewer starts at `x = 0, z = warehouse.z + .45`. Other avatars stand at `x = [-2.7, 2.7, -1.2, 1.2, -3.8, 3.8, .6]` and `z = warehouse.z + 1.28 + (index % 3) * .6`. At eight seats all eight legal cargo positions are populated and at four seats the first five are populated. The fixture shows sealed, stationary crates with no destination arrow. This fixes the view and crowd independently of bot decisions. The live HUD, including time, role and bot events, can vary between images. The label-off study hides scene map labels and name tags via the browser only. The HUD stays visible.

**Provenance.** Source is the deterministic TypeScript and Three.js authoring in [warehouse.ts](../../src/client/scenery/warehouse.ts), authored on 2026-12-09 UTC for Midnight Manifest. Original procedural meshes use the project palette and the internal mood board. No generative prompt, external image, external model or imported material was used. All JPEGs are documentation evidence from headless Chromium, captured at CSS viewport size, quality 88. They remain outside runtime assets. [SHA-256 checksums](SHA256SUMS) cover each image.

A separate motion smoke test used standard keyboard input on the live loopback server, with three idle test guests per room. On both layouts, the host switched Preview → Current → Preview, walked to a free crate, picked it up and moved while carrying it. The held-crate HUD and arrow-marked floor cargo are visible in the [Compact](compact-live-carry.jpg) and [Canal](canals-live-carry.jpg) frames.

## V0 measurements

Chromium 158.0.8127.18, Linux x86-64, four available vCPUs on an AMD EPYC 9355P, ANGLE SwiftShader. The desktop cases use DPR 1. Touch cases use DPR 2 with the game's 1.5 canvas cap. Each row pairs two stationary samples of 6.2 seconds after a 1.2-second warmup. Draw and triangle columns show peak per frame. Live counts are textures / buffers / programs.

| Preview layout · viewport | Seats | Samples before → after | Draws before → after | Triangles before → after | CPU submit p95 ms | Frame p95 ms | Live before = after |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Compact · 1280×800 | 8 | 110 → 109 | 287 → 287 | 25,882 → 26,314 | 3.1 → 3.2 | 100.1 → 100.0 | 4 / 176 / 6 |
| Canal · 740×360 | 8 | 139 → 140 | 267 → 267 | 26,194 → 26,974 | 3.1 → 2.6 | 83.3 → 83.3 | 4 / 152 / 6 |
| Canal · 1280×800 | 8 | 103 → 93 | 282 → 282 | 26,402 → 27,182 | 3.0 → 3.3 | 100.1 → 116.7 | 4 / 160 / 6 |
| Compact · 740×360 | 8 | 165 → 148 | 283 → 283 | 25,754 → 26,186 | 3.6 → 3.5 | 66.7 → 83.3 | 4 / 176 / 6 |
| Compact · 390×844 | 4 | 236 → 250 | 164 → 164 | 14,486 → 14,918 | 2.4 → 1.9 | 49.9 → 33.4 | 4 / 144 / 6 |
| Canal · 1280×800 | 4 | 83 → 85 | 168 → 168 | 15,202 → 15,982 | 2.3 → 2.8 | 133.4 → 166.6 | 4 / 140 / 6 |

Current matched peak draws, peak triangles and live objects in all six cases. The candidate adds 432 triangles per Compact frame and 780 per Canal frame over #69 Preview. Headless software frame pacing varied across runs. Counts support the comparison of scene complexity. Physical frame budgets, power draw and GPU timing remain unmeasured.

Both production builds kept the same runtime asset inventory. The play chunk changed from 600,817 to 601,448 bytes. Compressing both chunks locally with the same gzip settings gave 152,183 → 152,498 bytes. V0 ran against the dev server, so live transfer and cold-load timings are outside this comparison.

## Acceptance

| Check | Candidate result |
| --- | --- |
| Storehouse silhouette and palette | The jade roof, warmer front beam and capped lanterns form a continuous edge under the HUD. The Standard camera still crops the upper roof. |
| Cargo readability | The tied sacks and strapped bales read as stock by shape. Active cargo retains its seals and clearer foreground position. The actual transformed mesh bounds and every decorative footprint are checked on both layouts, including the eighth slot. |
| Foreground and role neutrality | The Warehouse has no inputs from the shift or from a character's role. Matched render poses keep the same avatars, focus ring, cargo placement and camera. Landscape captures cover both layouts and the portrait capture covers Compact. |
| Resource budget | Four instanced batches. Zero extra draw calls, textures, buffers or shader programs over #69 Preview. Zero additional runtime asset files. |
| Gameplay boundary | Diff stays within Warehouse Preview, its tests and evidence. The same server suite, movement and authoritative interaction paths apply with either scenery setting. |
| Owner recognition | Pending, `n = 0`. With map labels and player tags hidden, ask at least three people to locate the Warehouse and point to an active pickup. Record misses and decorative false picks. Keep the owner check and physical Android/iPhone review before promotion. |

TypeScript check and production build passed. `npm test` passed 118 server tests. `./node_modules/.bin/tsx --test src/client/scenery/warehouse.test.ts src/client/dev-stats.test.ts` passed 11 tests. `./node_modules/.bin/tsx experiments/bot-matrix.mts parity --summary` reproduced 5,184 rounds with trace digest `b8c6de4f`.

Preview can be turned off immediately with **Settings → Scenery → Current**. The owner and independent reviewer evaluate the candidate before any default promotion. V2 Weighhouse and V3 piers follow the V1 visual acceptance decision.
