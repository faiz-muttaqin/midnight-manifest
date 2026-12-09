// G0 card P3, step B2: quick or full checks at the shared scale, on a simulated clock. Seal semantics are unchanged.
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

async function withShift(scale: "single" | "shared" | "checks", run: (room: Sim, me: Sim, other: Sim, notices: string[]) => void) {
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



function swapped(room: Sim, crate: number, pier: "west" | "east" = "west") {
  room.cargo[crate].seal = "Square"
  room.cargo[crate].expectedSeal = "Circle"
  room.cargo[crate].alteredAt = pier
  room.sealLog[pier].add(crate)
}

test("G0 B2: the default and the capacity-only scale have no quick check", () => withShift("shared", (room, me) => {
  carryAtScale(room, me, 0)
  let refused = ""
  room.interact(me, "quick", (text: string) => { refused = text })
  assert.match(refused, /closer to the right station/)
  assert.deepEqual(room.viewFor(me).scaleLog, [])
}))

test("G0 B2: a full check takes 3 s, a quick check 1 s, and both are public", () => withShift("checks", (room, me) => {
  carryAtScale(room, me, 0)
  room.interact(me, "quick", () => {})
  assert.equal(room.viewFor(me).me.job.action, "quick")
  advance(room, QUICK_CHECK_MS)
  assert.equal(room.cargo[0].check, "quick")
  assert.equal(room.viewFor(me).me.verified, true)
  assert.deepEqual(room.viewFor(me).scaleLog, [{ crate: 0, kind: "quick", slot: me.slot }])
  me.actedAt = -Infinity
  room.interact(me, "weigh", () => {})
  advance(room, FULL_CHECK_MS - TICK_MS)
  assert.equal(room.cargo[0].check, "quick")
  advance(room, TICK_MS)
  assert.equal(room.cargo[0].check, "full", "a quick check can be upgraded")
  assert.equal(room.viewFor(me).scaleLog.length, 2)
  me.actedAt = -Infinity
  let refused = ""
  room.interact(me, "weigh", (text: string) => { refused = text })
  assert.match(refused, /already had that check/)
}))

test("G0 B2: one crate at a time, with a queue, and leaving frees the scale", () => withShift("checks", (room, me, other) => {
  carryAtScale(room, me, 0)
  room.interact(me, "weigh", () => {})
  carryAtScale(room, other, 1)
  assert.equal(room.viewFor(me).scaleState.by, me.slot)
  assert.equal(room.viewFor(me).scaleState.queue, 1)
  let refused = ""
  room.interact(other, "quick", (text: string) => { refused = text })
  assert.match(refused, /scale is in use/)
  me.position = { x: me.position.x + 4, z: me.position.z }
  advance(room, TICK_MS)
  assert.equal(room.viewFor(me).scaleState.by, null)
  other.actedAt = -Infinity
  room.interact(other, "quick", () => {})
  assert.equal(other.job.action, "quick")
}))

test("G0 B2: a swapped crate that only had a quick check can be loaded, and the Smuggler wins when the ship leaves", () =>
  withShift("checks", (room, me) => {
    room.cargo[0].loaded = true
    room.cargo[1].loaded = true
    swapped(room, 2)
    carryAtScale(room, me, 2)
    room.interact(me, "quick", () => {})
    advance(room, QUICK_CHECK_MS)
    atPier(room, me, "west")
    room.interact(me, "load", () => {})
    assert.equal(room.cargo[2].smuggled, true)
    assert.equal(room.phase, "results")
    assert.equal(room.result.winner, "smuggler")
    assert.match(room.result.reason, /swapped crate aboard/)
  }))

test("G0 B2: a full check catches the swap, and the crate cannot load until a second full check replaces the seal", () =>
  withShift("checks", (room, me) => {
    swapped(room, 2)
    carryAtScale(room, me, 2)
    room.interact(me, "weigh", () => {})
    advance(room, FULL_CHECK_MS)
    assert.equal(room.cargo[2].check, "none")
    assert.equal(me.found.crate, 2)
    atPier(room, me, "east")
    let refused = ""
    room.interact(me, "load", (text: string) => { refused = text })
    assert.match(refused, /needs verification/)
    carryAtScale(room, me, 2)
    room.interact(me, "weigh", () => {})
    advance(room, FULL_CHECK_MS)
    assert.equal(room.cargo[2].check, "full")
    atPier(room, me, "east")
    room.interact(me, "load", () => {})
    assert.equal(room.cargo[2].loaded, true)
    assert.equal(room.cargo[2].smuggled, false)
  }))

test("G0 B2: a swap resets the check, so the crate must pass the scale again", () => withShift("checks", (room, me) => {
  carryAtScale(room, me, 0)
  room.interact(me, "quick", () => {})
  advance(room, QUICK_CHECK_MS)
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

test("G0 B2 recovery: a quick-checked crate aboard is grounds for an audit, and a log hit recalls it", () => withShift("checks", (room, me) => {
  swapped(room, 2, "west")
  room.cargo[2].loaded = true
  room.cargo[2].smuggled = true
  room.cargo[2].check = "quick"
  room.cargo[2].checked = true
  assert.equal(room.evidence.length, 0, "no shared evidence exists")
  room.startAudit(() => {})
  assert.equal(room.phase, "audit", "the public log is enough to call one")
  for (const player of room.players.values()) player.vote = null
  me.vote = "west"
  for (const player of room.players.values()) if (player !== me) player.vote = "west"
  room.resolveAudit()
  assert.equal(room.cargo[2].loaded, false, "recalled")
  assert.equal(room.cargo[2].smuggled, false)
  assert.equal(room.cargo[2].check, "none")
  assert.equal(room.story.at(-2).kind, "recalled")
  assert.equal(room.closure.pier, "west")
}))

test("G0 B2 recovery: the wrong pier recalls nothing, and without a quick-checked crate no audit can start", () => withShift("checks", (room, me) => {
  room.startAudit(() => {})
  assert.equal(room.phase, "shift", "nothing aboard and no evidence")
  swapped(room, 2, "west")
  room.cargo[2].loaded = true
  room.cargo[2].smuggled = true
  room.cargo[2].check = "quick"
  room.startAudit(() => {})
  assert.equal(room.phase, "audit")
  for (const player of room.players.values()) player.vote = "east"
  room.resolveAudit()
  assert.equal(room.cargo[2].loaded, true, "the east log shows no swap")
  assert.equal(room.cargo[2].smuggled, true)
}))
