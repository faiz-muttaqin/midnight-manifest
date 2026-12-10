# Warehouse pickup evidence

Captured 2026-12-10 from the production build of this change, Chromium headless on Linux with ANGLE SwiftShader. Compact market, 1280 × 800 CSS pixels, standard gameplay camera, Port shift and three bots. `before.png` uses All at start; `after.png` and `pickup.png` use Warehouse pickup. The host walked to the same Warehouse location using keyboard input. Bots and roles are not seeded, so their locations differ. `pickup.png` shows the collection confirmation, held crate and transient Warehouse ring. The existing authored Warehouse and character assets were reused; no new external assets or generated images were added.

Acceptance: an empty-handed player sees Collect order near the Warehouse when stock is available; pressing E collects one server-validated order; it appears in hand with a brief cue; the floor no longer fills automatically with replacement orders in this mode; bots can collect and deliver; reduced motion disables the new motion. Dropped crates remain on the dock. The default All at start mode remains selectable and unchanged. Server tests cover stock, proximity, competition, returns, recalls and bot delivery.

## Render measurement

The repository's `?stats=1` tool sampled 10 seconds per mode after walking to the Warehouse. These runs compare the same build and camera, not a controlled identical scene: bots and held cargo varied. Results are software rendering on a loaded server, not real-device FPS or GPU timings; the 30-second V0 protocol and entry-level phone remain unmeasured.

| Mode | Frames | Mean draw calls | Mean triangles | Submit p50 / p95 ms | Frame p50 / p95 ms | Live textures / buffers / programs |
| --- | ---: | ---: | ---: | --- | --- | --- |
| All at start | 180 | 173.6 | 15,307 | 0.7 / 3.0 | 50 / 100 | 4 / 168 / 6 |
| Warehouse pickup | 121 | 167.5 | 15,219 | 0.7 / 3.4 | 66.7 / 233.3 | 4 / 172 / 6 |

The transient ripple is one ring mesh (48 triangles) during its 600 ms lifetime and does not persist as an extra draw call. This small, uncontrolled software-rendering sample does not establish a performance improvement or regression. The new stock flow changes Port pacing and requires human balance tests before default adoption.

`mobile-pickup.png` is a separate 740 × 360 CSS pixel touch-emulation run (DPR 2); tapping the action button collected the order. It also exposed overlapping HUD content in short landscape and a role-reveal Skip button initially outside the viewport. These are existing mobile layout issues, not acceptance of the HUD; they require a separate focused UI fix and real-device verification.
