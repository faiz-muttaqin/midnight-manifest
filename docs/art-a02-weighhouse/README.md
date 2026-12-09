# ART-A02 Weighhouse Preview

The First Catch [game-camera target](../first-catch/first-catch-game-camera-target.png) introduces a large balance as the Weighhouse landmark. This original procedural model uses an elevated timber crossbeam, hanging trays, brass pivots and a timber workbench. Two instanced meshes share the existing ambient and directional lights. The appearance is fictional and does not depict a specific historical scale.

The candidate is available with **Settings → Scenery → Preview** alongside the Warehouse. Current uses the existing scale. The model fits the existing 2.04 × 1.3 map-unit mat. The height is 1.28 units. It reads no game state and adds no new interaction.

## Gameplay captures

| Layout and viewport | Current | Preview |
| --- | --- | --- |
| Compact · 1280 × 800 | [Before](compact-1280x800-current.jpg) | [After](compact-1280x800-preview.jpg) |
| Canal · 740 × 360 | [Before](canals-740x360-current.jpg) | [After](canals-740x360-preview.jpg) |

The images use the Standard follow camera, reduced motion, eight simulated visible seats and one carried crate. A browser-only render fixture fixes their positions around the station while the live room and HUD continue. Both images in each pair share the same fixture. Preview also shows the Warehouse from #73, which contributes to the measured difference. The scale event list is hidden during these captures to keep the camera inset stable.

The design uses authored TypeScript and Three.js primitives in [weighhouse.ts](../../src/client/scenery/weighhouse.ts). It was created for Midnight Manifest on 2026-12-09 UTC. There are no imported model or texture files. [SHA-256 checksums](SHA256SUMS) cover the evidence.


## V0 measurement and checks

The paired snapshots were measured in headless Chromium 158 on Linux x86-64 with ANGLE SwiftShader, at DPR 1 on desktop and emulated DPR 2 on touch with the canvas capped at 1.5. Each mode was sampled for five seconds. Peak draw calls and triangles are per frame. The Warehouse Preview also appears in the candidate, so the delta covers both buildings.

| Fixture | Frames | Peak draws | Peak triangles | Submit p95 ms | Frame p95 ms | Textures / buffers / programs |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| Compact | 100 → 95 | 282 → 285 | 25,010 → 26,458 | 2.8 → 3.6 | 83.3 → 99.9 | 4/148/5 → 4/184/6 |
| Canal | 137 → 136 | 251 → 254 | 24,574 → 27,014 | 1.8 → 2.3 | 50.1 → 66.6 | 4/120/5 → 4/156/6 |

Frame and submission timings on this software renderer vary between samples. Real phone performance and a label-off human recognition test remain outstanding.

The model footprint and deterministic plan are covered by the Weighhouse test. TypeScript check, build and 12 related client tests passed. The server suite passed 118 tests and the parity harness reproduced 5,184 rounds with digest `b8c6de4f`.
