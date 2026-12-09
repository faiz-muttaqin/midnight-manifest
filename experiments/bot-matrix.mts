// A3 research harness: runs the live MarketRoom and BotController with a simulated clock
// across seat counts, layouts, difficulties, Smuggler seats and scripted human proxies.
// Instrumentation only: it never changes rules. Internal room access is intentional and must
// be rechecked when MarketRoom changes. Never connect this harness to production.
//
//   npx tsx experiments/bot-matrix.mts [suite] > /tmp/matrix.json   (suite: smoke | baseline | difficulty | cargo | meeting | jobs | parity)
//   npx tsx experiments/bot-matrix.mts parity --summary              (aggregate parity table instead of every round)
//   npx tsx experiments/bot-matrix.mts g0 --summary                  (G0 pacing rows: waves, orders and bot etiquette, one row per cell)
//   npx tsx experiments/bot-matrix.mts p6 --summary                  (P6 tide window rows, paired by seed against the same cell without it)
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
  arrival: "start" | "waves"
  orders: "any" | "manifest"
  /** Harbour event (P6). `none` is the default. Paired seeds give the same cargo, orders and bots, with and without the tide. */
  harbour: "none" | "tide"
  /** Weighhouse variant (G0 card P3). The default is `single`. */
  scale: "single" | "shared" | "checks"
  /** Bot teammate etiquette (G0). The pre-G0 behaviour is `false`. */
  etiquette: boolean
  /** Bounded bot share (G0 PR A). The earlier behaviour is `false`. */
  share: boolean
  smugglerSeat: number
  policy: Policy
  seed: number
}

type Suite = {
  seats: number[]; layouts: Config["layout"][]; difficulties: Config["difficulty"][]; cargo?: Config["cargo"][]
  investigations?: Config["investigation"][]; jobs?: Config["jobs"][]; seeds: number
  arrivals?: Config["arrival"][]; orders?: Config["orders"][]; etiquette?: boolean[]; shares?: boolean[]; scales?: Config["scale"][]; policies?: Policy[]
  harbours?: Config["harbour"][]
  /** P6 probe only: when the closure starts, in seconds after the shift begins. The rule is 30 to 120. Probes label themselves in the output. */
  tideWindowS?: [number, number]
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
  // D1: bot refactor parity. Every difficulty, both cargo profiles and the pier-prep variant, which
  // together exercise every goal (take, weigh, stamp, drop, load, prep, share, vote).
  parity: {
    seats: [4, 6, 8], layouts: ["compact", "canals"], difficulties: ["easy", "normal", "hard"], cargo: ["baseline", "scaled"],
    investigations: ["M0", "M2"], jobs: ["standard", "prep"], seeds: 2,
  },
  // G0: cargo waves (O1) and manifest orders (O2) alone and combined, with bot etiquette off and on, against the
  // default. Idle and cooperative human proxies, human Crew and human Smuggler, both cargo profiles.
  // G0 PR A: etiquette and bounded share, alone and together, on the default rules and with waves, against the pre-G0 bots.
  "g0-share": {
    seats: [4, 6, 8], layouts: ["compact", "canals"], difficulties: ["normal"], cargo: ["baseline", "scaled"],
    arrivals: ["start", "waves"], etiquette: [false, true], shares: [false, true], policies: ["idle", "cooperative"], seeds: 3,
  },
  // G0 card P3, step B1: the shared scale (capacity only) alone and with waves, orders and pier prep, against the default Weighhouse.
  // G0 B2: quick or full checks (with the audit recall) against the capacity-only scale and the default, with a suspicious Crew proxy that
  // calls an audit as soon as it can.
  "g0-checks": {
    seats: [4, 6, 8], layouts: ["compact", "canals"], difficulties: ["normal"], cargo: ["baseline", "scaled"],
    arrivals: ["start", "waves"], scales: ["single", "shared", "checks"], etiquette: [true], policies: ["idle", "cooperative", "suspicious"], seeds: 3,
  },
  "g0-scale": {
    seats: [4, 6, 8], layouts: ["compact", "canals"], difficulties: ["normal"], cargo: ["baseline", "scaled"],
    arrivals: ["start", "waves"], orders: ["any", "manifest"], scales: ["single", "shared"], jobs: ["standard", "prep"], etiquette: [true],
    policies: ["idle", "cooperative"], seeds: 3,
  },
  "g0-smoke": {
    seats: [4], layouts: ["canals"], difficulties: ["normal"], cargo: ["baseline"], scales: ["single", "shared"],
    arrivals: ["start", "waves"], orders: ["any", "manifest"], etiquette: [false, true], policies: ["idle", "cooperative"], seeds: 1,
  },
  // G0 follow-up: does pier prep (B2) give the wait between waves something to do?
  "g0-prep": {
    seats: [4, 6, 8], layouts: ["compact", "canals"], difficulties: ["normal"], cargo: ["baseline", "scaled"], jobs: ["standard", "prep"],
    arrivals: ["start", "waves"], orders: ["any", "manifest"], etiquette: [true], policies: ["cooperative"], seeds: 3,
  },
  // P6: the tide window alone and combined with waves and orders, against the same cell without it.
  "p6-smoke": {
    seats: [4], layouts: ["canals"], difficulties: ["normal"], cargo: ["baseline"],
    arrivals: ["start", "waves"], orders: ["any", "manifest"], harbours: ["none", "tide"], etiquette: [true], policies: ["cooperative"], seeds: 1,
  },
  p6: {
    seats: [4, 6, 8], layouts: ["compact", "canals"], difficulties: ["normal"], cargo: ["baseline"],
    arrivals: ["start", "waves"], orders: ["any", "manifest"], harbours: ["none", "tide"], etiquette: [true], policies: ["idle", "cooperative"], seeds: 3,
  },
  // P6 probes, outside the rule's 30 to 120 s window, to show what the closure does when it lands during work.
  // Default rounds end by about 25 s and wave rounds are busy only around each wave, so the rule's window often misses the work.
  "p6-probe-start": {
    seats: [4, 6, 8], layouts: ["compact", "canals"], difficulties: ["normal"], cargo: ["baseline"],
    arrivals: ["start"], orders: ["any", "manifest"], harbours: ["none", "tide"], etiquette: [true], policies: ["idle", "cooperative"], seeds: 3,
    tideWindowS: [20, 35],
  },
  "p6-probe-waves": {
    seats: [4, 6, 8], layouts: ["compact", "canals"], difficulties: ["normal"], cargo: ["baseline"],
    arrivals: ["waves"], orders: ["any", "manifest"], harbours: ["none", "tide"], etiquette: [true], policies: ["idle", "cooperative"], seeds: 3,
    tideWindowS: [65, 100],
  },
  g0: {
    seats: [4, 6, 8], layouts: ["compact", "canals"], difficulties: ["normal"], cargo: ["baseline", "scaled"],
    arrivals: ["start", "waves"], orders: ["any", "manifest"], etiquette: [false, true], policies: ["idle", "cooperative"], seeds: 3,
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
  if (process.argv.includes("--summary")) {
    const summary = suiteName.startsWith("g0") ? summariseG0(rounds as any[])
      : suiteName.startsWith("p6") ? summariseP6(rounds as any[]) : summarise(rounds as any[])
    const window = suiteName.startsWith("p6") ? { tideWindowS: suite.tideWindowS ?? "rule: 30 to 120" } : {}
    console.log(JSON.stringify({ suite: suiteName, commit, node: process.version, ...window, ...summary }, null, 1))
  }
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

/** G0 pacing rows: one per arrival, orders, etiquette, cargo, seats, layout, human role and proxy policy. */
function summariseG0(rounds: any[]) {
  const rows = new Map<string, any[]>()
  for (const round of rounds) {
    const key = [round.arrival, round.orders, round.scale + (round.etiquette ? "" : "-no-etiquette") + (round.share ? "+share" : ""), round.cargo, round.seats, round.layout,
      round.smugglerSeat === 0 ? "human-smuggler" : "human-crew", round.policy].join("|")
    rows.set(key, [...(rows.get(key) ?? []), round])
  }
  const round1 = (value: number | null) => value === null ? null : Math.round(value * 10) / 10
  const mean = (values: number[]) => values.length ? round1(values.reduce((a, b) => a + b, 0) / values.length) : null
  const out = [...rows.entries()].map(([key, group]) => {
    const [arrival, orders, scale, cargo, seats, layout, humanRole, policy] = key.split("|")
    const waits = group.flatMap((round) => round.blockedWaits as number[])
    const seconds = group.map((round) => round.seconds as number)
    const defined = (values: (number | null)[]) => values.filter((value): value is number => value !== null)
    return {
      arrival, orders, scale, cargo, seats: Number(seats), layout, humanRole, policy, rounds: group.length,
      smugglerWins: group.filter((round) => round.winner === "smuggler").length,
      queueWaitP50: waits.length ? percentile(waits, .5) : null, queueWaitP90: waits.length ? percentile(waits, .9) : null,
      findings: group.reduce((sum, round) => sum + round.findings, 0),
      checks: group.reduce((sum, round) => sum + round.checksQuick + round.checksFull, 0),
      fullShare: round1(group.reduce((sum, round) => sum + round.checksFull, 0) /
        Math.max(1, group.reduce((sum, round) => sum + round.checksQuick + round.checksFull, 0))),
      smuggledAboard: group.reduce((sum, round) => sum + round.smuggled, 0),
      recalled: group.reduce((sum, round) => sum + round.recalled, 0),
      // Decisions per seat per minute: accepted meaningful actions divided by seats and round minutes.
      actionsPerSeatMinute: mean(group.map((round) => (round.events as unknown[]).length / round.seats / (round.seconds / 60))),
      blockedSecondsPerRound: mean(group.map((round) => (round.blockedWaits as number[]).reduce((a, b) => a + b, 0) / 1000)),
      scaleBusyRefusals: group.reduce((sum, round) => sum + round.scaleBusyRefusals, 0),
      crewWins: group.filter((round) => round.winner === "crew").length,
      p10: round1(percentile(seconds, .1)), median: round1(percentile(seconds, .5)), p90: round1(percentile(seconds, .9)),
      under30: group.filter((round) => round.seconds < 30).length,
      over120: group.filter((round) => round.seconds > 120).length,
      firstLoad: mean(defined(group.map((round) => round.firstDelivery))),
      lastLoad: mean(defined(group.map((round) => round.lastLoadS))),
      proxyMeaningful: group.filter((round) => round.proxySteps > 0).length,
      // T2: the proxy's share of team work, and rounds where it reached at least half of 1/seats. T4: pre-emption.
      t2Median: Math.round((percentile(group.map((round) => round.proxyWorkShare), .5) ?? 0) * 100) / 100,
      t2Ok: group.filter((round) => round.proxyWorkShare >= .5 / round.seats).length,
      approachEvents: group.reduce((sum, round) => sum + round.approachEvents, 0),
      preempted: group.reduce((sum, round) => sum + round.preempted, 0),
      proxyFirstAction: round1(percentile(defined(group.map((round) => round.proxyFirstS)), .5)),
      proxySteps: mean(group.map((round) => round.proxySteps)),
      botFirstAction: round1(percentile(defined(group.map((round) => round.botFirstS)), .5)),
      proxyIdleShare: mean(defined(group.map((round) => round.proxyIdleShare))),
      botIdleShare: mean(defined(group.map((round) => round.botIdleShare))),
      topSeatShare: mean(group.map((round) => round.topSeatShare)),
      seatsThatWorked: mean(group.map((round) => round.seatsThatWorked)),
      smugglerTakes: mean(group.map((round) => round.smugglerTakes)),
      smugglerAttempts: mean(group.map((round) => round.smugglerAttempts)),
      smugglerSwaps: mean(group.map((round) => round.swaps)),
      roundsWithOpportunity: group.filter((round) => round.smugglerTakes > 0).length,
      rejected: group.reduce((sum, round) => sum + round.rejected, 0),
      wrongPier: group.reduce((sum, round) => sum + round.wrongPier, 0),
      stuckSeconds: group.reduce((sum, round) => sum + round.stuckSeconds, 0),
    }
  })
  // Verified timing breakdown of the default (arrival start, orders any, no etiquette), from the round events.
  const base = rounds.filter((round) => round.arrival === "start" && round.orders === "any" && round.scale === "single" && !round.etiquette && !round.share)
  const gaps = { start_to_first_take: [] as number[], take_to_weigh: [] as number[], weigh_to_load: [] as number[], start_to_first_load: [] as number[] }
  for (const round of base) {
    const events = round.events as [number, string, number][]
    const first = events.find(([, kind]) => kind === "take")
    if (first) gaps.start_to_first_take.push(first[2] / 1000)
    const firstLoad = events.find(([, kind]) => kind === "load")
    if (firstLoad) gaps.start_to_first_load.push(firstLoad[2] / 1000)
    for (const slot of new Set(events.map(([seat]) => seat))) {
      const mine = events.filter(([seat]) => seat === slot)
      for (let index = 0; index + 1 < mine.length; index++) {
        if (mine[index][1] === "take" && mine[index + 1][1] === "weigh") gaps.take_to_weigh.push((mine[index + 1][2] - mine[index][2]) / 1000)
        if (mine[index][1] === "weigh" && mine[index + 1][1] === "load") gaps.weigh_to_load.push((mine[index + 1][2] - mine[index][2]) / 1000)
      }
    }
  }
  const breakdown = Object.fromEntries(Object.entries(gaps).map(([name, values]) =>
    [name, { n: values.length, p10: round1(percentile(values, .1)), median: round1(percentile(values, .5)), p90: round1(percentile(values, .9)) }]))
  return { rounds: rounds.length, breakdown, rows: out }
}

/**
 * P6 rows: one per harbour, arrival, orders, seats, layout, human role and proxy policy. Every tide round is paired with
 * the same cell and seed without the tide, so the round-length delta compares identical cargo, orders and bots.
 */
function summariseP6(rounds: any[]) {
  const cell = (round: any) => [round.arrival, round.orders, round.cargo, round.seats, round.layout,
    round.smugglerSeat === 0 ? "human-smuggler" : "human-crew", round.policy].join("|")
  const baseline = new Map<string, any>()
  for (const round of rounds) if (round.harbour === "none") baseline.set(cell(round) + "|" + round.seed + "|" + round.smugglerSeat, round)
  const rows = new Map<string, any[]>()
  for (const round of rounds) rows.set(round.harbour + "|" + cell(round), [...(rows.get(round.harbour + "|" + cell(round)) ?? []), round])
  const round1 = (value: number | null) => value === null ? null : Math.round(value * 10) / 10
  const mean = (values: number[]) => values.length ? round1(values.reduce((a, b) => a + b, 0) / values.length) : null
  const sum = (group: any[], key: string) => group.reduce((total, round) => total + (round[key] ?? 0), 0)
  const out = [...rows.entries()].map(([key, group]) => {
    const [harbour, arrival, orders, cargo, seats, layout, humanRole, policy] = key.split("|")
    const seconds = group.map((round) => round.seconds as number)
    const fired = group.filter((round) => round.tideFired)
    const paired = (list: any[]) => list.flatMap((round) => {
      const other = baseline.get(cell(round) + "|" + round.seed + "|" + round.smugglerSeat)
      return other ? [round.seconds - other.seconds] : []
    })
    const deltas = paired(group)
    const firedDeltas = paired(fired)
    return {
      harbour, arrival, orders, cargo, seats: Number(seats), layout, humanRole, policy, rounds: group.length,
      crewWins: group.filter((round) => round.winner === "crew").length,
      p10: round1(percentile(seconds, .1)), median: round1(percentile(seconds, .5)), p90: round1(percentile(seconds, .9)),
      under30: group.filter((round) => round.seconds < 30).length,
      fired: fired.length,
      firedAtS: mean(fired.map((round) => round.tideAtS)),
      deltaMedianS: harbour === "tide" ? round1(percentile(deltas, .5)) : null,
      deltaMeanS: harbour === "tide" ? mean(deltas) : null,
      firedDeltaMedianS: harbour === "tide" ? round1(percentile(firedDeltas, .5)) : null,
      firedDeltaMeanS: harbour === "tide" ? mean(firedDeltas) : null,
      firedDeltaMaxS: harbour === "tide" && firedDeltas.length ? round1(Math.max(...firedDeltas)) : null,
      // Verified crates held at some point while the pier was shut, and what each seat-and-crate did next.
      decisions: sum(fired, "tideReroutes") + sum(fired, "tideHolds") + sum(fired, "tideForcedHolds"),
      reroutes: sum(fired, "tideReroutes"), holds: sum(fired, "tideHolds"), forcedHolds: sum(fired, "tideForcedHolds"),
      roundsWithDecision: fired.filter((round) => round.tideReroutes + round.tideHolds + round.tideForcedHolds > 0).length,
      seatSecondsWaiting: round1(sum(fired, "tideSeatWaitS")),
      closureWithSwap: fired.filter((round) => round.tideSwaps > 0).length,
      closureWithAudit: fired.filter((round) => round.tideAudit).length,
      lostCrates: sum(fired, "tideLostCrates"),
      roundEndedInClosure: fired.filter((round) => round.tideEndedOpen === false).length,
      stuckSeconds: sum(group, "stuckSeconds"),
    }
  })
  // Pooled over layouts, human roles and proxy policies: one row per harbour, arrival, orders and seat count, then without the seat split.
  const pool = (keyOf: (round: any) => string) => {
    const groups = new Map<string, any[]>()
    for (const round of rounds) groups.set(keyOf(round), [...(groups.get(keyOf(round)) ?? []), round])
    return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([key, group]) => {
      const seconds = group.map((round) => round.seconds as number)
      const fired = group.filter((round) => round.tideFired)
      const firedDeltas = fired.flatMap((round) => {
        const other = baseline.get(cell(round) + "|" + round.seed + "|" + round.smugglerSeat)
        return other ? [round.seconds - other.seconds] : []
      })
      return {
        key, rounds: group.length, crewWins: group.filter((round) => round.winner === "crew").length,
        p10: round1(percentile(seconds, .1)), median: round1(percentile(seconds, .5)), p90: round1(percentile(seconds, .9)),
        under30: group.filter((round) => round.seconds < 30).length,
        fired: fired.length,
        firedWithDecision: fired.filter((round) => round.tideReroutes + round.tideHolds + round.tideForcedHolds > 0).length,
        firedDeltaMeanS: mean(firedDeltas), firedDeltaMedianS: round1(percentile(firedDeltas, .5)),
        firedDeltaP90S: round1(percentile(firedDeltas, .9)), firedDeltaMaxS: firedDeltas.length ? round1(Math.max(...firedDeltas)) : null,
        reroutes: sum(fired, "tideReroutes"), holds: sum(fired, "tideHolds"), forcedHolds: sum(fired, "tideForcedHolds"),
        seatSecondsWaiting: round1(sum(fired, "tideSeatWaitS")),
        closureWithSwap: fired.filter((round) => round.tideSwaps > 0).length,
        closureWithAudit: fired.filter((round) => round.tideAudit).length,
        lostCrates: sum(fired, "tideLostCrates"),
        roundEndedInClosure: fired.filter((round) => round.tideEndedOpen === false).length,
      }
    })
  }
  const pooled = pool((round) => [round.harbour, round.arrival, round.orders, round.seats].join("|"))
  const pooledAll = pool((round) => [round.harbour, round.arrival, round.orders].join("|"))
  const pooledLayout = pool((round) => [round.harbour, round.arrival, round.orders, round.layout].join("|"))
  return { rounds: rounds.length, pooledAll, pooled, pooledLayout, rows: out }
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
    destinationSeed = 1
    /** Seeds the tide window (P6), apart from the destination seed so a tide round shares its cargo with its baseline. */
    tideSeed = 1
    tideWindowS: [number, number] = [30, 120]
    /** The seat that stands in for a human with a bot brain. Other seats' views must still show it as a human. */
    proxySlot: number | null = null
    protected now() { return this.time }
    protected chooseSmuggler() { return this.selected }
    protected chooseDestinations(count: number) {
      const piers = Array.from({ length: count }, (_, index) => (index % 2 === 0 ? "west" : "east") as "west" | "east")
      let seed = this.destinationSeed
      for (let index = piers.length - 1; index > 0; index--) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
        const other = seed % (index + 1)
        ;[piers[index], piers[other]] = [piers[other], piers[index]]
      }
      return piers
    }
    protected chooseTide() {
      const seed = (Math.imul(this.tideSeed, 1664525) + 1013904223) >>> 0
      const [from, to] = this.tideWindowS
      return { pier: ((seed >>> 8) % 2 === 0 ? "west" : "east") as "west" | "east", startMs: (from + (seed >>> 4) % (to - from + 1)) * 1_000 }
    }
    protected viewFor(me: any) {
      const view = super.viewFor(me)
      if (this.proxySlot !== null) view.players = view.players.map((entry) => entry.slot === this.proxySlot ? { ...entry, bot: false } : entry)
      return view
    }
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
  let wrongPier = 0
  let scaleBusyRefusals = 0
  let refusalReasons: Record<string, number> = {}
  room.refuse = (...args: any[]) => {
    rejected++
    refusalReasons[args[2]] = (refusalReasons[args[2]] ?? 0) + 1
    if (args[2] === "wrong_pier") wrongPier++
    if (args[2] === "scale_busy") scaleBusyRefusals++
    return refuse(...args)
  }

  // G0d metrics: every processed, accepted action, with the seat and the time since the shift began.
  let tracking = false
  let events: [number, string, number][] = []
  let roundStart = 0
  let smugglerTakes = 0
  let smugglerAttempts = 0
  const actedTick = new Set<number>()
  const interact = room.interact.bind(room)
  room.interact = (player: any, action: unknown, reply: (text: string) => void) => {
    const acted = player.actedAt
    const before = rejected
    const charges = player.charges
    interact(player, action, reply)
    if (!tracking || player.actedAt === acted) return
    actedTick.add(player.slot)
    if (action === "stamp" && player.role === "smuggler") smugglerAttempts++
    if (rejected > before) return
    if (action === "take" || action === "weigh" || action === "quick" || action === "stamp" || action === "drop") {
      events.push([player.slot, String(action), room.time - roundStart])
      if (action === "take" && player.role === "smuggler" && charges > 0) smugglerTakes++
    }
  }

  const results: unknown[] = []
  try {
    for (const layout of suite.layouts) for (const difficulty of suite.difficulties) for (const cargo of suite.cargo ?? ["baseline"])
      for (const investigation of suite.investigations ?? ["M0"]) for (const jobs of suite.jobs ?? ["standard"])
      for (const arrival of suite.arrivals ?? ["start"]) for (const orders of suite.orders ?? ["any"])
      for (const etiquette of suite.etiquette ?? [false]) for (const share of suite.shares ?? [false]) for (const scale of suite.scales ?? ["single"])
      for (const harbour of suite.harbours ?? ["none"] as Config["harbour"][]) {
      for (let smugglerSeat = 0; smugglerSeat < seats; smugglerSeat++) {
        for (const policy of policiesFor(smugglerSeat === 0).filter((entry) => !suite.policies || suite.policies.includes(entry))) {
          for (let seed = 1; seed <= suite.seeds; seed++) {
            results.push(runRound({ seats, layout, difficulty, cargo, investigation, jobs, arrival, orders, scale, harbour, etiquette, share, smugglerSeat, policy, seed }))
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
    room.configureArrival(host, config.arrival)
    room.configureOrders(host, config.orders)
    room.configureHarbour(host, config.harbour)
    room.configureScale(host, config.scale)
    room.destinationSeed = config.seed * 7919 + config.smugglerSeat
    room.tideSeed = config.seed * 104729 + config.smugglerSeat
    room.tideWindowS = suite.tideWindowS ?? [30, 120]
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
      if (player.bot) player.bot = instrument(new BotController(config.seed * 1000 + player.slot, "normal", config.etiquette, config.share), player.slot)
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
      ? instrument(new BotController(config.seed * 1000 + 99, "normal", config.etiquette, config.share), human.slot) : null
    if (proxy) {
      proxy.reset(room.time, "normal")
      human.bot = proxy
      room.proxySlot = human.slot
    }
    const level = getLayout(config.layout)
    const start = room.time
    rejected = 0
    let firstDelivery: number | null = null
    let maxGapMs = 0
    let lastProgress = start
    let delivered = 0
    let meetingMs = 0
    let stuckSeconds = 0
    const anchors = new Map<number, { x: number; z: number }>()
    wrongPier = 0
    scaleBusyRefusals = 0
    refusalReasons = {}
    // Scale queue: a seat waiting beside the scale with an unchecked crate, counted only while another seat is using it.
    const blocked = new Map<number, number>()
    const blockedWaits: number[] = []
    events = []
    roundStart = start
    smugglerTakes = 0
    smugglerAttempts = 0
    tracking = true
    // P6: verified crates held while the tide kept a pier shut, with what the crate's order allowed, and seat time spent waiting.
    const tideSeen = new Map<number, { destination: string | null }>()
    let tideWaitMs = 0
    const idleTicks = new Map<number, number>()
    const activeTicks = new Map<number, number>()
    const lastAt = new Map<number, { x: number; z: number }>()
    // T4: an approach event is the proxy closing on a free crate for a second; it is pre-empted when a bot takes that crate.
    const previousDistance = new Map<number, number>()
    const open = new Map<number, number>()
    let approachEvents = 0
    let preempted = 0
    for (let index = 0; index < 9_000 && room.phase !== "results"; index++) {
      if (room.phase === "meeting" || room.phase === "audit") meetingMs += TICK_MS
      room.time += TICK_MS
      if (config.policy === "suspicious" && room.phase === "shift" && !room.auditUsed) {
        room.startAudit(() => {})
      }
      if (config.policy === "hoarder" && room.phase === "shift") hoard(human, level)
      actedTick.clear()
      room.tick()
      if (room.tide?.stage === "closed" && room.closure && room.phase === "shift") {
        for (const player of room.players.values()) {
          const crate = player.carry === null ? null : room.cargo[player.carry]
          if (!crate || !crate.checked || crate.seal !== crate.expectedSeal) continue
          if (!tideSeen.has(crate.id)) tideSeen.set(crate.id, { destination: crate.destination })
          if (within(player.position, level.piers[room.tide.pier])) tideWaitMs += TICK_MS
        }
      }
      if (config.scale !== "single" && room.phase === "shift") {
        const using = [...room.players.values()].find((player: any) => player.job &&
          (player.job.action === "check" || player.job.action === "quick" || player.job.action === "full"))
        for (const player of room.players.values()) {
          const crate = player.carry === null ? null : room.cargo[player.carry]
          const waiting = crate && !crate.checked && !player.job && within(player.position, level.weighhouse)
          if (waiting && using && using !== player) blocked.set(player.slot, (blocked.get(player.slot) ?? 0) + TICK_MS)
          else if (blocked.has(player.slot) && (player.job || !waiting)) {
            // Started a check (or gave up): the wait ends here.
            if (player.job) blockedWaits.push(blocked.get(player.slot) as number)
            blocked.delete(player.slot)
          }
        }
      }
      if (room.phase === "shift") {
        // Active: moved, doing a timed job or acted this tick. Idle: none of these, with nothing to do or waiting.
        for (const player of room.players.values()) {
          const before = lastAt.get(player.slot)
          const moved = before !== undefined && Math.hypot(player.position.x - before.x, player.position.z - before.z) > 1e-6
          lastAt.set(player.slot, { x: player.position.x, z: player.position.z })
          const table = moved || player.job || actedTick.has(player.slot) ? activeTicks : idleTicks
          table.set(player.slot, (table.get(player.slot) ?? 0) + 1)
        }
      }
      if (index % 20 === 19 && room.phase === "shift" && config.policy !== "idle") {
        for (const crate of room.cargo) {
          const free = crate.arrived && !crate.loaded && crate.carrier === null
          const distance = Math.hypot(human.position.x - crate.position.x, human.position.z - crate.position.z)
          const before = previousDistance.get(crate.id)
          const approaching = free && before !== undefined && distance < 4.5 && before - distance >= .5
          if (approaching && !open.has(crate.id)) { open.set(crate.id, 0); approachEvents++ }
          else if (open.has(crate.id) && free && !approaching) {
            const lapse = (open.get(crate.id) ?? 0) + 1
            if (lapse >= 2) open.delete(crate.id); else open.set(crate.id, lapse)
          }
          if (open.has(crate.id) && !free && (crate.loaded || crate.carrier !== null)) {
            if (crate.carrier !== human.slot) preempted++
            open.delete(crate.id)
          }
          previousDistance.set(crate.id, distance)
        }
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
    tracking = false
    human.bot = null
    room.proxySlot = null
    assert.equal(room.phase, "results")
    const story = room.result.story as { kind: string; slot: number | null; atMs: number }[]
    const loads = story.filter((line) => line.kind === "loaded")
    const loaders = new Set(loads.map((line) => line.slot))
    // Merge the story's loads, preparations, shares and findings with the accepted actions into one timeline.
    const timeline: [number, string, number][] = [...events, ...story
      .filter((line) => ["loaded", "prepared", "shared", "found", "swap"].includes(line.kind) && line.slot !== null)
      .map((line): [number, string, number] => [line.slot as number, line.kind === "loaded" ? "load" : line.kind, line.atMs])]
    timeline.sort((a, b) => a[2] - b[2])
    const meaningful = (kind: string) => kind !== "drop"
    const firstBySeat = new Map<number, number>()
    for (const [slot, kind, at] of timeline) if (meaningful(kind) && !firstBySeat.has(slot)) firstBySeat.set(slot, at / 1000)
    const workBySeat = new Map<number, number>()
    for (const [slot, kind] of timeline) if (["take", "weigh", "quick", "load", "prepared"].includes(kind)) workBySeat.set(slot, (workBySeat.get(slot) ?? 0) + 1)
    const totalWork = [...workBySeat.values()].reduce((sum, count) => sum + count, 0)
    const idleShare = (slots: number[]) => {
      const idle = slots.reduce((sum, slot) => sum + (idleTicks.get(slot) ?? 0), 0)
      const active = slots.reduce((sum, slot) => sum + (activeTicks.get(slot) ?? 0), 0)
      return idle + active ? idle / (idle + active) : null
    }
    const botSlots = roster.filter((player: any) => player.slot !== human.slot).map((player: any) => player.slot as number)
    const botFirst = botSlots.map((slot: number) => firstBySeat.get(slot)).filter((value: number | undefined): value is number => value !== undefined)
    // P6: what the tide did this round, read from the round story and the per-tick record above.
    const tideLine = story.find((line) => line.kind === "tide") as { atMs: number; pier: string } | undefined
    const reopenLine = story.find((line) => line.kind === "reopened") as { atMs: number } | undefined
    const tideFrom = tideLine ? tideLine.atMs : null
    const tideTo = tideLine ? (reopenLine ? reopenLine.atMs : room.time - start) : null
    let tideReroutes = 0, tideHolds = 0, tideForcedHolds = 0, tideLostCrates = 0
    if (tideLine && tideFrom !== null && tideTo !== null) {
      for (const [id, seen] of tideSeen) {
        const load = loads.find((line: any) => line.crate === id) as { atMs: number; pier: string | null } | undefined
        // A choice exists only for an unordered crate: load at the open pier now (reroute) or after the reopening (hold).
        // A crate ordered to the closed pier can only wait (forced). One ordered to the open pier is not affected.
        if (!load) tideLostCrates++
        else if (seen.destination === tideLine.pier) tideForcedHolds++
        else if (seen.destination !== null) continue
        else if (load.atMs < tideTo && load.pier !== tideLine.pier) tideReroutes++
        else tideHolds++
      }
    }
    const tideSwaps = tideFrom === null || tideTo === null ? 0
      : story.filter((line) => line.kind === "swap" && line.atMs >= tideFrom - 20_000 && line.atMs <= tideTo).length
    const result = {
      ...config,
      tideFired: tideLine !== undefined,
      tideAtS: tideFrom === null ? null : tideFrom / 1000,
      tidePier: tideLine?.pier ?? null,
      tideReroutes, tideHolds, tideForcedHolds, tideLostCrates,
      tideSeatWaitS: Math.round(tideWaitMs / 100) / 10,
      tideSwaps,
      tideAudit: tideFrom !== null && tideTo !== null &&
        story.some((line) => (line.kind === "audit" || line.kind === "meeting") && line.atMs >= tideFrom - 20_000 && line.atMs <= tideTo),
      tideEndedOpen: tideLine ? reopenLine !== undefined : null,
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
      lastLoadS: loads.length ? Math.max(...loads.map((line) => line.atMs)) / 1000 : null,
      proxySteps: timeline.filter(([slot, kind]) => slot === human.slot && ["weigh", "quick", "load", "prepared", "swap"].includes(kind)).length,
      proxyFirstS: firstBySeat.get(human.slot) ?? null,
      botFirstS: botFirst.length ? botFirst.sort((a: number, b: number) => a - b)[Math.floor(botFirst.length / 2)] : null,
      proxyIdleShare: idleShare([human.slot]),
      botIdleShare: idleShare(botSlots),
      topSeatShare: totalWork ? Math.max(...workBySeat.values()) / totalWork : 0,
      seatsThatWorked: workBySeat.size,
      proxyWorkShare: totalWork ? (workBySeat.get(human.slot) ?? 0) / totalWork : 0,
      approachEvents,
      preempted,
      smugglerTakes,
      smugglerAttempts,
      wrongPier,
      blockedWaits,
      checksQuick: room.scaleChecks.filter((entry: any) => entry.kind === "quick").length,
      checksFull: room.scaleChecks.filter((entry: any) => entry.kind === "full").length,
      smuggled: room.cargo.filter((crate: any) => crate.smuggled).length,
      recalled: story.filter((line) => line.kind === "recalled").length,
      scaleBusyRefusals,
      refusalReasons,
      events: timeline,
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
    const free = room.cargo.filter((crate: any) => crate.arrived && !crate.loaded && crate.carrier === null &&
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
