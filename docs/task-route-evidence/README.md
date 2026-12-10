# Cargo guidance and station progress

Gameplay captures on December 10, 2026 show Compact market, four seats with three bots, Warehouse pickup and Port shift at the standard camera. The baseline is `6ee74c7`. The candidate is this PR. Chromium on Linux uses SwiftShader. Desktop captures are 1280 × 800 at DPR 1. The landscape capture is 740 × 360 at DPR 2. The tests used the browser's reduced motion preference and walked the same route from the Warehouse to the scale. Bot positions and roles vary. The marker and meter are original CSS. There are no new runtime images.

- `before-scale.jpg` shows the previous check feedback.
- `after-carry.jpg`, `after-scale.jpg` and `after-pier.jpg` show the yellow mark, the green progress ring, and the destination arrow.
- `after-mobile-scale.jpg` shows the ring at phone landscape size. The action button caption was subsequently changed to “In progress” during timed work.

Acceptance checks used keyboard on desktop and tapped the contextual button in landscape emulation. The server confirmed the pickup, the ring filled while the check was active, and the marker changed to the ordered pier after the check. The same fill tracks loading, preparation and repair where timed. Quick checks retain their separate check status. The cue shows the direction of the station. Human navigation and actual phone readings remain open.

The repository's `?stats=1` measured ten seconds after verification on the same machine in each run. Bot motion and cargo differ across samples. The cues use DOM and CSS, so they add no Three.js meshes or draw calls by themselves.

| Run | Samples | Mean draws | Mean triangles | Submit p50 / p95 ms | Frame p50 / p95 / p99 ms | Textures / buffers / programs |
| --- | ---: | ---: | ---: | --- | --- | --- |
| Before, desktop | 187 | 170.1 | 15,300 | 0.7 / 3.2 | 50 / 100 / 166.6 | 4 / 168 / 6 |
| After, desktop | 196 | 170.7 | 15,310 | 0.6 / 2.4 | 50 / 100 / 116.7 | 4 / 168 / 6 |
| After, landscape emulation | 250 | 163.0 | 15,114 | 0.6 / 2.1 | 33.4 / 66.7 / 100.1 | 4 / 164 / 6 |
