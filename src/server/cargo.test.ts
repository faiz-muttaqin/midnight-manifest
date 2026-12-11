// G0 experiments: cargo arrival waves (O1) and manifest orders (O2), on a simulated clock.
import assert from "node:assert/strict"
import { createServer } from "node:http"
import { test } from "node:test"
import { Server, matchMaker } from "@colyseus/core"
import { Client } from "@colyseus/sdk"
import { WebSocketTransport } from "@colyseus/ws-transport"
import { VERSION } from "../shared/protocol"
import { INTRO_MS, MEETING_MS, MEETING_RESULT_MS, TICK_MS, WAVE_AT_MS, cargoCount, waveOf } from "../shared/world"
import { MarketRoom } from "./market-room"

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Sim = any

class SimRoom extends MarketRoom {
  time = 10_000
  protected now() { return this.time }
  protected chooseSmuggler() { return 1 }
  /** Fixed so tests know the order: crate 0 West, crate 1 East, crate 2 West. */
  protected chooseDestinations(count: number) {
    return Array.from({ length: count }, (_, index) => (index % 2 === 0 ? "west" : "east") as "west" | "east")
  }
}

type Options = { botsActive?: boolean; flow?: "classic" | "port"; arrival?: "start" | "waves" | "warehouse"; orders?: "any" | "manifest"; investigation?: "M0" | "M2"; cargo?: "baseline" | "scaled" }

async function withShift(options: Options, run: (room: Sim, me: Sim, notices: string[]) => void) {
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
    room.configureFlow(host, options.flow ?? "classic")
    if (options.arrival) room.configureArrival(host, options.arrival)
    if (options.orders) room.configureOrders(host, options.orders)
    if (options.investigation) room.configureInvestigation(host, options.investigation)
    if (options.cargo) room.configureCargo(host, options.cargo)
    room.toggleReady(host)
    room.startRound(host)
    room.setSimulationInterval()
    advance(room, INTRO_MS)
    if (!options.botsActive) for (const player of room.players.values()) if (player.bot) player.bot.decide = () => ({ mask: 0 })
    const me = [...room.players.values()].find((player: Sim) => !player.bot)
    run(room, me, notices)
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

/** Puts a verified crate in the player's hands at a pier. */
function verifiedAt(room: Sim, me: Sim, pier: "west" | "east", crate: number) {
  me.position = { ...room.layout.piers[pier] }
  me.carry = crate
  me.carryUntil = room.time + 20_000
  room.cargo[crate].carrier = me.slot
  room.cargo[crate].checked = true
  me.actedAt = -Infinity
}

test("G0: waves split the crates as evenly as possible, earlier waves first, and total follows the cargo profile", () => {
  for (let count = 3; count <= 8; count++) {
    const waves = Array.from({ length: count }, (_, index) => waveOf(index, count))
    assert.deepEqual(waves, [...waves].sort((a, b) => a - b), "crate order follows wave order")
    const sizes = WAVE_AT_MS.map((_, wave) => waves.filter((entry) => entry === wave).length)
    assert.equal(sizes.reduce((a, b) => a + b, 0), count)
    assert.ok(Math.max(...sizes) - Math.min(...sizes) <= 1, JSON.stringify({ count, sizes }))
    assert.ok(sizes[0] >= sizes[2], "the first wave is never the smallest")
  }
  assert.deepEqual(WAVE_AT_MS[0], 0, "the first wave is there when the shift starts")
  assert.deepEqual([4, 8].map((seats) => cargoCount("scaled", seats)), [4, 8])
})

test("G0: the default keeps every crate at the Warehouse, any pier, and no countdown", () => withShift({}, (room, me) => {
  const view = room.viewFor(me)
  assert.equal(view.arrival, "start")
  assert.equal(view.orders, "any")
  assert.equal(view.nextWave, null)
  assert.ok(view.crates.every((crate: Sim) => crate.arrived && crate.destination === null))
  verifiedAt(room, me, "east", 0)
  room.interact(me, "load", () => {})
  assert.equal(room.cargo[0].loaded, true)
}))

test("G0: waves bring cargo in over the shift, with a countdown, a notice and no taking early", () => withShift({ arrival: "waves" }, (room, me, notices) => {
  let view = room.viewFor(me)
  assert.deepEqual(view.crates.map((crate: Sim) => crate.arrived), [true, false, false])
  assert.equal(view.nextWave.count, 1)
  assert.ok(Math.abs(view.nextWave.inMs - WAVE_AT_MS[1]) <= TICK_MS, "countdown to the second wave")

  // A crate that has not arrived cannot be taken, even standing on its slot.
  me.position = { ...room.cargo[1].position }
  let refused = ""
  room.interact(me, "take", (text: string) => { refused = text })
  assert.match(refused, /closer to an available crate/)
  assert.equal(me.carry, null)

  // The round cannot end while cargo is still to come, even with every arrived crate loaded.
  verifiedAt(room, me, "west", 0)
  room.interact(me, "load", () => {})
  assert.equal(room.cargo[0].loaded, true)
  assert.equal(room.phase, "shift")

  advance(room, WAVE_AT_MS[1] - TICK_MS)
  assert.equal(room.cargo[1].arrived, false)
  advance(room, 2 * TICK_MS)
  assert.equal(room.cargo[1].arrived, true)
  assert.equal(notices.at(-1), "Cargo arrived: 1 crate at the Warehouse.")
  view = room.viewFor(me)
  assert.equal(view.nextWave.count, 1)
  me.position = { ...room.cargo[1].position }
  me.actedAt = -Infinity
  room.interact(me, "take", () => {})
  assert.equal(me.carry, 1)

  advance(room, WAVE_AT_MS[2] - WAVE_AT_MS[1])
  assert.equal(room.cargo[2].arrived, true)
  assert.equal(room.viewFor(me).nextWave, null)
}))

test("G0: a paused meeting (M2) does not spend the time until the next wave", () => withShift({ arrival: "waves", investigation: "M2" }, (room, me) => {
  advance(room, 60_000)
  const before = room.viewFor(me).nextWave.inMs
  room.evidence.push({ crate: 2, pier: "east", reporter: "Tide" })
  room.startAudit(() => {})
  assert.equal(room.phase, "meeting")
  for (const player of room.players.values()) player.online = player === me
  room.time += MEETING_MS
  room.tick()
  room.vote(me, "west")
  advance(room, MEETING_RESULT_MS)
  assert.equal(room.phase, "shift")
  assert.equal(room.cargo[1].arrived, false, "the wave did not arrive during the pause")
  assert.ok(Math.abs(room.viewFor(me).nextWave.inMs - before) <= TICK_MS * 3)
}))

test("G0: manifest orders give every crate a destination, and the other pier refuses it with the reason", () => withShift({ orders: "manifest" }, (room, me) => {
  const view = room.viewFor(me)
  assert.deepEqual(view.crates.map((crate: Sim) => crate.destination), ["west", "east", "west"])
  verifiedAt(room, me, "east", 0)
  let refused = ""
  room.interact(me, "load", (text: string) => { refused = text })
  assert.equal(room.cargo[0].loaded, false)
  assert.match(refused, /ordered to West Pier\. East Pier cannot take it/)
  assert.equal(me.carry, 0, "the crate stays in hand")

  verifiedAt(room, me, "west", 0)
  room.interact(me, "load", () => {})
  assert.equal(room.cargo[0].loaded, true)
  verifiedAt(room, me, "east", 1)
  room.interact(me, "load", () => {})
  assert.equal(room.cargo[1].loaded, true)
}))

test("G0: waves and orders are independent options, and the destination is public, not a role secret", () =>
  withShift({ arrival: "waves", orders: "manifest" }, (room, me) => {
    const mine = room.viewFor(me)
    const other = room.viewFor([...room.players.values()].find((player: Sim) => player !== me))
    assert.deepEqual(mine.crates.map((crate: Sim) => crate.destination), other.crates.map((crate: Sim) => crate.destination))
    assert.equal(mine.arrival, "waves")
    assert.equal(mine.orders, "manifest")
  }))

test("G0: only the host can change the options, only in the lobby, and a change clears readiness", async () => {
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
    const stranger = { sessionId: "nobody", send: () => {} }
    room.configureArrival(stranger, "waves")
    room.configureOrders(stranger, "manifest")
    assert.deepEqual([room.arrival, room.orders], ["start", "any"])
    room.configureArrival(host, "waves")
    room.configureOrders(host, "manifest")
    room.configureArrival(host, "sideways")
    room.configureOrders(host, 3)
    assert.deepEqual([room.arrival, room.orders], ["waves", "manifest"])
    room.toggleReady(host)
    assert.equal([...room.players.values()].find((player: Sim) => !player.bot).ready, true)
    room.configureOrders(host, "any")
    assert.equal([...room.players.values()].find((player: Sim) => !player.bot).ready, false)
    room.toggleReady(host)
    room.startRound(host)
    room.configureArrival(host, "start")
    assert.equal(room.arrival, "waves", "locked once the shift starts")
  } finally {
    await sdk.leave()
    await server.gracefullyShutdown(false)
  }
})


test("Warehouse pickup: server validates location, hands, stock and competing players", () =>
  withShift({ arrival: "warehouse" }, (room, me) => {
    assert.equal(room.viewFor(me).warehouseStock, 3)
    assert.equal(room.viewFor(me).nextWave, null)
    assert.ok(room.cargo.every((crate: Sim) => !crate.arrived))
    let notice = ""
    me.position = { ...room.layout.piers.west }
    room.interact(me, "collect", (text: string) => { notice = text })
    assert.match(notice, /closer to the Warehouse/)
    assert.equal(me.carry, null)
    me.actedAt = -Infinity
    me.position = { ...room.layout.warehouse }
    room.interact(me, "collect", () => {})
    assert.equal(me.carry, 0)
    assert.equal(room.cargo[0].carrier, me.slot)
    assert.equal(room.viewFor(me).warehouseStock, 2)
    me.actedAt = -Infinity
    room.interact(me, "collect", (text: string) => { notice = text })
    assert.match(notice, /Set your crate down/)
    const other = [...room.players.values()].find((player: Sim) => player !== me) as Sim
    other.position = { ...room.layout.warehouse }
    other.actedAt = -Infinity
    room.interact(other, "collect", () => {})
    assert.equal(other.carry, 1)
    assert.notEqual(other.carry, me.carry)
    room.releaseCargo(me, true)
    assert.equal(room.cargo[0].arrived, false)
    assert.equal(room.viewFor(me).warehouseStock, 2)
    me.pickupHold = { crate: 0, until: room.time + 12000 }
    room.cargo[2].loaded = true
    me.actedAt = -Infinity
    room.interact(me, "collect", (text: string) => { notice = text })
    assert.match(notice, /Let someone else/)
    assert.equal(me.carry, null)
    advance(room, 12_100)
    me.actedAt = -Infinity
    room.interact(me, "collect", () => {})
    assert.equal(me.carry, 0)
  }))

test("Warehouse pickup: Port replacements and recalls return to stock without appearing on the dock", () =>
  withShift({ flow: "port", arrival: "warehouse", orders: "any" }, (room, me) => {
    const total = room.cargo.length
    me.position = { ...room.layout.warehouse }
    room.interact(me, "collect", () => {})
    assert.equal(room.viewFor(me).warehouseStock, total - 1)
    me.position = { ...room.layout.piers.west }
    room.cargo[0].checked = true
    room.cargo[0].check = "full"
    me.actedAt = -Infinity
    room.interact(me, "load", () => {})
    assert.equal(room.cargo[0].loaded, true)
    advance(room, 1600)
    assert.equal(room.cargo[0].loaded, false)
    assert.equal(room.cargo[0].arrived, false)
    assert.equal(room.viewFor(me).warehouseStock, total)
    advance(room, 40_000)
    assert.ok(room.cargo.every((crate: Sim) => !crate.arrived), "no timed dock spawns")
    room.cargo[0].loaded = true
    room.cargo[0].loadedAt = room.time - 2000
    room.port.returns.push({ seal: "Triangle", pier: "west" })
    room.advancePort(room.time)
    assert.equal(room.cargo[0].arrived, false)
    assert.equal(room.cargo[0].seal, "Triangle")
    assert.equal(room.cargo[0].alteredAt, "west")
  }))


test("Warehouse pickup: bots can collect orders through the normal station interaction", () =>
  withShift({ flow: "port", arrival: "warehouse", botsActive: true }, (room, me) => {
    advance(room, 60_000)
    assert.ok(room.port.served > 0, "bots should collect, check and load orders")
    assert.ok(room.viewFor(me).warehouseStock >= 0)
  }))

test("Dispatch tickets respect per-seat holds, distance, competition and destination", () =>
  withShift({ arrival: "warehouse", orders: "manifest" }, (room, me) => {
    const other = [...room.players.values()].find((player: Sim) => player !== me) as Sim
    const collect = (seat: Sim, action: string) => {
      seat.actedAt = -Infinity
      room.interact(seat, action, () => {})
    }
    assert.deepEqual(room.viewFor(me).warehouseOffers, { west: 2, east: 1 })
    collect(me, "collectEast")
    assert.equal(me.carry, null, "too far away")
    me.position = other.position = room.layout.warehouse
    collect(me, "collectEast")
    assert.equal(me.carry, 1)
    collect(me, "collectWest")
    assert.equal(me.carry, 1, "hands full")
    collect(other, "collectEast")
    assert.equal(other.carry, null, "a sold-out ticket never substitutes the other pier")
    room.releaseCargo(me, true)
    me.pickupHold = { crate: 1, until: room.time + 12000 }
    assert.deepEqual(room.viewFor(me).warehouseOffers, { west: 2, east: 0 })
    assert.deepEqual(room.viewFor(other).warehouseOffers, { west: 2, east: 1 })
    collect(me, "collectEast")
    assert.equal(me.carry, null)
    collect(other, "collectEast")
    assert.equal(other.carry, 1)
    collect(me, "collectWest")
    assert.equal(me.carry, 0)
  }))
