# Harbor work evidence

Captured December 10, 2026 in Chromium headless on Linux with SwiftShader. Compact market, four seats with three bots, standard camera and 1280 × 800 CSS pixels at DPR 1. Before and available use the same build with the lobby option off and on. Bots and roles are unseeded. Unloading shows the attended timer and fishing shows a cast left behind. Original CSS and the existing map supply all visuals.

Browser acceptance exercised the host setting, E to unload, a timed completion, casting, walking away, a ready bite and returning to land it. The HUD recorded both completions. Integration tests cover distance, empty hands, the shared reservation, early and duplicate claims, cancellation on leaving reach and cooldown. Each map has a walkable spot outside loading reach. The prototype uses work markers and team credits. Dedicated props, working poses, physical cargo from the boat and land receiving are separate design work.

The V0 tool sampled three seconds in each state on the server's software renderer. The position and cargo differ after work, and the second sample is too short and noisy to evaluate timing. The new markers add no Three.js draws or geometry. Both served 1036.2 KiB of scripts and 31.4 KiB of CSS in this local capture.

| Option | Samples | Mean calls | Mean triangles | Submit p50 / p95 ms | Frame p50 / p95 / p99 ms |
| --- | ---: | ---: | ---: | --- | --- |
| Off | 59 | 172.5 | 15,289 | 0.8 / 4.5 | 50 / 100 / 116.7 |
| On | 16 | 173.3 | 15,302 | 1.5 / 8.2 | 100 / 516.6 / 516.6 |

The 740 × 360 touch-emulated run tapped Unload boat, Cast line and Land catch successfully. `mobile-unloading.jpg` shows the attended timer. Physical phones, human team pacing and the full V0 run remain open.
