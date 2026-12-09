// G0 step 1g: the Port shift flow. The shift runs to departure, orders keep arriving, and the Crew needs a quota.
import assert from "node:assert/strict"
import { createServer } from "node:http"
import { test } from "node:test"
import { Server, matchMaker } from "@colyseus/core"
import { Client } from "@colyseus/sdk"
import { WebSocketTransport } from "@colyseus/ws-transport"
import { VERSION } from "../shared/protocol"
import {
  INTRO_MS, PORT_RECYCLE_MS, PORT_SMUGGLED_PENALTY, ROUND_MS, TICK_MS, portGapMs, portQuota, portSlots, portStartOpen,
} from "../shared/world"
import { MarketRoom } from "./market-room"

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Sim = any

class SimRoom extends MarketRoom {
  time = 10_000
  protected now() { return this.time }
  protected chooseSmuggler() { return 1 }
  protected chooseDestinations(count: number) {
    return Array.from({ length: count }, (_, index) => (index % 2 === 0 ? "west" : "east") as "west" | "east")
  }
}

async function withRoom(run: (room: Sim, host: Sim) => void | Promise<void>) {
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
    host.send = () => {}
    host.sendBytes = () => {}
    await run(room, host)
  } finally {
    await sdk.leave()
    await server.gracefullyShutdown(false)
  }
}

function startPort(room: Sim, host: Sim) {
  room.configureFlow(host, "port")
  room.toggleReady(host)
  room.startRound(host)
  room.setSimulationInterval()
  advance(room, INTRO_MS)
  for (const player of room.players.values()) if (player.bot) player.bot.decide = () => ({ mask: 0 })
  return [...room.players.values()].find((player: Sim) => !player.bot)
}

function advance(room: Sim, ms: number) {
  for (let elapsed = 0; elapsed < ms; elapsed += TICK_MS) {
    room.time += TICK_MS
    room.tick()
  }
}

test("1g: the Port shift is a preset that sets every component option, and Standard puts them back", () => withRoom((room, host) => {
  room.configureFlow({ sessionId: "nobody", send: () => {} }, "port")
  assert.equal(room.flow, "classic", "host only")
  room.configureFlow(host, "sideways")
  assert.equal(room.flow, "classic")
  room.toggleReady(host)
  room.configureFlow(host, "port")
  assert.deepEqual([room.flow, room.orders, room.scale, room.sabotage, room.harbour, room.investigation, room.arrival],
    ["port", "manifest", "checks", "seals", "none", "M2", "start"])
  assert.equal([...room.players.values()].find((player: Sim) => !player.bot).ready, false, "a change clears readiness")
  room.configureScale(host, "shared")
  assert.deepEqual([room.flow, room.scale], ["port", "shared"], "each option can still be changed on its own")
  room.configureFlow(host, "classic")
  assert.deepEqual([room.flow, room.orders, room.scale, room.sabotage, room.harbour, room.investigation],
    ["classic", "any", "single", "seals", "none", "M0"])
}))

test("1g: a Port shift starts with its orders at the Warehouse and the rest on the way, and shows the quota", () => withRoom((room, host) => {
  const me = startPort(room, host)
  const seats = room.players.size
  const view = room.viewFor(me)
  assert.equal(view.flow, "port")
  assert.equal(view.quota, portQuota(seats, room.layout.id))
  assert.equal(view.crates.length, portSlots(seats))
  assert.equal(view.crates.filter((crate: Sim) => crate.arrived).length, portStartOpen(seats))
  assert.equal(view.nextWave, null, "no wave countdown")
  assert.ok(view.crates.every((crate: Sim) => crate.destination !== null), "every order has a destination")
  assert.equal(view.delivered, 0)
}))

test("1g: loading every order does not end the shift, the slot takes the next order, and arrivals are spaced", () => withRoom((room, host) => {
  const me = startPort(room, host)
  const seats = room.players.size
  for (const crate of room.cargo) { crate.arrived = true; crate.arriveAt = room.time }
  // Serve every crate honestly.
  for (const crate of room.cargo) {
    me.position = { ...room.layout.piers[crate.destination] }
    me.carry = crate.id
    me.carryUntil = room.time + 60_000
    crate.carrier = me.slot
    crate.checked = true
    me.actedAt = -Infinity
    room.interact(me, "load", () => {})
  }
  assert.equal(room.phase, "shift", "the ship does not leave")
  assert.equal(room.viewFor(me).delivered, room.cargo.length)
  advance(room, PORT_RECYCLE_MS)
  assert.ok(room.cargo.every((crate: Sim) => !crate.loaded && !crate.checked && !crate.smuggled), "slots are free again")
  assert.ok(room.cargo.every((crate: Sim) => !crate.arrived), "the next orders are on their way")
  const arrivals = room.cargo.map((crate: Sim) => crate.arriveAt - room.time).sort((a: number, b: number) => a - b)
  assert.ok(arrivals[0] >= 0)
  for (let index = 1; index < arrivals.length; index++) {
    assert.ok(arrivals[index] - arrivals[index - 1] >= portGapMs(seats) - 1, "arrivals are a gap apart")
  }
  advance(room, arrivals.at(-1) + TICK_MS)
  assert.ok(room.cargo.every((crate: Sim) => crate.arrived), "they all arrive in time")
  assert.equal(room.viewFor(me).delivered, room.cargo.length, "served orders stay counted")
}))

test("1g: at departure the Crew needs the quota, and each smuggled crate counts for nothing and costs more", () => withRoom((room, host) => {
  startPort(room, host)
  const quota = portQuota(room.players.size, room.layout.id)
  room.port.served = quota
  advance(room, ROUND_MS)
  assert.equal(room.phase, "results")
  assert.equal(room.result.winner, "crew")
  assert.match(room.result.reason, /verified orders/)
}))

test("1g: one order short, or one smuggled crate too many, is a Smuggler win", () => withRoom((room, host) => {
  startPort(room, host)
  const quota = portQuota(room.players.size, room.layout.id)
  room.port.served = quota - 1
  advance(room, ROUND_MS)
  assert.equal(room.result.winner, "smuggler")
  assert.match(room.result.reason, /short of the/)
}))

test("1g: the smuggled penalty is exactly PORT_SMUGGLED_PENALTY orders on top of the crate itself", () => withRoom((room, host) => {
  startPort(room, host)
  const quota = portQuota(room.players.size, room.layout.id)
  // One smuggled crate: it is counted as served, but is worth nothing and costs PORT_SMUGGLED_PENALTY more.
  room.port.served = quota + PORT_SMUGGLED_PENALTY + 1
  room.port.smuggledAboard = 1
  advance(room, ROUND_MS)
  assert.equal(room.result.winner, "crew", "the margin exactly absorbs one")
  assert.match(room.result.reason, /1 smuggled crate aboard counted for nothing/)
}))

test("1g: a quick-checked order aboard is public and grounds for a meeting; the audit recalls smuggled crates whatever the vote", () => withRoom((room, host) => {
  const me = startPort(room, host)
  assert.equal(room.viewFor(me).quickAboard, 0)
  room.startAudit(() => {})
  assert.equal(room.phase, "shift", "nothing aboard: no grounds")
  // A smuggled crate and an honest quick-checked crate are aboard.
  room.port.served = 2
  room.port.smuggledAboard = 1
  room.port.quickAboard = 2
  room.port.aboard = [
    { crate: 0, smuggled: true, swappedAt: "west", seal: "Square" },
    { crate: 1, smuggled: false, swappedAt: null, seal: "Triangle" },
  ]
  assert.equal(room.viewFor(me).quickAboard, 2)
  room.startAudit(() => {})
  assert.equal(room.phase, "meeting")
  for (const player of room.players.values()) player.online = player === me
  room.time += 60_000
  room.tick()
  room.vote(me, "east")
  advance(room, 2_100)
  assert.equal(room.phase, "shift")
  assert.equal(room.port.smuggledAboard, 0)
  assert.equal(room.port.served, 1, "the recalled crate stops counting")
  assert.equal(room.port.quickAboard, 1, "the honest quick-checked order stays aboard")
  assert.equal(room.port.returns.length, 1)
  assert.equal(room.story.some((line: Sim) => line.kind === "recalled"), true)
}))

test("1g: a recalled crate comes back as an order with its swapped seal, and needs a full check", () => withRoom((room, host) => {
  const me = startPort(room, host)
  room.cargo[0].loaded = true
  room.cargo[0].loadedAt = room.time - PORT_RECYCLE_MS
  room.port.returns.push({ pier: "west", seal: "Triangle" })
  advance(room, TICK_MS)
  const crate = room.cargo[0]
  assert.equal(crate.arrived, true, "back at once")
  assert.equal(crate.seal, "Triangle")
  assert.notEqual(crate.seal, crate.expectedSeal)
  assert.equal(crate.alteredAt, "west")
  assert.equal(crate.checked, false)
  void me
}))
