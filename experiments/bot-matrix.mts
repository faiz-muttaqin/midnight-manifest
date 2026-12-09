// A3 research harness: runs the live MarketRoom and BotController with a simulated clock
// across seat counts, layouts, difficulties, Smuggler seats and scripted human proxies.
// Instrumentation only: it never changes rules. Internal room access is intentional and must
// be rechecked when MarketRoom changes. Never connect this harness to production.
//
//   npx tsx experiments/bot-matrix.mts [suite] > /tmp/matrix.json   (suite: smoke | baseline | difficulty | cargo | meeting | jobs | parity | jam)
//   npx tsx experiments/bot-matrix.mts jam --jam-tier=28 --jam-table   (E2 ablation: Smuggler bot jams below fetching, default 35 above it)
//   npx tsx experiments/bot-matrix.mts jam --jam-table                (E2 evidence tables in Markdown instead of every round)
//   npx tsx experiments/bot-matrix.mts parity --summary              (aggregate parity table instead of every round)
//
// D1 parity output: every round carries `trace` (an FNV-1a digest of every bot intent, in order, with its
// timestamp), `waits` (arrival-to-action samples) and `stuckSeconds` (seconds a bot held a movement mask
// but moved under 0.1 units). Two builds with the same seeds have equal traces when behaviour is identical.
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
  sabotage: "seals" | "jam"
  smugglerSeat: number
  policy: Policy
  seed: number
}

type Suite = {
  seats: number[]; layouts: Config["layout"][]; difficulties: Config["difficulty"][]; cargo?: Config["cargo"][]
  investigations?: Config["investigation"][]; jobs?: Config["jobs"][]; sabotage?: Config["sabotage"][]; seeds: number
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
  // E2: current seal swaps against swaps plus the station jam, paired by seed, seat count and Smuggler seat.
  jam: {
    seats: [4, 6, 8], layouts: ["compact", "canals"], difficulties: ["normal"], sabotage: ["seals", "jam"], seeds: 5,
  },
  // D1: bot refactor parity. Every difficulty, both cargo profiles and the pier-prep variant, which
  // together exercise every goal (take, weigh, stamp, drop, load, prep, share, vote).
  parity: {
    seats: [4, 6, 8], layouts: ["compact", "canals"], difficulties: ["easy", "normal", "hard"], cargo: ["baseline", "scaled"],
    investigations: ["M0", "M2"], jobs: ["standard", "prep"], seeds: 2,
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
  const jamTier = process.argv.find((argument) => argument.startsWith("--jam-tier="))?.split("=")[1]
  for (const seats of suite.seats) {
    // A worker only sees its own suite; seat count comes from MIN_PLAYERS.
    const worker = spawnSync(process.execPath, [...process.execArgv, fileURLToPath(import.meta.url), "--worker", JSON.stringify(suite)], {
      env: { ...process.env, MIN_PLAYERS: String(seats), ...(jamTier && { E2_JAM_TIER: jamTier }) }, encoding: "utf8", maxBuffer: 1 << 28,
    })
    if (worker.status !== 0) throw new Error(worker.stderr)
    rounds.push(...JSON.parse(worker.stdout))
  }
  if (process.argv.includes("--jam-table")) console.log(jamTables(rounds as any[]))
  else if (process.argv.includes("--summary")) console.log(JSON.stringify({ suite: suiteName, commit, node: process.version, ...summarise(rounds as any[]) }, null, 1))
  else console.log(JSON.stringify({ suite: suiteName, commit, node: process.version, rounds }, null, 1))
} else {
  await runWorker(JSON.parse(process.argv.at(-1)!))
}

/** FNV-1a over a string, folded into a running 32-bit state. */
function fold(state: number, text: string) {
  for (let index = 0; index < text.length; index++) state = Math.imul(state ^ text.charCodeAt(index), 16777619) >>> 0
  return state
}

function percentile(values: number[], fraction: number) {
  if (!values.length) return null
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.min(sorted.length - 1, Math.floor(fraction * sorted.length))]
}

/** Parity table: win rates, contribution counts, arrival-to-action timings, stuck and refused counts. */
function summarise(rounds: any[]) {
  const mean = (values: number[]) => values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length * 100) / 100 : null
  const byDifficulty: Record<string, unknown> = {}
  for (const difficulty of ["easy", "normal", "hard"]) {
    const group = rounds.filter((round) => round.difficulty === difficulty)
    if (!group.length) continue
    const waits = (kinds: string[]) => group.flatMap((round) => (round.waits as [string, string, number][])
      .filter(([kind]) => kinds.includes(kind)).map(([, , ms]) => ms))
    const station = waits(["take", "weigh", "stamp", "load", "drop", "prep"])
    byDifficulty[difficulty] = {
      rounds: group.length,
      crewWins: group.filter((round) => round.winner === "crew").length,
      smugglerWins: group.filter((round) => round.winner === "smuggler").length,
      medianSeconds: percentile(group.map((round) => round.seconds), .5),
      meanSwaps: mean(group.map((round) => round.swaps)),
      meanFindings: mean(group.map((round) => round.findings)),
      meanShared: mean(group.map((round) => round.shared)),
      meanSeatsThatLoaded: mean(group.map((round) => round.seatsThatLoaded)),
      meanPreparations: mean(group.map((round) => round.preparations)),
      meanSeatsThatHelped: mean(group.map((round) => round.seatsThatHelped)),
      carryTimeouts: group.reduce((sum, round) => sum + round.timeouts, 0),
      stationActions: station.length,
      stationWaitP50: percentile(station, .5),
      stationWaitP95: percentile(station, .95),
      shareWaitP50: percentile(waits(["share"]), .5),
      voteWaitP50: percentile(waits(["vote"]), .5),
      stuckSeconds: group.reduce((sum, round) => sum + round.stuckSeconds, 0),
      rejected: group.reduce((sum, round) => sum + round.rejected, 0),
    }
  }
  let digest = 2166136261
  for (const round of rounds) digest = fold(digest, String(round.trace))
  return { rounds: rounds.length, traceDigest: digest.toString(16), byDifficulty }
}

/** E2 evidence tables. Rounds are paired by seats, layout, Smuggler seat, proxy policy and seed. */
function jamTables(rounds: any[]) {
  const median = (values: number[]) => percentile(values, .5)
  const f = (value: number | null, digits = 1) => value === null ? "n/a" : value.toFixed(digits)
  const mean = (values: number[]) => values.length ? values.reduce((a, b) => a + b, 0) / values.length : null
  const pct = (part: number, whole: number) => whole ? Math.round(part / whole * 100) + "%" : "n/a"
  const key = (round: any) => [round.seats, round.layout, round.smugglerSeat, round.policy, round.seed].join("|")
  const out: string[] = []
  const rolesOf = (round: any) => round.smugglerSeat === 0 ? "Proxy is Smuggler" : "Proxy is Crew"
  const groups = (select: (round: any) => string, list: any[]) => {
    const map = new Map<string, any[]>()
    for (const round of list) map.set(select(round), [...(map.get(select(round)) ?? []), round])
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
  }
  // Round length and winner, both modes.
  out.push("### Round length and winner", "", "| Seats | Layout | Proxy role | Policy | Mode | Rounds | Round p10 / median / p90 (s) | Smuggler wins | Under 30 s |", "| --- | --- | --- | --- | --- | --- | --- | --- | --- |")
  for (const [name, list] of groups((round) => [round.seats, round.layout, rolesOf(round), round.policy, round.sabotage].join("|"), rounds)) {
    const [seats, layout, role, policy, mode] = name.split("|")
    const seconds = list.map((round) => round.seconds)
    out.push(`| ${seats} | ${layout} | ${role} | ${policy} | ${mode} | ${list.length} | ${f(percentile(seconds, .1))} / ${f(median(seconds))} / ${f(percentile(seconds, .9))} | ${list.filter((round) => round.winner === "smuggler").length} of ${list.length} | ${list.filter((round) => round.seconds < 30).length} |`)
  }
  // Paired delta: same seed, seats, layout, Smuggler seat and policy.
  const seals = new Map(rounds.filter((round) => round.sabotage === "seals").map((round) => [key(round), round]))
  out.push("", "### Paired change in round length, jam mode minus seals (seconds)", "", "| Seats | Layout | Proxy role | Policy | Pairs | Median change | Mean change | Rounds that got longer |", "| --- | --- | --- | --- | --- | --- | --- | --- |")
  for (const [name, list] of groups((round) => [round.seats, round.layout, rolesOf(round), round.policy].join("|"), rounds.filter((round) => round.sabotage === "jam" && seals.has(key(round))))) {
    const [seats, layout, role, policy] = name.split("|")
    const deltas = list.map((round) => round.seconds - seals.get(key(round)).seconds)
    out.push(`| ${seats} | ${layout} | ${role} | ${policy} | ${list.length} | ${f(median(deltas))} | ${f(mean(deltas))} | ${deltas.filter((delta) => delta > 0.05).length} of ${list.length} |`)
  }
  // Smuggler proxy only: no sabotage (idle) against seals and jam, same seed, seats, layout and Smuggler seat.
  const idle = new Map(rounds.filter((round) => round.smugglerSeat === 0 && round.policy === "idle" && round.sabotage === "seals").map((round) => [key({ ...round, policy: "x" }), round]))
  out.push("", "### Delay a Smuggler proxy adds over doing no sabotage (seconds, paired; proxy is Smuggler, cooperative bot brain)", "", "| Seats | Layout | Pairs | Idle median | Seals: change vs idle (median / mean) | Jam: change vs idle (median / mean) |", "| --- | --- | --- | --- | --- | --- |")
  for (const [name, list] of groups((round) => [round.seats, round.layout].join("|"), rounds.filter((round) => round.smugglerSeat === 0 && round.policy === "cooperative" && round.sabotage === "seals"))) {
    const [seats, layout] = name.split("|")
    const withJam = list.map((round) => rounds.find((other) => key(other) === key(round) && other.sabotage === "jam"))
    const base = list.map((round) => idle.get(key({ ...round, policy: "x" })))
    const sealDelta = list.map((round, index) => round.seconds - base[index].seconds)
    const jamDelta = withJam.map((round, index) => round.seconds - base[index].seconds)
    out.push(`| ${seats} | ${layout} | ${list.length} | ${f(median(base.map((round) => round.seconds)))} | ${f(median(sealDelta))} / ${f(mean(sealDelta))} | ${f(median(jamDelta))} / ${f(mean(jamDelta))} |`)
  }
  // Jam funnel, jam mode only, cooperative policy (a bot brain at Normal pace) for the proxy seat.
  const jamRounds = rounds.filter((round) => round.sabotage === "jam")
  out.push("", "### Jam funnel (jam mode)", "", "Opportunity: an episode in which the Smuggler seat stood at a station with empty hands, budget and no cooldown. Unobserved: no other seat within 6 units. Attempt: a jam action sent. Latency: jam start to the repair that cleared it.", "",
    "| Seats | Layout | Proxy role | Policy | Rounds | Rounds with a jam | Opportunities / round | Unobserved / round | Attempts / round | Jams / round | Repaired | Repair latency median (s) | Jam lifetime median (s) | Refusals at a jam / jam | Repair seat-seconds / jam |",
    "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |")
  for (const [name, list] of groups((round) => [round.seats, round.layout, rolesOf(round), round.policy].join("|"), jamRounds)) {
    const [seats, layout, role, policy] = name.split("|")
    const jams = list.reduce((sum, round) => sum + round.jams, 0)
    const repairs = list.reduce((sum, round) => sum + round.repairs, 0)
    out.push(`| ${seats} | ${layout} | ${role} | ${policy} | ${list.length} | ${list.filter((round) => round.jams > 0).length} | ${f(mean(list.map((round) => round.jamOpportunities)), 2)} | ${f(mean(list.map((round) => round.unobservedOpportunities)), 2)} | ${f(mean(list.map((round) => round.jamAttempts)), 2)} | ${f(mean(list.map((round) => round.jams)), 2)} | ${pct(repairs, jams)} | ${f(median(list.flatMap((round) => round.repairLatencyS)))} | ${f(median(list.flatMap((round) => round.jamLifetimeS)))} | ${jams ? f(list.reduce((sum, round) => sum + round.refusedAtJam, 0) / jams, 2) : "n/a"} | ${jams ? f(list.reduce((sum, round) => sum + round.repairSeatSeconds, 0) / jams, 1) : "n/a"} |`)
  }
  // Swaps with and without jam mode, for the budget trade.
  out.push("", "### Swaps and swap opportunities per round", "", "| Seats | Layout | Proxy role | Policy | Mode | Swaps / round | Swap opportunities / round | Rounds with a swap |", "| --- | --- | --- | --- | --- | --- | --- | --- |")
  for (const [name, list] of groups((round) => [round.seats, round.layout, rolesOf(round), round.policy, round.sabotage].join("|"), rounds)) {
    const [seats, layout, role, policy, mode] = name.split("|")
    out.push(`| ${seats} | ${layout} | ${role} | ${policy} | ${mode} | ${f(mean(list.map((round) => round.swaps)), 2)} | ${f(mean(list.map((round) => round.swapOpportunities)), 2)} | ${list.filter((round) => round.swaps > 0).length} of ${list.length} |`)
  }
  out.push("", `Rounds: ${rounds.length}. Refused actions (all reasons): ${rounds.reduce((sum, round) => sum + round.rejected, 0)}.`)
  return out.join("\n")
}

async function runWorker(suite: Suite) {
  const { Server, matchMaker } = await import("@colyseus/core")
  const { Client } = await import("@colyseus/sdk")
  const { WebSocketTransport } = await import("@colyseus/ws-transport")
  const { MarketRoom } = await import("../src/server/market-room")
  const { BotController } = await import("../src/server/bot-controller")
  const { headingTo, BOT_REACH } = await import("../src/server/bot-navigation")
  const { INTRO_MS, SABOTAGE_PLANS, TICK_MS, getLayout, stationAt, stationPier, stationPoint, within } = await import("../src/shared/world")
  const { VERSION } = await import("../src/shared/protocol")
  // E2 ordering ablation: --jam-tier=28 puts the Smuggler bot's jam below fetching (35 is the default, above it).
  if (process.env.E2_JAM_TIER) (await import("../src/server/bots/sabotage")).TUNING.jamTier = Number(process.env.E2_JAM_TIER)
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
  const refusals: Record<string, number> = {}
  const refuse = room.refuse.bind(room)
  room.refuse = (...args: any[]) => { rejected++; refusals[args[2]] = (refusals[args[2]] ?? 0) + 1; return refuse(...args) }
  // E2: count every jam the Smuggler attempts, accepted or refused.
  let jamAttempts = 0
  const interact = room.interact.bind(room)
  room.interact = (player: any, action: unknown, reply: unknown) => {
    if (action === "jam") jamAttempts++
    return interact(player, action, reply)
  }

  const results: unknown[] = []
  try {
    for (const layout of suite.layouts) for (const difficulty of suite.difficulties) for (const cargo of suite.cargo ?? ["baseline"])
      for (const investigation of suite.investigations ?? ["M0"]) for (const jobs of suite.jobs ?? ["standard"])
      for (const sabotage of suite.sabotage ?? ["seals"]) {
      for (let smugglerSeat = 0; smugglerSeat < seats; smugglerSeat++) {
        for (const policy of policiesFor(smugglerSeat === 0)) {
          for (let seed = 1; seed <= suite.seeds; seed++) {
            results.push(runRound({ seats, layout, difficulty, cargo, investigation, jobs, sabotage, smugglerSeat, policy, seed }))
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
    room.configureSabotage(host, config.sabotage)
    const roster = [...room.players.values()]
    assert.equal(roster.length, config.seats)
    const human = roster.find((player: any) => !player.bot)
    let trace = 2166136261
    let intents = 0
    const waits: [string, string, number][] = []
    const instrument = (bot: InstanceType<typeof BotController>, slot: number) => {
      const decide = bot.decide.bind(bot)
      bot.decide = (observation) => {
        const intent = decide(observation)
        intents++
        trace = fold(trace, slot + "|" + observation.now + "|" + intent.mask + "|" + JSON.stringify(intent.action ?? null))
        return intent
      }
      bot.onDeliberation = (sample) => waits.push([sample.kind, sample.role ?? "none", sample.waitedMs])
      return bot
    }
    for (const player of roster) {
      if (player.bot) player.bot = instrument(new BotController(config.seed * 1000 + player.slot), player.slot)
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
      ? instrument(new BotController(config.seed * 1000 + 99, "normal"), human.slot) : null
    if (proxy) {
      proxy.reset(room.time, "normal")
      human.bot = proxy
    }
    const level = getLayout(config.layout)
    const start = room.time
    rejected = 0
    for (const key of Object.keys(refusals)) delete refusals[key]
    jamAttempts = 0
    // E2 opportunities: episodes (rising edges) in which the Smuggler seat could have jammed or swapped.
    const smugglerSeat = [...room.players.values()].find((player: any) => player.role === "smuggler")
    let jamOpportunities = 0
    let unobservedOpportunities = 0
    let swapOpportunities = 0
    let jamNow = false
    let unobservedNow = false
    let swapNow = false
    let repairSeatMs = 0
    const OBSERVE = 6
    let firstDelivery: number | null = null
    let maxGapMs = 0
    let lastProgress = start
    let delivered = 0
    let meetingMs = 0
    let stuckSeconds = 0
    const anchors = new Map<number, { x: number; z: number }>()
    for (let index = 0; index < 9_000 && room.phase !== "results"; index++) {
      if (room.phase === "meeting" || room.phase === "audit") meetingMs += TICK_MS
      room.time += TICK_MS
      if (config.policy === "suspicious" && room.phase === "shift" && room.evidence.length && !room.auditUsed) {
        room.startAudit(() => {})
      }
      if (config.policy === "hoarder" && room.phase === "shift") hoard(human, level)
      room.tick()
      if (room.phase === "shift") {
        const plan = SABOTAGE_PLANS[config.sabotage]
        const station = stationAt(level, smugglerSeat.position)
        const canJam = plan.jamCost !== null && smugglerSeat.carry === null && !smugglerSeat.job && smugglerSeat.charges >= plan.jamCost &&
          room.time >= room.jamReadyAt && station !== null && !room.jammed(station) &&
          !(stationPier(station) !== null && room.closure?.pier === stationPier(station))
        const watched = canJam && [...room.players.values()].some((other: any) => other !== smugglerSeat && !other.departed &&
          Math.hypot(other.position.x - stationPoint(level, station!).x, other.position.z - stationPoint(level, station!).z) <= OBSERVE)
        if (canJam && !jamNow) jamOpportunities++
        if (canJam && !watched && !unobservedNow) unobservedOpportunities++
        jamNow = canJam
        unobservedNow = canJam && !watched
        const canSwap = smugglerSeat.carry !== null && smugglerSeat.charges >= plan.swapCost &&
          !room.cargo[smugglerSeat.carry].alteredAt && ["west", "east"].some((pier: string) => within(smugglerSeat.position, (level.stamps as any)[pier]))
        if (canSwap && !swapNow) swapOpportunities++
        swapNow = canSwap
        for (const player of room.players.values()) if ((player as any).job?.action === "repair") repairSeatMs += TICK_MS
      }
      if (index % 20 === 19) {
        // One second window: a bot that holds a mask but barely moved is stuck. Timed jobs hold the bot still on purpose.
        for (const player of room.players.values()) {
          if (!player.bot) continue
          const before = anchors.get(player.slot)
          anchors.set(player.slot, { x: player.position.x, z: player.position.z })
          if (before && room.phase === "shift" && player.mask !== 0 && !player.job &&
            Math.hypot(player.position.x - before.x, player.position.z - before.z) < .1) stuckSeconds++
        }
      }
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
    const jamLog = room.stationLog.map((entry: any) => ({ ...entry }))
    const repairs = story.filter((line) => line.kind === "repaired")
    const jams = story.filter((line) => line.kind === "jammed")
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
      jams: jams.length,
      jamAttempts,
      jamOpportunities,
      unobservedOpportunities,
      swapOpportunities,
      repairs: repairs.length,
      /** Jam start to the repair that cleared it, in seconds. Jams that wore off by themselves are not listed. */
      repairLatencyS: repairs.map((repair: any) => {
        const start = jams.filter((jam: any) => jam.station === repair.station && jam.atMs <= repair.atMs).at(-1)
        return start ? (repair.atMs - start.atMs) / 1000 : null
      }).filter((value: number | null) => value !== null),
      /** How long each jam lasted until a repair or expiry, on the departure clock, in seconds. */
      jamLifetimeS: jamLog.filter((entry: any) => entry.to !== null).map((entry: any) => (entry.to - entry.from) / 1000),
      jamStillOpenAtEnd: jamLog.filter((entry: any) => entry.to === null).length,
      refusedAtJam: refusals.station_jammed ?? 0,
      refusedByReason: { ...refusals },
      repairSeatSeconds: repairSeatMs / 1000,
      findings: story.filter((line) => line.kind === "found").length,
      shared: story.filter((line) => line.kind === "shared").length,
      audit: story.find((line) => line.kind === "audit" || line.kind === "meeting") ? "called" : "none",
      investigationS: meetingMs / 1000,
      timeouts: story.filter((line) => line.kind === "returned").length,
      seatsThatLoaded: loaders.size,
      preparations: story.filter((line) => line.kind === "prepared").length,
      seatsThatHelped: new Set(story.filter((line) => line.kind === "loaded" || line.kind === "prepared")
        .map((line) => line.slot)).size,
      trace: trace.toString(16),
      intents,
      waits,
      stuckSeconds,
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
