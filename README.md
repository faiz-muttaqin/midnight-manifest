# Midnight Manifest

Midnight Manifest is a browser-based social deduction game for 4–8 friends. At a lantern-lit floating market, the crew has six minutes to serve a quota of verified orders before the boat leaves (or, in the Standard baseline shift, to verify and load three crates). A hidden smuggler can change seals to delay the shipment. Players can share evidence and vote to audit a pier. Everyone stays in the game until the boat leaves.

This repository contains the first playable build, a solo practice mode, the original UI storyboard, and the design and engineering research.

## Play locally

Use Node.js **22.12 or newer**.

```sh
npm ci
npm run dev
```

Open **http://127.0.0.1:5173**. Enter a display name, then create or join a room. If you create a room alone, bots fill the other seats. Mark yourself ready and select **Start shift**. With friends, share the invite and wait for everyone to mark ready. The host can control bot fill and difficulty and switch between **Canal market** and **Compact market** in the lobby. **Try solo practice** opens the movement and cargo tutorial without a server connection.

Use **WASD** or **arrow keys** to move and **E** to interact. On touch screens (Android and iOS phones and tablets), drag anywhere in the lower-left area for a floating joystick (a D-pad is available in Settings) and tap the action button. Touch and keyboard work at the same time, for example a tablet with a keyboard: key hints appear once a key is pressed. On phones and tablets, tapping Ready, Start shift or Try solo practice switches to full screen and locks landscape where the browser allows it (Android Chrome); iPhone browsers cannot, so the game suggests turning the phone sideways and still works in portrait. A HUD button toggles full screen and Settings can turn the automatic switch off. Settings also cover reduced motion and larger text. WebGL 2 is required for the 3D map.

## Production build and checks

```sh
npm run check
npm test
npm run build
npm start
```

The production server serves the web build and WebSocket connections at **http://127.0.0.1:2567**. Deploy behind HTTPS with WebSocket upgrades forwarded. `/health` returns service health. See [deployment settings](docs/engineering.md#deployment-and-verification).

Integration tests cover a four-human shift on the Compact market and an assisted solo shift on the Canal market. They exercise private roles, display names, bots, sabotage, audit voting, automatic reconnect, cargo delivery, and rematch. Unit tests cover movement encoding and bot routes on both layouts.

## Project guide

| File | Contents |
| --- | --- |
| [Product and gameplay](docs/product.md) | Game rules, UI, audience, and playtest goals |
| [Engineering](docs/engineering.md) | Rendering, wire protocol, deployment, WASM experiments, and future asset caching |
| [Delivery plan](docs/delivery.md) | Playable scope and criteria for a wider alpha |
| [Optional voice](docs/voice.md) | External calls today and a separate plan for opt-in in-game voice |
| [Interactive storyboard](storyboard/index.html) | Original screen flow. Open this file locally for the clickable prototype. |
| [Technical experiments](experiments/README.md) | Reproducible wire-size measurements and a small JS–WASM comparison |
| [Deployment](docs/deploy.md) | systemd service, nginx with WebSocket upgrades, deploy and rollback script |
| [Solo bot evaluation](docs/solo-bot-evaluation.md) | Automated pacing results and next priorities |
| [Simulation baseline](docs/simulation-baseline.md) | A3 matrix harness: seats, layouts, Smuggler seats and human proxies |
| [Tracker](docs/tracker.md) | What is done and not done for each plan work package |
| [UI and gameplay review](docs/review-2026-12-09.md) | December 2026 review findings and the current plan |
| [Bots](docs/bots.md) | Current seat-filling bots and the difficulty and tuning roadmap |
| [Art provenance](src/client/assets/art/README.md) | Prompts, tools and checks for the generated illustrations and app icons |
| [Agent guide](AGENTS.md) | Source map, commands and rules for coding agents, plus the local knowledge graph |

The playable build uses two layouts of Lantern Market, typed display names, private invite rooms, and in-memory matches. A server restart clears matches in progress. Voice has a [separate plan](docs/voice.md).

## Next design iteration (research proposal)

Start with the [design and development blueprint](docs/design-blueprint.md) for the December 2026 research synthesis, UI/gameplay proposals, asset production, sources and staged roadmap. Current playable rules above are unchanged.

The [advanced gameplay plan](docs/advanced-gameplay-plan.md) is the current next-iteration queue. A1/A2 and B1 experiment are implemented; active-human baseline remains outstanding. [Meeting, map and camera research](docs/meeting-camera-research.md) adds C0 Harbor Meeting as a P0 experiment alongside B2, and separates E1 geometry, camera and authorized visibility. No new playable rules are implied.

## Maritime campaign research (pre-production)

[Research program and handoff](docs/research/maritime/README.md): draft long-term shared-core campaign and social deduction, world maritime history/real port workflows, 80 candidate level slots, difficulty research, original asset references and multi-agent briefs/tracker. Owner will select research batches; not an approved runtime roadmap or product rename. Current playable rules and implementation tracker remain authoritative.
