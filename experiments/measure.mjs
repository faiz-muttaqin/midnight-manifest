import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { performance } from "node:perf_hooks"

function encodeMove(sequence, mask) {
  const packet = new DataView(new ArrayBuffer(4))
  packet.setUint8(0, 1)
  packet.setUint16(1, sequence, true)
  packet.setUint8(3, mask)
  return packet
}

function encodeSnapshot(tick, ack, players) {
  const headerBytes = 6
  const playerBytes = 6
  const packet = new DataView(new ArrayBuffer(headerBytes + players.length * playerBytes))
  packet.setUint8(0, 2)
  packet.setUint16(1, tick, true)
  packet.setUint16(3, ack, true)
  packet.setUint8(5, players.length)

  for (const [index, player] of players.entries()) {
    const offset = headerBytes + index * playerBytes
    packet.setUint8(offset, player.slot)
    packet.setUint16(offset + 1, player.x, true)
    packet.setUint16(offset + 3, player.z, true)
    packet.setUint8(offset + 5, player.flags)
  }
  return packet
}

function framedBytes(payload, fromClient) {
  const extendedLength = payload <= 125 ? 0 : payload <= 65535 ? 2 : 8
  const maskBytes = fromClient ? 4 : 0
  return payload + 2 + extendedLength + maskBytes
}

const sequence = 65535
const mask = 5
const players = Array.from({ length: 8 }, (_, slot) => ({
  slot,
  x: 320 + 180 * slot,
  z: 2300 - 120 * slot,
  flags: slot % 3,
}))
const move = encodeMove(sequence, mask)
const snapshot = encodeSnapshot(sequence, sequence, players)
assert.deepEqual([...new Uint8Array(move.buffer)], [1, 255, 255, 5])
assert.equal(snapshot.byteLength, 54)
assert.equal(snapshot.getUint8(5), 8)
assert.equal(snapshot.getUint16(6 + 7 * 6 + 1, true), players[7].x)

const wireExamples = [
  ["Movement JSON", Buffer.byteLength(JSON.stringify({ t: "move", seq: sequence, mask })), true],
  ["Movement compact text", Buffer.byteLength("M" + sequence + ":" + mask), true],
  ["Movement binary", move.byteLength, true],
  ["Snapshot JSON", Buffer.byteLength(JSON.stringify({
    t: "state", tick: sequence, ack: sequence, players,
  })), false],
  ["Snapshot binary", snapshot.byteLength, false],
]

console.log("Example payloads and bare WebSocket frames in bytes")
console.table(wireExamples.map(([format, payload, fromClient]) => ({
  format,
  payload,
  frame: framedBytes(payload, fromClient),
})))

const activePlayers = 10 * players.length
const mbps = (bytes, frequency) => (bytes * frequency * activePlayers * 8 / 1_000_000).toFixed(3)
console.log("10 rooms × 8 players, movement only")
console.log("Inbound binary at 20 Hz (payload / WS frame):",
  mbps(move.byteLength, 20), "/", mbps(framedBytes(move.byteLength, true), 20), "Mbps")
console.log("Outbound binary at 10 Hz (payload / WS frame):",
  mbps(snapshot.byteLength, 10), "/", mbps(framedBytes(snapshot.byteLength, false), 10), "Mbps")

const wasmPath = process.argv[2]
if (wasmPath) {
  const { instance } = await WebAssembly.instantiate(await readFile(wasmPath))
  const { memory, blocked, sumBlocked } = instance.exports
  const gridBytes = 64 * 64
  const wasmGrid = new Uint8Array(memory.buffer, 0, gridBytes)
  const wasmQueries = new Uint32Array(memory.buffer, gridBytes, 512)
  let seed = 2002
  const nextInt = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed >>> 16
  }
  const cells = Uint8Array.from({ length: gridBytes }, () => Number(nextInt() % 7 === 0))
  wasmGrid.set(cells)
  const allQueries = Uint32Array.from({ length: 512 }, () => nextInt() % gridBytes)
  wasmQueries.set(allQueries)

  const timings = []
  for (const queryCount of [8, 512]) {
    const collisionsJs = () => {
      let sum = 0
      for (let i = 0; i < queryCount; i++) sum += cells[allQueries[i]]
      return sum
    }
    const collisionsWasm = () => {
      let sum = 0
      for (let i = 0; i < queryCount; i++) sum += blocked(allQueries[i])
      return sum
    }
    const collisionsBatch = () => sumBlocked(gridBytes, queryCount)

    const expected = collisionsJs()
    const variants = [
      ["JS typed array", collisionsJs],
      ["WASM per query", collisionsWasm],
      ["WASM batched", collisionsBatch],
    ]
    const repeats = Math.ceil(1_000_000 / queryCount)
    for (const [name, calculate] of variants) {
      assert.equal(calculate(), expected)
      for (let i = 0; i < 1200; i++) calculate()
      const samples = []
      for (let trial = 0; trial < 7; trial++) {
        let total = 0
        const start = performance.now()
        for (let i = 0; i < repeats; i++) total += calculate()
        samples.push((performance.now() - start) * 1_000_000 / repeats)
        assert.equal(total, expected * repeats)
      }
      samples.sort((a, b) => a - b)
      timings.push({ queries: queryCount, variant: name, medianNsPerBatch: Math.round(samples[3]) })
    }
  }
  console.log("Collision tile lookups on " + process.version + " " + process.arch)
  console.table(timings)
}
