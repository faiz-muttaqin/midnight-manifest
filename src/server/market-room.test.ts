import assert from "node:assert/strict"
import { createServer } from "node:http"
import { setTimeout as delay } from "node:timers/promises"
import { test } from "node:test"
import { Server } from "@colyseus/core"
import { Client, type Room } from "@colyseus/sdk"
import { WebSocketTransport } from "@colyseus/ws-transport"
import {
  ROOM_TYPE, VERSION, decodeInput, decodeSnapshot, encodeInput, encodeSnapshot, newer, type RoomView,
} from "../shared/protocol"
import { CRATES, INTRO_MS, MOVE, PIERS, ROUND_MS, SPAWNS, STAMPS, WEIGHHOUSE, type Point } from "../shared/world"
import { MarketRoom, setTelemetry } from "./market-room"
import { createTelemetry, type EventScope, type TelemetryEvent } from "./telemetry"

test("compact inputs and snapshots round trip across sequence wrap", () => {
  assert.deepEqual(decodeInput(encodeInput(65535, MOVE.right)), { sequence: 65535, mask: MOVE.right })
  assert.equal(decodeInput(encodeInput(1, 32)), null)
  assert.equal(newer(0, 65535), true)
  assert.equal(newer(65535, 0), false)
  const players = SPAWNS.map((position, slot) => ({ slot, position }))
  const bytes = encodeSnapshot(8, 65535, players)
  assert.equal(bytes.length, 54)
  const decoded = decodeSnapshot(bytes)!
  assert.equal(decoded.ack, 65535)
  assert.equal(Math.abs(decoded.players[0].position.x - players[0].position.x) < .01, true)
  assert.equal(decodeSnapshot(bytes.subarray(0, 53)), null)
})

async function until(condition: (() => boolean), description: string, allowance = 3_000) {
  const start = performance.now()
  while (!condition()) {
    if (performance.now() - start > allowance) assert.fail("Timed out waiting for " + description)
    await delay(30)
  }
}

class Player {
  view!: RoomView
  position: Point | null = null
  notice = ""
  sequence = 0

  constructor(readonly room: Room) {
    room.reconnection.minUptime = 0
    room.onMessage("view", (view: RoomView) => { this.view = view })
    room.onMessage("notice", (notice: string) => { this.notice = notice })
    room.onMessage("movement", (bytes: Uint8Array) => {
      const data = decodeSnapshot(bytes)
      this.position = data?.players.find((player) => player.slot === this.view?.me.slot)?.position ?? null
    })
    room.send("sync")
  }

  private move(mask: number) {
    this.sequence = (this.sequence + 1) & 0xffff
    this.room.sendBytes("input", encodeInput(this.sequence, mask))
  }

  async go(...points: Point[]) {
    for (const { x, z } of points) {
      await until(() => this.position !== null, "first movement snapshot")
      const start = performance.now()
      while (this.position && Math.hypot(x - this.position.x, z - this.position.z) > .49) {
        const dx = x - this.position.x
        const dz = z - this.position.z
        const horizontal = dx < -.33 ? MOVE.left : dx > .33 ? MOVE.right : 0
        const vertical = dz < -.33 ? MOVE.up : dz > .33 ? MOVE.down : 0
        this.move(horizontal | vertical)
        if (performance.now() - start > 9_000) {
          assert.fail("Could not reach " + JSON.stringify({ x, z, from: this.position }))
        }
        await delay(60)
      }
      this.move(0)
    }
  }

  async interact(action: string, confirms: () => boolean) {
    await delay(200)
    this.room.send("interact", action)
    await until(confirms, action)
  }
}

test("four players can repair sabotage, audit a pier, finish the shift, and rematch", { timeout: 55_000 }, async () => {
  const recorded: { name: TelemetryEvent; fields?: Record<string, unknown>; scope?: EventScope }[] = []
  const previousTelemetry = setTelemetry({
    ...createTelemetry({ build: "test" }),
    event: (name, fields, scope) => { recorded.push({ name, fields: fields as Record<string, unknown>, scope }) },
  })
  const http = createServer()
  const server = new Server({ greet: false, gracefullyShutdown: false, transport: new WebSocketTransport({ server: http }) })
  const connections: Room[] = []
  try {
    server.define(ROOM_TYPE, MarketRoom)
    await server.listen(0, "127.0.0.1")
    const address = http.address()
    assert.ok(address && typeof address !== "string")
    const client = new Client("http://127.0.0.1:" + address.port)
    const hostRoom = await client.create(ROOM_TYPE, { name: "Sam", version: VERSION })
    connections.push(hostRoom)
    const host = new Player(hostRoom)
    const players = [host]
    for (const name of ["Noor", "Linh", "Ari"]) {
      const room = await client.joinById(hostRoom.roomId, { name, version: VERSION })
      connections.push(room)
      players.push(new Player(room))
    }
    await until(() => players.every((player) => player.view?.players.length === 4), "full lobby")
    assert.equal(new Set(players.map((player) => player.view.me.slot)).size, 4)
    host.room.send("flow", "classic")
    await until(() => players.every((player) => player.view.flow === "classic"), "Standard shift (this test follows the baseline rules)")
    host.room.send("layout", "compact")
    await until(() => players.every((player) => player.view.layout === "compact"), "compact layout")
    for (const player of players) player.room.send("ready")
    await until(() => host.view.players.every((player) => player.ready), "ready roster")
    host.room.send("start")
    // Shared intro: roles are private and known, but the clock, movement and actions wait for everyone.
    await until(() => players.every((player) => player.view.phase === "intro"), "shared intro")
    assert.ok(players.every((player) => player.view.clockMs === ROUND_MS && player.view.introMs > 0))
    assert.ok(players.every((player) => player.view.me.role !== null))
    // A seat that drops during the intro gets the same private role and the current phase back.
    const introRoles = players.map((player) => player.view.me.role)
    let introReconnected = false
    players[1].room.onReconnect(() => { introReconnected = true })
    players[1].room.connection!.close(4010)
    await until(() => introReconnected, "reconnection during the intro", 5_000)
    players[1].room.send("sync")
    await until(() => players[1].view.me.role === introRoles[1] &&
      (players[1].view.phase === "intro" || players[1].view.phase === "shift"), "restored intro seat")
    host.room.sendBytes("input", encodeInput(1, MOVE.right))
    host.room.send("interact", "take")
    await delay(300)
    assert.equal(host.view.phase, "intro")
    assert.equal(host.view.me.carry, null)
    await until(() => players.every((player) => player.view.phase === "shift"), "shift", INTRO_MS + 2_000)
    assert.ok(players.every((player) => player.view.introMs === 0 && player.view.clockMs <= ROUND_MS))
    await until(() => host.position !== null, "first shift snapshot")
    const spawn = SPAWNS[host.view.me.slot]
    assert.ok(Math.hypot(host.position!.x - spawn.x, host.position!.z - spawn.z) < .05, "no movement during the intro")
    const smugglers = players.filter((player) => player.view.me.role === "smuggler")
    const crew = players.filter((player) => player.view.me.role === "crew")
    assert.equal(smugglers.length, 1)
    assert.equal(crew.length, 3)
    assert.equal(Boolean(host.view.result), false)
    assert.ok(host.view.players.every((entry) => !("role" in entry)))

    const smuggler = smugglers[0]
    const [investigator, left, right] = crew
    await investigator.interact("take", () => investigator.notice === "Move closer to an available crate.")
    assert.equal(investigator.view.me.carry, null)

    await smuggler.go({ x: 0, z: 3.9 }, CRATES[1].position)
    await smuggler.interact("take", () => smuggler.view.me.carry === 1)
    await smuggler.go({ x: 0, z: -1.3 }, { x: STAMPS.east.x, z: -1.3 }, STAMPS.east)
    await smuggler.interact("stamp", () => smuggler.view.me.sabotageLeft === 1)
    assert.equal(investigator.view.evidence.length, 0)
    assert.equal(investigator.view.me.carrySeal, null)
    await smuggler.interact("drop", () => smuggler.view.me.carry === null)
    // Setting a crate down does not let the same player take it again straight away.
    await smuggler.interact("take", () => smuggler.notice.startsWith("You just had this crate"))
    assert.equal(smuggler.view.me.carry, null)

    await investigator.go({ x: 7.7, z: 3.9 }, STAMPS.east)
    await investigator.interact("take", () => investigator.view.me.carry === 1)
    await investigator.go({ x: STAMPS.east.x, z: -1.3 }, { x: WEIGHHOUSE.x, z: -1.3 }, WEIGHHOUSE)
    await investigator.interact("weigh", () => investigator.view.me.found?.pier === "east")
    assert.equal(host.view.evidence.length, 0)

    investigator.room.send("share")
    await until(() => players.every((player) => player.view.evidence.length === 1), "shared mismatch")
    investigator.room.send("audit")
    await until(() => players.every((player) => player.view.phase === "audit"), "audit")
    investigator.room.send("vote", "east")
    await until(() => investigator.view.me.voted, "first vote")
    investigator.room.send("vote", "west")
    for (const player of players.filter((member) => member !== investigator)) player.room.send("vote", "east")
    await until(() => players.every((player) => player.view.closedPier === "east"), "pier closure")
    assert.match(host.view.auditReport ?? "", /confirms seal changes on crate 2/)

    let reconnected = false
    right.room.onReconnect(() => { reconnected = true })
    right.room.connection!.close(4010)
    await until(() => reconnected, "automatic reconnection", 5_000)
    await until(() => host.view.players.find((player) => player.slot === right.view.me.slot)?.online === true, "restored seat")
    assert.equal(right.view.me.role, "crew")

    await Promise.all([
      (async () => {
        await investigator.interact("weigh", () => investigator.view.me.verified)
        await investigator.go(PIERS.west)
        await investigator.interact("load", () => investigator.view.me.carry === null)
      })(),
      ...([left, right] as const).map(async (member, index) => {
        const id = index === 0 ? 0 : 2
        const x = index === 0 ? -3.2 : 3
        await member.go({ x, z: 3.9 }, { x, z: -3.15 })
        await member.interact("take", () => member.view.me.carry === id)
        await member.go({ x, z: -1.3 }, { x: WEIGHHOUSE.x, z: -1.3 }, WEIGHHOUSE)
        await member.interact("weigh", () => member.view.me.verified)
        await member.go(PIERS.west)
        await member.interact("load", () => member.view.me.carry === null)
      }),
    ])

    await until(() => players.every((player) => player.view.phase === "results"), "results")
    assert.equal(host.view.result?.winner, "crew")
    assert.equal(host.view.result?.smuggler, smuggler.view.players.find((player) =>
      player.slot === smuggler.view.me.slot)?.name)
    assert.equal(host.view.delivered, 3)
    const story = host.view.result?.story ?? []
    assert.deepEqual(story.slice(0, 4).map((line) => line.kind), ["swap", "found", "shared", "audit"])
    assert.equal(story[0].slot, smuggler.view.me.slot)
    assert.deepEqual([story[0].crate, story[0].pier], [1, "east"])
    assert.equal(story[1].slot, investigator.view.me.slot)
    assert.equal(story[3].pier, "east")
    assert.equal(story.filter((line) => line.kind === "loaded").length, 3)
    assert.ok(story.every((line, index) => index === 0 || line.atMs >= story[index - 1].atMs))
    host.room.send("again")
    await until(() => players.every((player) => player.view.phase === "lobby"), "rematch lobby")
    assert.ok(host.view.players.every((player) => !player.ready))
    assert.equal(host.view.me.role, null)

    const names = recorded.map((event) => event.name)
    assert.equal(names[0], "room_create")
    assert.equal(recorded.find((event) => event.name === "round_start")?.fields?.introMs, INTRO_MS)
    assert.equal(names.filter((name) => name === "room_join").length, 4)
    assert.deepEqual(recorded.find((event) => event.name === "interaction_rejected")?.fields,
      { action: "take", reason: "not_near_crate" })
    assert.ok(recorded.some((event) => event.name === "interaction_rejected" &&
      event.fields?.reason === "pickup_hold"))
    const milestones = new Set<TelemetryEvent>([
      "round_start", "crate_pickup", "crate_inspect", "sabotage", "audit_called", "audit_resolved", "round_end", "rematch",
    ])
    const sequence = names.filter((name) => milestones.has(name))
    assert.deepEqual(sequence.slice(0, 7), [
      "round_start", "crate_pickup", "sabotage", "crate_pickup", "crate_inspect", "audit_called", "audit_resolved",
    ])
    assert.deepEqual(sequence.slice(-2), ["round_end", "rematch"])
    assert.equal(names.at(-1), "rematch")
    assert.equal(recorded.find((event) => event.name === "round_end")?.fields?.winner, "crew")
    assert.ok(names.indexOf("reconnect_start") > -1 && names.indexOf("reconnect_start") < names.indexOf("reconnect_success"))

    const roundEvents = recorded.slice(names.indexOf("round_start"))
    assert.equal(new Set(roundEvents.map((event) => event.scope?.round)).size, 1)
    assert.match(String(roundEvents[0].scope?.round), /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/)
    const times = roundEvents.map((event) => event.scope?.t ?? -1)
    assert.ok(times.every((time, index) => index === 0 || time >= times[index - 1]))
  } finally {
    await Promise.allSettled(connections.map((room) => room.leave()))
    await server.gracefullyShutdown(false)
    setTelemetry(previousTelemetry)
  }
})
