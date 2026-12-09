// A3 research harness: runs the live MarketRoom and BotController with a simulated clock
// across seat counts, layouts, difficulties, Smuggler seats and scripted human proxies.
// Instrumentation only: it never changes rules. Internal room access is intentional and must
// be rechecked when MarketRoom changes. Never connect this harness to production.
//
//   npx tsx experiments/bot-matrix.mts [suite] > /tmp/matrix.json   (suite: smoke | baseline | difficulty | cargo | meeting | jobs)
//
// The parent process starts one worker per seat count, because MIN_PLAYERS is read at import.
import assert from "node:assert/strict"
import { execFileSync, spawnSync } from "node:child_process"
import { createServer } from "node:http"
import { fileURLToPath } from "node:url"

type Policy = "idle" | "cooperative" | "suspicious" | "hoarder"
type Config = {
  seats: number
  layout: "compact" | "canals"
  difficulty: "easy" | "normal" | "hard"
  cargo: "baseline" | "scaled"
  investigation: "M0" | "M1" | "M2"
  jobs: "standard" | "prep"
  smugglerSeat: number
  policy: Policy
  seed: number
}

type Suite = {
  seats: number[]; layouts: Config["layout"][]; difficulties: Config["difficulty"][]; cargo?: Config["cargo"][]
  investigations?: Config["investigation"][]; jobs?: Config["jobs"][]; seeds: number
}
const SUITES: Record<string, Suite> = {
  smoke: { seats: [4, 5, 6, 7, 8], layouts: ["compact", "canals"], difficulties: ["normal"], cargo: ["baseline", "scaled"], seeds: 1 },
  baseline: { seats: [4, 6, 8], layouts: ["compact", "canals"], difficulties: ["normal"], seeds: 3 },
  difficulty: { seats: [4], layouts: ["canals"], difficulties: ["easy", "normal", "hard"], seeds: 5 },
  // B1: the baseline suite with both cargo profiles, paired by seed, seat count and Smuggler seat.
  cargo: { seats: [4, 6, 8], layouts: ["compact", "canals"], difficulties: ["normal"], cargo: ["baseline", "scaled"], seeds: 3 },
  // C0: pier audit against the Harbor Meeting with the clock running (M1) or paused (M2).
  meeting: { seats: [4, 6, 8], layouts: ["compact", "canals"], difficulties: ["normal"], investigations: ["M0", "M1", "M2"], seeds: 3 },
  // B2: standard instant loading against pier prep, under both cargo profiles.
  jobs: {
    seats: [4, 6, 8], layouts: ["compact", "canals"], difficulties: ["normal"], cargo: ["baseline", "scaled"],
    jobs: ["standard", "prep"], seeds: 3,
  },
}

/** Crew proxies try every non-Smuggler policy. A Smuggler proxy is idle, plays like a bot, or hoards crates. */
function policiesFor(humanIsSmuggler: boolean): Policy[] {
  return humanIsSmuggler ? ["idle", "cooperative", "hoarder"] : ["idle", "cooperative", "suspicious"]
}

if (!process.argv.includes("--worker")) {
  const suiteName = process.argv[2] ?? "baseline"
  const suite = SUITES[suiteName]
  assert(suite, "Unknown suite " + suiteName)
  const commit = execFileSync("git", ["rev-parse", "--short=12", "HEAD"], { encoding: "utf8" }).trim()
  const rounds: unknown[] = []
  for (const seats of suite.seats) {
    // A worker only sees its own suite; seat count comes from MIN_PLAYERS.
    const worker = spawnSync(process.execPath, [...process.execArgv, fileURLToPath(import.meta.url), "--worker", JSON.stringify(suite)], {
      env: { ...process.env, MIN_PLAYERS: String(seats) }, encoding: "utf8", maxBuffer: 1 << 28,
    })
    if (worker.status !== 0) throw new Error(worker.stderr)
    rounds.push(...JSON.parse(worker.stdout))
  }
  console.log(JSON.stringify({ suite: suiteName, commit, node: process.version, rounds }, null, 1))
} else {
  await runWorker(JSON.parse(process.argv.at(-1)!))
}

async function runWorker(suite: Suite) {
  const { Server, matchMaker } = await import("@colyseus/core")
  const { Client } = await import("@colyseus/sdk")
  const { WebSocketTransport } = await import("@colyseus/ws-transport")
  const { MarketRoom } = await import("../src/server/market-room")
  const { BotController } = await import("../src/server/bot-controller")
  const { headingTo, BOT_REACH } = await import("../src/server/bot-navigation")
  const { INTRO_MS, TICK_MS, getLayout, within } = await import("../src/shared/world")
  const { VERSION } = await import("../src/shared/protocol")
  const seats = Number(process.env.MIN_PLAYERS)

  class SimRoom extends MarketRoom {
    time = 10_000
    selected = 0
    protected now() { return this.time }
    protected chooseSmuggler() { return this.selected }
  }

  const http = createServer()
  const server = new Server({ greet: false, gracefullyShutdown: false, transport: new WebSocketTransport({ server: http }) })
  server.define("simulation", SimRoom)
  await server.listen(0, "127.0.0.1")
  const address = http.address()
  assert(address && typeof address !== "string")
  const sdk = await new Client("http://127.0.0.1:" + address.port).create("simulation", { name: "Proxy", version: VERSION })
  sdk.onMessage("view", () => {})
  const room = matchMaker.getLocalRoomById(sdk.roomId) as SimRoom & Record<string, any>
  const host = room.clients[0] as any
  host.send = () => {}
  host.sendBytes = () => {}
  let rejected = 0
  const refuse = room.refuse.bind(room)
  room.refuse = (...args: any[]) => { rejected++; return refuse(...args) }

  const results: unknown[] = []
  try {
    for (const layout of suite.layouts) for (const difficulty of suite.difficulties) for (const cargo of suite.cargo ?? ["baseline"])
      for (const investigation of suite.investigations ?? ["M0"]) for (const jobs of suite.jobs ?? ["standard"]) {
      for (let smugglerSeat = 0; smugglerSeat < seats; smugglerSeat++) {
        for (const policy of policiesFor(smugglerSeat === 0)) {
          for (let seed = 1; seed <= suite.seeds; seed++) {
            results.push(runRound({ seats, layout, difficulty, cargo, investigation, jobs, smugglerSeat, policy, seed }))
          }
        }
      }
    }
  } finally {
    await sdk.leave()
    await server.gracefullyShutdown(false)
  }
  process.stdout.write(JSON.stringify(results))

  function runRound(config: Config) {
    room.configureLayout(host, config.layout)
    room.configureBotDifficulty(host, config.difficulty)
    room.configureCargo(host, config.cargo)
    room.configureInvestigation(host, config.investigation)
    room.configureJobs(host, config.jobs)
    const roster = [...room.players.values()]
    assert.equal(roster.length, config.seats)
    const human = roster.find((player: any) => !player.bot)
    for (const player of roster) {
      if (player.bot) player.bot = new BotController(config.seed * 1000 + player.slot)
    }
    room.selected = config.smugglerSeat
    if (!human.ready) room.toggleReady(host)
    room.startRound(host)
    room.setSimulationInterval()
    room.time += INTRO_MS
    room.tick()
    assert.equal(room.phase, "shift")

    // The proxy seat borrows a bot brain for cooperative and suspicious play, at Normal pace.
    const proxy = config.policy === "cooperative" || config.policy === "suspicious"
      ? new BotController(config.seed * 1000 + 99, "normal") : null
    if (proxy) {
      proxy.reset(room.time, "normal")
      human.bot = proxy
    }
    const level = getLayout(config.layout)
    const start = room.time
    rejected = 0
    let firstDelivery: number | null = null
    let maxGapMs = 0
    let lastProgress = start
    let delivered = 0
    let meetingMs = 0
    for (let index = 0; index < 9_000 && room.phase !== "results"; index++) {
      if (room.phase === "meeting" || room.phase === "audit") meetingMs += TICK_MS
      room.time += TICK_MS
      if (config.policy === "suspicious" && room.phase === "shift" && room.evidence.length && !room.auditUsed) {
        room.startAudit(() => {})
      }
      if (config.policy === "hoarder" && room.phase === "shift") hoard(human, level)
      room.tick()
      const now = room.cargo.filter((crate: any) => crate.loaded).length
      if (now > delivered) {
        delivered = now
        maxGapMs = Math.max(maxGapMs, room.time - lastProgress)
        lastProgress = room.time
        firstDelivery ??= (room.time - start) / 1000
      }
    }
    human.bot = null
    assert.equal(room.phase, "results")
    const story = room.result.story as { kind: string; slot: number | null; atMs: number }[]
    const loads = story.filter((line) => line.kind === "loaded")
    const loaders = new Set(loads.map((line) => line.slot))
    const result = {
      ...config,
      winner: room.result.winner,
      crates: room.cargo.length,
      seconds: (room.time - start) / 1000,
      delivered,
      firstDelivery,
      longestWaitForDeliveryS: Math.max(maxGapMs, room.phase === "results" && delivered < room.cargo.length
        ? room.time - lastProgress : 0) / 1000,
      swaps: story.filter((line) => line.kind === "swap").length,
      findings: story.filter((line) => line.kind === "found").length,
      shared: story.filter((line) => line.kind === "shared").length,
      audit: story.find((line) => line.kind === "audit" || line.kind === "meeting") ? "called" : "none",
      investigationS: meetingMs / 1000,
      timeouts: story.filter((line) => line.kind === "returned").length,
      seatsThatLoaded: loaders.size,
      preparations: story.filter((line) => line.kind === "prepared").length,
      seatsThatHelped: new Set(story.filter((line) => line.kind === "loaded" || line.kind === "prepared")
        .map((line) => line.slot)).size,
      proxyLoads: loads.filter((line) => line.slot === human.slot).length,
      rejected,
      story,
    }
    room.rematch(host)
    assert.equal(room.phase, "lobby")
    return result
  }

  /** Smuggler proxy: carry crates as long as allowed, set them down just before the limit, take another. */
  function hoard(player: any, level: ReturnType<typeof getLayout>) {
    const now = room.time
    player.movedAt = now
    if (player.carry !== null) {
      player.mask = 0
      if (now >= player.carryUntil - 1_000) room.interact(player, "drop", () => {})
      return
    }
    const free = room.cargo.filter((crate: any) => !crate.loaded && crate.carrier === null &&
      !(player.pickupHold?.crate === crate.id && player.pickupHold.until > now))
    const target = free.sort((a: any, b: any) =>
      Math.hypot(a.position.x - player.position.x, a.position.z - player.position.z) -
      Math.hypot(b.position.x - player.position.x, b.position.z - player.position.z))[0]
    if (!target) { player.mask = 0; return }
    if (within(player.position, target.position, BOT_REACH)) {
      player.mask = 0
      room.interact(player, "take", () => {})
    } else {
      player.mask = headingTo(player.position, target.position, level)
    }
  }
}
