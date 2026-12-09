// C0a Harbor Meeting: phase, clock policy and vote rules on a simulated clock.
import assert from "node:assert/strict"
import { createServer } from "node:http"
import { test } from "node:test"
import { Server, matchMaker } from "@colyseus/core"
import { Client } from "@colyseus/sdk"
import { WebSocketTransport } from "@colyseus/ws-transport"
import { VERSION } from "../shared/protocol"
import {
  CLAIM_HISTORY, CLAIM_REFILL_MS, CLAIMS_PER_SEAT, CLOSURE_MS, INTRO_MS, MEETING_DISCUSSION_MS, MEETING_MS,
  MEETING_RESULT_MS, MEETING_VOTE_MS, TICK_MS,
} from "../shared/world"
import { MarketRoom } from "./market-room"

// Tests drive the room's internals directly, as the experiment harness does.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Sim = any

class SimRoom extends MarketRoom {
  time = 10_000
  protected now() { return this.time }
  protected chooseSmuggler() { return 1 }
}

async function withRoom(run: (room: Sim, host: any) => void | Promise<void>) {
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
    const host = room.clients[0] as any
    host.send = () => {}
    host.sendBytes = () => {}
    room.configureFlow(host, "classic")
    await run(room, host)
  } finally {
    await sdk.leave()
    await server.gracefullyShutdown(false)
  }
}

/** Starts a solo shift with three bots, then advances past the intro with bots kept idle. */
function startShift(room: Sim, host: any, investigation: "M0" | "M1" | "M2") {
  room.configureInvestigation(host, investigation)
  room.toggleReady(host)
  room.startRound(host)
  room.setSimulationInterval()
  advance(room, INTRO_MS)
  assert.equal(room.phase, "shift")
  for (const player of room.players.values()) if (player.bot) player.bot.decide = () => ({ mask: 0 })
}

function advance(room: Sim, ms: number) {
  for (let elapsed = 0; elapsed < ms; elapsed += TICK_MS) {
    room.time += TICK_MS
    room.tick()
  }
}

function shareEvidence(room: Sim) {
  room.evidence.push({ crate: 0, pier: "east", reporter: "Tide" })
  room.sealLog.east.add(0)
}

const human = (room: Sim) => [...room.players.values()].find((player: any) => !player.bot)
const bots = (room: Sim) => [...room.players.values()].filter((player: any) => player.bot)

test("M1 meeting: needs evidence, freezes work, votes after discussion, closes the pier on resume", () => withRoom((room, host) => {
  startShift(room, host, "M1")
  const me = human(room)
  room.startAudit(() => {})
  assert.equal(room.phase, "shift", "no meeting without shared evidence")
  shareEvidence(room)
  const roundEnd = room.roundEnd
  me.carry = 2
  room.cargo[2].carrier = me.slot
  me.carryUntil = room.time + 5_000
  const carryUntil = me.carryUntil
  const began = room.time
  room.startAudit(() => {})
  assert.equal(room.phase, "meeting")
  const view = room.viewFor(me)
  assert.deepEqual([view.meeting.stage, view.meeting.eligible, view.meeting.submitted], ["discussion", 4, 0])
  room.startAudit(() => {})
  assert.equal(room.meeting.stage, "discussion", "a second call does nothing")

  // Discussion is protected: no votes, no actions, no movement.
  room.vote(me, "east")
  assert.equal(me.vote, null)
  room.interact(me, "drop", () => {})
  assert.equal(me.carry, 2)
  advance(room, MEETING_DISCUSSION_MS - TICK_MS)
  assert.equal(room.meeting.stage, "discussion")
  advance(room, TICK_MS)
  assert.equal(room.meeting.stage, "voting")

  room.vote(me, "east")
  assert.equal(room.viewFor(me).meeting.submitted, 1)
  assert.equal(room.viewFor(me).me.vote, "east")
  assert.equal(room.viewFor(bots(room)[0]).me.vote, null, "ballots stay private")
  assert.equal(room.vote(me, "west"), false, "no second vote")
  const [first, second, third] = bots(room)
  room.vote(first, "east")
  room.vote(second, "west")
  room.vote(third, "east")
  // Every seat voted, so voting ends early and the result shows.
  assert.equal(room.meeting.stage, "result")
  assert.match(room.auditReport, /East Pier log confirms seal changes on crate 1/)
  assert.equal(room.closure, null, "the closure waits for work to resume")
  advance(room, MEETING_RESULT_MS)
  assert.equal(room.phase, "shift")
  const elapsed = room.time - began
  assert.ok(elapsed < MEETING_MS)
  assert.equal(room.roundEnd, roundEnd, "M1 keeps the departure clock running")
  assert.equal(me.carryUntil, carryUntil + elapsed, "carry time is protected once")
  assert.deepEqual(room.closure, { pier: "east", until: room.time + CLOSURE_MS })
  assert.equal(room.story.at(-1).kind, "meeting")
  room.startAudit(() => {})
  assert.equal(room.phase, "shift", "one meeting per round")
}))

test("M2 meeting pauses every gameplay deadline exactly once; absent seats abstain", () => withRoom((room, host) => {
  startShift(room, host, "M2")
  const me = human(room)
  shareEvidence(room)
  me.pickupHold = { crate: 1, until: room.time + 3_000 }
  const hold = me.pickupHold.until
  const roundEnd = room.roundEnd
  room.startAudit(() => {})
  const began = room.time
  bots(room)[2].online = false
  const shown = room.viewFor(me).clockMs
  advance(room, MEETING_DISCUSSION_MS)
  assert.equal(room.viewFor(me).clockMs, shown, "the departure clock shown to players is frozen")
  assert.equal(room.meeting.stage, "voting")
  room.vote(me, "west")
  room.vote(bots(room)[0], "west")
  assert.equal(room.meeting.stage, "voting", "a connected seat has not voted yet")
  room.vote(bots(room)[1], "east")
  assert.equal(room.meeting.stage, "result", "the disconnected seat does not block the vote")
  assert.match(room.auditReport, /West Pier log shows no seal changes/)
  advance(room, MEETING_RESULT_MS)
  const elapsed = room.time - began
  assert.equal(room.phase, "shift")
  assert.equal(room.roundEnd, roundEnd + elapsed)
  assert.equal(me.pickupHold.until, hold + elapsed)
  advance(room, TICK_MS * 4)
  assert.equal(room.roundEnd, roundEnd + elapsed, "no double extension after resume")
}))

test("meetings end at the vote deadline without votes and survive the departure boundary", () => withRoom((room, host) => {
  startShift(room, host, "M2")
  shareEvidence(room)
  // Paused meetings may start with little shift time left; the clock waits for the meeting.
  room.time = room.roundEnd - 1_000
  room.startAudit(() => {})
  assert.equal(room.phase, "meeting")
  advance(room, MEETING_DISCUSSION_MS + MEETING_VOTE_MS)
  assert.equal(room.meeting.stage, "result")
  assert.equal(room.auditReport, "No votes were cast. Both piers remain open.")
  advance(room, MEETING_RESULT_MS)
  assert.equal(room.phase, "shift")
  assert.equal(room.closure, null)
  advance(room, 1_000)
  assert.equal(room.phase, "results")
  assert.equal(room.result.winner, "smuggler")
}))

test("M1 refuses a meeting that cannot finish before departure; M0 keeps the pier audit", () => withRoom((room, host) => {
  startShift(room, host, "M1")
  shareEvidence(room)
  room.time = room.roundEnd - MEETING_MS
  let notice = ""
  room.startAudit((text: string) => { notice = text })
  assert.equal(room.phase, "shift")
  assert.match(notice, /not enough time/)
  room.finishRound("crew")
  room.rematch(host)
  startShift(room, host, "M0")
  shareEvidence(room)
  room.startAudit(() => {})
  assert.equal(room.phase, "audit")
  assert.equal(room.meeting, null)
}))

test("C0b quick claims: server sets the author, validates references, rate-limits and dedupes", () => withRoom((room, host) => {
  startShift(room, host, "M1")
  const me = human(room)
  const [first] = bots(room)
  const send = (claim: unknown, clientMsgId: string, meetingId = room.meeting?.id) =>
    room.claim(me, { meetingId, clientMsgId, claim })
  const was = { kind: "was_at", placeId: "weighhouse" }
  assert.deepEqual(send(was, "a1"), { clientMsgId: "a1", ok: false, reason: "closed" }, "no claims outside a meeting")
  shareEvidence(room)
  room.startAudit(() => {})

  assert.equal(room.claim(me, { meetingId: room.meeting.id, clientMsgId: "bad id!", claim: was }), null)
  assert.deepEqual(send(was, "a2", "other-meeting"), { clientMsgId: "a2", ok: false, reason: "closed" })
  assert.deepEqual(send({ kind: "saw", subjectSlot: first.slot, placeId: "east_stamp", authorSlot: 3 }, "a3"),
    { clientMsgId: "a3", ok: false, reason: "invalid" }, "no extra fields such as a spoofed author")
  advance(room, CLAIM_REFILL_MS * 3)
  for (const [claim, id] of [
    [{ kind: "saw", subjectSlot: me.slot, placeId: "east_stamp" }, "b1"],
    [{ kind: "suspect", subjectSlot: 7 }, "b2"],
    [{ kind: "was_at", placeId: "fish_market" }, "b3"],
  ] as const) {
    assert.equal(send(claim, id).reason, "invalid", JSON.stringify(claim))
    advance(room, CLAIM_REFILL_MS)
  }
  assert.equal(send({ kind: "cargo_mismatch", crateId: 3 }, "b4").reason, "invalid", "only crates in this shift")
  advance(room, CLAIM_REFILL_MS * 3)

  // Valid claims: the author is the sender's seat, sequence numbers rise, a repeated ID adds nothing.
  assert.deepEqual(send({ kind: "saw", subjectSlot: first.slot, placeId: "east_stamp" }, "c1"), { clientMsgId: "c1", ok: true })
  assert.deepEqual(send({ kind: "cargo_mismatch", crateId: 0 }, "c2"), { clientMsgId: "c2", ok: true })
  assert.deepEqual(send({ kind: "cargo_mismatch", crateId: 0 }, "c2"), { clientMsgId: "c2", ok: true })
  const view = room.viewFor(first)
  assert.deepEqual(view.meeting.claims.map((line: any) => [line.seq, line.authorSlot, line.claim.kind]),
    [[1, me.slot, "saw"], [2, me.slot, "cargo_mismatch"]])
  assert.equal(send({ kind: "need_witness", placeId: "west_pier" }, "c3").ok, true)
  assert.deepEqual(send({ kind: "suspect", subjectSlot: first.slot }, "c4"), { clientMsgId: "c4", ok: false, reason: "rate_limited" })
  advance(room, CLAIM_REFILL_MS)
  assert.equal(send({ kind: "suspect", subjectSlot: first.slot }, "c5").ok, true)

  // Claims stay open during voting, close for the result, and vanish when the meeting ends.
  advance(room, MEETING_DISCUSSION_MS)
  assert.equal(room.meeting.stage, "voting")
  assert.equal(send(was, "d1").ok, true)
  for (const player of room.players.values()) room.vote(player, "east")
  assert.equal(room.meeting.stage, "result")
  assert.equal(send(was, "d2").reason, "closed")
  advance(room, MEETING_RESULT_MS)
  assert.equal(room.viewFor(me).meeting, null)
}))

test("C0b claim history and per-seat totals are bounded", () => withRoom((room, host) => {
  startShift(room, host, "M2")
  const me = human(room)
  shareEvidence(room)
  room.startAudit(() => {})
  let accepted = 0
  for (let index = 0; index < CLAIMS_PER_SEAT + 5; index++) {
    advance(room, CLAIM_REFILL_MS)
    if (room.claim(me, { meetingId: room.meeting.id, clientMsgId: "m" + index, claim: { kind: "was_at", placeId: "warehouse" } }).ok) accepted++
  }
  assert.equal(accepted, CLAIMS_PER_SEAT)
  assert.ok(room.viewFor(me).meeting.claims.length <= CLAIM_HISTORY)
}))
