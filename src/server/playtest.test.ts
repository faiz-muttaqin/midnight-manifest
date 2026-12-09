// A3 instrumentation: seat pseudonyms, seat summaries, Port shift round outcomes, the survey and the report.
import assert from "node:assert/strict"
import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs"
import { createServer } from "node:http"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { test } from "node:test"
import { Server, matchMaker } from "@colyseus/core"
import { Client } from "@colyseus/sdk"
import { WebSocketTransport } from "@colyseus/ws-transport"
import { VERSION } from "../shared/protocol"
import { INTRO_MS, ROUND_MS, TICK_MS, portQuota } from "../shared/world"
import { buildReport, parseLines, renderMarkdown, type Event } from "../../experiments/playtest-report.mjs"
import { MarketRoom, setTelemetry } from "./market-room"
import { createTelemetry, type Telemetry } from "./telemetry"

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Sim = any

class SimRoom extends MarketRoom {
  time = 10_000
  protected now() { return this.time }
  protected chooseSmuggler() { return 1 }
}

type Seen = { e: string; fields: Record<string, unknown>; scope: Record<string, unknown> }

function sink(enabled = true) {
  const seen: Seen[] = []
  const telemetry: Telemetry = {
    enabled,
    event: (e: string, fields?: unknown, scope?: unknown) => { seen.push({ e, fields: (fields ?? {}) as Record<string, unknown>, scope: (scope ?? {}) as Record<string, unknown> }) },
    flush: async () => {}, close: async () => {}, stats: () => ({ enabled, buffered: 0, written: 0, dropped: 0, failed: 0 }),
  } as never
  return { seen, telemetry }
}

async function withRoom(telemetry: Telemetry, run: (room: Sim, host: Sim, me: Sim) => void | Promise<void>) {
  const previous = setTelemetry(telemetry)
  const http = createServer()
  const server = new Server({ greet: false, gracefullyShutdown: false, transport: new WebSocketTransport({ server: http }) })
  server.define("simulation", SimRoom)
  await server.listen(0, "127.0.0.1")
  const address = http.address()
  assert.ok(address && typeof address !== "string")
  const sdk = await new Client("http://127.0.0.1:" + address.port).create("simulation", { name: "Host Name", version: VERSION })
  sdk.onMessage("view", () => {})
  sdk.onMessage("notice", () => {})
  try {
    const room: Sim = matchMaker.getLocalRoomById(sdk.roomId)
    const host = room.clients[0]
    host.send = () => {}
    host.sendBytes = () => {}
    await run(room, host, [...room.players.values()].find((player: Sim) => !player.bot))
  } finally {
    await sdk.leave()
    await server.gracefullyShutdown(false)
    setTelemetry(previous)
  }
}

function advance(room: Sim, ms: number) {
  for (let elapsed = 0; elapsed < ms; elapsed += TICK_MS) {
    room.time += TICK_MS
    room.tick()
  }
}

function start(room: Sim, host: Sim, flow: "port" | "classic") {
  room.configureFlow(host, flow)
  room.toggleReady(host)
  room.startRound(host)
  room.setSimulationInterval()
  advance(room, INTRO_MS)
  for (const player of room.players.values()) if (player.bot) player.bot.decide = () => ({ mask: 0 })
}

function finish(room: Sim) {
  for (let elapsed = 0; elapsed < ROUND_MS + 300_000 && room.phase !== "results"; elapsed += TICK_MS) advance(room, TICK_MS)
  assert.equal(room.phase, "results")
}

test("A3: human events carry a per-round seat pseudonym, bots never do, and the pseudonym changes every round", () => {
  const { seen, telemetry } = sink()
  return withRoom(telemetry, (room, host, me) => {
    start(room, host, "port")
    const first = me.seat
    assert.match(first, /^[0-9a-f]{8}$/)
    me.position = { ...room.cargo[0].position }
    room.cargo[0].arrived = true
    me.actedAt = -Infinity
    room.interact(me, "take", () => {})
    finish(room)
    const humanEvents = seen.filter((entry) => entry.scope.seat !== undefined)
    assert.ok(humanEvents.length > 0)
    assert.ok(humanEvents.every((entry) => entry.scope.seat === first), "one pseudonym for this seat this round")
    const botSeats = [...room.players.values()].filter((player: Sim) => player.bot).map((player: Sim) => player.seat)
    assert.ok(!seen.some((entry) => botSeats.includes(entry.scope.seat as string)), "no bot event carries a seat")
    assert.ok(!JSON.stringify(seen).includes("Host Name"), "no name anywhere")
    room.rematch(host)
    start(room, host, "port")
    assert.notEqual(me.seat, first, "a new pseudonym every round")
  })
})

test("A3: seat_start records the role, and seat_summary counts the actions, idle time and first action", () => {
  const { seen, telemetry } = sink()
  return withRoom(telemetry, (room, host, me) => {
    start(room, host, "port")
    assert.deepEqual(seen.filter((entry) => entry.e === "seat_start").map((entry) => entry.fields), [{ role: me.role }])
    me.position = { ...room.cargo[0].position }
    me.actedAt = -Infinity
    room.interact(me, "take", () => {})
    assert.equal(me.stats.pickups, 1)
    advance(room, 5_000)
    finish(room)
    const summary = seen.find((entry) => entry.e === "seat_summary")!
    assert.equal(summary.fields.role, me.role)
    assert.equal(summary.fields.pickups, 1)
    assert.equal(typeof summary.fields.firstActionS, "number")
    assert.ok((summary.fields.idleS as number) > 300 && (summary.fields.idleS as number) <= (summary.fields.onlineS as number), "a seat that never moves is idle")
    assert.equal(summary.scope.seat, me.seat)
    assert.equal(seen.filter((entry) => entry.e === "seat_summary").length, 1, "humans only")
  })
})

test("A3: a Port shift round_end records quota, served, net, smuggled, cause, pace and the meeting", () => {
  const { seen, telemetry } = sink()
  return withRoom(telemetry, (room, host) => {
    start(room, host, "port")
    const quota = portQuota(room.players.size, room.layout.id)
    room.port.served = quota + 7
    room.port.smuggledAboard = 2
    finish(room)
    const end = seen.find((entry) => entry.e === "round_end")!.fields
    assert.deepEqual(
      [end.flow, end.quota, end.served, end.smuggled, end.net, end.winner, end.cause, end.pace, end.audit, end.recalled],
      ["port", quota, quota + 7, 2, quota + 7 - 2 - 6, "smuggler", "smuggled", "on", false, 0],
    )
  })
})

test("A3: a missed quota is a different cause from a smuggled-crate loss, and Standard round_end keeps its fields", () => {
  const { seen, telemetry } = sink()
  return withRoom(telemetry, async (room, host) => {
    start(room, host, "port")
    room.port.served = 3
    finish(room)
    assert.equal(seen.find((entry) => entry.e === "round_end")!.fields.cause, "quota_missed")
    assert.equal(seen.find((entry) => entry.e === "round_end")!.fields.pace, "behind")
    seen.length = 0
    room.rematch(host)
    start(room, host, "classic")
    finish(room)
    const end = seen.find((entry) => entry.e === "round_end")!.fields
    assert.equal(end.flow, "classic")
    assert.equal(end.quota, undefined)
    assert.equal(typeof end.durationMs, "number")
  })
})

test("A3: the survey is accepted once per human seat, only at results, with fixed choices, and ignored when telemetry is off", async () => {
  const on = sink()
  await withRoom(on.telemetry, (room, host, me) => {
    start(room, host, "port")
    room.survey(host, { mastery: 4 })
    assert.equal(on.seen.filter((entry) => entry.e === "survey").length, 0, "not during the shift")
    finish(room)
    assert.equal(room.viewFor(me).telemetry, true)
    room.survey(host, { mastery: 9, autonomy: "high", again: "definitely", note: "free text" })
    assert.equal(on.seen.filter((entry) => entry.e === "survey").length, 0, "nothing valid in it")
    room.survey(host, { mastery: 4, autonomy: 2, again: "maybe", note: "free text", name: "Host Name" })
    const survey = on.seen.filter((entry) => entry.e === "survey")
    assert.equal(survey.length, 1)
    assert.deepEqual(survey[0].fields, { mastery: 4, autonomy: 2, again: "maybe" }, "free text and names never reach the sink")
    room.survey(host, { mastery: 5 })
    assert.equal(on.seen.filter((entry) => entry.e === "survey").length, 1, "once per round")
  })
  const off = sink(false)
  await withRoom(off.telemetry, (room, host, me) => {
    start(room, host, "port")
    finish(room)
    assert.equal(room.viewFor(me).telemetry, false, "the client is only told when it is on")
    room.survey(host, { mastery: 4 })
    assert.equal(off.seen.filter((entry) => entry.e === "survey").length, 0)
  })
})

test("A3: the real sink drops free text and names from a survey, keeps the seat pseudonym, and rejects a malformed one", async () => {
  const directory = mkdtempSync(join(tmpdir(), "telemetry-"))
  try {
    const real = createTelemetry({ dir: directory, build: "test" })
    const scope = { room: "0123456789ab", round: "01234567-89ab-cdef-0123-456789abcdef", t: 100 }
    real.event("survey", { mastery: 4, autonomy: 9, again: "yes", note: "hello", name: "Sam" } as never, { ...scope, seat: "deadbeef" })
    real.event("seat_start", { role: "crew" }, { ...scope, seat: "Sam the Crew" })
    real.event("seat_summary", { role: "crew", pickups: 3, idleS: 12, onlineS: 300, firstActionS: 4 } as never, { ...scope, seat: "deadbeef" })
    await real.close()
    const lines = readFileSync(join(directory, readdirSyncOne(directory)), "utf8").trim().split("\n").map((line) => JSON.parse(line))
    assert.deepEqual(lines[0], { e: "survey", build: "test", ...scope, seat: "deadbeef", mastery: 4, again: "yes" })
    assert.equal("seat" in lines[1], false, "a seat that is not a pseudonym is dropped")
    assert.equal(lines[2].pickups, 3)
    assert.ok(!JSON.stringify(lines).includes("Sam"))
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
})

function readdirSyncOne(directory: string) {
  return readdirSync(directory)[0]
}

// ---- The report, on a fixture ----------------------------------------------------------------------------------------------

function round(id: string, flow: string, at: string, end: Record<string, unknown>, seats: { seat: string; role: string; summary: Record<string, unknown> }[], extra: Event[] = []): Event[] {
  return [
    { e: "round_start", round: id, flow, at, t: 0 },
    ...seats.map((seat) => ({ e: "seat_start", round: id, seat: seat.seat, role: seat.role, t: 0 })),
    { e: "round_end", round: id, t: 1, ...end },
    ...seats.map((seat) => ({ e: "seat_summary", round: id, seat: seat.seat, role: seat.role, t: 2, ...seat.summary })),
    ...extra,
  ]
}

const summary = (extra: Record<string, unknown> = {}) => ({
  onlineS: 300, idleS: 60, firstActionS: 5, pickups: 10, quickChecks: 2, fullChecks: 6, loads: 8, swaps: 0, found: 0, shared: 0, claims: 0, votes: 0,
  preps: 0, jams: 0, repairs: 0, expiries: 1, pausedS: 12, ...extra,
})

const fixture: Event[] = [
  ...round("r1", "port", "2026-12-10T10:00:00.000Z", { winner: "smuggler", durationMs: 360_000, cause: "smuggled", audit: true }, [
    { seat: "aaaaaaaa", role: "crew", summary: summary() }, { seat: "bbbbbbbb", role: "smuggler", summary: summary({ swaps: 2, expiries: 2, pickups: 8 }) },
  ], [{ e: "rematch", round: "r1" }, { e: "survey", round: "r1", mastery: 4, autonomy: 2, again: "yes" }]),
  ...round("r2", "port", "2026-12-10T10:10:00.000Z", { winner: "crew", durationMs: 380_000, cause: "quota_met", audit: false }, [
    { seat: "cccccccc", role: "crew", summary: summary({ idleS: 30 }) },
  ], [{ e: "survey", round: "r2", mastery: 2, autonomy: 4, again: "no" }]),
  ...round("r3", "classic", "2026-12-10T10:20:00.000Z", { winner: "crew", durationMs: 20_000 }, [
    { seat: "dddddddd", role: "crew", summary: summary({ onlineS: 20, idleS: 2, pickups: 2, quickChecks: 0, fullChecks: 1, loads: 1, expiries: 0, pausedS: 0 }) },
  ]),
  // A load test: this round must be excluded by the window, and a round with no end is not counted.
  ...round("r4", "port", "2026-12-10T12:00:00.000Z", { winner: "crew", durationMs: 1_000, cause: "quota_met" }, [{ seat: "eeeeeeee", role: "crew", summary: summary() }]),
  { e: "round_start", round: "r5", flow: "port", at: "2026-12-10T13:00:00.000Z" },
]

test("A3 report: the five criteria per flow, humans only, a load-test window excluded, unfinished rounds skipped", () => {
  const report = buildReport(fixture, { exclude: [{ from: Date.parse("2026-12-10T11:30:00Z"), to: Date.parse("2026-12-10T12:30:00Z") }] })
  assert.equal(report.rounds, 3)
  assert.deepEqual(Object.keys(report.flows), ["classic", "port"])
  const port = report.flows.port
  assert.equal(port.rounds, 2)
  assert.equal(port.humanSeats, 3)
  assert.equal(port.engagement.rematchRatePct, 50)
  assert.deepEqual([port.engagement.survey.responses, port.engagement.survey.masteryMean, port.engagement.survey.autonomyMean, port.engagement.survey.wouldPlayAgainYesPct], [2, 3, 3, 50])
  assert.equal(port.pacing.durationSeconds.median, 380)
  assert.equal(port.pacing.firstActionSecondsMedian, 5)
  assert.equal(port.pacing.idleSharePct, 16.7, "(60 + 60 + 30) / (3 x 300)")
  assert.equal(port.roleBalance.smugglerWinSharePct, 50)
  assert.deepEqual(port.roleBalance.human.crew, { seats: 2, winSharePct: 50 })
  assert.deepEqual(port.roleBalance.human.smuggler, { seats: 1, winSharePct: 100 })
  assert.deepEqual(port.roleBalance.portCauses, { quotaMet: 1, quotaMissed: 0, smuggled: 1 })
  assert.equal(port.roleBalance.auditCalledPct, 50)
  assert.equal(port.taskVariety.distinctActionKindsMean, 4.3, "crew 4 kinds, crew 4, smuggler 5 (swaps)")
  assert.equal(port.carryFairness.crew.expiriesPerCarriedPct, 10, "2 of 20")
  assert.equal(port.carryFairness.smuggler.expiriesPerCarriedPct, 25, "2 of 8")
  assert.equal(report.flows.classic.humanSeats, 1)
})

test("A3 report: the markdown names every criterion and the aggregate JSON has no ids, seats or per-seat rows", () => {
  const report = buildReport(fixture)
  const text = renderMarkdown(report)
  for (const heading of ["Engagement", "Pacing", "Role balance", "Task variety", "Carry fairness"]) assert.match(text, new RegExp("\\*\\*" + heading + "\\*\\*"))
  assert.match(text, /\| Measure \| classic \| port \|/)
  const aggregate = JSON.stringify(report)
  for (const forbidden of ["aaaaaaaa", "bbbbbbbb", "r1", "\"seat\"", "round\""]) assert.ok(!aggregate.includes(forbidden), forbidden)
})

test("A3 report: a torn last line is skipped", () => {
  assert.equal(parseLines('{"e":"rematch","round":"x"}\n{"e":"round_').length, 1)
})
