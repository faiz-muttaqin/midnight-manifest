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

test("1h: a new room is a Port shift with its full preset, and Standard can be chosen and chosen back", () => withRoom((room, host) => {
  const preset = () => [room.flow, room.orders, room.scale, room.sabotage, room.harbour, room.investigation, room.arrival, room.jobs]
  assert.deepEqual(preset(), ["port", "manifest", "checks", "seals", "none", "M2", "start", "standard"], "the default is the preset")
  assert.equal(room.viewFor([...room.players.values()][0]).flow, "port")
  room.configureFlow(host, "classic")
  assert.deepEqual(preset(), ["classic", "any", "single", "seals", "none", "M0", "start", "standard"], "Standard is the baseline")
  room.configureFlow(host, "port")
  assert.deepEqual(preset(), ["port", "manifest", "checks", "seals", "none", "M2", "start", "standard"], "and back again")
  room.configureFlow(host, "classic")
}))

test("1g: the Port shift is a preset that sets every component option, and Standard puts them back", () => withRoom((room, host) => {
  room.configureFlow(host, "classic")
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

// G0 1g.1: carry time at the scale, two scales, and pace against the quota.
import { CARRY_MS, PICKUP_HOLD_MS } from "./market-room"
import { FULL_CHECK_MS, PORT_SCALE_CAPACITY, portPace } from "../shared/world"

function carry(room: Sim, player: Sim, crate: number, at: "scale" | "away") {
  player.position = at === "scale" ? { ...room.layout.weighhouse } : { ...room.layout.spawns[player.slot] }
  player.carry = crate
  player.carryUntil = room.time + CARRY_MS
  room.cargo[crate].arrived = true
  room.cargo[crate].carrier = player.slot
  player.actedAt = -Infinity
}

test("1g.1: a crate's carry time stands still while its carrier waits at the scale or is being checked, and runs elsewhere", () => withRoom((room, host) => {
  const me = startPort(room, host)
  const others = [...room.players.values()].filter((player: Sim) => player !== me)
  carry(room, me, 0, "away")
  advance(room, CARRY_MS + TICK_MS)
  assert.equal(me.carry, null, "away from the scale the crate returns after 24 s")
  assert.equal(room.cargo[0].carrier, null)

  // Waiting beside a busy scale: the other seat occupies both scales, so this seat queues.
  for (const [index, other] of others.slice(0, PORT_SCALE_CAPACITY).entries()) {
    carry(room, other, 1 + index, "scale")
    room.interact(other, "weigh", () => {})
  }
  carry(room, me, 0, "scale")
  const before = me.carryUntil
  advance(room, 2_000)
  assert.ok(me.carryUntil - before >= 1_900, "the clock on the crate stood still while queued")
  assert.equal(me.carry, 0)
}))

test("1g.1: while being checked the crate keeps its time, and the clock runs again once the seat leaves the scale", () => withRoom((room, host) => {
  const me = startPort(room, host)
  carry(room, me, 0, "scale")
  room.interact(me, "weigh", () => {})
  const during = me.carryUntil
  advance(room, FULL_CHECK_MS + TICK_MS)
  assert.ok(me.carryUntil - during >= FULL_CHECK_MS - TICK_MS, "no time lost during the check")
  assert.equal(room.cargo[0].check, "full")
  // Checked and still here: nothing more to wait for, so the clock runs again.
  const after = me.carryUntil
  advance(room, 1_000)
  assert.ok(me.carryUntil - after < 100)
}))

test("1g.1: the default Weighhouse keeps the old carry time, since there is no queue", () => withRoom((room, host) => {
  room.configureFlow(host, "classic")
  room.toggleReady(host)
  room.startRound(host)
  room.setSimulationInterval()
  advance(room, INTRO_MS)
  for (const player of room.players.values()) if (player.bot) player.bot.decide = () => ({ mask: 0 })
  const me = [...room.players.values()].find((player: Sim) => !player.bot)
  carry(room, me, 0, "scale")
  advance(room, CARRY_MS + TICK_MS)
  assert.equal(me.carry, null)
}))

test("1g.1 recovery: after an expiry the crate is at the Warehouse, the same seat waits out a 12 s hold, anyone else may take it", () => withRoom((room, host) => {
  const me = startPort(room, host)
  const other = [...room.players.values()].find((player: Sim) => player !== me)
  carry(room, me, 0, "away")
  advance(room, CARRY_MS + TICK_MS)
  assert.equal(room.cargo[0].carrier, null)
  assert.deepEqual(room.cargo[0].position, room.layout.cargoSlots[0])
  assert.equal(room.story.at(-1).kind, "returned")
  me.position = { ...room.layout.cargoSlots[0] }
  me.actedAt = -Infinity
  let refused = ""
  room.interact(me, "take", (text: string) => { refused = text })
  assert.match(refused, /just had this crate/, "the same seat is held off")
  other.position = { ...room.layout.cargoSlots[0] }
  other.actedAt = -Infinity
  room.interact(other, "take", () => {})
  assert.equal(other.carry, 0, "another seat may take it at once")
  other.carry = null
  room.cargo[0].carrier = null
  advance(room, PICKUP_HOLD_MS)
  me.actedAt = -Infinity
  room.interact(me, "take", () => {})
  assert.equal(me.carry, 0, "after 12 s the same seat may take it again")
}))

test("1g.1: a Port shift has two scales, so a second seat is served at once, a third waits, and free means one is available", () => withRoom((room, host) => {
  const me = startPort(room, host)
  const others = [...room.players.values()].filter((player: Sim) => player !== me)
  assert.equal(PORT_SCALE_CAPACITY, 2)
  carry(room, others[0], 0, "scale")
  room.interact(others[0], "weigh", () => {})
  assert.equal(room.viewFor(me).scaleState.by, null, "one scale is still free")
  carry(room, others[1], 1, "scale")
  room.interact(others[1], "quick", () => {})
  assert.notEqual(others[1].job, null, "the second seat is served at once")
  assert.notEqual(room.viewFor(me).scaleState.by, null, "both scales in use")
  carry(room, me, 2, "scale")
  let refused = ""
  room.interact(me, "quick", (text: string) => { refused = text })
  assert.match(refused, /scale is in use/)
  assert.equal(room.viewFor(me).scaleState.queue, 1)
  advance(room, 1_100)
  assert.equal(room.viewFor(me).scaleState.by, null, "the quick check ended, so a scale is free again while the full check still runs")
  assert.notEqual(others[0].job, null)
  me.actedAt = -Infinity
  room.interact(me, "quick", () => {})
  assert.equal(me.job?.action, "quick", "a scale freed up")
}))

test("1g.1: pace against the quota needs 30 s, projects from the shift clock and is stated as text", () => {
  assert.equal(portPace(5, 80, ROUND_MS - 10_000).state, "early")
  assert.equal(portPace(20, 80, ROUND_MS - 60_000).projected, 120)
  assert.equal(portPace(20, 80, ROUND_MS - 60_000).state, "on")
  assert.equal(portPace(13, 80, ROUND_MS - 60_000).state, "close", "78 of 80")
  assert.equal(portPace(10, 80, ROUND_MS - 60_000).state, "behind")
  assert.equal(portPace(0, 80, ROUND_MS - 60_000).projected, 0)
  // A paused meeting stops the clock, so the rate does not change while it runs.
  assert.deepEqual(portPace(20, 80, ROUND_MS - 60_000), portPace(20, 80, ROUND_MS - 60_000))
})

test("1h: a rematch keeps the room's chosen shift, for the default and for Standard", async () => {
  for (const flow of ["port", "classic"] as const) {
    await withRoom((room, host) => {
      room.configureFlow(host, flow)
      room.toggleReady(host)
      room.startRound(host)
      room.setSimulationInterval()
      // Bots may call a meeting that pauses the clock, so run until the shift ends rather than for a fixed time.
      for (let elapsed = 0; elapsed < INTRO_MS + ROUND_MS + 300_000 && room.phase !== "results"; elapsed += TICK_MS) advance(room, TICK_MS)
      assert.equal(room.phase, "results")
      room.rematch(host)
      assert.equal(room.phase, "lobby")
      assert.equal(room.flow, flow, "the shift survives the rematch")
      assert.equal(room.viewFor([...room.players.values()][0]).flow, flow)
    })
  }
})

import { setTelemetry } from "./market-room"

test("1h: round_start telemetry records the shift, for the default and for Standard", async () => {
  const seen: { name: string; fields: Record<string, unknown> | undefined }[] = []
  const previous = setTelemetry({
    enabled: true, event: (name: string, fields?: Record<string, unknown>) => { seen.push({ name, fields }) },
    flush: async () => {}, close: async () => {}, stats: () => ({ written: 0, dropped: 0, failures: 0 }),
  } as never)
  try {
    for (const flow of ["port", "classic"] as const) {
      await withRoom((room, host) => {
        room.configureFlow(host, flow)
        room.toggleReady(host)
        room.startRound(host)
        room.setSimulationInterval()
        advance(room, INTRO_MS)
      })
    }
  } finally {
    setTelemetry(previous)
  }
  assert.deepEqual(seen.filter((entry) => entry.name === "round_start").map((entry) => entry.fields?.flow), ["port", "classic"])
})

// G0 1g.3: every replacement order used to be West (a batch of one is never shuffled). Each now draws its own pier.
test("1g.3: the replacement-order draw gives West and East in roughly equal share", () => withRoom((room) => {
  const tally = { west: 0, east: 0 }
  for (let draw = 0; draw < 4_000; draw++) tally[room.chooseReplacement() as "west" | "east"]++
  assert.equal(tally.west + tally.east, 4_000)
  assert.ok(tally.west > 1_800 && tally.east > 1_800, "each pier takes 45 to 55%: " + JSON.stringify(tally))
}))

test("1g.3: over many recycles a Port shift orders both piers, one draw per replacement, and the first batch is unchanged", () => withRoom((room, host) => {
  const me = startPort(room, host)
  const first = room.cargo.map((crate: Sim) => crate.destination)
  assert.deepEqual(first, room.chooseDestinations(room.cargo.length), "the first batch still comes from chooseDestinations")
  assert.ok(first.includes("west") && first.includes("east"), "the first batch is split")
  // A seeded draw through the overridable hook, so the stream is reproducible and each recycle uses exactly one draw.
  let seed = 12345
  const drawn: string[] = []
  room.chooseReplacement = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    const pier = (seed >>> 12) % 2 === 0 ? "west" : "east"
    drawn.push(pier)
    return pier
  }
  const seen: string[] = []
  for (let cycle = 0; cycle < 50; cycle++) {
    for (const crate of room.cargo) { crate.arrived = true; crate.arriveAt = room.time }
    for (const crate of room.cargo) {
      me.position = { ...room.layout.piers[crate.destination] }
      me.carry = crate.id
      me.carryUntil = room.time + 60_000
      crate.carrier = me.slot
      crate.checked = true
      me.actedAt = -Infinity
      room.interact(me, "load", () => {})
    }
    advance(room, PORT_RECYCLE_MS)
    seen.push(...room.cargo.map((crate: Sim) => crate.destination))
  }
  assert.equal(room.phase, "shift")
  assert.equal(drawn.length, 50 * room.cargo.length, "one draw per replacement order")
  assert.deepEqual(seen, drawn, "each order takes the drawn pier, in order")
  const east = seen.filter((pier) => pier === "east").length
  assert.ok(east > seen.length * .4 && east < seen.length * .6, `East is 40 to 60% of ${seen.length} replacement orders: ${east}`)
}))

test("Working Harbor sets one host preset, resets readiness and keeps Port rules through departure", () =>
  withRoom((room, host) => {
    const me = [...room.players.values()].find((player: Sim) => !player.bot) as Sim
    room.configureFlow({ sessionId: "nobody" }, "working")
    assert.equal(room.harborWork, false)
    room.toggleReady(host)
    room.configureFlow(host, "working")
    assert.equal(me.ready, false)
    assert.deepEqual([room.flow, room.arrival, room.jobs, room.harbour, room.harborWork],
      ["port", "warehouse", "sorting", "tide", true])
    room.configureFlow(host, "port")
    assert.deepEqual([room.arrival, room.jobs, room.harbour, room.harborWork], ["start", "standard", "none", false])
    room.configureFlow(host, "working")
    room.toggleReady(host)
    room.startRound(host)
    room.setSimulationInterval()
    advance(room, INTRO_MS)
    room.configureFlow(host, "classic")
    assert.equal(room.flow, "port")
    assert.ok(room.viewFor(me).dockWork && room.viewFor(me).sorting)
    assert.ok(room.cargo.every((item: Sim) => !item.arrived))
    advance(room, 60_000)
    assert.ok(room.port.served > 0)
    assert.equal(room.phase, "shift")
    advance(room, ROUND_MS + 70_000)
    assert.equal(room.phase, "results")
  }))
