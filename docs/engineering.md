# Engineering

The playable build uses Vite, TypeScript, React, Three.js WebGL 2, and Colyseus over WebSocket. The browser renders the market and predicts local movement. The server owns roles, the round clock, collision constraints, crate state, votes and results.

## Rendering and WASM

| Option | Use | Trade-off to measure |
| --- | --- | --- |
| Three.js WebGL 2 | Current rendering path. React handles the interface, and an imperative render loop handles transforms. | Measure client frame time, shader cost, draw calls, and thermal behavior on lower-end phones. [Three.js WebGLRenderer](https://threejs.org/docs/pages/WebGLRenderer) |
| PlayCanvas | A potential visual authoring path if map work grows. | Compare artist iteration time, asset size, and the same scene on target browsers. [PlayCanvas Editor](https://developer.playcanvas.com/user-manual/editor/) |
| Godot Web | A packaged game engine and editor alternative. | Godot's web build uses WASM and WebGL 2 in Compatibility mode. Measure startup, memory, and the hosting requirements of threaded builds. [Godot web export](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html) |
| WASM modules | A candidate for a profiled CPU hotspot such as batched physics or visibility. | Measure initialization, asset bytes, crossing the JS/WASM boundary, and transfer or copying overhead. [MDN WebAssembly](https://developer.mozilla.org/en-US/docs/WebAssembly/Guides/Concepts) · [Rapier JavaScript](https://rapier.rs/docs/user_guides/javascript/getting_started_js/) |

WASM targets CPU work. WebGL or WebGPU handles graphics. Keep geometry simple and use instancing, a render-scale cap, and a lazy-loaded 3D path. The first map is constructed from low-poly geometry in code. The next map can be blocked out in Spatial Studio and exported as GLB, paired with a lightweight collider and interaction table in the same coordinate space. Compare compressed textures and meshes on real devices before choosing the default compression. [Spatial Studio GLB exporter](https://github.com/faiz-muttaqin/spatial-studio/blob/main/packages/editor/src/lib/glb-export.ts) · [Three.js GLTFLoader](https://threejs.org/docs/pages/GLTFLoader.html)

The [local benchmark](../experiments/README.md) shows that a small grid lookup is fast in JavaScript. At a larger batch size, one WASM call can outperform repeated crossings. Adopt a WASM module when a real browser trace shows a worthwhile end-to-end improvement on target hardware.

## Simulation and wire format

- The server plans one movement step every 50 ms during a shift and emits a current-position snapshot every other step. It drops stale input after 350 ms. The same movement and collider definitions run on the client and server. The client predicts its own movement and smooths correction and remote motion.
- The first map uses a bounded X/Z plane and a few static rectangles. Eight players and three crates fit a small state model. Measure intersection and visibility work before introducing a spatial index. A uniform grid can replace scans when the map has many collidable objects.
- Both layouts share collision definitions between server, client prediction, and bot navigation. The server locks the layout and bot difficulty for the shift and publishes both settings. Protocol version 3 adds bot difficulty to room state. The binary movement packet sizes are unchanged.
- Bot decisions run on the server at snapshot cadence. Each uses the same per-seat view as a human and centimeter-quantized positions. Navigation fields are cached per layout with a fixed budget for dropped-crate destinations. Bots move through the same collider and use the same role, distance, and phase checks as players.
- Input uses a four-bit directional mask, a 16-bit sequence, and a byte for packet type. Snapshot positions are centimeter-quantized. The current payload is **4 bytes per movement input** and **6 bytes of header plus 6 bytes per player** for a snapshot. At eight players that is 54 bytes before framework and transport framing. Role, evidence, and event updates use separate messages. Roles are sent only to their recipients until the result.
- At 80 concurrent players, the movement-only model is about 0.128 Mbps inbound and 0.358 Mbps outbound with bare WebSocket framing at 20 input and 10 snapshot updates per second. Actual traffic includes Colyseus wrapping, other messages, TCP/TLS, retries and asset downloads. This calculation gives a starting point for a load test.
- WebSocket preserves stable ordering. Absolute position snapshots simplify resynchronization. If real traces show TCP stalls, evaluate WebTransport datagrams for replaceable motion and reliable delivery for round actions. Keep WebSocket available across browser and network variants. [Colyseus rooms](https://docs.colyseus.io/room) · [RFC 6455](https://www.rfc-editor.org/rfc/rfc6455.html) · [MDN WebTransport](https://developer.mozilla.org/en-US/docs/Web/API/WebTransport)

## Client input and display

- **Input detection** (`src/client/settings.ts`). Touch controls show when `(any-pointer: coarse)` matches or after the first `pointerdown` with `pointerType: "touch"`. Key hints show when the primary pointer is fine or after the first key press, which also sets `data-keyboard` on the root element for CSS. Keyboard listeners are always on.
- **Movement** (`src/client/world-board.tsx`, `src/client/ui/stick.ts`). Each frame merges the keyboard, D-pad and joystick pointers into the existing four-bit mask, so the wire protocol is unchanged. The joystick maps to eight directions with a 10% dead zone and 10 degree hysteresis. Pointer capture is best-effort because it throws when a very quick tap has already ended. Input releases on pointer cancel, lost capture, window blur, hidden tab and phase change.
- **Android surface.** `touch-action: none` on the play area, `manipulation` on buttons, no tap highlight or long-press callout, and the context menu is suppressed on the board.
- **Full screen and landscape** (`src/client/fullscreen.ts`). `requestFullscreen` is called synchronously inside the Ready, Start shift and practice click handlers, because browsers require a user gesture. After it resolves, `screen.orientation.lock("landscape")` is attempted. It works in Android Chrome while in full screen and fails quietly elsewhere. Full screen is never required to join, which keeps the [UI guidance](game-ui-ux.md) rule.
- **Camera.** Below an aspect ratio of 0.9 the orthographic camera shows a window about 13 units wide and follows the local player sideways, clamped to the dock edges. Wider screens show the whole dock.
- **Characters** (`src/client/character.ts`, `src/client/ui/avatar.tsx`). One per-seat look table in `src/client/ui/player-color.ts` drives the procedural 3D rig and the SVG portraits. Geometry and materials are shared across avatars. Walk, carry and idle poses are computed per frame outside React, and reduced motion keeps them still except the carry pose.

## Asset versioning

The current build serves hash-named production files with immutable HTTP caching. It has a small lobby shell, a lazy connection SDK, and a separate game-rendering bundle. The map is generated in code and has no separate download pack.

When authored maps justify a download pack, include `mapId` and `manifestHash` in room metadata. A content manifest lists each required file's path, hash, and bytes. Cache asset responses in browser Cache Storage and store pack metadata in IndexedDB. On join, compare the expected hashes with the files actually present. Fetch missing or changed files, show estimated bytes and progress, and offer a manual download flow on expensive connections. Publish an active pack only after all required files pass integrity checks. Hold the current version for an active room and clean up stale packs when they are safe to evict.

Test a warm open, one changed asset, partial download, blocked or evicted storage, and two tabs on different pack versions. Use smaller assets and immutable hashes before adopting binary patch files. [Cache API](https://developer.mozilla.org/en-US/docs/Web/API/Cache) · [Browser storage quotas](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria)

## Deployment and verification

| Variable | Default | Purpose |
| --- | --- | --- |
| `HOST` | `127.0.0.1` | HTTP/WebSocket bind address |
| `PORT` | `2567` | Game and production web port |
| `MIN_PLAYERS` | `4` | Minimum players required to start a room. Set to 2–8 for test sessions. |
| `MAX_ROOMS` | `24` | In-memory admission cap for the process. Set this using measured capacity. |
| `VITE_GAME_URL` | Same origin in production | Optional build-time override for a separate game endpoint. Development defaults to port 2567. |
| `BUILD_ID` | `dev` | Build label shown by `/health` and in telemetry. `deploy/deploy.sh` sets it to the short commit SHA. |
| `TELEMETRY_DIR` | Unset (off) | Directory for privacy-minimal JSON Lines events (`events-YYYY-MM-DD.jsonl`). No names, session IDs, IPs or positions are recorded. See [playtesting](playtesting.md#privacy-minimal-telemetry). |

Run `npm run build` then `npm start`. Put a TLS reverse proxy in front of the service and forward the WebSocket upgrade and matching HTTP requests. Share the public URL through the room invite. The default bind address expects that proxy to run on the same host. The server keeps room state in memory. `GET /health` returns status, build, uptime and the open room count. The server drains rooms and flushes telemetry on `SIGTERM`. See [deployment](deploy.md) for the service, nginx and rollback steps.

Alpha targets include a lobby shell under 300 KiB transferred, a future first playable asset pack under 4 MiB, and p95 frame time under 33 ms on a representative entry-level Android device. Test four and eight players at about 150 ms RTT with jitter and loss, then use a separate machine to load-test one, five and ten rooms. Measure p95 tick work, event loop delay, process memory, egress and the response latency of other services on the host. Measure reconnect during Wi-Fi to mobile transitions. These are acceptance targets for the alpha and require hardware and hosting measurements. [Colyseus load testing](https://docs.colyseus.io/tools/loadtest/)

## Next iteration stack decision

The [research blueprint](design-blueprint.md) recommends retaining React, imperative Three.js and Colyseus for the next vertical slice. Defer R3F, engine migrations, WebGPU and WASM until a measured authoring/runtime bottleneck justifies change. See [asset pipeline](asset-pipeline.md), [game feel](game-feel.md) and [UI/UX](game-ui-ux.md) for proposed implementation and profiling gates. The current four-bit movement input is retained unless an analog-control experiment justifies a versioned protocol change. If line-of-sight becomes a rule, filter hidden state on the server, not just in rendering.

## Stage-two experiment constraints (proposed)

See [advanced gameplay plan](advanced-gameplay-plan.md) for phase/config, workload, claims and AI changes. Keep current stack and authoritative validation. Version incompatible protocol changes (currently VERSION 3); ensure older clients fail clearly and room config is fixed for the round/rematch contract. For intro, gate server actions and movement for all seats, not only UI. For variable cargo, audit every hard-coded count and ID/index assumption in server, shared protocol, HUD, scene, bots and tests. For future LOS, filter movement and all derived cargo/actor fields by recipient and clear stale interpolation, not just renderer visibility. Bot observations must use the same projection. Add privacy-minimal variant and performance telemetry before controlled experiments. Maintain existing deployment/resource and real-device gates.

## Stage-three meeting transport and observation

[Meeting/camera specification](meeting-camera-research.md) is the proposed technical contract. Current protocol VERSION 6. Reuse existing Colyseus WebSocket room messages; explicit phase/clock policy, monotonic meeting deadlines separate from effective gameplay time, consistent pause accounting, fresh-input barrier, round/meeting IDs, server-authored sequence and bounded idempotent reconnect history. Rate-limit malformed as well as accepted messages, render plain text, no raw transcript telemetry, no separate service without measured need. E1A geometry, E1B camera and E1C visibility are independently reproducible. E1C requires all recipient-derived actor/cargo/log/minimap fields and bot observations to share authorization, including stale interpolation removal and wire-level leak tests. Camera fit/zoom alone is not a privacy boundary.
