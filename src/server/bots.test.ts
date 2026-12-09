import assert from "node:assert/strict"
import { createServer } from "node:http"
import { setTimeout as delay } from "node:timers/promises"
import { test } from "node:test"
import { Server } from "@colyseus/core"
import { Client, type Room } from "@colyseus/sdk"
import { WebSocketTransport } from "@colyseus/ws-transport"
import { ROOM_TYPE, VERSION, decodeSnapshot, displayName, quantizedPosition, type RoomView } from "../shared/protocol"
import { DEFAULT_LAYOUT, MARKET_LAYOUTS, MAX_PLAYERS, TICK_MS, cargoCount, cargoFor, step, walkable, within } from "../shared/world"
import type { Point } from "../shared/world"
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
    // A new room is a Port shift (DEC-018). This test follows the Standard baseline: three crates, the ship leaves when they are loaded.
    assert.equal(solo.flow, "port")
    host.send("flow", "classic")
    await hostState.waitFor((view) => view.flow === "classic", "Standard shift")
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
    fillWithBots: true, botDifficulty: "normal", layout: "compact", cargoProfile: "baseline", investigation: "M0", jobs: "standard", arrival: "start", orders: "any", flow: "classic", telemetry: false, quota: null, quickAboard: 0, harbour: "none", tide: null, scale: "single", scaleState: { busyMs: 0, by: null, queue: 0 }, scaleLog: [], nextWave: null, preparedMs: { west: 0, east: 0 }, meeting: null, delivered: 0, evidence: [],
    sabotage: "seals", jammedMs: { weighhouse: 0, west_pier: 0, east_pier: 0 },
    crates: layout.crates.map(({ position, seal, kg }, id) =>
      ({ id, position, carrier: null, loaded: false, expectedSeal: seal, kg, arrived: true, destination: null, check: "none" })),
    me: {
      slot: 1, role, carry: null, carrySeal: null, verified: false, sabotageLeft: role === "smuggler" ? 2 : 0, jamCooldownMs: 0,
      found: null, voted: false, vote: null, job: null, deliveries: 0, sharedFindings: 0, carryMs: null, carryPause: null,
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

// D1: utility and FSM refactor. The goal a bot picks follows fixed tiers, and a scripted crate cycle
// replays the same intents as the pre-refactor controller (digests recorded from the old build).
function pick(role: "crew" | "smuggler", edit: (view: RoomView) => void) {
  const layout = MARKET_LAYOUTS.find((entry) => entry.id === "compact")!
  const view = botView(role)
  edit(view)
  const bot = new BotController(1)
  bot.reset(0, "easy")
  const position = quantizedPosition(layout.spawns[1])
  bot.decide({ view, positions: [{ slot: 1, position }], now: 100 })
  return bot.lastGoal
}

test("bots pick the highest-tier goal that applies, the same for both roles where the rules allow", () => {
  assert.equal(pick("crew", () => {}), "fetch")
  assert.equal(pick("crew", (view) => { view.crates.forEach((crate) => { crate.loaded = true }) }), "idle")
  assert.equal(pick("crew", (view) => {
    view.crates.forEach((crate) => { crate.loaded = true })
    view.jobs = "prep"
  }), "prep")
  assert.equal(pick("crew", (view) => { view.me.carry = 0; view.crates[0].carrier = 1 }), "weigh")
  assert.equal(pick("crew", (view) => { view.me.carry = 0; view.me.verified = true; view.crates[0].carrier = 1 }), "load")
  assert.equal(pick("smuggler", (view) => { view.me.carry = 0; view.me.carrySeal = view.crates[0].expectedSeal; view.crates[0].carrier = 1 }), "sabotage")
  assert.equal(pick("smuggler", (view) => {
    view.me.carry = 0; view.crates[0].carrier = 1
    view.me.carrySeal = view.crates[0].expectedSeal === "Square" ? "Circle" : "Square"
  }), "dispose")
  // A pending finding outranks a timed job, which outranks any crate work.
  const found = { crate: 0, pier: "west" as const, reporter: "Tide" }
  assert.equal(pick("crew", (view) => { view.me.found = found; view.me.carry = 0; view.crates[0].carrier = 1 }), "share")
  assert.equal(pick("crew", (view) => { view.me.job = { action: "prep", pier: "west", station: "west_pier", ms: 1000 } }), "hold")
  assert.equal(pick("crew", (view) => {
    view.me.found = found
    view.evidence = [found]
  }), "fetch", "a finding already shared is not shared again")
  assert.equal(pick("smuggler", (view) => { view.me.found = found }), "fetch", "only Crew share findings")
  assert.equal(pick("crew", (view) => { view.phase = "audit" }), "vote")
  assert.equal(pick("crew", (view) => { view.phase = "meeting"; view.meeting = { stage: "discussion" } as RoomView["meeting"] }), null)
  assert.equal(pick("crew", (view) => { view.phase = "meeting"; view.meeting = { stage: "voting" } as RoomView["meeting"] }), "vote")
  assert.equal(pick("crew", (view) => { view.phase = "lobby" }), null)
})

/**
 * A bot works the crates in a minimal fake room (no server): take, weigh, load, with the Smuggler's stamp and drop,
 * pier prep, then an audit vote. Returns an FNV-1a digest of every decision, with its time.
 */
function scenarioDigest(role: "crew" | "smuggler", difficulty: "easy" | "normal" | "hard", jobs: "standard" | "prep") {
  const layout = MARKET_LAYOUTS.find((entry) => entry.id === "compact")!
  const bot = new BotController(7)
  bot.reset(0, difficulty)
  const view = botView(role)
  view.jobs = jobs
  let position = layout.spawns[1]
  let digest = 2166136261
  const record = (now: number, mask: number, action: unknown) => {
    const text = now + "|" + mask + "|" + JSON.stringify(action ?? null)
    for (let index = 0; index < text.length; index++) digest = Math.imul(digest ^ text.charCodeAt(index), 16777619) >>> 0
  }
  for (let now = 0; now < 120_000 && view.crates.some((crate) => !crate.loaded); now += 2 * TICK_MS) {
    const intent = bot.decide({ view, positions: [{ slot: 1, position: quantizedPosition(position) }], now })
    record(now, intent.mask, intent.action)
    for (let tick = 0; tick < 2; tick++) position = step(position, intent.mask, TICK_MS, layout)
    if (intent.action?.type !== "interact") continue
    const crate = view.crates.find((entry) => entry.id === view.me.carry)
    switch (intent.action.interaction) {
      case "take": {
        const free = view.crates.filter((entry) => !entry.loaded && entry.carrier === null)
          .sort((a, b) => Math.hypot(a.position.x - position.x, a.position.z - position.z) -
            Math.hypot(b.position.x - position.x, b.position.z - position.z))[0]
        if (free) { free.carrier = 1; view.me.carry = free.id; view.me.carrySeal = free.expectedSeal; view.me.verified = false }
        break
      }
      case "stamp":
        if (crate) { view.me.carrySeal = crate.expectedSeal === "Square" ? "Circle" : "Square"; view.me.sabotageLeft-- }
        break
      case "weigh": view.me.verified = true; break
      case "drop":
        if (crate) { crate.carrier = null; crate.position = { ...position }; view.me.carry = null; view.me.carrySeal = null }
        break
      case "load":
        if (crate) { crate.loaded = true; crate.carrier = null; view.me.carry = null; view.delivered++ }
        break
      case "prep": view.preparedMs.west = 40_000; break
    }
  }
  view.phase = "audit"
  view.evidence = [{ crate: 0, pier: "east", reporter: "x" }]
  for (let now = 120_000; now < 126_000; now += 2 * TICK_MS) {
    const intent = bot.decide({ view, positions: [], now })
    record(now, intent.mask, intent.action)
    if (intent.action?.type === "vote") view.me.voted = true
  }
  return digest.toString(16)
}

test("a scripted crate cycle, prep and audit vote replay the pre-refactor intents exactly", () => {
  const digests: Record<string, string> = {}
  for (const role of ["crew", "smuggler"] as const) for (const difficulty of ["easy", "normal", "hard"] as const)
    for (const jobs of ["standard", "prep"] as const) digests[role + "/" + difficulty + "/" + jobs] = scenarioDigest(role, difficulty, jobs)
  assert.deepEqual(digests, EXPECTED_DIGESTS)
})

// Recorded from the controller before the refactor (commit c1557f76beb2).
const EXPECTED_DIGESTS: Record<string, string> = {
  "crew/easy/standard": "3aa3bc12", "crew/easy/prep": "3aa3bc12",
  "crew/normal/standard": "cc163947", "crew/normal/prep": "cc163947",
  "crew/hard/standard": "df04efc2", "crew/hard/prep": "df04efc2",
  "smuggler/easy/standard": "4ccb4767", "smuggler/easy/prep": "691fbecf",
  "smuggler/normal/standard": "3413cf1", "smuggler/normal/prep": "dd7f235d",
  "smuggler/hard/standard": "f98727f5", "smuggler/hard/prep": "ace885d0",
}

// G0: bots follow manifest orders, ignore cargo that has not arrived, and leave a crate to a human who is
// nearer and walking towards it (teammate etiquette). None of these changes a reaction time.
function seatedView(role: "crew" | "smuggler", edit: (view: RoomView) => void = () => {}) {
  const view = botView(role)
  view.players = [
    { slot: 0, name: "Sam", ready: true, online: true, bot: false },
    { slot: 1, name: "Tide", ready: true, online: true, bot: true },
  ]
  edit(view)
  return view
}

test("bots ignore cargo that has not arrived and never target it", () => {
  const layout = MARKET_LAYOUTS.find((entry) => entry.id === "compact")!
  const view = seatedView("crew", (v) => { v.crates.forEach((crate) => { crate.arrived = false }); v.crates[2].arrived = true })
  const bot = new BotController(3)
  bot.reset(0, "hard")
  const positions = [{ slot: 1, position: quantizedPosition(layout.spawns[1]) }]
  let position = layout.spawns[1]
  for (let now = 0; now < 15_000; now += 2 * TICK_MS) {
    const intent = bot.decide({ view, positions: [{ slot: 1, position: quantizedPosition(position) }], now })
    if (intent.action) {
      assert.ok(within(position, view.crates[2].position, BOT_REACH), "it walked to the one crate that arrived")
      return
    }
    position = step(position, intent.mask, TICK_MS, layout)
    position = step(position, intent.mask, TICK_MS, layout)
  }
  void positions
  assert.fail("The bot never took the arrived crate")
})

test("bots with no arrived crate wait instead of walking to the Warehouse", () => {
  const view = seatedView("crew", (v) => { v.crates.forEach((crate) => { crate.arrived = false }) })
  assert.equal(pickFrom(view), "idle")
})

function pickFrom(view: RoomView, etiquette = true, positions?: { human: Point; before: Point; me: Point }, share = false) {
  const layout = MARKET_LAYOUTS.find((entry) => entry.id === "compact")!
  const bot = new BotController(1, "easy", etiquette, share)
  bot.reset(0, "easy")
  const me = positions?.me ?? layout.spawns[1]
  if (positions) {
    bot.decide({ view, positions: [{ slot: 0, position: quantizedPosition(positions.before) }, { slot: 1, position: quantizedPosition(me) }], now: 100 })
  }
  bot.decide({
    view, now: 200,
    positions: [{ slot: 0, position: quantizedPosition(positions?.human ?? layout.spawns[0]) }, { slot: 1, position: quantizedPosition(me) }],
  })
  return bot.lastGoal
}

test("a bot leaves a free crate to a human who is nearer and walking towards it, and takes it otherwise", () => {
  const layout = MARKET_LAYOUTS.find((entry) => entry.id === "compact")!
  const target = layout.crates[0].position
  const view = seatedView("crew", (v) => { v.crates[1].loaded = true; v.crates[2].loaded = true })
  const far = { x: target.x + 6, z: target.z + 6 }
  const closer = { x: target.x + 1.6, z: target.z + 1.6 }
  const farther = { x: target.x + 2.4, z: target.z + 2.4 }
  // The bot is far from the crate; a human closes in on it.
  const approaching = { me: far, before: farther, human: closer }
  assert.equal(pickFrom(view, true, approaching), "idle", "the bot gives way")
  assert.equal(pickFrom(view, false, approaching), "fetch", "etiquette off: the old behaviour")
  // A human who stands still, walks away, or is farther than the bot does not hold it back.
  assert.equal(pickFrom(view, true, { me: far, before: closer, human: closer }), "fetch")
  assert.equal(pickFrom(view, true, { me: far, before: closer, human: farther }), "fetch")
  assert.equal(pickFrom(view, true, { me: closer, before: far, human: farther }), "fetch", "the bot is the nearer one")
  // A bot seat never makes another bot wait.
  const allBots = seatedView("crew", (v) => { v.crates[1].loaded = true; v.crates[2].loaded = true; v.players[0].bot = true })
  assert.equal(pickFrom(allBots, true, approaching), "fetch")
  // A human already carrying a crate is not heading for another one.
  const carrying = seatedView("crew", (v) => { v.crates[1].loaded = true; v.crates[2].loaded = true; v.crates[1].loaded = false; v.crates[1].carrier = 0 })
  assert.equal(pickFrom(carrying, true, approaching), "fetch")
})

test("etiquette is the same for both roles, so it is no tell", () => {
  const layout = MARKET_LAYOUTS.find((entry) => entry.id === "compact")!
  const target = layout.crates[0].position
  const approaching = {
    me: { x: target.x + 6, z: target.z + 6 }, before: { x: target.x + 2.4, z: target.z + 2.4 }, human: { x: target.x + 1.6, z: target.z + 1.6 },
  }
  for (const role of ["crew", "smuggler"] as const) {
    const view = seatedView(role, (v) => { v.crates[1].loaded = true; v.crates[2].loaded = true })
    assert.equal(pickFrom(view, true, approaching), "idle", role)
  }
})

test("a bot carrying a verified crate with a manifest order walks to the ordered pier, whichever is closer", () => {
  const layout = MARKET_LAYOUTS.find((entry) => entry.id === "compact")!
  for (const [destination, other] of [["east", "west"], ["west", "east"]] as const) {
    for (const role of ["crew", "smuggler"] as const) {
      const view = seatedView(role, (v) => {
        v.me.carry = 0; v.me.verified = true; v.me.carrySeal = v.crates[0].expectedSeal; v.me.sabotageLeft = 0
        v.crates[0].carrier = 1; v.crates[0].destination = destination
      })
      const bot = new BotController(5, "hard")
      bot.reset(0, "hard")
      // Start right beside the pier the crate is NOT ordered to.
      let position = { ...layout.piers[other] }
      let acted = false
      for (let now = 0; now < 30_000 && !acted; now += 2 * TICK_MS) {
        const intent = bot.decide({ view, positions: [{ slot: 1, position: quantizedPosition(position) }], now })
        if (intent.action) {
          acted = true
          assert.equal(intent.action.type === "interact" && intent.action.interaction, "load")
          assert.ok(within(position, layout.piers[destination], BOT_REACH), role + " loads at " + destination)
        }
        position = step(step(position, intent.mask, TICK_MS, layout), intent.mask, TICK_MS, layout)
      }
      assert.ok(acted, role + " eventually loads")
    }
  }
})

test("a bot whose ordered pier is closed walks there and waits, and does not try to load", () => {
  const layout = MARKET_LAYOUTS.find((entry) => entry.id === "compact")!
  const view = seatedView("crew", (v) => {
    v.me.carry = 0; v.me.verified = true; v.me.carrySeal = v.crates[0].expectedSeal
    v.crates[0].carrier = 1; v.crates[0].destination = "west"; v.closedPier = "west"
  })
  const bot = new BotController(5, "hard")
  bot.reset(0, "hard")
  let position = { ...layout.piers.east }
  for (let now = 0; now < 20_000; now += 2 * TICK_MS) {
    const intent = bot.decide({ view, positions: [{ slot: 1, position: quantizedPosition(position) }], now })
    assert.equal(intent.action, undefined, "never tries a closed pier")
    position = step(step(position, intent.mask, TICK_MS, layout), intent.mask, TICK_MS, layout)
  }
  assert.ok(within(position, layout.piers.west, BOT_REACH), "waits at the ordered pier")
})

// G0 PR A: bounded bot share. While a human is working a bot leaves that human crates and does not take more
// than a fair share of the chains. It never slows a bot down and it ignores humans who are not working.
function fourSeats(edit: (view: RoomView) => void = () => {}) {
  return seatedView("crew", (view) => {
    view.players = [
      { slot: 0, name: "Sam", ready: true, online: true, bot: false },
      { slot: 1, name: "Tide", ready: true, online: true, bot: true },
      { slot: 2, name: "Reed", ready: true, online: true, bot: true },
      { slot: 3, name: "Kite", ready: true, online: true, bot: true },
    ]
    edit(view)
  })
}

function shareGoal(view: RoomView, share: boolean, now = 100, humanMoves = false, ticks = 1) {
  const layout = MARKET_LAYOUTS.find((entry) => entry.id === "compact")!
  const bot = new BotController(1, "easy", false, share)
  bot.reset(0, "easy")
  let goal: string | null = null
  for (let tick = 0; tick < ticks; tick++) {
    const human = { x: layout.spawns[0].x + (humanMoves ? (tick % 2) * .2 : 0), z: layout.spawns[0].z }
    bot.decide({
      view, now: now + tick * 100,
      positions: [{ slot: 0, position: quantizedPosition(human) }, { slot: 1, position: quantizedPosition(layout.spawns[1]) }],
    })
    goal = bot.lastGoal
  }
  return goal
}

test("a bot leaves one crate for a working human, and takes the rest", () => {
  assert.equal(shareGoal(fourSeats(), true), "fetch", "three free crates, one reserved: the bot may take one")
  const twoTaken = fourSeats((view) => { view.crates[0].carrier = 2; view.crates[1].carrier = 3 })
  assert.equal(shareGoal(twoTaken, true), "idle", "the last free crate is for the human")
  assert.equal(shareGoal(twoTaken, false), "fetch", "share off: the old behaviour")
  // The human already has a crate in hand, so nothing is reserved for them.
  const humanHasOne = fourSeats((view) => { view.crates[0].carrier = 2; view.crates[1].carrier = 0 })
  assert.equal(shareGoal(humanHasOne, true), "fetch")
})

test("a human who stands still, or an all-bot room, never holds a bot back", () => {
  const twoTaken = fourSeats((view) => { view.crates[0].carrier = 2; view.crates[1].carrier = 3 })
  const layout = MARKET_LAYOUTS.find((entry) => entry.id === "compact")!
  const bot = new BotController(1, "easy", false, true)
  bot.reset(0, "easy")
  const still = [{ slot: 0, position: quantizedPosition(layout.spawns[0]) }, { slot: 1, position: quantizedPosition(layout.spawns[1]) }]
  bot.decide({ view: twoTaken, now: 100, positions: still })
  assert.equal(bot.lastGoal, "idle", "a human who has just started still has a crate held for them")
  bot.decide({ view: twoTaken, now: 20_000, positions: still })
  assert.equal(bot.lastGoal, "fetch", "the human has not moved for more than 8 s")
  const allBots = fourSeats((view) => { view.players[0].bot = true; view.crates[0].carrier = 2; view.crates[1].carrier = 3 })
  assert.equal(shareGoal(allBots, true), "fetch")
  const gone = fourSeats((view) => { view.players[0].online = false; view.crates[0].carrier = 2; view.crates[1].carrier = 3 })
  assert.equal(shareGoal(gone, true), "fetch")
})

test("a reserved crate is released once nobody has taken it for 30 s, and a bot stops at its fair share", () => {
  const twoTaken = fourSeats((view) => { view.crates[0].carrier = 2; view.crates[1].carrier = 3 })
  // A human who keeps moving but never takes the crate.
  assert.equal(shareGoal(twoTaken, true, 100, true, 1), "idle")
  assert.equal(shareGoal(twoTaken, true, 31_000, true, 2), "idle", "the reserve only lapses by the cargo clock, measured from the first sight")
  const layout = MARKET_LAYOUTS.find((entry) => entry.id === "compact")!
  const bot = new BotController(1, "easy", false, true)
  bot.reset(0, "easy")
  const seen: (string | null)[] = []
  for (let now = 0; now <= 40_000; now += 500) {
    const human = { x: layout.spawns[0].x + (Math.round(now / 500) % 2) * .2, z: layout.spawns[0].z }
    bot.decide({
      view: twoTaken, now,
      positions: [{ slot: 0, position: quantizedPosition(human) }, { slot: 1, position: quantizedPosition(layout.spawns[1]) }],
    })
    seen.push(bot.lastGoal)
  }
  assert.equal(seen[0], "idle")
  assert.equal(seen.at(-1), "fetch", "after 30 s with the crate untouched, the bot takes it")
  // Fair share: a bot that already loaded one of the first chains does not start another while a human works.
  const doneOne = fourSeats((view) => { view.crates[0].loaded = true; view.delivered = 1 })
  const owner = new BotController(1, "easy", false, true)
  owner.reset(0, "easy")
  const decideWith = (view: RoomView, now: number) => {
    owner.decide({
      view, now, positions: [{ slot: 0, position: quantizedPosition({ x: now % 200 ? 0 : .2, z: layout.spawns[0].z }) },
        { slot: 1, position: quantizedPosition(layout.spawns[1]) }],
    })
    return owner.lastGoal
  }
  const carrying = fourSeats((view) => { view.crates[0].carrier = 1 })
  decideWith(carrying, 100)
  assert.equal(decideWith(doneOne, 200), "idle", "already one of the team's one chain, so over a fair share of 1/4 plus the allowance")
})

// G0 card P3, step B1: bots wait beside a busy scale, like a human would, and inspect when it is free.
test("a bot waits beside a busy shared scale and does not try it, then inspects when it is free", () => {
  const layout = MARKET_LAYOUTS.find((entry) => entry.id === "compact")!
  const carrying = (edit: (view: RoomView) => void) => seatedView("crew", (view) => {
    view.scale = "shared"
    view.me.carry = 0; view.me.carrySeal = view.crates[0].expectedSeal
    view.crates[0].carrier = 1
    edit(view)
  })
  const busy = carrying((v) => { v.scaleState = { busyMs: 2_000, by: 2, queue: 1 } })
  const bot = new BotController(3, "hard")
  bot.reset(0, "hard")
  const position = { ...layout.weighhouse }
  for (let now = 0; now < 6_000; now += 2 * TICK_MS) {
    const intent = bot.decide({ view: busy, positions: [{ slot: 1, position: quantizedPosition(position) }], now })
    assert.equal(intent.action, undefined, "never acts while another seat uses the scale")
  }
  const free = carrying(() => {})
  let action: string | null = null
  for (let now = 6_000; now < 12_000 && !action; now += 2 * TICK_MS) {
    const intent = bot.decide({ view: free, positions: [{ slot: 1, position: quantizedPosition(position) }], now })
    if (intent.action?.type === "interact") action = intent.action.interaction
  }
  assert.equal(action, "weigh")
  // The default Weighhouse never waits, whatever the scale state says.
  const single = carrying((v) => { v.scale = "single"; v.scaleState = { busyMs: 2_000, by: 2, queue: 1 } })
  const other = new BotController(3, "hard")
  other.reset(0, "hard")
  let acted = false
  for (let now = 0; now < 6_000 && !acted; now += 2 * TICK_MS) {
    acted = Boolean(other.decide({ view: single, positions: [{ slot: 1, position: quantizedPosition(position) }], now }).action)
  }
  assert.ok(acted)
})

// G0 B2: quick or full checks. Bots follow the same rules and see the same public log as humans.
function checksView(role: "crew" | "smuggler", edit: (view: RoomView) => void = () => {}) {
  return seatedView(role, (view) => {
    view.scale = "checks"
    view.me.carry = 0; view.me.carrySeal = view.crates[0].expectedSeal; view.me.sabotageLeft = 0
    view.crates[0].carrier = 1
    edit(view)
  })
}

function firstCheck(view: RoomView, seed = 3) {
  const layout = MARKET_LAYOUTS.find((entry) => entry.id === "compact")!
  const bot = new BotController(seed, "hard")
  bot.reset(0, "hard")
  for (let now = 0; now < 8_000; now += 2 * TICK_MS) {
    const intent = bot.decide({ view, positions: [{ slot: 1, position: quantizedPosition(layout.weighhouse) }], now })
    if (intent.action?.type === "interact") return intent.action.interaction
  }
  return null
}

test("with quick and full checks a Crew bot takes a full check when nobody waits and a quick check when others queue; the Smuggler bot always takes a quick check", () => {
  assert.equal(firstCheck(checksView("crew")), "weigh", "nobody waiting: a full check costs nothing")
  assert.equal(firstCheck(checksView("crew", (v) => { v.scaleState = { busyMs: 0, by: null, queue: 2 } })), "quick")
  assert.equal(firstCheck(checksView("crew", (v) => {
    v.scaleState = { busyMs: 0, by: null, queue: 2 }
    v.me.carrySeal = v.crates[0].expectedSeal === "Square" ? "Circle" : "Square"
  })), "weigh", "a seal that looks wrong gets a full check")
  assert.equal(firstCheck(checksView("smuggler")), "quick")
  assert.equal(firstCheck(checksView("smuggler", (v) => { v.scaleState = { busyMs: 0, by: null, queue: 0 } })), "quick")
})

test("the Smuggler bot checks and loads a swapped crate at the quick-check scale instead of setting it down", () => {
  const layout = MARKET_LAYOUTS.find((entry) => entry.id === "compact")!
  const swappedSeal = (v: RoomView) => { v.me.carrySeal = v.crates[0].expectedSeal === "Square" ? "Circle" : "Square"; v.me.sabotageLeft = 1 }
  const bot = new BotController(3, "hard")
  bot.reset(0, "hard")
  bot.decide({ view: checksView("smuggler", swappedSeal), positions: [{ slot: 1, position: quantizedPosition(layout.weighhouse) }], now: 100 })
  assert.equal(bot.lastGoal, "weigh", "it does not try to swap the same seal again")
  const other = new BotController(3, "hard")
  other.reset(0, "hard")
  other.decide({
    view: checksView("smuggler", (v) => { swappedSeal(v); v.scale = "single" }),
    positions: [{ slot: 1, position: quantizedPosition(layout.weighhouse) }], now: 100,
  })
  assert.equal(other.lastGoal, "dispose", "the default Weighhouse keeps the old behaviour")
})

// G0 step 1g: the Port shift. A Crew bot calls the one audit as a late sweep; the Smuggler bot lies low until its strike time.
function portView(role: "crew" | "smuggler", edit: (view: RoomView) => void = () => {}) {
  return seatedView(role, (view) => {
    view.flow = "port"
    view.quota = 60
    view.quickAboard = 1
    view.clockMs = 80_000
    edit(view)
  })
}

function portGoal(view: RoomView, seed = 1) {
  const layout = MARKET_LAYOUTS.find((entry) => entry.id === "compact")!
  const bot = new BotController(seed)
  bot.reset(0, "hard")
  bot.decide({ view, positions: [{ slot: 1, position: quantizedPosition(layout.spawns[1]) }], now: 100 })
  return bot.lastGoal
}

test("a Crew bot calls the one audit for a late sweep, but only with a quick-checked order aboard, in the last 90 s, and never as the Smuggler", () => {
  assert.equal(portGoal(portView("crew")), "audit")
  assert.notEqual(portGoal(portView("smuggler")), "audit", "the Smuggler bot never calls it")
  assert.notEqual(portGoal(portView("crew", (v) => { v.quickAboard = 0 })), "audit", "nothing quick-checked aboard")
  assert.notEqual(portGoal(portView("crew", (v) => { v.clockMs = 120_000 })), "audit", "too early")
  assert.notEqual(portGoal(portView("crew", (v) => { v.clockMs = 20_000 })), "audit", "too late for a meeting")
  assert.notEqual(portGoal(portView("crew", (v) => { v.auditUsed = true })), "audit", "already used")
  assert.notEqual(portGoal(portView("crew", (v) => { v.flow = "classic" })), "audit", "only in the port flow")
})

test("the Smuggler bot works like Crew until its strike time, then swaps seals; the strike time is fixed per seed", () => {
  const holding = (clockMs: number, seed: number) => portGoal(portView("smuggler", (v) => {
    v.quickAboard = 0
    v.scale = "checks"
    v.clockMs = clockMs
    v.me.carry = 0; v.me.carrySeal = v.crates[0].expectedSeal; v.me.sabotageLeft = 2
    v.crates[0].carrier = 1
  }), seed)
  const seed = 7
  assert.notEqual(holding(350_000, seed), "sabotage", "early in the shift it does not swap")
  assert.equal(holding(30_000, seed), "sabotage", "late enough that every strike time has passed")
  const times = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((candidate) => {
    for (let clock = 150_000; clock >= 30_000; clock -= 1_000) if (holding(clock, candidate) === "sabotage") return clock
    return null
  })
  assert.ok(new Set(times).size > 3, "different seeds strike at different times")
  assert.deepEqual(times, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((candidate) => {
    for (let clock = 150_000; clock >= 30_000; clock -= 1_000) if (holding(clock, candidate) === "sabotage") return clock
    return null
  }), "the same seed gives the same time")
})
