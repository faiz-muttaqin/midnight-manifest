// E2 station jam: budget, jam and repair jobs, cooldown, the station log and the bots, on a simulated clock.
import assert from "node:assert/strict"
import { createServer } from "node:http"
import { test } from "node:test"
import { Server, matchMaker } from "@colyseus/core"
import { Client } from "@colyseus/sdk"
import { WebSocketTransport } from "@colyseus/ws-transport"
import { VERSION, quantizedPosition, type RoomView } from "../shared/protocol"
import {
  INTRO_MS, JAM_ACT_MS, JAM_COOLDOWN_MS, JAM_MS, MEETING_MS, MEETING_RESULT_MS, REPAIR_MS, TICK_MS, getLayout, swapsLeft,
  type SabotageId,
} from "../shared/world"
import { BotController } from "./bot-controller"
import { OBSERVE_RADIUS } from "./bots/sabotage"
import { MarketRoom } from "./market-room"

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Sim = any

class SimRoom extends MarketRoom {
  time = 10_000
  smuggler = 0
  protected now() { return this.time }
  protected chooseSmuggler() { return this.smuggler }
}

/** The host seat is the Smuggler (`asSmuggler`) or Crew. Every bot seat is idle. */
async function withShift(sabotage: SabotageId, asSmuggler: boolean, run: (room: Sim, me: Sim, other: Sim, notices: string[]) => void) {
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
    room.smuggler = asSmuggler ? 0 : 1
    room.configureSabotage(host, sabotage)
    room.toggleReady(host)
    room.startRound(host)
    room.setSimulationInterval()
    advance(room, INTRO_MS)
    for (const player of room.players.values()) if (player.bot) player.bot.decide = () => ({ mask: 0 })
    const players = [...room.players.values()]
    const me = players.find((player: Sim) => !player.bot)
    // The seat that is not `me`: Crew when `me` is the Smuggler, the Smuggler otherwise.
    const other = players.find((player: Sim) => player !== me && (player.role === "smuggler") !== asSmuggler)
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

function at(room: Sim, player: Sim, station: "weighhouse" | "west" | "east") {
  const layout = getLayout(room.layout.id)
  player.position = { ...(station === "weighhouse" ? layout.weighhouse : layout.piers[station]) }
  player.actedAt = -Infinity
}

function act(room: Sim, player: Sim, action: string) {
  let text = ""
  player.actedAt = -Infinity
  room.interact(player, action, (reply: string) => { text = reply })
  return text
}

/** Jams a station as the Smuggler and waits for the job to finish. */
function jam(room: Sim, me: Sim, station: "weighhouse" | "west" | "east") {
  at(room, me, station)
  act(room, me, "jam")
  advance(room, JAM_ACT_MS)
}

test("E2: the default sabotage keeps two seal swaps and has no jam", () => withShift("seals", true, (room, me) => {
  const view = room.viewFor(me) as RoomView
  assert.equal(view.sabotage, "seals")
  assert.equal(view.me.sabotageLeft, 2)
  assert.equal(swapsLeft("seals", 2), 2)
  at(room, me, "weighhouse")
  assert.match(act(room, me, "jam"), /Nothing to do here/)
  assert.equal(me.job, null)
  assert.equal(room.viewFor(me).jammedMs.weighhouse, 0)
}))

test("E2: the jam budget is 4 points, a swap costs 2 and a jam costs 1", () => withShift("jam", true, (room, me) => {
  assert.equal(room.viewFor(me).me.sabotageLeft, 4)
  assert.equal(swapsLeft("jam", 4), 2, "the old plan of two swaps is still available")
  const layout = room.layout
  for (const [crate, expected] of [[0, 2], [1, 0]] as const) {
    me.position = { ...layout.stamps.west }
    me.carry = crate
    me.carryUntil = room.time + 20_000
    room.cargo[crate].carrier = me.slot
    act(room, me, "stamp")
    assert.equal(me.charges, expected)
  }
  me.carry = 2
  room.cargo[2].carrier = me.slot
  assert.match(act(room, me, "stamp"), /cannot be changed/, "no points left for a third swap")
}))

test("E2: a jam is a short job at a station with empty hands, then the station refuses work", () => withShift("jam", true, (room, me, crew) => {
  at(room, me, "weighhouse")
  act(room, me, "jam")
  assert.equal(room.viewFor(me).me.job.action, "jam")
  assert.equal(room.viewFor(me).me.job.station, "weighhouse")
  assert.equal(room.viewFor(me).me.job.pier, null)
  assert.equal(room.viewFor(me).jammedMs.weighhouse, 0, "nothing is jammed until the job finishes")
  advance(room, JAM_ACT_MS - TICK_MS)
  assert.equal(room.viewFor(me).jammedMs.weighhouse, 0)
  advance(room, TICK_MS)
  const view = room.viewFor(me) as RoomView
  assert.ok(view.jammedMs.weighhouse > JAM_MS - 200 && view.jammedMs.weighhouse <= JAM_MS)
  assert.equal(view.me.sabotageLeft, 3)
  assert.ok(view.me.jamCooldownMs > JAM_COOLDOWN_MS - 200)
  assert.equal(room.viewFor(crew).me.jamCooldownMs, 0, "the cooldown is private to the Smuggler")
  assert.ok(room.viewFor(crew).jammedMs.weighhouse > 0, "the jam is public")

  // A jammed Weighhouse refuses weighing for everyone.
  crew.position = { ...room.layout.weighhouse }
  crew.carry = 0
  crew.carryUntil = room.time + 20_000
  room.cargo[0].carrier = crew.slot
  assert.match(act(room, crew, "weigh"), /scale is jammed/)
  assert.equal(room.cargo[0].checked, false)
}))

test("E2: a jam needs a station, empty hands, a free budget and respects the cooldown", () => withShift("jam", true, (room, me) => {
  me.position = { x: 0, z: 0 }
  assert.match(act(room, me, "jam"), /closer to a station/)
  at(room, me, "west")
  me.carry = 0
  room.cargo[0].carrier = me.slot
  assert.match(act(room, me, "jam"), /Set your crate down/)
  me.carry = null
  room.cargo[0].carrier = null
  jam(room, me, "west")
  assert.ok(room.viewFor(me).jammedMs.west_pier > 0)
  at(room, me, "east")
  assert.match(act(room, me, "jam"), /Not yet/, "one cooldown covers every station")
  at(room, me, "west")
  assert.match(act(room, me, "jam"), /Already jammed/)
  advance(room, JAM_COOLDOWN_MS)
  assert.equal(room.viewFor(me).me.jamCooldownMs, 0)
  jam(room, me, "east")
  assert.ok(room.viewFor(me).jammedMs.east_pier > 0)
  // Four points: two jams used, two left. A swap costs 2, so the budget is a hard cap.
  assert.equal(me.charges, 2)
}))

test("E2: jammed piers refuse loading and preparing, and stop a load in progress", () => withShift("jam", true, (room, me, crew) => {
  room.jobs = "prep"
  jam(room, me, "west")
  crew.position = { ...room.layout.piers.west }
  crew.carry = 0
  crew.carryUntil = room.time + 20_000
  room.cargo[0].carrier = crew.slot
  room.cargo[0].checked = true
  assert.match(act(room, crew, "load"), /jammed/)
  assert.equal(room.cargo[0].loaded, false)
  crew.carry = null
  room.cargo[0].carrier = null
  assert.match(act(room, crew, "prep"), /jammed/)
}))

test("E2: anyone repairs a jam in a short job, with a crate in hand; leaving stops it", () => withShift("jam", true, (room, me, crew) => {
  jam(room, me, "weighhouse")
  at(room, crew, "weighhouse")
  crew.carry = 0
  crew.carryUntil = room.time + 20_000
  room.cargo[0].carrier = crew.slot
  act(room, crew, "repair")
  assert.equal(room.viewFor(crew).me.job.action, "repair")
  advance(room, 1_000)
  crew.position = { x: crew.position.x + 3, z: crew.position.z }
  advance(room, TICK_MS)
  assert.equal(crew.job, null)
  assert.ok(room.viewFor(crew).jammedMs.weighhouse > 0, "an interrupted repair changes nothing")

  at(room, crew, "weighhouse")
  act(room, crew, "repair")
  advance(room, REPAIR_MS - TICK_MS)
  assert.ok(room.viewFor(crew).jammedMs.weighhouse > 0)
  advance(room, TICK_MS)
  assert.equal(room.viewFor(crew).jammedMs.weighhouse, 0)
  assert.equal(crew.carry, 0, "the crate stays in hand")
  assert.equal(room.story.at(-1).kind, "repaired")
  assert.match(act(room, crew, "repair"), /Nothing to repair/)
  act(room, crew, "weigh")
  assert.equal(room.cargo[0].checked, true, "the scale works again")
}))

test("E2: a jam wears off, and a repair by a second seat ends the first one's job", () => withShift("jam", true, (room, me, crew) => {
  jam(room, me, "east")
  advance(room, JAM_MS - TICK_MS)
  assert.ok(room.viewFor(crew).jammedMs.east_pier > 0)
  advance(room, 2 * TICK_MS)
  assert.equal(room.viewFor(crew).jammedMs.east_pier, 0)
  assert.equal(room.stationLog[0].to, room.stationLog[0].from + JAM_MS)

  advance(room, JAM_COOLDOWN_MS)
  jam(room, me, "west")
  const helper = [...room.players.values()].find((player: Sim) => player !== me && player !== crew)
  for (const seat of [crew, helper]) {
    at(room, seat, "west")
    act(room, seat, "repair")
  }
  advance(room, REPAIR_MS)
  assert.equal(room.viewFor(crew).jammedMs.west_pier, 0)
  assert.equal(crew.job, null)
  assert.equal(helper.job, null)
}))

test("E2: no role tell. Jam and repair are the same kind of job and others never see a seat's job", () => withShift("jam", true, (room, me, crew) => {
  at(room, me, "weighhouse")
  act(room, me, "jam")
  const mine = room.viewFor(me).me.job
  assert.equal(room.viewFor(crew).me.job, null, "a job is part of your own view only")
  advance(room, JAM_ACT_MS)
  at(room, crew, "weighhouse")
  assert.match(act(room, crew, "jam"), /Nothing to do here/, "Crew get a plain refusal")
  act(room, crew, "repair")
  const theirs = room.viewFor(crew).me.job
  assert.deepEqual(Object.keys(mine).sort(), Object.keys(theirs).sort())
  assert.ok(Math.abs(mine.ms - JAM_ACT_MS) < 10 && theirs.ms === REPAIR_MS)
}))

test("E2: the audit reads a station log of time windows, not who, and only for the closed pier and the Weighhouse", () => withShift("jam", true, (room, me) => {
  jam(room, me, "west")
  advance(room, 4_000)
  const crew = [...room.players.values()].find((player: Sim) => player !== me && !player.bot) ?? [...room.players.values()].find((player: Sim) => player !== me)
  at(room, crew, "west")
  act(room, crew, "repair")
  advance(room, REPAIR_MS)
  advance(room, JAM_COOLDOWN_MS)
  jam(room, me, "east")
  const report = room.tally([null]).report
  assert.match(room.tally(["west"]).report, /West Pier log shows no seal changes\. West Pier log: jammed \d:\d\d to \d:\d\d\./)
  assert.doesNotMatch(room.tally(["west"]).report, /East Pier/, "the other pier's log stays hidden")
  assert.doesNotMatch(room.tally(["west"]).report, new RegExp(me.name))
  assert.match(room.tally(["east"]).report, /East Pier log: jammed from \d:\d\d, still jammed/)
  assert.equal(report, "No votes were cast. Both piers remain open.")
  assert.equal(room.sabotage, "jam")
}))

test("E2: the default sabotage adds nothing to an audit report", () => withShift("seals", false, (room) => {
  assert.equal(room.tally(["west", "west"]).report, "West Pier log shows no seal changes.")
}))

test("E2: a paused meeting does not spend jam or cooldown time", () => withShift("jam", true, (room, me) => {
  jam(room, me, "east")
  room.investigation = "M2"
  room.evidence.push({ crate: 2, pier: "east", reporter: "Tide" })
  advance(room, 2_000)
  const jammed = room.viewFor(me).jammedMs.east_pier
  const cooldown = room.viewFor(me).me.jamCooldownMs
  room.startAudit(() => {})
  assert.equal(room.phase, "meeting")
  for (const player of room.players.values()) player.online = player === me
  room.time += MEETING_MS
  room.tick()
  room.vote(me, "west")
  advance(room, MEETING_RESULT_MS)
  assert.equal(room.phase, "shift")
  assert.ok(Math.abs(room.viewFor(me).jammedMs.east_pier - jammed) <= 2 * TICK_MS)
  assert.ok(Math.abs(room.viewFor(me).me.jamCooldownMs - cooldown) <= 2 * TICK_MS)
}))

test("E2: the lobby option is host-only and only changes in the lobby", async () => {
  await withShift("seals", true, (room, me) => {
    room.configureSabotage({ sessionId: "nobody" }, "jam")
    assert.equal(room.sabotage, "seals", "only the host can change it")
    room.configureSabotage({ sessionId: [...room.players.keys()][0] }, "jam")
    assert.equal(room.sabotage, "seals", "a shift is underway")
    assert.equal(room.viewFor(me).sabotage, "seals")
  })
})

// Bots. A fixture view and positions drive the real goal selector.
function botView(role: "crew" | "smuggler", sabotage: SabotageId = "jam"): RoomView {
  const layout = getLayout("compact")
  return {
    code: "TEST22", phase: "shift", clockMs: 300_000, introMs: 0, auditMs: 0, remainingClosureMs: 0,
    closedPier: null, auditUsed: false, auditReport: null, players: [], host: 0, minimumPlayers: 4,
    fillWithBots: true, botDifficulty: "normal", layout: "compact", cargoProfile: "baseline", investigation: "M0", jobs: "standard",
    arrival: "start", orders: "any", flow: "classic", telemetry: false, quota: null, quickAboard: 0, harbour: "none", tide: null, scale: "single", scaleState: { busyMs: 0, by: null, queue: 0 }, scaleLog: [], nextWave: null, preparedMs: { west: 0, east: 0 }, sabotage, jammedMs: { weighhouse: 0, west_pier: 0, east_pier: 0 }, meeting: null, delivered: 0, evidence: [],
    crates: layout.crates.map(({ position, seal, kg }, id) => ({ id, position, carrier: null, loaded: false, expectedSeal: seal, kg, arrived: true, destination: null, check: "none" })),
    me: {
      slot: 1, role, carry: null, carrySeal: null, verified: false, sabotageLeft: role === "smuggler" ? 4 : 0, jamCooldownMs: 0,
      found: null, voted: false, vote: null, job: null, deliveries: 0, sharedFindings: 0, carryMs: null, carryPause: null,
    },
    result: null,
  }
}

function decide(view: RoomView, positions: { slot: number; x: number; z: number }[], now = 100) {
  const bot = new BotController(7)
  bot.reset(0, "easy")
  const intent = bot.decide({ view, positions: positions.map(({ slot, x, z }) => ({ slot, position: quantizedPosition({ x, z }) })), now })
  return { goal: bot.lastGoal, intent }
}

test("E2: a Smuggler bot jams only when no seat is in sight of the station, and waits otherwise", () => {
  const layout = getLayout("compact")
  const view = botView("smuggler")
  const station = layout.weighhouse
  const near = { x: station.x + 0.3, z: station.z }
  // Alone at the Weighhouse: the jam goal wins over fetching.
  assert.equal(decide(view, [{ slot: 1, ...near }]).goal, "jam")
  // Another seat within sight: the goal is still active but the bot stands still and does not act.
  const watched = decide(view, [{ slot: 1, ...near }, { slot: 2, x: station.x + OBSERVE_RADIUS - 1, z: station.z }])
  assert.equal(watched.goal, "jam")
  assert.equal(watched.intent.mask, 0)
  assert.equal(watched.intent.action, undefined)
  // Seats out of sight do not count.
  const far = decide(view, [{ slot: 1, ...near }, { slot: 2, x: station.x + OBSERVE_RADIUS + 3, z: station.z }])
  assert.equal(far.goal, "jam")
})

test("E2: a Smuggler bot does not jam on cooldown, without budget, with a crate or in the default mode", () => {
  const layout = getLayout("compact")
  const here = [{ slot: 1, x: layout.spawns[1].x, z: layout.spawns[1].z }]
  assert.equal(decide(botView("smuggler"), here).goal, "jam")
  const cooling = botView("smuggler")
  cooling.me.jamCooldownMs = 5_000
  assert.equal(decide(cooling, here).goal, "fetch")
  const broke = botView("smuggler")
  broke.me.sabotageLeft = 0
  assert.equal(decide(broke, here).goal, "fetch")
  const carrying = botView("smuggler")
  carrying.me.carry = 0
  carrying.crates[0].carrier = 1
  carrying.me.carrySeal = carrying.crates[0].expectedSeal
  assert.equal(decide(carrying, here).goal, "sabotage", "a swap is still the plan with a crate and 2 points")
  const seals = botView("smuggler", "seals")
  seals.me.sabotageLeft = 2
  assert.equal(decide(seals, here).goal, "fetch")
})

test("E2: Crew bots repair the station that blocks them, or help with the nearest jam when idle", () => {
  const layout = getLayout("compact")
  const here = [{ slot: 1, x: layout.spawns[1].x, z: layout.spawns[1].z }]
  const idle = botView("crew")
  idle.crates.forEach((crate) => { crate.loaded = true })
  idle.jammedMs.east_pier = 9_000
  assert.equal(decide(idle, here).goal, "repair")
  // A free crate to fetch comes first when empty-handed.
  const fetching = botView("crew")
  fetching.jammedMs.east_pier = 9_000
  assert.equal(decide(fetching, here).goal, "fetch")
  // With an unverified crate, a jammed Weighhouse blocks the bot. A jammed pier does not yet.
  const blocked = botView("crew")
  blocked.me.carry = 0
  blocked.crates[0].carrier = 1
  blocked.jammedMs.weighhouse = 9_000
  assert.equal(decide(blocked, here).goal, "repair")
  blocked.jammedMs.weighhouse = 0
  blocked.jammedMs.west_pier = 9_000
  assert.equal(decide(blocked, here).goal, "weigh")
  // With a verified crate, a jammed nearest pier blocks it.
  const verified = botView("crew")
  verified.me.carry = 0
  verified.me.verified = true
  verified.crates[0].carrier = 1
  verified.jammedMs.west_pier = 9_000
  verified.jammedMs.east_pier = 9_000
  assert.equal(decide(verified, here).goal, "repair")
  // The Smuggler bot never repairs.
  const smuggler = botView("smuggler")
  smuggler.crates.forEach((crate) => { crate.loaded = true })
  smuggler.jammedMs.east_pier = 9_000
  assert.notEqual(decide(smuggler, here).goal, "repair")
})

test("E2 with manifest orders: a Crew bot repairs the pier its crate is ordered to, not just the nearest open one", () => {
  const layout = getLayout("compact")
  const here = [{ slot: 1, x: layout.spawns[1].x, z: layout.spawns[1].z }]
  const view = botView("crew")
  view.me.carry = 0
  view.me.verified = true
  view.crates[0].carrier = 1
  view.crates[0].destination = "east"
  view.jammedMs.east_pier = 9_000
  assert.equal(decide(view, here).goal, "repair")
  view.jammedMs.east_pier = 0
  view.jammedMs.west_pier = 9_000
  assert.equal(decide(view, here).goal, "load", "a jam at the other pier does not block it")
})
