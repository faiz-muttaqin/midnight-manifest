// B2 pier prep: timed loads, optional preparation, cancellation and pauses, on a simulated clock.
import assert from "node:assert/strict"
import { createServer } from "node:http"
import { test } from "node:test"
import { Server, matchMaker } from "@colyseus/core"
import { Client } from "@colyseus/sdk"
import { WebSocketTransport } from "@colyseus/ws-transport"
import { FISH_WAIT_MS, UNLOAD_MS, WORK_REST_MS, dockWorkPoints } from "../shared/harbor-work"
import { VERSION } from "../shared/protocol"
import { INTRO_MS, MEETING_MS, MEETING_RESULT_MS, PREPARED_MS, PREP_MS, SLOW_LOAD_MS, TICK_MS, MARKET_LAYOUTS, walkable, within } from "../shared/world"
import { MarketRoom } from "./market-room"

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Sim = any

class SimRoom extends MarketRoom {
  time = 10_000
  protected now() { return this.time }
  protected chooseSmuggler() { return 1 }
}

async function withShift(jobs: "standard" | "prep" | "sorting", run: (room: Sim, me: Sim, notices: string[]) => void, harborWork = false) {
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
    room.configureJobs(host, jobs)
    if (harborWork) room.configureHarborWork(host, true)
    room.toggleReady(host)
    room.startRound(host)
    room.setSimulationInterval()
    advance(room, INTRO_MS)
    for (const player of room.players.values()) if (player.bot) player.bot.decide = () => ({ mask: 0 })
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

/** Puts a verified crate in the player's hands at West Pier. */
function verifiedAtWestPier(room: Sim, me: Sim, crate = 0) {
  me.position = { ...room.layout.piers.west }
  me.carry = crate
  me.carryUntil = room.time + 20_000
  room.cargo[crate].carrier = me.slot
  room.cargo[crate].checked = true
  me.actedAt = -Infinity
}

test("B2: loading at an unprepared pier is a timed job that stops if you leave", () => withShift("prep", (room, me, notices) => {
  verifiedAtWestPier(room, me)
  room.interact(me, "load", () => {})
  assert.equal(room.cargo[0].loaded, false)
  assert.equal(room.viewFor(me).me.job.action, "load")
  me.actedAt = -Infinity
  room.interact(me, "drop", () => {})
  assert.equal(me.carry, 0, "no other action while busy")
  advance(room, SLOW_LOAD_MS - TICK_MS)
  assert.equal(room.cargo[0].loaded, false)
  advance(room, TICK_MS)
  assert.equal(room.cargo[0].loaded, true)
  assert.equal(me.deliveries, 1)

  verifiedAtWestPier(room, me, 1)
  room.interact(me, "load", () => {})
  me.position = { x: me.position.x + 3, z: me.position.z }
  advance(room, TICK_MS)
  assert.equal(me.job, null)
  assert.equal(room.cargo[1].loaded, false)
  assert.equal(notices.at(-1), "Loading stopped.")
}))

test("B2: anyone with empty hands can prepare a pier, which then loads instantly until it expires", () => withShift("prep", (room, me) => {
  me.position = { ...room.layout.piers.west }
  room.interact(me, "prep", () => {})
  advance(room, PREP_MS)
  assert.equal(me.job, null)
  assert.ok(room.viewFor(me).preparedMs.west > PREPARED_MS - 200)
  assert.equal(room.story.at(-1).kind, "prepared")
  me.actedAt = -Infinity
  let refused = ""
  room.interact(me, "prep", (text: string) => { refused = text })
  assert.match(refused, /already prepared/)

  verifiedAtWestPier(room, me)
  room.interact(me, "load", () => {})
  assert.equal(room.cargo[0].loaded, true, "prepared pier loads instantly")
  advance(room, PREPARED_MS)
  assert.equal(room.viewFor(me).preparedMs.west, 0)
  verifiedAtWestPier(room, me, 1)
  room.interact(me, "load", () => {})
  assert.equal(room.cargo[1].loaded, false, "expired preparation means a timed load again")
}))

test("B2: preparing needs empty hands; an investigation cancels jobs; a paused meeting keeps preparation time", () => withShift("prep", (room, me) => {
  verifiedAtWestPier(room, me)
  let refused = ""
  room.interact(me, "prep", (text: string) => { refused = text })
  assert.match(refused, /Set your crate down/)
  me.actedAt = -Infinity
  room.interact(me, "load", () => {})
  room.evidence.push({ crate: 2, pier: "east", reporter: "Tide" })
  room.investigation = "M2"
  room.prepared.east = room.time + 10_000
  const left = room.viewFor(me).preparedMs.east
  room.startAudit(() => {})
  assert.equal(room.phase, "meeting")
  assert.equal(me.job, null, "the meeting cancels the timed load")
  for (const player of room.players.values()) player.online = player === me
  room.time += MEETING_MS
  room.tick()
  room.vote(me, "west")
  advance(room, MEETING_RESULT_MS)
  assert.equal(room.phase, "shift")
  assert.ok(Math.abs(room.viewFor(me).preparedMs.east - left) <= TICK_MS * 2, "a paused meeting does not spend preparation time")
}))

test("B2: standard jobs keep instant loading and ignore prep", () => withShift("standard", (room, me) => {
  me.position = { ...room.layout.piers.west }
  room.interact(me, "prep", () => {})
  assert.equal(me.job, null)
  verifiedAtWestPier(room, me)
  room.interact(me, "load", () => {})
  assert.equal(room.cargo[0].loaded, true)
}))


test("sorting validates distance and labels, then prepares a pier once", () => withShift("sorting", (room, me, notices) => {
  const first = room.viewFor(me).sorting
  assert.ok(first)
  room.sortCargo(me, { id: first.id, destination: first.destination }, (text: string) => notices.push(text))
  assert.match(notices.at(-1)!, /Stand at the sorting stall/)
  assert.equal(room.viewFor(me).sorting.id, first.id)

  room.time += 200
  me.position = { ...room.layout.stamps.west }
  const wrong = first.destination === "west" ? "east" : "west"
  room.sortCargo(me, { id: first.id, destination: wrong }, (text: string) => notices.push(text))
  assert.match(notices.at(-1)!, /other tray/)
  assert.equal(room.viewFor(me).preparedMs[first.destination], 0)

  room.time += 200
  me.carry = 0
  room.sortCargo(me, { id: first.id, destination: first.destination }, (text: string) => notices.push(text))
  assert.equal(room.viewFor(me).preparedMs[first.destination], 0)
  me.carry = null

  room.time += 200
  room.sortCargo(me, { id: first.id, destination: first.destination }, (text: string) => notices.push(text))
  assert.ok(room.viewFor(me).preparedMs[first.destination] > PREPARED_MS - 200)
  const next = room.viewFor(me).sorting
  assert.notEqual(next.id, first.id)
  assert.equal(next.destination, wrong)
  const storyCount = room.story.length
  const teammate: Sim = [...room.players.values()].find((player: Sim) => player.slot !== me.slot)
  teammate.position = { ...room.layout.stamps.west }
  assert.equal(room.viewFor(teammate).sorting.id, next.id, "other seats see the same current label")
  room.sortCargo(teammate, { id: first.id, destination: first.destination }, () => {})
  room.sortCargo(me, { id: first.id, destination: first.destination }, () => {})
  room.sortCargo(me, { id: next.id, destination: "invalid" }, () => {})
  assert.equal(room.story.length, storyCount)
  assert.equal(room.viewFor(me).sorting.id, next.id)

  room.time += 200
  room.closure = { pier: next.destination, until: room.time + 1_000 }
  room.sortCargo(me, { id: next.id, destination: next.destination }, (text: string) => notices.push(text))
  assert.match(notices.at(-1)!, /unavailable/)
  assert.equal(room.viewFor(me).sorting.id, next.id)
}))

test("sorting is disabled in a standard shift", () => withShift("standard", (room, me) => {
  assert.equal(room.viewFor(me).sorting, null)
  room.sortCargo(me, { id: "fake", destination: "west" }, () => {})
  assert.equal(room.viewFor(me).preparedMs.west, 0)
}))


test("Harbor work: landing and fishing positions are reachable and separate from loading", () => {
  for (const layout of MARKET_LAYOUTS) {
    const points = dockWorkPoints(layout)
    assert.ok(walkable(points.unload.x, points.unload.z, layout))
    assert.ok(walkable(points.fishing.x, points.fishing.z, layout))
    assert.ok(!within(points.unload, layout.piers.west))
    assert.ok(!within(points.fishing, layout.piers.east))
  }
})

test("Harbor work: a cast can be left and recovered once by another player", () => withShift("standard", (room, me) => {
  const points = dockWorkPoints(room.layout)
  const other = [...room.players.values()].find((player: Sim) => player !== me) as Sim
  const act = (player: Sim, kind: string) => {
    player.actedAt = -Infinity
    room.interact(player, kind, () => {})
  }
  me.position = room.layout.warehouse
  act(me, "cast")
  assert.equal(room.viewFor(me).dockWork.fishing.state, "available")
  me.position = points.fishing
  act(me, "cast")
  assert.equal(room.viewFor(me).dockWork.fishing.ms, FISH_WAIT_MS)
  act(me, "reel")
  assert.equal(room.viewFor(me).dockWork.catches, 0)
  me.position = room.layout.warehouse
  advance(room, FISH_WAIT_MS)
  assert.equal(room.viewFor(other).dockWork.fishing.state, "ready")
  other.position = points.fishing
  act(other, "reel")
  act(other, "reel")
  assert.equal(room.viewFor(me).dockWork.catches, 1)
  assert.equal(room.viewFor(me).dockWork.contribution, 0)
  assert.equal(room.viewFor(other).dockWork.contribution, 1)
  advance(room, WORK_REST_MS)
  assert.equal(room.viewFor(me).dockWork.fishing.state, "available")
}, true))

test("Harbor work: unloading reserves the landing, cancels on departure and credits only a completed job", () =>
  withShift("standard", (room, me) => {
    const points = dockWorkPoints(room.layout)
    const other = [...room.players.values()].find((player: Sim) => player !== me) as Sim
    const unload = (player: Sim) => {
      player.actedAt = -Infinity
      room.interact(player, "unload", () => {})
    }
    me.position = other.position = points.unload
    me.carry = 0
    unload(me)
    assert.equal(room.viewFor(me).dockWork.unload.state, "available")
    me.carry = null
    unload(me)
    unload(other)
    assert.equal(room.viewFor(me).dockWork.unload.by, me.slot)
    advance(room, UNLOAD_MS - TICK_MS)
    me.position = room.layout.warehouse
    advance(room, TICK_MS)
    assert.equal(room.viewFor(me).dockWork.unloaded, 0)
    unload(other)
    advance(room, UNLOAD_MS)
    assert.equal(room.viewFor(me).dockWork.unloaded, 1)
    assert.equal(room.viewFor(other).dockWork.contribution, 1)
    assert.equal(room.viewFor(me).delivered, 0)
  }, true))
