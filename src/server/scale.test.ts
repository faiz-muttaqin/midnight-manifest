// G0 card P3, step B1: the shared scale (capacity only), on a simulated clock. Seal semantics are unchanged.
import assert from "node:assert/strict"
import { createServer } from "node:http"
import { test } from "node:test"
import { Server, matchMaker } from "@colyseus/core"
import { Client } from "@colyseus/sdk"
import { WebSocketTransport } from "@colyseus/ws-transport"
import { VERSION } from "../shared/protocol"
import { INTRO_MS, MEETING_MS, SCALE_CHECK_MS, TICK_MS } from "../shared/world"
import { MarketRoom } from "./market-room"

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Sim = any

class SimRoom extends MarketRoom {
  time = 10_000
  protected now() { return this.time }
  protected chooseSmuggler() { return 1 }
}

async function withShift(scale: "single" | "shared", run: (room: Sim, me: Sim, other: Sim, notices: string[]) => void) {
  const http = createServer()
  const server = new Server({ greet: false, gracefullyShutdown: false, transport: new WebSocketTransport({ server: http }) })
  server.define("simulation", SimRoom)
  await server.listen(0, "127.0.0.1")
  const address = http.address()
  assert.ok(address && typeof address !== "string")
  const sdk = await new Client("http://127.0.0.1:" + address.port).create("simulation", { name: "Host", version: VERSION })
  sdk.onMessage("view", () => {})
  sdk.onMessage("notice", () => {})
  try {
    const room: Sim = matchMaker.getLocalRoomById(sdk.roomId)
    const host = room.clients[0]
    const notices: string[] = []
    host.send = (type: string, text: string) => { if (type === "notice") notices.push(text) }
    host.sendBytes = () => {}
    room.configureFlow(host, "classic")
    room.configureScale(host, scale)
    room.toggleReady(host)
    room.startRound(host)
    room.setSimulationInterval()
    advance(room, INTRO_MS)
    for (const player of room.players.values()) if (player.bot) player.bot.decide = () => ({ mask: 0 })
    const me = [...room.players.values()].find((player: Sim) => !player.bot)
    const other = [...room.players.values()].find((player: Sim) => player.bot && player.slot !== 1) ?? [...room.players.values()].find((player: Sim) => player.bot)
    run(room, me, other, notices)
  } finally {
    await sdk.leave()
    await server.gracefullyShutdown(false)
  }
}

function advance(room: Sim, ms: number) {
  for (let elapsed = 0; elapsed < ms; elapsed += TICK_MS) {
    room.time += TICK_MS
    room.tick()
  }
}

function carryAtScale(room: Sim, player: Sim, crate: number) {
  player.position = { ...room.layout.weighhouse }
  player.carry = crate
  player.carryUntil = room.time + 60_000
  room.cargo[crate].carrier = player.slot
  player.actedAt = -Infinity
}

function atPier(room: Sim, player: Sim, pier: "west" | "east") {
  player.position = { ...room.layout.piers[pier] }
  player.actedAt = -Infinity
}


test("G0 scale: the default Weighhouse is unchanged: instant, unlimited", () => withShift("single", (room, me, other) => {
  carryAtScale(room, me, 0)
  carryAtScale(room, other, 1)
  room.interact(me, "weigh", () => {})
  room.interact(other, "weigh", () => {})
  assert.equal(room.cargo[0].checked, true)
  assert.equal(room.cargo[1].checked, true)
  assert.equal(room.viewFor(me).scale, "single")
  assert.deepEqual(room.viewFor(me).scaleState, { busyMs: 0, by: null, queue: 0 })
}))

test("G0 scale: an inspection takes time, serves one crate at a time and has the same result", () => withShift("shared", (room, me, other) => {
  carryAtScale(room, me, 0)
  room.interact(me, "weigh", () => {})
  assert.equal(room.viewFor(me).me.job.action, "check")
  assert.equal(room.cargo[0].checked, false)
  carryAtScale(room, other, 1)
  const view = room.viewFor(me)
  assert.equal(view.scaleState.by, me.slot)
  assert.equal(view.scaleState.queue, 1)
  assert.ok(view.scaleState.busyMs > 0 && view.scaleState.busyMs <= SCALE_CHECK_MS)
  let refused = ""
  room.interact(other, "weigh", (text: string) => { refused = text })
  assert.match(refused, /scale is in use/)
  assert.equal(other.job, null)
  // The same seat cannot start a second timer, and nothing else it does is allowed while it works.
  me.actedAt = -Infinity
  room.interact(me, "weigh", () => {})
  advance(room, SCALE_CHECK_MS - TICK_MS)
  assert.equal(room.cargo[0].checked, false)
  advance(room, TICK_MS)
  assert.equal(room.cargo[0].checked, true, "committed once, after exactly one period")
  assert.equal(room.viewFor(me).scaleState.by, null, "released automatically")
  other.actedAt = -Infinity
  room.interact(other, "weigh", () => {})
  assert.equal(other.job.action, "check", "the next crate is served")
}))

test("G0 scale: a mismatch still records a private finding, and a second inspection replaces the seal", () => withShift("shared", (room, me) => {
  room.cargo[2].seal = "Square"
  room.cargo[2].expectedSeal = "Circle"
  room.cargo[2].alteredAt = "west"
  carryAtScale(room, me, 2)
  room.interact(me, "weigh", () => {})
  advance(room, SCALE_CHECK_MS)
  assert.equal(me.found.crate, 2)
  assert.equal(room.cargo[2].checked, false)
  assert.equal(room.evidence.length, 0, "the finding stays private until it is shared")
  me.actedAt = -Infinity
  room.interact(me, "weigh", () => {})
  advance(room, SCALE_CHECK_MS)
  assert.equal(room.cargo[2].checked, true)
  assert.equal(room.cargo[2].seal, "Circle")
}))

test("G0 scale: walking away, losing the crate, an investigation, a disconnect or a rematch releases the scale", () => withShift("shared", (room, me, other) => {
  carryAtScale(room, me, 0)
  room.interact(me, "weigh", () => {})
  me.position = { x: me.position.x + 4, z: me.position.z }
  advance(room, TICK_MS)
  assert.equal(me.job, null)
  assert.equal(room.viewFor(me).scaleState.by, null)
  assert.equal(room.cargo[0].checked, false, "an interrupted inspection gives no result")

  carryAtScale(room, me, 0)
  room.interact(me, "weigh", () => {})
  room.releaseCargo(me, true)
  advance(room, TICK_MS)
  assert.equal(me.job, null, "losing the crate stops it")

  carryAtScale(room, other, 1)
  room.interact(other, "weigh", () => {})
  other.online = false
  advance(room, TICK_MS)
  assert.equal(other.job, null, "a dropped seat does not hold the scale")
  other.online = true

  carryAtScale(room, me, 0)
  room.interact(me, "weigh", () => {})
  room.evidence.push({ crate: 2, pier: "east", reporter: "Tide" })
  room.startAudit(() => {})
  assert.equal(me.job, null, "an audit stops the inspection")
}))

test("G0 scale: only the host picks the option, in the lobby, and the choice survives a rematch", async () => {
  const http = createServer()
  const server = new Server({ greet: false, gracefullyShutdown: false, transport: new WebSocketTransport({ server: http }) })
  server.define("simulation", SimRoom)
  await server.listen(0, "127.0.0.1")
  const address = http.address()
  assert.ok(address && typeof address !== "string")
  const sdk = await new Client("http://127.0.0.1:" + address.port).create("simulation", { name: "Host", version: VERSION })
  sdk.onMessage("view", () => {})
  try {
    const room: Sim = matchMaker.getLocalRoomById(sdk.roomId)
    const host = room.clients[0]
    host.send = () => {}
    host.sendBytes = () => {}
    room.configureFlow(host, "classic")
    room.configureScale({ sessionId: "nobody", send: () => {} }, "shared")
    assert.equal(room.scale, "single")
    room.configureScale(host, "sideways")
    assert.equal(room.scale, "single")
    room.toggleReady(host)
    room.configureScale(host, "shared")
    assert.equal(room.scale, "shared")
    assert.equal([...room.players.values()].find((player: Sim) => !player.bot).ready, false)
    room.toggleReady(host)
    room.startRound(host)
    room.configureScale(host, "single")
    assert.equal(room.scale, "shared", "locked once the shift starts")
  } finally {
    await sdk.leave()
    await server.gracefullyShutdown(false)
  }
})
