# Render baseline (V0)

Phase 1b package V0 of the [integrated plan](research/maritime/integrated-plan.md). A dev-only capture of what the 3D scene costs today, so art changes (V1 Warehouse, V2, V3, C1) can report before and after numbers from the same tool. It changes nothing players see or download.

## The tool

`src/client/dev-stats.ts` loads only when the URL has `?stats` (for example `http://localhost:5173/?stats=1`), as a separate chunk. A normal visit fetches none of it. It wraps the WebGL 2 context before the renderer exists and samples once per animation frame:

| Field | Meaning |
| --- | --- |
| `frameMs` p50 / p95 / p99 / max | Time between animation frames. **Capped by the display refresh rate**, so on a 120 Hz screen an idle scene reads 8.3 ms. Use it to spot hitches, not cost. |
| `submitMs` p50 / p95 / max | CPU time from the first to the end of the last draw call in a frame. Not capped by the refresh rate; the better comparison between builds on one machine. GPU time is not measured. |
| `drawCalls`, `triangles` mean / max | Per drawn frame. Triangles count `TRIANGLES`, strips and fans, times instances. |
| `live` | Textures, buffers and programs created and not deleted (counts, not bytes). |
| `viewport` | CSS size, device pixel ratio, canvas pixel size (the renderer caps the ratio at 1.5). |
| `load` | `firstFrameMs`: WebGL 2 context creation to its first drawn frame. `transferredKiB`: bytes by resource type since page load; only meaningful against a production build (`npm run build && npm start`), not the dev server. |

From the console: `window.__mmStats.reset()`, wait, then `window.__mmStats.report()`. `?stats=overlay` adds a small text readout (p95 frame ms, calls, triangles over the last 60 frames).

## Capture protocol

1. `npm run dev` (4 seats) or `MIN_PLAYERS=8 npm run dev` (8 seats; bots fill). Open `http://localhost:5173/?stats=1` with the browser window visible (a hidden tab is throttled).
2. Create a room, pick the layout, keep the default Port shift preset, start the shift.
3. Five seconds after the shift starts, `reset()`, then 30 s standing still (optionally a second 30 s walking a square), then `report()`.
4. Viewports 1280x800 and 740x360 (phone landscape; reload after resizing so touch layout applies).
5. Record the machine, browser, display refresh rate and commit with the numbers.

## Baseline, 2026-12-10

Commit `f6b84c5` (main), dev server, Apple M4 Pro, macOS 27.0.1, Chromium 156 inside the Claude desktop app (ANGLE Metal), 120 Hz display. The 740x360 runs emulate a phone (device pixel ratio 2, canvas capped at 1.5). Port shift default, Normal bots, standing still unless noted, 30 s each (about 3,600 frames).

| Layout | Seats | Viewport (canvas) | Draw calls mean / max | Triangles mean / max | Submit ms p50 / p95 / max | Frame ms p50 / p95 / max | Live textures / buffers / programs |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Canal | 4 | 1280x800 (1280x800) | 132 / 157 | 11,353 / 13,674 | 0.4 / 0.6 / 1.4 | 8.3 / 9.3 / 9.4 | 4 / 104 / 5 |
| Canal, walking | 4 | 1280x800 (1280x800) | 134 / 157 | 11,626 / 13,654 | 0.4 / 0.6 / 1.4 | 8.3 / 9.3 / 9.5 | 4 / 104 / 5 |
| Compact | 4 | 1280x800 (1280x800) | 170 / 173 | 13,853 / 13,890 | 0.5 / 0.8 / 1.6 | 8.3 / 10.1 / 10.5 | 4 / 128 / 5 |
| Canal | 4 | 740x360 (1110x540) | 77 / 150 | 6,551 / 13,522 | 0.3 / 0.5 / 1.1 | 8.3 / 10.1 / 10.4 | 4 / 100 / 5 |
| Compact | 4 | 740x360 (1110x540) | 113 / 153 | 9,451 / 13,410 | 0.4 / 0.6 / 1.9 | 8.3 / 10.2 / 10.4 | 4 / 100 / 5 |
| Canal | 8 | 1280x800 (1280x800) | 216 / 278 | 19,216 / 24,974 | 0.6 / 0.9 / 2.1 | 8.3 / 10.1 / 10.4 | 4 / 124 / 5 |
| Compact | 8 | 1280x800 (1280x800) | 285 / 290 | 25,067 / 25,138 | 0.5 / 1.1 / 2.0 | 8.3 / 10.2 / 10.4 | 4 / 148 / 5 |
| Canal | 8 | 740x360 (1110x540) | 103 / 205 | 8,949 / 19,014 | 0.3 / 0.6 / 1.5 | 8.3 / 10.2 / 11.4 | 4 / 120 / 5 |

`firstFrameMs` was 35 ms in every run.

## What it says

- **Draw calls, not triangles, are the cost to watch.** Triangles stay under 26k even at 8 seats on Compact, inside the 30–80k map budget in [asset pipeline](asset-pipeline.md). Draw calls reach about 285 per frame.
- **Each character costs about 20 draw calls.** Going from 4 to 8 seats adds about 84 calls on Canal and 115 on Compact at 1280x800, so roughly 21 to 29 per avatar (body parts are separate meshes, plus name tag and ground cues). Merging or instancing avatar parts is the largest single saving available, and a candidate for C1 or R-TECHART, not part of this package.
- **The camera culls a lot on a phone.** At 740x360 the mean draw calls fall to 77–113 because less of the map is in view; the maximum (first frames before culling settles, or a wide view) stays near the desktop figure.
- **On this machine nothing is close to a frame budget.** Submission is under 1.2 ms at p95 everywhere and the frame time is pinned to the 120 Hz refresh. That says nothing about entry Android phones, which remain the real test (the `p95 <33 ms` target in the asset pipeline is unmeasured on devices).

## Not measured

Real Android or iPhone hardware, GPU time, memory in bytes, thermal behaviour, a production build's transfer sizes, the Perspective camera setting, and meeting or results screens. Use the same tool on a device (open `?stats=1` and read `report()` through remote debugging) when one is available.
