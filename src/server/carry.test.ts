// G0 1g.2: the carrier sees how long their crate has left, in every shift flow.
import assert from "node:assert/strict"
import { createServer } from "node:http"
import { test } from "node:test"
import { Server, matchMaker } from "@colyseus/core"
import { Client } from "@colyseus/sdk"
import { WebSocketTransport } from "@colyseus/ws-transport"
import { VERSION } from "../shared/protocol"
import { CARRY_MS, CARRY_WARN_MS, INTRO_MS, TICK_MS } from "../shared/world"
import { MarketRoom } from "./market-room"

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Sim = any

class SimRoom extends MarketRoom {
  time = 10_000
  protected now() { return this.time }
  protected chooseSmuggler() { return 1 }
}

async function withShift(flow: "classic" | "port", run: (room: Sim, me: Sim, notices: string[]) => void) {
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
    let views = 0
    host.send = (type: string, payload: unknown) => { if (type === "notice") notices.push(String(payload)); if (type === "view") views++ }
    host.sendBytes = () => {}
    room.configureFlow(host, flow)
    room.toggleReady(host)
    room.startRound(host)
    room.setSimulationInterval()
    advance(room, INTRO_MS)
    for (const player of room.players.values()) if (player.bot) player.bot.decide = () => ({ mask: 0 })
    const me = [...room.players.values()].find((player: Sim) => !player.bot)
    me.views = () => views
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

function pickUp(room: Sim, me: Sim, crate = 0) {
  room.cargo[crate].arrived = true
  me.position = { ...room.cargo[crate].position }
  me.actedAt = -Infinity
  room.interact(me, "take", () => {})
  assert.equal(me.carry, crate)
}

for (const flow of ["classic", "port"] as const) {
  test("1g.2 (" + flow + "): only the carrier gets the remaining carry time, and it runs down", () => withShift(flow, (room, me) => {
    const other = [...room.players.values()].find((player: Sim) => player !== me)
    assert.equal(room.viewFor(me).me.carryMs, null, "nothing carried")
    pickUp(room, me)
    assert.equal(room.viewFor(me).me.carryMs, CARRY_MS)
    assert.equal(room.viewFor(me).me.carryPause, null)
    assert.equal(room.viewFor(other).me.carryMs, null, "another seat's view has no carry time for your crate")
    assert.ok(!JSON.stringify(room.viewFor(other)).includes('"carryMs":' + CARRY_MS), "nor anywhere else in it")
    advance(room, 5_000)
    assert.ok(Math.abs(room.viewFor(me).me.carryMs - (CARRY_MS - 5_000)) <= TICK_MS)
  }))

  test("1g.2 (" + flow + "): one warning at 8 s left, with the seconds, and none again; a new crate gets a new one", () => withShift(flow, (room, me, notices) => {
    pickUp(room, me)
    notices.length = 0
    advance(room, CARRY_MS - CARRY_WARN_MS - 500)
    assert.equal(notices.filter((text) => /goes back to the Warehouse/.test(text)).length, 0, "not yet")
    advance(room, 1_000)
    const warnings = notices.filter((text) => /goes back to the Warehouse in \d+ s/.test(text))
    assert.equal(warnings.length, 1)
    assert.match(warnings[0], /in 8 s|in 7 s/)
    advance(room, 3_000)
    assert.equal(notices.filter((text) => /goes back to the Warehouse in/.test(text)).length, 1, "only once")
    // Drop it, take it again after the hold: a fresh crate warns again.
    me.actedAt = -Infinity
    room.interact(me, "drop", () => {})
    notices.length = 0
    room.cargo[1].arrived = true
    pickUp(room, me, 1)
    advance(room, CARRY_MS - CARRY_WARN_MS + 500)
    assert.equal(notices.filter((text) => /goes back to the Warehouse in/.test(text)).length, 1)
  }))
}

test("1g.2: the carry time says it is paused at the scale, stands still there, and the pause is published when it starts and ends", () => withShift("port", (room, me) => {
  pickUp(room, me)
  advance(room, 6_000)
  const before = room.viewFor(me).me.carryMs
  const viewsBefore = me.views()
  me.position = { ...room.layout.weighhouse }
  advance(room, TICK_MS)
  assert.ok(me.views() > viewsBefore, "entering the scale publishes the pause")
  assert.equal(room.viewFor(me).me.carryPause, "scale")
  advance(room, 6_000)
  assert.ok(Math.abs(room.viewFor(me).me.carryMs - before) <= TICK_MS * 2, "the time stood still")
  const viewsAtScale = me.views()
  me.position = { x: me.position.x + 4, z: me.position.z }
  advance(room, TICK_MS)
  assert.ok(me.views() > viewsAtScale, "leaving publishes it too")
  assert.equal(room.viewFor(me).me.carryPause, null)
  advance(room, 2_000)
  assert.ok(room.viewFor(me).me.carryMs < before - 1_900, "and it runs again")
}))

test("1g.2: the carry time stands still during an audit or meeting, and while the tide holds a pier", () => withShift("port", (room, me) => {
  pickUp(room, me)
  advance(room, 4_000)
  room.evidence.push({ crate: 2, pier: "east", reporter: "Tide" })
  const before = room.viewFor(me).me.carryMs
  room.startAudit(() => {})
  assert.equal(room.phase, "meeting")
  advance(room, 10_000)
  const view = room.viewFor(me).me
  assert.equal(view.carryPause, "meeting")
  assert.ok(Math.abs(view.carryMs - before) <= TICK_MS * 2, "frozen at the moment it began")

  room.phase = "shift"
  room.meeting = null
  room.tide = { pier: "west", stage: "closed", warnAt: 0, startAt: 0, until: room.time + 20_000, lastAt: room.time }
  assert.equal(room.viewFor(me).me.carryPause, "tide")
}))

test("1g.2: the view carries the field with the expected type for a seat that carries nothing", () => withShift("classic", (room, me) => {
  const view = room.viewFor(me).me
  assert.equal(view.carryMs, null)
  assert.equal(view.carryPause, null)
  assert.equal(VERSION, 18)
}))
