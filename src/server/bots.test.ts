import assert from "node:assert/strict"
import { createServer } from "node:http"
import { setTimeout as delay } from "node:timers/promises"
import { test } from "node:test"
import { Server } from "@colyseus/core"
import { Client, type Room } from "@colyseus/sdk"
import { WebSocketTransport } from "@colyseus/ws-transport"
import { ROOM_TYPE, VERSION, decodeSnapshot, displayName, quantizedPosition, type RoomView } from "../shared/protocol"
import { DEFAULT_LAYOUT, MARKET_LAYOUTS, MAX_PLAYERS, TICK_MS, cargoCount, cargoFor, step, walkable, within } from "../shared/world"
import { BOT_REACH, headingTo } from "./bot-navigation"
import { BotController, type DeliberationSample } from "./bot-controller"
import { MarketRoom, activeRoomCount, setTelemetry } from "./market-room"
import { createTelemetry, type TelemetryEvent } from "./telemetry"

test("display names normalize Unicode and reject markup and overlong names", () => {
  assert.equal(displayName("  Nguyễn   Lâm  "), "Nguyễn Lâm")
  assert.equal(displayName("กัลยา"), "กัลยา")
  assert.equal(displayName("<b>Sam</b>"), null)
  assert.equal(displayName("X".repeat(21)), null)
})

test("bots can navigate around the current map's obstacles using player movement", () => {
  for (const layout of MARKET_LAYOUTS) {
    const stations = [...layout.cargoSlots, ...Object.values(layout.piers),
      ...Object.values(layout.stamps), layout.weighhouse]
    for (const from of [...layout.spawns, ...stations]) {
      for (const target of stations) {
        let point = from
        for (let counter = 0; counter < 160 && !within(point, target, BOT_REACH); counter++) {
          const mask = headingTo(quantizedPosition(point), target, layout)
          point = step(step(point, mask, TICK_MS, layout), mask, TICK_MS, layout)
        }
        assert.ok(within(point, target, BOT_REACH), JSON.stringify({ layout: layout.id, from, target, stoppedAt: point }))
      }
    }
  }
  assert.equal(walkable(0, 0, DEFAULT_LAYOUT), false)
  assert.equal(walkable(0, -4.55, DEFAULT_LAYOUT), true)
  assert.equal(walkable(0, 2.75, DEFAULT_LAYOUT), true)
})

async function until<T>(read: () => T | undefined, description: string, timeout = 3_000): Promise<T> {
  const end = performance.now() + timeout
  do {
    const value = read()
    if (value !== undefined) return value
    await delay(25)
  } while (performance.now() < end)
  assert.fail("Timed out waiting for " + description)
}

function observe(room: Room) {
  let view: RoomView | undefined
  let updates = 0
  room.onMessage("view", (message: RoomView) => { view = message; updates++ })
  room.onMessage("notice", () => {})
  room.send("sync")
  return {
    get updates() { return updates },
    waitFor: (predicate: (view: RoomView) => boolean, description: string, ms?: number) =>
      until(() => view && predicate(view) ? view : undefined, description, ms),
  }
}

class BotTestRoom extends MarketRoom {
  protected chooseSmuggler() {
    return 1
  }
}

test("a solo host can finish and rematch with bots, and humans have lobby priority", {
  timeout: 75_000,
}, async () => {
  const http = createServer()
  const server = new Server({
    greet: false,
    gracefullyShutdown: false,
    transport: new WebSocketTransport({ server: http }),
  })
  const events: { event: TelemetryEvent; fields: unknown }[] = []
  const previous = setTelemetry({
    ...createTelemetry({ build: "test" }),
    event: (event, fields) => { events.push({ event, fields }) },
  })
  const connected = new Set<Room>()

  try {
    server.define(ROOM_TYPE, BotTestRoom)
    await server.listen(0, "127.0.0.1")
    const address = http.address()
    assert.ok(address && typeof address !== "string")
    const client = new Client("http://127.0.0.1:" + address.port)
    const host = await client.create(ROOM_TYPE, { name: "  Nguyễn   Lâm  ", version: VERSION })
    connected.add(host)
    const hostState = observe(host)
    let changedPosition = false
    host.onMessage("movement", (bytes: Uint8Array) => {
      const snapshot = decodeSnapshot(bytes)
      if (snapshot?.players.some(({ position, slot }) =>
        slot !== 0 && !within(position, DEFAULT_LAYOUT.spawns[slot], .5))) changedPosition = true
    })

    const solo = await hostState.waitFor((view) => view.players.filter((seat) => seat.bot).length === 3, "solo roster")
    assert.equal(solo.fillWithBots, true)
    assert.equal(solo.botDifficulty, "normal")
    assert.ok(solo.players.filter((seat) => seat.bot).every((seat) => seat.ready && seat.online))
    assert.equal(solo.host, solo.me.slot)
    assert.equal(solo.layout, "canals")
    assert.equal(solo.players.find((seat) => seat.slot === solo.me.slot)?.name, "Nguyễn Lâm")

    const guest = await client.joinById(host.roomId, { name: "nguyễn lâm", version: VERSION })
    connected.add(guest)
    const guestState = observe(guest)
    await hostState.waitFor((view) =>
      view.players.length === 2 && view.players.every((seat) => !seat.bot), "automatic human-only lobby")
    const guestLobby = await guestState.waitFor((view) => view.players.length === 2, "guest lobby")
    assert.equal(guestLobby.players.find((seat) => seat.slot === guestLobby.me.slot)?.name, "nguyễn lâm 2")

    guest.send("bots", true)
    guest.send("layout", "compact")
    guest.send("botDifficulty", "hard")
    const updates = guestState.updates
    guest.send("sync")
    await guestState.waitFor((view) =>
      guestState.updates > updates && !view.fillWithBots && view.layout === "canals" &&
      view.botDifficulty === "normal", "host-only settings")

    host.send("bots", true)
    await hostState.waitFor((view) => view.players.filter((seat) => seat.bot).length === 2, "host-enabled fill")
    await guest.leave()
    connected.delete(guest)
    await hostState.waitFor((view) => view.players.filter((seat) => seat.bot).length === 3, "replacement after leave")

    host.send("bots", false)
    await hostState.waitFor((view) => view.players.length === 1 && !view.fillWithBots, "host-disabled fill")
    host.send("bots", true)
    await hostState.waitFor((view) => view.players.length === 4 && view.fillWithBots, "restored solo fill")

    host.send("ready")
    await hostState.waitFor((view) => view.players.every((seat) => seat.ready), "host ready")
    host.send("botDifficulty", "easy")
    await hostState.waitFor((view) => view.botDifficulty === "easy" &&
      view.players.some((seat) => !seat.bot && !seat.ready), "difficulty resets readiness")
    host.send("botDifficulty", "hard")
    await hostState.waitFor((view) => view.botDifficulty === "hard", "hard difficulty")
    // B1: scaled cargo needs one crate per seat (four here). Like other settings it resets readiness.
    host.send("ready")
    await hostState.waitFor((view) => view.players.every((seat) => seat.ready), "ready before cargo change")
    host.send("cargo", "scaled")
    await hostState.waitFor((view) => view.cargoProfile === "scaled" &&
      view.players.some((seat) => !seat.bot && !seat.ready), "cargo resets readiness")
    host.send("ready")
    await hostState.waitFor((view) => view.players.every((seat) => seat.ready), "ready on hard")
    host.send("start")
    const intro = await hostState.waitFor((view) => view.phase === "intro", "solo intro")
    assert.equal(intro.me.role, "crew")
    assert.equal(intro.crates.length, 4)
    assert.deepEqual(intro.crates.map((crate) => crate.id), [0, 1, 2, 3])
    const started = await hostState.waitFor((view) => view.phase === "shift", "solo shift", 6_000)
    assert.equal(started.me.role, "crew")
    assert.ok(started.players.every((seat) => !("role" in seat)))
    assert.equal(started.result, null)
    host.send("layout", "compact")
    host.send("botDifficulty", "easy")

    const evidence = await hostState.waitFor((view) => view.evidence.length > 0, "bot sabotage and evidence", 24_000)
    assert.equal(changedPosition, true)
    assert.equal(evidence.layout, "canals")
    assert.equal(evidence.botDifficulty, "hard")
    const reportedPier = evidence.evidence[0].pier
    host.send("audit")
    await hostState.waitFor((view) => view.phase === "audit", "solo audit")
    host.send("vote", reportedPier)
    const audited = await hostState.waitFor((view) => view.phase === "shift" && view.auditUsed, "bot votes", 6_000)
    assert.equal(audited.closedPier, reportedPier)

    const results = await hostState.waitFor((view) => view.phase === "results", "solo results", 32_000)
    assert.equal(results.delivered, 4)
    assert.match(results.result?.reason ?? "", /all 4 verified crates/)
    assert.equal(results.result?.winner, "crew")
    assert.equal(results.players.find((seat) => seat.name === results.result?.smuggler)?.bot, true)
    assert.equal(results.me.deliveries, 0)
    const smugglerSlot = results.players.find((seat) => seat.name === results.result?.smuggler)?.slot
    assert.ok(results.result?.story.some((line) => line.kind === "swap" && line.slot === smugglerSlot))
    assert.equal(results.result?.story.filter((line) => line.kind === "loaded").length, 4)
    assert.equal(events.filter(({ event }) => event === "audit_vote").length, 1)
    assert.equal(events.filter(({ event }) => event === "crate_load").length, 0)
    assert.equal(events.filter(({ event }) => event === "interaction_rejected").length, 0)
    assert.equal((events.find(({ event }) => event === "round_start")?.fields as { botSeats: number }).botSeats, 3)
    assert.equal((events.find(({ event }) => event === "round_start")?.fields as { botDifficulty: string }).botDifficulty, "hard")
    assert.deepEqual(Object.fromEntries(Object.entries(events.find(({ event }) => event === "round_start")?.fields as object)
      .filter(([key]) => key === "cargoProfile" || key === "crates")), { cargoProfile: "scaled", crates: 4 })

    host.send("again")
    const rematch = await hostState.waitFor((view) => view.phase === "lobby", "solo rematch")
    assert.equal(rematch.players.filter((seat) => seat.bot && seat.ready).length, 3)
    assert.equal(rematch.players.find((seat) => seat.slot === rematch.me.slot)?.ready, false)
    assert.equal(rematch.botDifficulty, "hard")
    assert.equal(rematch.cargoProfile, "scaled")
    await host.leave()
    connected.delete(host)
    await until(() => activeRoomCount() === 0 ? true : undefined, "room disposal after the last human leaves")
  } finally {
    await Promise.allSettled([...connected].map((room) => room.leave()))
    await server.gracefullyShutdown(false)
    setTelemetry(previous)
  }
})

// A2: arrival deliberation. A bot walks to a crate, then waits its sampled reaction time
// from the moment it arrives. Timing depends on difficulty and seed, never on role.
function botView(role: "crew" | "smuggler"): RoomView {
  const layout = MARKET_LAYOUTS.find((entry) => entry.id === "compact")!
  return {
    code: "TEST22", phase: "shift", clockMs: 300_000, introMs: 0, auditMs: 0, remainingClosureMs: 0,
    closedPier: null, auditUsed: false, auditReport: null, players: [], host: 0, minimumPlayers: 4,
    fillWithBots: true, botDifficulty: "normal", layout: "compact", cargoProfile: "baseline", investigation: "M0", jobs: "standard", preparedMs: { west: 0, east: 0 }, meeting: null, delivered: 0, evidence: [],
    crates: layout.crates.map(({ position, seal, kg }, id) =>
      ({ id, position, carrier: null, loaded: false, expectedSeal: seal, kg })),
    me: {
      slot: 1, role, carry: null, carrySeal: null, verified: false, sabotageLeft: role === "smuggler" ? 2 : 0,
      found: null, voted: false, vote: null, job: null, deliveries: 0, sharedFindings: 0,
    },
    result: null,
  }
}

function walkToFirstTake(seed: number, difficulty: "easy" | "normal" | "hard", role: "crew" | "smuggler") {
  const layout = MARKET_LAYOUTS.find((entry) => entry.id === "compact")!
  const bot = new BotController(seed)
  const samples: DeliberationSample[] = []
  bot.onDeliberation = (sample) => samples.push(sample)
  bot.reset(0, difficulty)
  const view = botView(role)
  let position = layout.spawns[1]
  let arrived: number | null = null
  for (let now = 0; now < 20_000; now += TICK_MS) {
    const intent = bot.decide({ view, positions: [{ slot: 1, position: quantizedPosition(position) }], now })
    if (arrived === null && intent.mask === 0 && !intent.action) arrived = now
    if (intent.action) return { arrived: arrived ?? now, acted: now, travelled: now > 0, sample: samples[0] }
    position = step(position, intent.mask, TICK_MS, layout)
  }
  assert.fail("The bot never acted")
}

test("bots start their reaction delay on arrival, scaled by difficulty and identical for both roles", () => {
  const ranges = { easy: [1600, 2600], normal: [600, 1300], hard: [230, 660] } as const
  for (const difficulty of ["easy", "normal", "hard"] as const) {
    for (let seed = 1; seed <= 20; seed++) {
      const crew = walkToFirstTake(seed, difficulty, "crew")
      const smuggler = walkToFirstTake(seed, difficulty, "smuggler")
      assert.equal(crew.sample.kind, "take")
      assert.ok(crew.sample.waitedMs >= ranges[difficulty][0] && crew.sample.waitedMs < ranges[difficulty][1] + TICK_MS,
        JSON.stringify({ difficulty, seed, sample: crew.sample }))
      assert.ok(crew.acted - crew.arrived >= ranges[difficulty][0] - TICK_MS, "delay counted from arrival, not from the start")
      assert.deepEqual([smuggler.arrived, smuggler.acted, smuggler.sample.waitedMs],
        [crew.arrived, crew.acted, crew.sample.waitedMs], "no timing tell between roles")
    }
  }
})

test("cargo profiles keep the baseline crates and scale one crate per seat", () => {
  for (const layout of MARKET_LAYOUTS) {
    assert.equal(layout.cargoSlots.length, MAX_PLAYERS)
    assert.deepEqual(cargoFor(layout, 3).map((crate) => crate.position), layout.crates.map((crate) => crate.position))
    assert.deepEqual(cargoFor(layout, 3).map((crate) => crate.seal), layout.crates.map((crate) => crate.seal))
    for (const [index, slot] of layout.cargoSlots.entries()) {
      assert.ok(walkable(slot.x, slot.z, layout), JSON.stringify({ layout: layout.id, slot }))
      for (const other of layout.cargoSlots.slice(index + 1)) {
        assert.ok(Math.hypot(slot.x - other.x, slot.z - other.z) >= 1.2, "crates stay apart")
      }
    }
  }
  assert.deepEqual([2, 3, 4, 5, 6, 7, 8].map((seats) => cargoCount("scaled", seats)), [3, 3, 4, 5, 6, 7, 8])
  assert.deepEqual([4, 8].map((seats) => cargoCount("baseline", seats)), [3, 3])
})
