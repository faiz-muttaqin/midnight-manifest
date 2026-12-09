# Midnight Manifest

Midnight Manifest is a browser-based social deduction game for 4–8 friends. At a lantern-lit floating market, the crew has six minutes to verify and load three crates. A hidden smuggler can change seals to delay the shipment. Players can share evidence and vote to audit a pier. Everyone stays in the game until the boat leaves.

This repository contains the first playable build, a solo practice mode, the original UI storyboard, and the design and engineering research.

## Play locally

Use Node.js **22.12 or newer**.

```sh
npm ci
npm run dev
```

Open **http://127.0.0.1:5173**. Create a room, open its invite in three more browser tabs or send the link to friends on a shared deployment, and mark each player ready. The host starts the shift. **Try solo practice** opens the local tutorial without a game-server connection.

Use **WASD** or **arrow keys** to move and **E** to interact. On touch screens (Android and iOS phones and tablets), drag anywhere in the lower-left area for a floating joystick (a D-pad is available in Settings) and tap the action button. Touch and keyboard work at the same time, for example a tablet with a keyboard: key hints appear once a key is pressed. On phones and tablets, tapping Ready, Start shift or Try solo practice switches to full screen and locks landscape where the browser allows it (Android Chrome); iPhone browsers cannot, so the game suggests turning the phone sideways and still works in portrait. A HUD button toggles full screen and Settings can turn the automatic switch off. Settings also cover reduced motion and larger text. WebGL 2 is required for the 3D map.

## Production build and checks

```sh
npm run check
npm test
npm run build
npm start
```

The production server serves the web build and WebSocket connections at **http://127.0.0.1:2567**. Deploy behind HTTPS with WebSocket upgrades forwarded. `/health` returns service health. See [deployment settings](docs/engineering.md#deployment-and-verification).

The integration test runs four SDK clients through a real local server. It covers private roles, distance checks, sabotage, audit voting, automatic reconnect, delivery, and a rematch. A separate test checks the compact movement codec.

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
| [Bots](docs/bots.md) | Proposed seat-filling bots so one player can start without waiting |
| [Art provenance](src/client/assets/art/README.md) | Prompts, tools and checks for the generated illustrations and app icons |
| [Agent guide](AGENTS.md) | Source map, commands and rules for coding agents, plus the local knowledge graph |

The first version uses a single 3D map, preset display names, private invite rooms, and in-memory matches. A server restart clears matches in progress. Built-in voice and install prompts are outside the playable build.

## Next design iteration (research proposal)

Start with the [design and development blueprint](docs/design-blueprint.md) for the December 2026 research synthesis, UI/gameplay proposals, asset production, sources and staged roadmap. Current playable rules above are unchanged.
