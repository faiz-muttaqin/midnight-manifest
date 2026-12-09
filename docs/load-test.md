# Load test harness

The harness opens rooms on a running server with real `@colyseus/sdk` clients. Four-seat rooms are filled with server bots. It reports client-side and server-side figures. [Engineering](engineering.md#deployment-and-verification) asks for 1, 5 and 10 rooms on a separate machine, with tick p95, event-loop delay, memory, egress and neighbour latency. The local baseline below does not close that item, because it does not run on the production host. The production run is not done and needs owner approval.

The harness is [`experiments/load-test.mts`](../experiments/load-test.mts). It adds no dependencies.

## What a run does

For each scenario, the harness:

1. Checks that `/health` reports `rooms: 0` and refuses to run otherwise.
2. Opens the rooms at the same time. The first client creates the room. A 4-seat room has two clients, and the host turns on bot fill so the server adds two bots up to `MIN_PLAYERS`. An 8-seat room has eight clients.
3. Readies every client, starts the shift and waits for the 3-second role intro to end.
4. Measures for the window. Every client sends movement input at 20 Hz, with a random direction that changes every 1 to 3 seconds. Every client sends `sync` once a second to time a round trip. Every client sends `interact` every 5 seconds, alternating `take` and `drop`. Clients stop sending input when the round leaves the shift phase, as a player would.
5. Leaves every room and waits until `/health` reports `rooms: 0` again.

Bot-filled rounds can end before the window closes. A bot crew can load all crates in about 35 seconds, and the server then stops sending snapshots. So the rates in the tables use each seat's measured shift time, not the window length, and the tables show how many rounds ended in the window. The CPU and memory samples cover the whole window, including any results time.

The scenario matrix is 1, 5 and 10 rooms, each at 4 and 8 seats: six scenarios. Bot fill is capped at `MIN_PLAYERS`. With the default `MIN_PLAYERS=4`, a 4-seat room has two clients and two bots, and an 8-seat room has eight clients. A bot-filled 8-seat run needs `MIN_PLAYERS=8` on the server, which is a separate run.

## Run it locally

Run from the repository root, against a local production build. Never point a local run at a shared or public server.

```bash
npm ci   # first time only, Node 22.12 or newer
npm run build
HOST=127.0.0.1 PORT=2611 MIN_PLAYERS=4 METRICS=1 BUILD_ID="$(git rev-parse --short HEAD)" npm start
```

In a second terminal, from the repository root:

```bash
npx tsx experiments/load-test.mts --url http://127.0.0.1:2611 --rooms 1,5,10 --seats 4,8 --window 60 --json "$TMPDIR/load-test.json"
```

The full matrix at a 60-second window takes about 8 minutes. The harness finds the server process by the listening port with `lsof`. Pass `--pid` to choose a process yourself.

| Option | Default | Meaning |
| --- | --- | --- |
| `--url` | `http://127.0.0.1:2567` | Server origin. Non-loopback hosts are refused unless `--remote` is also given. |
| `--rooms` | `1,5,10` | Room counts, comma separated, 1 to 50. |
| `--seats` | `4,8` | Seats per room. Only 4 and 8 are accepted. |
| `--window` | `45` | Measured seconds per scenario, 5 to 600. |
| `--pid` | Found by port | Server process to sample with `ps`. |
| `--json` | Off | Also write the full results as JSON. |
| `--remote` | Off | Allow a non-loopback `--url`. Only for the owner-approved production run below. |

`METRICS=1` turns on `GET /metrics` for the server. It is off by default and changes nothing else. The route answers only on loopback, and it returns 404 when a proxy header is present, so a reverse proxy cannot expose it. Without `METRICS=1` the harness still samples CPU and memory with `ps`, and the event-loop and heap columns show `n/a`.

## What is measured

| Measure | Source | Definition |
| --- | --- | --- |
| Shift s per seat | Client | Mean measured shift time per seat, in seconds. |
| RTT p50 / p95 | Client | Time from `sync` to the next `view` message, in ms. A view broadcast caused by another player can answer the probe early, which slightly lowers the figure when interactions are frequent. |
| Snapshot interval p50 / p95 | Client | Time between `movement` messages on one seat during the shift, in ms. The server sends one every second 50 ms tick, so the target is 100 ms. |
| Jitter p95 | Client | 95th percentile of the absolute difference from 100 ms. |
| Stalls per seat-minute | Client | Gaps longer than 250 ms, per seat-minute of shift time. |
| Joins failed | Client | Create and join calls that were rejected or failed, out of all calls. |
| Input B/s | Client | Payload bytes of the 4-byte input packets sent, per second of shift time. |
| Snapshot B/s | Client | Payload bytes of the binary `movement` packets received, per second of shift time. The per-seat column divides this by the seats. |
| Loop p50 / p95 / max | Server | `monitorEventLoopDelay` at 1 ms resolution, reset when the window starts. Needs `METRICS=1`. |
| CPU mean / max | Server | CPU time of the server process from `ps`, sampled each second over the whole window. One core is 100%. |
| RSS max | Server | Resident set size from `ps`. |
| Heap max | Server | `heapUsed` from `/metrics`. |
| Harness loop p95 | Harness | The harness's own event-loop lag. If this is high, the client figures include the harness's own load. |
| Rounds ended in window | Client | Rooms whose round left the shift phase before the window closed. |
| Rooms open after leave | Server | Rooms still open after every client leaves. Should be 0. |

Not measured: WebSocket framing and TLS overhead, the Colyseus envelope around `view` and `notice` messages, real network round trip, jitter and loss, host egress, neighbour services, and reconnects. The per-snapshot payload calculation is in [`experiments/README.md`](../experiments/README.md#packet-sizes).

## Local results

Not representative of the VPS. This run uses an Apple M4 Pro laptop chip with 12 cores, 24 GiB of RAM, macOS 27.0.1, Node v22.22.2 and arm64. The load generator and the server share those cores, so the client figures include the harness's own load. The server ran with `MIN_PLAYERS=4`, `METRICS=1` and build `c1557f7-load-test`, with a 60-second measured window per scenario. This is one run, not repeated, so the spread between runs is not known.

An earlier run in the same session counted the whole window for bot-filled rooms. Those rounds ended early, so its 4-seat rates were too low. The harness now measures shift time, and the table below is from the corrected run.

Client side:

| Rooms | Seats | Seated per room | Joins failed | Shift s per seat | RTT p50 / p95 (ms) | Snapshot p50 / p95 (ms) | Jitter p95 (ms) | Stalls per seat-min | Input B/s | Snapshot B/s | Snapshot B/s per seat |
| ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 4 | 4 (2 bots) | 0/2 | 34.2 | 0.6 / 1.1 | 100.4 / 101.6 | 1.6 | 0.0 | 159 | 600 | 300 |
| 5 | 4 | 4 (2 bots) each | 0/10 | 36.4 | 0.5 / 1.3 | 100.4 / 101.7 | 1.7 | 0.0 | 795 | 3,000 | 300 |
| 10 | 4 | 4 (2 bots) each | 0/20 | 30.6 | 0.5 / 1.8 | 100.4 / 101.9 | 1.9 | 0.0 | 1,589 | 6,000 | 300 |
| 1 | 8 | 8 | 0/8 | 59.9 | 0.5 / 0.9 | 100.3 / 101.9 | 1.9 | 0.0 | 636 | 4,305 | 538 |
| 5 | 8 | 8 each | 0/40 | 59.9 | 0.4 / 1.8 | 100.4 / 101.6 | 1.7 | 0.0 | 3,173 | 21,560 | 539 |
| 10 | 8 | 8 each | 0/80 | 59.9 | 0.5 / 1.2 | 100.4 / 101.8 | 1.9 | 0.0 | 6,349 | 43,064 | 538 |

Server and harness:

| Rooms | Seats | Loop p50 / p95 / max (ms) | CPU mean / max (%) | RSS max (MB) | Heap max (MB) | Harness loop p95 (ms) | Rounds ended in window | Rooms open after leave |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 4 | 1.28 / 1.37 / 10.00 | 1.9 / 3.0 | 72 | 25 | 1.38 | 1 of 1 | 0 |
| 5 | 4 | 1.28 / 1.51 / 6.88 | 2.9 / 5.0 | 79 | 26 | 1.51 | 5 of 5 | 0 |
| 10 | 4 | 1.28 / 1.54 / 9.34 | 3.5 / 6.0 | 77 | 28 | 1.54 | 10 of 10 | 0 |
| 1 | 8 | 1.28 / 1.50 / 21.69 | 2.8 / 4.0 | 77 | 28 | 1.48 | 0 of 1 | 0 |
| 5 | 8 | 1.28 / 1.60 / 10.15 | 4.8 / 7.9 | 84 | 30 | 1.63 | 0 of 5 | 0 |
| 10 | 8 | 1.27 / 1.54 / 16.79 | 4.8 / 7.9 | 88 | 25 | 1.58 | 0 of 10 | 0 |

Headlines from this run:

- Snapshots arrived at 100 ms (p50 100.3 to 100.4 ms). Jitter p95 stayed between 1.6 and 1.9 ms, and no gap exceeded 250 ms.
- All 160 create and join calls succeeded, and every room closed after its clients left.
- Each 4-seat seat received 10 snapshots a second at 300 B/s (a 30-byte snapshot: 6 + 4 × 6). Each 8-seat seat received 538 B/s (a 54-byte snapshot: 6 + 8 × 6). Each client sent 80 B/s of input (4 bytes at 20 Hz).
- Server event-loop p95 stayed between 1.37 and 1.63 ms. The worst single loop stall was 21.69 ms, in the 1-room, 8-seat scenario.
- Server CPU averaged at most 4.8% of one core, and peaked at 7.9%, at 5 and 10 rooms of 8 seats.
- Bot crews ended all 16 bot-filled rounds in the window, after 31 to 36 seconds of shift time. The 8-seat rounds ran the full 60 seconds.
- The harness's own loop p95 was at most 1.63 ms, so the client figures carry little harness load.

These are not production numbers. This machine is a laptop chip with the load generator on the same cores, and each scenario is one 60-second window.

## Production run (owner approval required)

> **Needs the owner's approval.** Run this only when the owner has approved it for that date and window. The server must be idle, meaning `/health` shows `rooms: 0`, and no players can be connected. Do not run it alongside players. The harness competes for the same CPU and memory as the game.

- Telemetry: if the host sets `TELEMETRY_DIR`, these rooms write `room_create`, `room_join` and `round_start` events. Record the window and filter it out afterwards.
- Run it from a separate machine, as [engineering](engineering.md#deployment-and-verification) asks. From there the server-side columns are `n/a`. `/metrics` answers only on loopback, and `ps` cannot see a process on another host. The client-side figures still come back.
- Rooms are private and carry random codes. They are still real rounds on the host.

Check the idle state, then run:

```bash
curl -fsS https://midnight-manifest.fzm.app/health
npx tsx experiments/load-test.mts --url https://midnight-manifest.fzm.app --remote --rooms 1,5,10 --seats 4,8 --window 60 --json "$TMPDIR/load-test-production.json"
```

The harness refuses to start if `/health` shows any open room, and it checks again before each scenario. Record the commit, the `build` value from `/health`, the date, the window and the host load in the results note, as [playtesting](playtesting.md#release-checks) asks.

## Limitations

- The local figures show the code path and the harness on one laptop. They do not predict VPS capacity.
- No network impairment. Round trips are near zero on loopback, so the RTT column does not test the 150 ms target in [engineering](engineering.md#deployment-and-verification).
- Bytes are payload only. The binary movement packets and input packets are exact, but the `view` and `notice` messages are not counted.
- One run per scenario and a 60-second window. Run-to-run variance is not measured.
- Bot fill is capped at `MIN_PLAYERS`, so the 8-seat rows use clients only.
- Bot-filled rounds end after about 35 seconds, so the 4-seat rows measure shift time only. The CPU and memory samples include the results phase.
- The clients send scripted movement and interactions. They do not show real player behaviour.
