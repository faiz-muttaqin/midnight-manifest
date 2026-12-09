// B2 pier prep: timed loads, optional preparation, cancellation and pauses, on a simulated clock.
import assert from "node:assert/strict"
import { createServer } from "node:http"
import { test } from "node:test"
import { Server, matchMaker } from "@colyseus/core"
import { Client } from "@colyseus/sdk"
import { WebSocketTransport } from "@colyseus/ws-transport"
import { VERSION } from "../shared/protocol"
import { INTRO_MS, MEETING_MS, MEETING_RESULT_MS, PREPARED_MS, PREP_MS, SLOW_LOAD_MS, TICK_MS } from "../shared/world"
import { MarketRoom } from "./market-room"

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Sim = any

class SimRoom extends MarketRoom {
  time = 10_000
  protected now() { return this.time }
  protected chooseSmuggler() { return 1 }
}

async function withShift(jobs: "standard" | "prep", run: (room: Sim, me: Sim, notices: string[]) => void) {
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
