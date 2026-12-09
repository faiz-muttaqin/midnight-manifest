// G0 card P3: the shared scale with quick and full checks, on a simulated clock.
import assert from "node:assert/strict"
import { createServer } from "node:http"
import { test } from "node:test"
import { Server, matchMaker } from "@colyseus/core"
import { Client } from "@colyseus/sdk"
import { WebSocketTransport } from "@colyseus/ws-transport"
import { VERSION } from "../shared/protocol"
import { FULL_CHECK_MS, INTRO_MS, QUICK_CHECK_MS, TICK_MS } from "../shared/world"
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

test("G0 scale: the default Weighhouse is unchanged and has no quick check", () => withShift("single", (room, me) => {
  carryAtScale(room, me, 0)
  let refused = ""
  room.interact(me, "quick", (text: string) => { refused = text })
  assert.match(refused, /closer to the right station/)
  me.actedAt = -Infinity
  room.interact(me, "weigh", () => {})
  assert.equal(room.cargo[0].checked, true, "an instant full check")
  assert.equal(room.viewFor(me).scale, "single")
  assert.deepEqual(room.viewFor(me).scaleLog, [])
  assert.ok(room.viewFor(me).crates.every((crate: Sim) => crate.check === "none"))
}))

test("G0 scale: a full check takes 3 s, a quick check 1 s, and both are public", () => withShift("shared", (room, me) => {
  carryAtScale(room, me, 0)
  room.interact(me, "quick", () => {})
  assert.equal(room.viewFor(me).me.job.action, "quick")
  assert.equal(room.cargo[0].checked, false)
  advance(room, QUICK_CHECK_MS)
  assert.equal(room.cargo[0].check, "quick")
  assert.equal(room.cargo[0].checked, true)
  assert.equal(room.viewFor(me).me.verified, true)
  assert.deepEqual(room.viewFor(me).scaleLog, [{ crate: 0, kind: "quick", slot: me.slot }])

  me.actedAt = -Infinity
  room.interact(me, "weigh", () => {})
  assert.equal(room.viewFor(me).me.job.action, "full")
  advance(room, FULL_CHECK_MS - TICK_MS)
  assert.equal(room.cargo[0].check, "quick")
  advance(room, TICK_MS)
  assert.equal(room.cargo[0].check, "full", "a quick check can be upgraded")
  assert.equal(room.viewFor(me).crates[0].check, "full")
  assert.equal(room.viewFor(me).scaleLog.length, 2)
  me.actedAt = -Infinity
  let refused = ""
  room.interact(me, "weigh", (text: string) => { refused = text })
  assert.match(refused, /already had that check/)
}))

test("G0 scale: one crate at a time, with a queue count, and leaving frees the scale", () => withShift("shared", (room, me, other) => {
  carryAtScale(room, me, 0)
  room.interact(me, "weigh", () => {})
  carryAtScale(room, other, 1)
  const view = room.viewFor(me)
  assert.equal(view.scaleState.by, me.slot)
  assert.equal(view.scaleState.queue, 1)
  assert.ok(view.scaleState.busyMs > 0 && view.scaleState.busyMs <= FULL_CHECK_MS)
  let refused = ""
  room.interact(other, "quick", (text: string) => { refused = text })
  assert.match(refused, /scale is in use/)
  assert.equal(other.job, null)

  // The user steps away: the check stops and the scale is free straight away.
  me.position = { x: me.position.x + 4, z: me.position.z }
  advance(room, TICK_MS)
  assert.equal(me.job, null)
  assert.equal(room.viewFor(me).scaleState.by, null)
  other.actedAt = -Infinity
  room.interact(other, "quick", () => {})
  assert.equal(other.job.action, "quick")
}))

test("G0 scale: a swapped crate that only had a quick check can be loaded, and the Smuggler wins when the ship leaves", () =>
  withShift("shared", (room, me) => {
    // Load the other two crates honestly, then smuggle the third.
    for (const id of [0, 1]) { room.cargo[id].loaded = true }
    room.cargo[2].seal = "Square"
    room.cargo[2].expectedSeal = "Circle"
    room.cargo[2].alteredAt = "west"
    carryAtScale(room, me, 2)
    room.interact(me, "quick", () => {})
    advance(room, QUICK_CHECK_MS)
    atPier(room, me, "west")
    room.interact(me, "load", () => {})
    assert.equal(room.cargo[2].loaded, true)
    assert.equal(room.cargo[2].smuggled, true)
    assert.equal(room.phase, "results")
    assert.equal(room.result.winner, "smuggler")
    assert.match(room.result.reason, /swapped crate aboard/)
  }))

test("G0 scale: a full check catches the swap, and the same crate cannot be loaded until it is replaced", () =>
  withShift("shared", (room, me) => {
    room.cargo[2].seal = "Square"
    room.cargo[2].expectedSeal = "Circle"
    room.cargo[2].alteredAt = "west"
    carryAtScale(room, me, 2)
    room.interact(me, "weigh", () => {})
    advance(room, FULL_CHECK_MS)
    assert.equal(room.cargo[2].check, "none")
    assert.equal(room.cargo[2].checked, false)
    assert.equal(me.found.crate, 2, "the mismatch is recorded as evidence")
    atPier(room, me, "east")
    let refused = ""
    room.interact(me, "load", (text: string) => { refused = text })
    assert.match(refused, /needs verification/)
    // A second full check replaces the seal.
    carryAtScale(room, me, 2)
    room.interact(me, "weigh", () => {})
    advance(room, FULL_CHECK_MS)
    assert.equal(room.cargo[2].check, "full")
    atPier(room, me, "east")
    room.interact(me, "load", () => {})
    assert.equal(room.cargo[2].loaded, true)
    assert.equal(room.cargo[2].smuggled, false)
  }))

test("G0 scale: a swap resets the check, so the crate must pass the scale again", () => withShift("shared", (room, me) => {
  carryAtScale(room, me, 0)
  room.interact(me, "quick", () => {})
  advance(room, QUICK_CHECK_MS)
  assert.equal(room.cargo[0].check, "quick")
  const smuggler = [...room.players.values()].find((player: Sim) => player.role === "smuggler")
  smuggler.position = { ...room.layout.stamps.west }
  smuggler.carry = 0
  smuggler.carryUntil = room.time + 60_000
  me.carry = null
  room.cargo[0].carrier = smuggler.slot
  smuggler.actedAt = -Infinity
  room.interact(smuggler, "stamp", () => {})
  assert.equal(room.cargo[0].check, "none")
  assert.equal(room.cargo[0].checked, false)
}))
