// A3 research harness: runs the live MarketRoom and BotController with a simulated clock
// across seat counts, layouts, difficulties, Smuggler seats and scripted human proxies.
// Instrumentation only: it never changes rules. Internal room access is intentional and must
// be rechecked when MarketRoom changes. Never connect this harness to production.
//
//   npx tsx experiments/bot-matrix.mts [suite] > /tmp/matrix.json   (suite: smoke | baseline | difficulty | cargo | meeting | jobs | parity | jam)
//   npx tsx experiments/bot-matrix.mts jam --jam-tier=28 --jam-table   (E2 ablation: Smuggler bot jams below fetching, default 35 above it)
//   npx tsx experiments/bot-matrix.mts jam-g0 --jam-cooldown=45000 --jam-table   (E2 ablation: cooldown and --jam-ms= duration, in ms)
//   npx tsx experiments/bot-matrix.mts jam --jam-table                (E2 evidence tables in Markdown instead of every round)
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
  sabotage: "seals" | "jam"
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
  /** Shift flow (G0 step 1g). `port` runs to departure with a stream of orders and a quota. Component options are set after the preset. */
  flow: "classic" | "port"
  /** G0 1g.1: carry time stands still while a seat waits at the shared scale. The pre-1g.1 behaviour is `false`. */
  carryFix: boolean
  /** G0 1g.1: checks the Weighhouse runs at once. The shared scale as built is 1. */
  scaleCapacity: number
  smugglerSeat: number
  policy: Policy
  seed: number
}

type Suite = {
  seats: number[]; layouts: Config["layout"][]; difficulties: Config["difficulty"][]; cargo?: Config["cargo"][]
  investigations?: Config["investigation"][]; jobs?: Config["jobs"][]; sabotage?: Config["sabotage"][]; seeds: number
  arrivals?: Config["arrival"][]; orders?: Config["orders"][]; etiquette?: boolean[]; shares?: boolean[]; scales?: Config["scale"][]; policies?: Policy[]
  harbours?: Config["harbour"][]; flows?: Config["flow"][]; carryFixes?: boolean[]; scaleCapacities?: number[]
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
  // E2: current seal swaps against swaps plus the station jam, paired by seed, seat count and Smuggler seat.
  jam: {
    seats: [4, 6, 8], layouts: ["compact", "canals"], difficulties: ["normal"], sabotage: ["seals", "jam"], seeds: 5,
  },
  // E2 with G0: the jam against seal swaps under cargo waves, alone and with manifest orders.
  "jam-g0": {
    seats: [4, 6, 8], layouts: ["compact", "canals"], difficulties: ["normal"], arrivals: ["waves"], orders: ["any", "manifest"],
    sabotage: ["seals", "jam"], policies: ["idle", "cooperative"], seeds: 5,
  },
  // The same with bot teammate etiquette on, as the live game plays it.
  "jam-g0e": {
    seats: [4, 6, 8], layouts: ["compact", "canals"], difficulties: ["normal"], arrivals: ["waves"], orders: ["any"], etiquette: [true],
    sabotage: ["seals", "jam"], policies: ["idle", "cooperative"], seeds: 5,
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
  // G0 step 1g: the Port shift profile against the default, with component ablations. Rounds run to departure (6 minutes).
  "port-smoke": {
    seats: [4], layouts: ["canals"], difficulties: ["normal"], cargo: ["baseline"], flows: ["classic", "port"],
    orders: ["manifest"], scales: ["checks"], sabotage: ["jam"], harbours: ["tide"], etiquette: [true], shares: [true],
    policies: ["cooperative"], seeds: 1,
  },
  // Calibration of the quota: served orders by seat count with the full preset and policies, to set the quota below Crew capacity.
  "port-calib": {
    seats: [4, 6, 8], layouts: ["compact", "canals"], difficulties: ["normal"], cargo: ["baseline"], flows: ["port"],
    investigations: ["M2"], orders: ["manifest"], scales: ["checks"], sabotage: ["seals"], harbours: ["none"], etiquette: [true], shares: [true],
    policies: ["idle", "cooperative"], seeds: 3,
  },
  // G0 1g.1: the same Port shift preset with and without the carry-time fix, paired by seed.
  "port-fix1": {
    seats: [4, 6, 8], layouts: ["compact", "canals"], difficulties: ["normal"], cargo: ["baseline"], flows: ["port"], carryFixes: [false, true],
    investigations: ["M2"], orders: ["manifest"], scales: ["checks"], sabotage: ["seals"], harbours: ["none"], etiquette: [true], shares: [true],
    policies: ["idle", "cooperative"], seeds: 3,
  },
  // G0 1g.1: with the carry fix on, one scale against two scales at the Weighhouse, paired by seed.
  "port-fix2": {
    seats: [4, 6, 8], layouts: ["compact", "canals"], difficulties: ["normal"], cargo: ["baseline"], flows: ["port"], carryFixes: [true], scaleCapacities: [1, 2],
    investigations: ["M2"], orders: ["manifest"], scales: ["checks"], sabotage: ["seals"], harbours: ["none"], etiquette: [true], shares: [true],
    policies: ["idle", "cooperative"], seeds: 3,
  },
  // G0 1g.1: the final Port shift (carry fix and the preset's two scales), against the recalibrated quota.
  "port-final": {
    seats: [4, 6, 8], layouts: ["compact", "canals"], difficulties: ["normal"], cargo: ["baseline"], flows: ["port"], carryFixes: [true], scaleCapacities: [0],
    investigations: ["M2"], orders: ["manifest"], scales: ["checks"], sabotage: ["seals"], harbours: ["none"], etiquette: [true], shares: [true],
    policies: ["idle", "cooperative"], seeds: 3,
  },
  // E1A-0: carry expiries by ordered destination. The final Port shift preset, both layouts, 4/6/8 seats, paired by seed, more seeds.
  "port-route": {
    seats: [4, 6, 8], layouts: ["compact", "canals"], difficulties: ["normal"], cargo: ["baseline"], flows: ["port"], carryFixes: [true], scaleCapacities: [0],
    investigations: ["M2"], orders: ["manifest"], scales: ["checks"], sabotage: ["seals"], harbours: ["none"], etiquette: [true], shares: [true],
    policies: ["idle", "cooperative"], seeds: 8,
  },
  "port-control": {
    seats: [4, 6, 8], layouts: ["compact", "canals"], difficulties: ["normal"], cargo: ["baseline"], flows: ["classic"],
    etiquette: [true], shares: [true], policies: ["idle", "cooperative"], seeds: 2,
  },
  // Ablation: every combination of the component options inside the Port shift flow, against the control. 16 arms.
  "port-arms": {
    seats: [4, 6, 8], layouts: ["compact", "canals"], difficulties: ["normal"], cargo: ["baseline"], flows: ["port"], investigations: ["M2"],
    orders: ["any", "manifest"], scales: ["single", "checks"], sabotage: ["seals", "jam"], harbours: ["none", "tide"],
    etiquette: [true], shares: [true], policies: ["idle", "cooperative"], seeds: 2,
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
  const jamTier = process.argv.find((argument) => argument.startsWith("--jam-tier="))?.split("=")[1]
  const jamCooldown = process.argv.find((argument) => argument.startsWith("--jam-cooldown="))?.split("=")[1]
  const jamLength = process.argv.find((argument) => argument.startsWith("--jam-ms="))?.split("=")[1]
  for (const seats of suite.seats) {
    // A worker only sees its own suite; seat count comes from MIN_PLAYERS.
    const worker = spawnSync(process.execPath, [...process.execArgv, fileURLToPath(import.meta.url), "--worker", JSON.stringify(suite)], {
      env: { ...process.env, MIN_PLAYERS: String(seats), ...(jamTier && { E2_JAM_TIER: jamTier }), ...(jamCooldown && { E2_JAM_COOLDOWN_MS: jamCooldown }), ...(jamLength && { E2_JAM_MS: jamLength }) }, encoding: "utf8", maxBuffer: 1 << 28,
    })
    if (worker.status !== 0) throw new Error(worker.stderr)
    rounds.push(...JSON.parse(worker.stdout))
  }
  if (process.argv.includes("--jam-table")) console.log(jamTables(rounds as any[]))
  else if (process.argv.includes("--summary")) {
    const summary = suiteName.startsWith("port") ? summarisePort(rounds as any[])
      : suiteName.startsWith("g0") ? summariseG0(rounds as any[])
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

/** E2 evidence tables, one set per cargo arrival and orders profile. */
function jamTables(rounds: any[]) {
  const variants = [...new Set(rounds.map((round) => round.arrival + " arrival, " + round.orders + " orders"))]
  return variants.map((variant) => "## " + variant + "\n\n" +
    jamTablesFor(rounds.filter((round) => round.arrival + " arrival, " + round.orders + " orders" === variant))).join("\n\n")
}

/** Rounds are paired by seats, layout, Smuggler seat, proxy policy and seed. */
function jamTablesFor(rounds: any[]) {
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
  // R-LEARN T13: disruptive Smuggler opportunities (jam or swap) per round, and how many were taken.
  out.push("", "### Smuggler windows per round (R-LEARN T13: at least 2 disruptive opportunities in 80% of rounds)", "", "Opportunities are episodes where the Smuggler seat could jam or swap. Taken is jams plus swaps made. Second jam: rounds with at least 2 jams.", "",
    "| Seats | Layout | Proxy role | Policy | Mode | Rounds | Rounds with 2+ opportunities | Rounds with 2+ taken | Rounds with a 2nd jam | Opportunities / round | Taken / round |", "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |")
  for (const [name, list] of groups((round) => [round.seats, round.layout, rolesOf(round), round.policy, round.sabotage].join("|"), rounds.filter((round) => round.policy === "cooperative"))) {
    const [seats, layout, role, policy, mode] = name.split("|")
    const opps = (round: any) => round.jamOpportunities + round.swapOpportunities
    const taken = (round: any) => round.jams + round.swaps
    out.push(`| ${seats} | ${layout} | ${role} | ${policy} | ${mode} | ${list.length} | ${pct(list.filter((round) => opps(round) >= 2).length, list.length)} | ${pct(list.filter((round) => taken(round) >= 2).length, list.length)} | ${list.filter((round) => round.jams >= 2).length} of ${list.length} | ${f(mean(list.map(opps)), 2)} | ${f(mean(list.map(taken)), 2)} |`)
  }
  out.push("", `Rounds: ${rounds.length}. Refused actions (all reasons): ${rounds.reduce((sum, round) => sum + round.rejected, 0)}.`)
  return out.join("\n")
}

/**
 * Port shift rows (G0 step 1g): one per arm (flow and component options), human role and proxy policy, over all seat counts and
 * layouts. T2 is the proxy's share of the team's accepted work; T13 counts rounds where the Smuggler seat took at least 2 crates while it
 * still had sabotage points (disruptive opportunities); the win share is the Smuggler's.
 */
/** Crew carries ("pick") or carry-time expiries ("expire") for one ordered destination, over a group of rounds. */
function carryCount(group: any[], destination: string, kind: string) {
  return group.reduce((sum, round) => sum + (round.carryLog as [number, string | null, string, number][])
    .filter(([, dest, what, crew]) => dest === destination && what === kind && crew === 1).length, 0)
}

function summarisePort(rounds: any[]) {
  const round1 = (value: number | null) => value === null ? null : Math.round(value * 10) / 10
  const mean = (values: number[]) => values.length ? round1(values.reduce((a, b) => a + b, 0) / values.length) : null
  const t2 = (round: any) => {
    const work = (round.events as [number, string, number][]).filter(([, kind]) => ["take", "weigh", "quick", "load", "prepared"].includes(kind))
    return work.length ? work.filter(([slot]) => slot === 0).length / work.length : 0
  }
  const groups = new Map<string, any[]>()
  for (const round of rounds) {
    const arm = round.flow === "classic" ? "classic default"
      : ["port", "orders-" + round.orders, "scale-" + round.scale, round.sabotage, "harbour-" + round.harbour].join(" ")
    const key = [arm, round.smugglerSeat === 0 ? "human-smuggler" : "human-crew", round.policy].join("|")
    groups.set(key, [...(groups.get(key) ?? []), round])
  }
  const rows = [...groups.entries()].map(([key, group]) => {
    const [arm, humanRole, policy] = key.split("|")
    const waits = group.flatMap((round) => round.blockedWaits as number[])
    const nets = group.filter((round) => round.served !== null).map((round) => round.served - 4 * round.smuggledAboardAtDeparture)
    return {
      arm, humanRole, policy, rounds: group.length,
      smugglerWinShare: round1(group.filter((round) => round.winner === "smuggler").length / group.length * 100),
      roundSecondsMedian: round1(percentile(group.map((round) => round.seconds), .5)),
      netMedian: nets.length ? percentile(nets, .5) : null, quota: nets.length ? round1(mean(group.map((round) => round.quota))) : null,
      served: mean(group.filter((round) => round.served !== null).map((round) => round.served)),
      openPerSeat: mean(group.filter((round) => round.openPerSeat !== null).map((round) => round.openPerSeat)),
      emptySecondsPerRound: mean(group.map((round) => round.emptySeconds)),
      botIdleShare: mean(group.map((round) => round.botIdleShare)), proxyIdleShare: mean(group.filter((round) => round.proxyIdleShare !== null).map((round) => round.proxyIdleShare)),
      noJobSecondsPerSeat: mean(group.map((round) => round.noJobSecondsPerSeat)),
      actionsPerSeatMinute: mean(group.map((round) => (round.events as unknown[]).length / round.seats / ((round.seconds || 1) / 60))),
      t2Median: round1((percentile(group.map(t2), .5) ?? 0) * 100),
      t2Ok: round1(group.filter((round) => t2(round) >= .5 / round.seats).length / group.length * 100),
      t4PreemptionShare: group.reduce((sum, round) => sum + round.approachEvents, 0)
        ? round1(group.reduce((sum, round) => sum + round.preempted, 0) / group.reduce((sum, round) => sum + round.approachEvents, 0) * 100) : null,
      t13RoundsWith2Takes: round1(group.filter((round) => round.smugglerTakes >= 2).length / group.length * 100),
      smuggledAboardMean: mean(group.filter((round) => round.smuggledAboardAtDeparture !== null).map((round) => round.smuggledAboardAtDeparture)),
      swapsMean: mean(group.map((round) => round.swaps)), auditsShare: round1(group.filter((round) => round.audit === "called").length / group.length * 100),
      recalledMean: mean(group.map((round) => round.recalled)),
      // G0 1g.3: Crew carries and carry-time expiries by the crate's ordered destination, and East's share of the carries.
      carriesWest: carryCount(group, "west", "pick"), carriesEast: carryCount(group, "east", "pick"),
      eastShareOfCarries: round1(carryCount(group, "east", "pick") / Math.max(1, carryCount(group, "west", "pick") + carryCount(group, "east", "pick")) * 100),
      expiriesWest: carryCount(group, "west", "expire"), expiriesEast: carryCount(group, "east", "expire"),
      expiryRateWest: round1(carryCount(group, "west", "expire") / Math.max(1, carryCount(group, "west", "pick")) * 100),
      expiryRateEast: round1(carryCount(group, "east", "expire") / Math.max(1, carryCount(group, "east", "pick")) * 100),
      queueWaitP90Seconds: waits.length ? round1((percentile(waits, .9) as number) / 1000) : null,
      jammedMean: mean(group.map((round) => (round.story as { kind: string }[]).filter((line) => line.kind === "jammed").length)),
      rejected: group.reduce((sum, round) => sum + round.rejected, 0),
    }
  })
  return { rounds: rounds.length, rows }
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
  const { INTRO_MS, SABOTAGE_PLANS, TICK_MS, getLayout, stationAt, stationPier, stationPoint, within, portQuota } = await import("../src/shared/world")
  const { VERSION } = await import("../src/shared/protocol")
  // E2 ordering ablation: --jam-tier=28 puts the Smuggler bot's jam below fetching (35 is the default, above it).
  if (process.env.E2_JAM_TIER) (await import("../src/server/bots/sabotage")).TUNING.jamTier = Number(process.env.E2_JAM_TIER)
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
    // E2 ablation: --jam-cooldown=<ms> and --jam-ms=<ms> reach the worker through the environment.
    constructor() {
      super()
      if (process.env.E2_JAM_COOLDOWN_MS) this.jamCooldownMs = Number(process.env.E2_JAM_COOLDOWN_MS)
      if (process.env.E2_JAM_MS) this.jamMs = Number(process.env.E2_JAM_MS)
    }
    /**
     * G0 1g.3: each replacement order is West or East, drawn from the round's seed so paired runs share their orders. Before 1g.3 the
     * room's single draw always returned West; LEGACY_WEST_ORDERS=1 reproduces that stream for the "before" arm of a comparison.
     * Off by default, so no other suite changes (the parity suite uses no orders).
     */
    singleDraws = 0
    protected chooseReplacement() {
      if (process.env.LEGACY_WEST_ORDERS) return "west" as const
      const seed = Math.imul(this.destinationSeed + ++this.singleDraws * 2654435761, 1664525) + 1013904223 >>> 0
      return (seed >>> 12) % 2 === 0 ? "west" as const : "east" as const
    }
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
  // E2: count every jam the Smuggler attempts, accepted or refused.
  let jamAttempts = 0

  // G0d metrics: every processed, accepted action, with the seat and the time since the shift began.
  let tracking = false
  let events: [number, string, number][] = []
  let roundStart = 0
  let smugglerTakes = 0
  let smugglerAttempts = 0
  const actedTick = new Set<number>()
  const interact = room.interact.bind(room)
  room.interact = (player: any, action: unknown, reply: (text: string) => void) => {
    if (action === "jam") jamAttempts++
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
      for (const etiquette of suite.etiquette ?? [false]) for (const share of suite.shares ?? [false]) for (const scale of suite.scales ?? ["single"]) for (const sabotage of suite.sabotage ?? ["seals"])
      for (const harbour of suite.harbours ?? ["none"] as Config["harbour"][]) for (const flow of suite.flows ?? ["classic"] as Config["flow"][]) for (const carryFix of suite.carryFixes ?? [false]) for (const scaleCapacity of suite.scaleCapacities ?? [1]) {
      for (let smugglerSeat = 0; smugglerSeat < seats; smugglerSeat++) {
        for (const policy of policiesFor(smugglerSeat === 0).filter((entry) => !suite.policies || suite.policies.includes(entry))) {
          for (let seed = 1; seed <= suite.seeds; seed++) {
            results.push(runRound({ seats, layout, difficulty, cargo, investigation, jobs, arrival, orders, scale, harbour, etiquette, share, sabotage, flow, carryFix, scaleCapacity, smugglerSeat, policy, seed }))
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
    room.protectQueuedCarry = config.carryFix
    room.scaleCapacity = config.scaleCapacity
    room.configureFlow(host, config.flow)
    room.configureLayout(host, config.layout)
    room.configureBotDifficulty(host, config.difficulty)
    room.configureCargo(host, config.cargo)
    room.configureInvestigation(host, config.investigation)
    room.configureJobs(host, config.jobs)
    room.configureArrival(host, config.arrival)
    room.configureOrders(host, config.orders)
    room.configureHarbour(host, config.harbour)
    room.configureSabotage(host, config.sabotage)
    room.configureScale(host, config.scale)
    room.destinationSeed = config.seed * 7919 + config.smugglerSeat
    room.singleDraws = 0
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
    const carrierBefore = new Map<number, number | null>()
    /** [crate, destination, "pick" | "expire", 1 for a Crew carrier] */
    const carryLog: [number, string | null, string, number][] = []
    let storySeen = 0
    const idleTicks = new Map<number, number>()
    const activeTicks = new Map<number, number>()
    const lastAt = new Map<number, { x: number; z: number }>()
    // T4: an approach event is the proxy closing on a free crate for a second; it is pre-empted when a bot takes that crate.
    const previousDistance = new Map<number, number>()
    const open = new Map<number, number>()
    let approachEvents = 0
    let preempted = 0
    // Port shift: open orders (at the Warehouse or carried) per seat, windows with none, and seat seconds with no job at all.
    let openSum = 0
    let openSamples = 0
    let emptySeconds = 0
    let noJobSeatSeconds = 0
    for (let index = 0; index < 9_000 && room.phase !== "results"; index++) {
      if (room.phase === "meeting" || room.phase === "audit") meetingMs += TICK_MS
      room.time += TICK_MS
      if (config.policy === "suspicious" && room.phase === "shift" && !room.auditUsed) {
        room.startAudit(() => {})
      }
      if (config.policy === "hoarder" && room.phase === "shift") hoard(human, level)
      actedTick.clear()
      room.tick()
      // E1A-0: carries and carry-time expiries by the crate's ordered destination (observation only, never read back by the room).
      for (const crate of room.cargo) {
        const before = carrierBefore.get(crate.id) ?? null
        if (crate.carrier !== null && before === null) carryLog.push([crate.id, crate.destination, "pick", crate.carrier === smugglerSeat.slot ? 0 : 1])
        carrierBefore.set(crate.id, crate.carrier)
      }
      for (; storySeen < room.story.length; storySeen++) {
        const line = room.story[storySeen]
        if (line.kind === "returned" && line.crate !== null) carryLog.push([line.crate, room.cargo[line.crate].destination, "expire", line.slot === smugglerSeat.slot ? 0 : 1])
      }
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
      if (index % 20 === 19 && room.phase === "shift") {
        const free = room.cargo.filter((crate: any) => crate.arrived && !crate.loaded && crate.carrier === null).length
        const carried = room.cargo.filter((crate: any) => crate.carrier !== null).length
        openSum += (free + carried) / config.seats
        openSamples++
        if (free + carried === 0) emptySeconds++
        for (const player of room.players.values()) if (player.carry === null && free === 0 && !player.job) noJobSeatSeconds++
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
    const jamLog = room.stationLog.map((entry: any) => ({ ...entry }))
    const repairs = story.filter((line) => line.kind === "repaired")
    const jams = story.filter((line) => line.kind === "jammed")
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
      refusedAtJam: refusalReasons.station_jammed ?? 0,
      refusedByReason: { ...refusalReasons },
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
      flow: config.flow,
      carryFix: config.carryFix,
      scaleCapacity: config.scaleCapacity,
      expiriesSmuggler: story.filter((line) => line.kind === "returned" && line.slot === smugglerSeat?.slot).length,
      carryLog,
      expiriesCrew: story.filter((line) => line.kind === "returned" && line.slot !== smugglerSeat?.slot).length,
      quota: room.port ? portQuota(config.seats, config.layout) : null,
      served: room.port?.served ?? null,
      smuggledAboardAtDeparture: room.port?.smuggledAboard ?? null,
      openPerSeat: openSamples ? openSum / openSamples : null,
      emptySeconds,
      noJobSecondsPerSeat: noJobSeatSeconds / config.seats,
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
