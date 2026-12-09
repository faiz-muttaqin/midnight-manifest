// P6 experiment: the tide window harbour event, on a simulated clock.
import assert from "node:assert/strict"
import { createServer } from "node:http"
import { test } from "node:test"
import { Server, matchMaker } from "@colyseus/core"
import { Client } from "@colyseus/sdk"
import { WebSocketTransport } from "@colyseus/ws-transport"
import { VERSION } from "../shared/protocol"
import {
  CLOSURE_MS, INTRO_MS, MEETING_MS, ROUND_MS, TICK_MS, TIDE_CLOSE_MS, TIDE_EARLIEST_MS, TIDE_LATEST_MS, TIDE_WARN_MS,
} from "../shared/world"
import { MarketRoom } from "./market-room"

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Sim = any

/** The window is fixed so tests know when each stage begins: warning at 20 s, closure at 40 s, reopening at 55 s. */
const START_MS = 40_000

class SimRoom extends MarketRoom {
  time = 10_000
  protected now() { return this.time }
  protected chooseSmuggler() { return 1 }
  protected chooseTide() { return { pier: "west" as const, startMs: START_MS } }
}

async function withShift(
  options: { harbour?: "none" | "tide"; investigation?: "M0" | "M2" },
  run: (room: Sim, me: Sim, notices: string[], host: Sim) => void,
) {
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
    if (options.harbour) room.configureHarbour(host, options.harbour)
    if (options.investigation) room.configureInvestigation(host, options.investigation)
    room.toggleReady(host)
    room.startRound(host)
    room.setSimulationInterval()
    advance(room, INTRO_MS)
    for (const player of room.players.values()) if (player.bot) player.bot.decide = () => ({ mask: 0 })
    const me = [...room.players.values()].find((player: Sim) => !player.bot)
    run(room, me, notices, host)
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

test("P6: the real schedule starts no earlier than 30 s and ends well before departure, on either pier", () => {
  const choose = (MarketRoom.prototype as Sim).chooseTide
  const starts = new Set<number>()
  const piers = new Set<string>()
  for (let index = 0; index < 400; index++) {
    const { pier, startMs } = choose.call({})
    assert.ok(startMs >= TIDE_EARLIEST_MS && startMs <= TIDE_LATEST_MS, "start " + startMs)
    assert.equal(startMs % 1_000, 0)
    starts.add(startMs)
    piers.add(pier)
  }
  assert.ok(starts.size > 20, "the start time varies between shifts")
  assert.deepEqual([...piers].sort(), ["east", "west"])
  assert.ok(TIDE_EARLIEST_MS >= 30_000)
  assert.ok(TIDE_LATEST_MS + TIDE_CLOSE_MS <= ROUND_MS - 30_000, "the pier reopens at least 30 s before departure")
})

test("P6: the default has no harbour event, no gauge and no closure", () => withShift({}, (room, me) => {
  assert.equal(room.viewFor(me).harbour, "none")
  advance(room, START_MS + TIDE_CLOSE_MS + 5_000)
  const view = room.viewFor(me)
  assert.equal(view.tide, null)
  assert.equal(view.closedPier, null)
  assert.equal(room.story.some((line: Sim) => line.kind === "tide" || line.kind === "reopened"), false)
}))

test("P6: the tide is hidden, then warned 20 s ahead, then closes one pier and reopens by itself", () =>
  withShift({ harbour: "tide" }, (room, me, notices) => {
    const view = () => room.viewFor(me)
    assert.equal(view().harbour, "tide")
    // Nothing is visible before the warning, so the schedule cannot be read from the view.
    advance(room, START_MS - TIDE_WARN_MS - TICK_MS)
    assert.equal(view().tide, null)
    assert.equal(notices.length, 0)

    advance(room, TICK_MS)
    assert.deepEqual([view().tide.pier, view().tide.stage], ["west", "warning"])
    assert.ok(Math.abs(view().tide.ms - TIDE_WARN_MS) <= TICK_MS, "20 s ahead")
    assert.equal(view().closedPier, null, "still open during the warning")
    assert.match(notices.at(-1)!, /West Pier closes for the tide in 20 seconds/)
    // A pier that is only about to close still takes crates.
    verifiedAt(room, me, "west", 0)
    room.interact(me, "load", () => {})
    assert.equal(room.cargo[0].loaded, true)

    advance(room, TIDE_WARN_MS)
    assert.deepEqual([view().tide.pier, view().tide.stage], ["west", "closed"])
    assert.equal(view().closedPier, "west")
    assert.ok(Math.abs(view().remainingClosureMs - TIDE_CLOSE_MS) <= TICK_MS)
    assert.match(notices.at(-1)!, /West Pier is closed for the tide/)
    const lines = room.story.filter((line: Sim) => line.kind === "tide")
    assert.equal(lines.length, 1)
    assert.deepEqual([lines[0].pier, lines[0].slot], ["west", null], "public: no seat is credited")
    assert.ok(Math.abs(lines[0].atMs - (START_MS + 0)) <= TICK_MS, "logged with its timestamp")

    // The closed pier refuses a verified crate; the other pier takes it.
    verifiedAt(room, me, "west", 1)
    let refused = ""
    room.interact(me, "load", (text: string) => { refused = text })
    assert.match(refused, /West Pier is temporarily closed/)
    assert.equal(room.cargo[1].loaded, false)
    assert.equal(me.carry, 1, "the crate in hand stays valid")
    verifiedAt(room, me, "east", 1)
    room.interact(me, "load", () => {})
    assert.equal(room.cargo[1].loaded, true)

    advance(room, TIDE_CLOSE_MS)
    assert.equal(view().tide, null)
    assert.equal(view().closedPier, null)
    assert.match(notices.at(-1)!, /West Pier has reopened/)
    const reopened = room.story.filter((line: Sim) => line.kind === "reopened")
    assert.equal(reopened.length, 1)
    assert.ok(Math.abs(reopened[0].atMs - (START_MS + TIDE_CLOSE_MS)) <= 2 * TICK_MS)
    verifiedAt(room, me, "west", 2)
    room.interact(me, "load", () => {})
    assert.equal(room.cargo[2].loaded, true, "reopened without anyone acting")

    assert.equal(room.phase, "results", "all three crates are in, so the Crew win")
  }))

test("P6: a crate in hand is never lost to the closure, because carry time stands still while it lasts", () =>
  withShift({ harbour: "tide" }, (room, me) => {
    advance(room, START_MS - 2_000)
    // Ten seconds of carry time left, then a 15 s closure of the pier the crate is ordered to.
    verifiedAt(room, me, "west", 1)
    me.carryUntil = room.time + 10_000
    advance(room, 2_000 + TIDE_CLOSE_MS - TICK_MS)
    assert.equal(room.closure?.pier, "west")
    assert.equal(me.carry, 1, "still holding the crate near the end of the closure")
    assert.ok(room.story.every((line: Sim) => line.kind !== "returned"))
    advance(room, 2 * TICK_MS)
    assert.equal(room.closure, null)
    const left = me.carryUntil - room.time
    assert.ok(left >= 8_000 - 2 * TICK_MS && left <= 8_000 + 2 * TICK_MS, "about 8 s of carry time remain after reopening: " + left)
    // The player can now load at the reopened pier.
    me.position = { ...room.layout.piers.west }
    me.actedAt = -Infinity
    room.interact(me, "load", () => {})
    assert.equal(room.cargo[1].loaded, true)
  }))

test("P6: nobody can start, move or cancel the event, and the setting is fixed for the shift", () =>
  withShift({ harbour: "tide" }, (room, me, _notices, host) => {
    room.configureHarbour(host, "none")
    assert.equal(room.harbour, "tide", "the setting is locked once the shift runs")
    assert.equal(room.tide.stage, "pending")
    // The Smuggler is seat 1. The seat's only levers are interactions, none of which touches the tide.
    const smuggler = [...room.players.values()].find((player: Sim) => player.role === "smuggler")
    verifiedAt(room, smuggler, "east", 0)
    room.interact(smuggler, "load", () => {})
    room.interact(smuggler, "drop", () => {})
    assert.equal(room.tide.stage, "pending")
    assert.equal(room.closure, null)
  }))

test("P6: the closure waits for an audit closure to end, and an audit that follows replaces it without a reopened line", () =>
  withShift({ harbour: "tide" }, (room, me) => {
    // An audit closure on the other pier is in force when the tide is due.
    advance(room, START_MS - 5_000)
    room.closure = { pier: "east", until: room.time + 12_000 }
    advance(room, 5_000)
    assert.equal(room.tide.stage, "warned", "still waiting for the audit closure to end")
    assert.equal(room.closure.pier, "east")
    advance(room, 8_000)
    assert.equal(room.closure?.pier, "west", "the tide closes its pier once the harbour is free")
    assert.equal(room.tide.stage, "closed")

    // A later audit vote that closes the other pier ends the tide window early.
    room.closure = { pier: "east", until: room.time + CLOSURE_MS }
    advance(room, TICK_MS)
    assert.equal(room.tide.stage, "done")
    assert.equal(room.viewFor(me).tide, null)
    assert.equal(room.viewFor(me).closedPier, "east")
    assert.equal(room.story.some((line: Sim) => line.kind === "reopened"), false)
  }))

test("P6: a paused meeting (M2) holds the tide schedule, and work resumes with the same warning left", () =>
  withShift({ harbour: "tide", investigation: "M2" }, (room, me) => {
    advance(room, START_MS - TIDE_WARN_MS + 5_000)
    assert.equal(room.viewFor(me).tide.stage, "warning")
    room.evidence.push({ crate: 0, pier: "east", reporter: "Tide" })
    room.sealLog.east.add(0)
    room.startAudit(() => {})
    assert.equal(room.phase, "meeting")
    const before = room.viewFor(me).tide.ms
    advance(room, MEETING_MS - TICK_MS)
    assert.equal(room.viewFor(me).tide.ms, before, "the gauge is frozen during the paused meeting")
    assert.equal(room.tide.stage, "warned")
    assert.equal(room.closure, null)
    advance(room, 2 * TICK_MS)
    assert.equal(room.phase, "shift")
    assert.ok(room.viewFor(me).tide.ms >= before - 2 * TICK_MS && room.viewFor(me).tide.ms <= before + TICK_MS)
  }))

test("P6: the wire view carries the harbour setting and tide gauge, and the protocol version moved", () =>
  withShift({ harbour: "tide" }, (room, me) => {
    assert.ok(VERSION >= 11)
    const view = room.viewFor(me)
    assert.ok("harbour" in view && "tide" in view)
    assert.deepEqual(Object.keys(view.tide ?? { pier: 0, stage: 0, ms: 0 }).sort(), ["ms", "pier", "stage"])
  }))
