# Wire format and collision experiments

Run the packet measurement from the repository root.

```sh
node experiments/measure.mjs
```

To compare JavaScript and WebAssembly, use WABT's `wat2wasm` command.

```sh
wasm_path=$(mktemp /tmp/midnight-collision.XXXXXX.wasm)
wat2wasm experiments/collision.wat -o "$wasm_path"
node experiments/measure.mjs "$wasm_path"
```

## Packet sizes

The fixture uses eight positions, a 16-bit sequence and tick, and a four-bit directional state. Input samples carry the same movement semantics. Frame estimates include the WebSocket length field and client mask before framework, TCP/IP, TLS, and compression overhead.

| Format | Payload | WebSocket frame |
| --- | ---: | ---: |
| JSON input | 33 B | 39 B |
| Compact text input | 8 B | 14 B |
| Binary input | 4 B | 10 B |
| JSON snapshot | 358 B | 362 B |
| Binary snapshot | 54 B | 56 B |

Ten rooms of eight players would need about 0.128 Mbps inbound at 20 movement inputs per second per player and 0.358 Mbps outbound at 10 snapshots per second per player, including only bare WebSocket framing. Measure full application traffic independently. [RFC 6455](https://www.rfc-editor.org/rfc/rfc6455.html)

## Collision timing

Example output from Node 24.19.0 on x64. Times are the median of seven warm measurements per variant. Each variant counts the same occupied cells on a 64 × 64 grid.

| Queries per batch | JavaScript typed array | WASM call per query | Single WASM call per batch |
| --- | ---: | ---: | ---: |
| 8 | 14 ns | 26 ns | 12 ns |
| 512 | 440 ns | 1,993 ns | 200 ns |

The inputs and grid are already in memory. The test excludes startup, buffer copying, allocation and rendering. Use these timings to select hypotheses and compare them against browser frame traces on the target devices. [Engineering notes](../docs/engineering.md#rendering-and-wasm)


## Solo bot pacing evaluation

Run `npx tsx experiments/solo-bot-evaluation.mts > /tmp/midnight-results.json` for 60 seeded scenarios using the live room rules with an idle human seat. [Method, results and development priorities](../docs/solo-bot-evaluation.md).

## Bot matrix (A3)

`npx tsx experiments/bot-matrix.mts [smoke|baseline|difficulty] > /tmp/matrix.json` runs the live room rules across seat counts, layouts, difficulties, rotated Smuggler seats and scripted human proxies (idle, cooperative, suspicious, hoarder), with paired seeds. The `cargo` suite compares the Standard and Scaled cargo profiles, and the `meeting` suite compares the pier audit with the Harbor Meeting variants (M0, M1, M2), and the `jobs` suite compares Standard jobs with Pier prep (B2). The output records the suite, commit, Node version, and every round with its story. [Method and baseline results](../docs/simulation-baseline.md).
