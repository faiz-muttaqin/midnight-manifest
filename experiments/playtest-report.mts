// A3 playtest report: reads the server's telemetry JSON Lines and prints the five owner criteria per shift flow
// (Port shift against Standard): engagement, pacing, role balance, task variety and carry-time fairness.
//
//   npx tsx experiments/playtest-report.mts <dir or events-*.jsonl ...> [--exclude=FROM,TO]... [--aggregate=summary.json] [--min-n=5]
//
// - Bots are never in the events (the server does not record them), so every per-seat figure is human. Round totals include bot work.
// - `--exclude=FROM,TO` drops every round whose `round_start.at` is in the window (ISO times). Use it for a load-test window.
// - `--aggregate=FILE` writes only counts and statistics: no round ids, no room tags, no seat pseudonyms, no per-seat rows.
// - Read the numbers with their n. Small sessions are for discovery, not statistics (docs/playtesting.md).
import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"

export type Event = { e: string; round?: string | null; room?: string | null; seat?: string; t?: number | null; [key: string]: unknown }
export type Options = { exclude?: { from: number; to: number }[]; minN?: number }

type Round = {
  flow: string; start?: Event; end?: Event; seats: Map<string, { role?: string; summary?: Event }>; rematch: boolean; surveys: Event[]
}

const ACTION_KEYS = ["pickups", "quickChecks", "fullChecks", "loads", "swaps", "found", "shared", "claims", "votes", "preps", "jams", "repairs"] as const

export function parseLines(text: string): Event[] {
  const events: Event[] = []
  for (const line of text.split("\n")) {
    if (!line.trim()) continue
    try {
      const value = JSON.parse(line)
      if (value && typeof value === "object" && typeof value.e === "string") events.push(value as Event)
    } catch {
      // A torn last line is expected after a crash. Skip it.
    }
  }
  return events
}

function percentile(values: number[], fraction: number) {
  if (!values.length) return null
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.min(sorted.length - 1, Math.floor(fraction * sorted.length))]
}
const mean = (values: number[]) => values.length ? values.reduce((a, b) => a + b, 0) / values.length : null
const round1 = (value: number | null) => value === null ? null : Math.round(value * 10) / 10
const share = (part: number, whole: number) => whole ? round1(part / whole * 100) : null
const num = (value: unknown) => typeof value === "number" ? value : 0

function groupRounds(events: Event[], options: Options) {
  const rounds = new Map<string, Round>()
  for (const event of events) {
    const id = event.round
    if (typeof id !== "string") continue
    const round: Round = rounds.get(id) ?? { flow: "classic", seats: new Map(), rematch: false, surveys: [] }
    rounds.set(id, round)
    if (event.e === "round_start") { round.start = event; round.flow = typeof event.flow === "string" ? event.flow : "classic" }
    else if (event.e === "round_end") round.end = event
    else if (event.e === "rematch") round.rematch = true
    else if (event.e === "survey") round.surveys.push(event)
    else if ((event.e === "seat_start" || event.e === "seat_summary") && typeof event.seat === "string") {
      const seat = round.seats.get(event.seat) ?? {}
      round.seats.set(event.seat, seat)
      if (event.e === "seat_start") seat.role = String(event.role)
      else { seat.summary = event; seat.role ??= String(event.role) }
    }
  }
  const excluded = (round: Round) => {
    const at = typeof round.start?.at === "string" ? Date.parse(round.start.at) : NaN
    return (options.exclude ?? []).some((window) => at >= window.from && at <= window.to)
  }
  // Only finished rounds that started in view, outside any excluded window.
  return [...rounds.values()].filter((round) => round.start && round.end && !excluded(round))
}

export type FlowReport = ReturnType<typeof flowMetrics>

function flowMetrics(rounds: Round[], minN: number) {
  const seats = rounds.flatMap((round) => [...round.seats.values()].filter((seat) => seat.summary).map((seat) => ({
    role: seat.role ?? "crew", summary: seat.summary as Event, winner: String(round.end?.winner),
  })))
  const durations = rounds.map((round) => num(round.end?.durationMs) / 1_000)
  const surveys = rounds.flatMap((round) => round.surveys)
  const answers = (key: string) => surveys.map((event) => event[key]).filter((value): value is number => typeof value === "number")
  const again = surveys.map((event) => event.again).filter((value) => typeof value === "string")
  const byRole = (role: string) => seats.filter((seat) => seat.role === role)
  const roleBalance = (role: string) => {
    const list = byRole(role)
    return { seats: list.length, winSharePct: share(list.filter((seat) => seat.winner === role).length, list.length) }
  }
  const kinds = seats.map((seat) => ACTION_KEYS.filter((key) => num(seat.summary[key]) > 0).length)
  const kindsPerMinute = seats.filter((seat) => num(seat.summary.onlineS) >= 30)
    .map((seat) => ACTION_KEYS.filter((key) => num(seat.summary[key]) > 0).length / (num(seat.summary.onlineS) / 60))
  const fairness = (role: string) => {
    const list = byRole(role)
    const carried = list.reduce((sum, seat) => sum + num(seat.summary.pickups), 0)
    return {
      seats: list.length, carried, expiries: list.reduce((sum, seat) => sum + num(seat.summary.expiries), 0),
      expiriesPerCarriedPct: share(list.reduce((sum, seat) => sum + num(seat.summary.expiries), 0), carried),
      pausedAtScaleSecondsMean: round1(mean(list.map((seat) => num(seat.summary.pausedS)))),
    }
  }
  const causes = (cause: string) => rounds.filter((round) => round.end?.cause === cause).length
  const online = seats.reduce((sum, seat) => sum + num(seat.summary.onlineS), 0)
  const idle = seats.reduce((sum, seat) => sum + num(seat.summary.idleS), 0)
  return {
    rounds: rounds.length, humanSeats: seats.length, lowSample: rounds.length < minN,
    engagement: {
      rematchRatePct: share(rounds.filter((round) => round.rematch).length, rounds.length),
      survey: {
        responses: surveys.length, masteryMean: round1(mean(answers("mastery"))), autonomyMean: round1(mean(answers("autonomy"))),
        wouldPlayAgainYesPct: share(again.filter((value) => value === "yes").length, again.length),
      },
    },
    pacing: {
      durationSeconds: { p10: round1(percentile(durations, .1)), median: round1(percentile(durations, .5)), p90: round1(percentile(durations, .9)) },
      firstActionSecondsMedian: round1(percentile(seats.filter((seat) => seat.summary.firstActionS !== undefined).map((seat) => num(seat.summary.firstActionS)), .5)),
      idleSharePct: share(idle, online),
    },
    roleBalance: {
      human: { crew: roleBalance("crew"), smuggler: roleBalance("smuggler") },
      smugglerWinSharePct: share(rounds.filter((round) => round.end?.winner === "smuggler").length, rounds.length),
      portCauses: { quotaMet: causes("quota_met"), quotaMissed: causes("quota_missed"), smuggled: causes("smuggled") },
      auditCalledPct: share(rounds.filter((round) => round.end?.audit === true).length, rounds.filter((round) => round.end?.audit !== undefined).length),
    },
    taskVariety: {
      distinctActionKindsMean: round1(mean(kinds)), kindsPerSeatMinuteMean: round1(mean(kindsPerMinute)), seatsMeasured: kindsPerMinute.length,
    },
    carryFairness: { crew: fairness("crew"), smuggler: fairness("smuggler") },
  }
}

export function buildReport(events: Event[], options: Options = {}) {
  const rounds = groupRounds(events, options)
  const minN = options.minN ?? 5
  const flows: Record<string, FlowReport> = {}
  for (const flow of [...new Set(rounds.map((round) => round.flow))].sort()) {
    flows[flow] = flowMetrics(rounds.filter((round) => round.flow === flow), minN)
  }
  return { rounds: rounds.length, flows }
}

const f = (value: number | null) => value === null ? "none" : String(value)
const pct = (value: number | null) => value === null ? "none" : value + "%"

export function renderMarkdown(report: ReturnType<typeof buildReport>) {
  const names = Object.keys(report.flows)
  const cell = (pick: (flow: FlowReport) => string) => names.map((name) => pick(report.flows[name])).join(" | ")
  const row = (label: string, pick: (flow: FlowReport) => string) => "| " + label + " | " + cell(pick) + " |"
  const lines = [
    "# Playtest report", "",
    "Human seats only. Read each figure with its n; small sessions are for discovery, not statistics.", "",
    "| Measure | " + names.join(" | ") + " |", "| --- | " + names.map(() => "---").join(" | ") + " |",
    row("Finished rounds", (r) => r.rounds + (r.lowSample ? " (low)" : "")), row("Human seats", (r) => String(r.humanSeats)),
    row("**Engagement** rematch rate", (r) => pct(r.engagement.rematchRatePct)),
    row("Survey responses", (r) => String(r.engagement.survey.responses)),
    row("Survey: mastery, autonomy (1 to 5)", (r) => f(r.engagement.survey.masteryMean) + ", " + f(r.engagement.survey.autonomyMean)),
    row("Survey: would play again (yes)", (r) => pct(r.engagement.survey.wouldPlayAgainYesPct)),
    row("**Pacing** round seconds p10 / median / p90", (r) => f(r.pacing.durationSeconds.p10) + " / " + f(r.pacing.durationSeconds.median) + " / " + f(r.pacing.durationSeconds.p90)),
    row("First action, seconds (median)", (r) => f(r.pacing.firstActionSecondsMedian)), row("Idle share of online time", (r) => pct(r.pacing.idleSharePct)),
    row("**Role balance** Smuggler wins, all rounds", (r) => pct(r.roleBalance.smugglerWinSharePct)),
    row("Human Crew seats: win share (seats)", (r) => pct(r.roleBalance.human.crew.winSharePct) + " (" + r.roleBalance.human.crew.seats + ")"),
    row("Human Smuggler seats: win share (seats)", (r) => pct(r.roleBalance.human.smuggler.winSharePct) + " (" + r.roleBalance.human.smuggler.seats + ")"),
    row("Port shift causes: quota met / missed / smuggled", (r) => r.roleBalance.portCauses.quotaMet + " / " + r.roleBalance.portCauses.quotaMissed + " / " + r.roleBalance.portCauses.smuggled),
    row("Meeting called", (r) => pct(r.roleBalance.auditCalledPct)),
    row("**Task variety** distinct action kinds per seat", (r) => f(r.taskVariety.distinctActionKindsMean)),
    row("Kinds per seat-minute (seats)", (r) => f(r.taskVariety.kindsPerSeatMinuteMean) + " (" + r.taskVariety.seatsMeasured + ")"),
    row("**Carry fairness** expiries per carried crate, Crew", (r) => pct(r.carryFairness.crew.expiriesPerCarriedPct) + " (" + r.carryFairness.crew.carried + " carried)"),
    row("Expiries per carried crate, Smuggler", (r) => pct(r.carryFairness.smuggler.expiriesPerCarriedPct) + " (" + r.carryFairness.smuggler.carried + " carried)"),
    row("Seconds paused at the scale, mean: Crew / Smuggler", (r) => f(r.carryFairness.crew.pausedAtScaleSecondsMean) + " / " + f(r.carryFairness.smuggler.pausedAtScaleSecondsMean)),
  ]
  return lines.join("\n") + "\n"
}

function filesIn(path: string): string[] {
  return statSync(path).isDirectory()
    ? readdirSync(path).filter((name) => /^events-.*\.jsonl$/.test(name)).sort().map((name) => join(path, name))
    : [path]
}

function main() {
  const args = process.argv.slice(2)
  const exclude = args.filter((arg) => arg.startsWith("--exclude=")).map((arg) => {
    const [from, to] = arg.slice("--exclude=".length).split(",").map((value) => Date.parse(value))
    if (Number.isNaN(from) || Number.isNaN(to)) throw new Error("--exclude needs two ISO times: FROM,TO")
    return { from, to }
  })
  const aggregate = args.find((arg) => arg.startsWith("--aggregate="))?.slice("--aggregate=".length)
  const minN = Number(args.find((arg) => arg.startsWith("--min-n="))?.slice("--min-n=".length) ?? 5)
  const paths = args.filter((arg) => !arg.startsWith("--"))
  if (!paths.length) throw new Error("Usage: playtest-report.mts <dir or files> [--exclude=FROM,TO] [--aggregate=FILE] [--min-n=N]")
  const events = paths.flatMap(filesIn).flatMap((file) => parseLines(readFileSync(file, "utf8")))
  const report = buildReport(events, { exclude, minN })
  process.stdout.write(renderMarkdown(report))
  if (aggregate) writeFileSync(aggregate, JSON.stringify({ generatedBy: "experiments/playtest-report.mts", ...report }, null, 1) + "\n")
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main()
