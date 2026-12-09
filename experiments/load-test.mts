/**
 * Load test harness. Opens rooms on a running Midnight Manifest server with real Colyseus SDK
 * clients, lets the server fill 4-seat rooms with bots, and reports client-side and server-side
 * figures. Run it against a local production build. See docs/load-test.md.
 *
 *   npx tsx experiments/load-test.mts --rooms 1,5,10 --seats 4,8 --window 45 --json <file>
 */
import { execFile } from "node:child_process"
import { writeFile } from "node:fs/promises"
import { monitorEventLoopDelay } from "node:perf_hooks"
import { setTimeout as delay } from "node:timers/promises"
import { promisify } from "node:util"
import { Client, type Room } from "@colyseus/sdk"
import { NAMES, ROOM_TYPE, VERSION, decodeSnapshot, encodeInput, type RoomView } from "../src/shared/protocol"
import { INTRO_MS, MOVE } from "../src/shared/world"

const execFileAsync = promisify(execFile)
/** The server sends a snapshot on every second 50 ms tick. */
const SNAPSHOT_MS = 100
/** A snapshot gap longer than this counts as a stall. */
const STALL_MS = 250
/** Movement input is sent at 20 Hz. */
const INPUT_MS = 50
const PROBE_MS = 1_000
const INTERACT_MS = 5_000
const LOOPBACK = new Set(["127.0.0.1", "localhost", "[::1]", "::1"])
const DIRECTIONS = [
  0, MOVE.up, MOVE.down, MOVE.left, MOVE.right,
  MOVE.up | MOVE.left, MOVE.up | MOVE.right, MOVE.down | MOVE.left, MOVE.down | MOVE.right,
]
const KNOWN_FLAGS = new Set(["--url", "--rooms", "--seats", "--window", "--pid", "--json"])
const USAGE = `Usage: npx tsx experiments/load-test.mts [options]
  --url <origin>      Server origin (default http://127.0.0.1:2567). Other hosts need --remote.
  --rooms <list>      Room counts, comma separated (default 1,5,10).
  --seats <list>      Seats per room, 4 or 8 (default 4,8). 4 seats use 2 clients and 2 bots.
                      8 seats use 8 clients, because the server fills bots only to MIN_PLAYERS.
  --window <seconds>  Measured shift time per scenario, 5 to 600 (default 45).
  --pid <pid>         Server process to sample with ps. Defaults to the process listening on the URL's port.
  --json <file>       Also write the full results as JSON.
  --remote            Allow a non-loopback --url. Only for an owner-approved run, see docs/load-test.md.`

type Options = {
  origin: URL
  rooms: number[]
  seats: number[]
  windowS: number
  pid: number | null
  json: string | null
  remote: boolean
}

type Health = { status: string; build: string; rooms: number; maxRooms: number }

type ServerMetrics = {
  rooms: number
  eventLoopDelayMs: { p50: number; p95: number; p99: number; max: number; mean: number; samples: number }
  memoryMb: { heapUsed: number; heapTotal: number; rss: number }
}

type Summary = { p50: number | null; p95: number | null; max: number | null; n: number }

type ScenarioResult = {
  rooms: number
  seats: number
  seatedPerRoom: number[]
  botsPerRoom: number[]
  roomsInShift: number
  joins: { attempted: number; failed: number; errors: Record<string, number> }
  windowS: number
  /** Rooms whose round had ended (left the shift phase) before the window closed. */
  roundsEndedInWindow: number
  /** Mean measured shift time per seat, in seconds. Rates below use this, not the window. */
  shiftSecondsPerSeat: number | null
  leftoverRooms: number
  client: {
    rttMs: Summary
    snapshotIntervalMs: Summary
    jitterMs: Summary
    stallsPerSeatMinute: number | null
    snapshotsPerSeatPerS: number | null
    malformedSnapshots: number
    probesLost: number
    noticesPerSeatMinute: number | null
    inputBytesPerS: number | null
    snapshotBytesPerS: number | null
    snapshotBytesPerSeatPerS: number | null
  }
  server: {
    eventLoopMs: { p50: number; p95: number; p99: number; max: number } | null
    cpuPercent: { mean: number | null; max: number | null } | null
    rssMb: { max: number | null } | null
    heapUsedMb: { max: number | null } | null
  }
  harnessEventLoopMs: { p50: number | null; p95: number | null; max: number | null }
}

function fail(message: string): never {
  console.error(message)
  process.exit(1)
}

function parseList(value: string, name: string, allowed: (n: number) => boolean): number[] {
  const numbers = value.split(",").map((part) => Number(part.trim()))
  if (numbers.some((n) => !Number.isInteger(n) || !allowed(n))) fail(`Invalid ${name}: ${value}\n${USAGE}`)
  return numbers
}

function parseOptions(argv: string[]): Options {
  const values = new Map<string, string>()
  let remote = false
  for (let index = 0; index < argv.length; index++) {
    const flag = argv[index]
    if (flag === "--help") {
      console.log(USAGE)
      process.exit(0)
    }
    if (flag === "--remote") {
      remote = true
      continue
    }
    const value = argv[index + 1]
    if (!KNOWN_FLAGS.has(flag) || value === undefined || value.startsWith("--")) fail(`Unknown or incomplete option ${flag}\n${USAGE}`)
    values.set(flag, value)
    index++
  }
  const origin = new URL(values.get("--url") ?? "http://127.0.0.1:2567")
  if (origin.protocol !== "http:" && origin.protocol !== "https:") fail("--url must be http or https")
  if (!LOOPBACK.has(origin.hostname) && !remote) {
    fail(`Refusing to load test ${origin.hostname}. The harness is for local runs; add --remote only for an owner-approved run.`)
  }
  const windowS = Number(values.get("--window") ?? 45)
  if (!Number.isInteger(windowS) || windowS < 5 || windowS > 600) fail("--window must be 5 to 600 seconds")
  const pidValue = values.get("--pid")
  const pid = pidValue === undefined ? null : Number(pidValue)
  if (pid !== null && (!Number.isInteger(pid) || pid <= 0)) fail("--pid must be a process ID")
  return {
    origin,
    remote,
    rooms: parseList(values.get("--rooms") ?? "1,5,10", "--rooms", (n) => n >= 1 && n <= 50),
    seats: parseList(values.get("--seats") ?? "4,8", "--seats", (n) => n === 4 || n === 8),
    windowS,
    pid,
    json: values.get("--json") ?? null,
  }
}

async function getHealth(origin: URL): Promise<Health> {
  const response = await fetch(new URL("/health", origin))
  if (!response.ok) throw new Error("/health returned " + response.status)
  return (await response.json()) as Health
}

/** Returns null when the server has no /metrics route (started without METRICS=1). */
async function getMetrics(origin: URL, reset: boolean): Promise<ServerMetrics | null> {
  const url = new URL("/metrics", origin)
  if (reset) url.searchParams.set("reset", "1")
  const response = await fetch(url)
  if (!response.ok) return null
  return (await response.json()) as ServerMetrics
}

async function waitForIdle(origin: URL, timeoutMs: number): Promise<number> {
  const start = performance.now()
  let rooms = (await getHealth(origin)).rooms
  while (rooms > 0 && performance.now() - start < timeoutMs) {
    await delay(500)
    rooms = (await getHealth(origin)).rooms
  }
  return rooms
}

async function until(check: () => boolean, timeoutMs: number): Promise<boolean> {
  const start = performance.now()
  while (!check()) {
    if (performance.now() - start > timeoutMs) return false
    await delay(20)
  }
  return true
}

function percentile(values: number[], p: number): number | null {
  if (values.length === 0) return null
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1))]
}

function round(value: number | null): number | null {
  return value === null ? null : Math.round(value * 100) / 100
}

function summary(values: number[]): Summary {
  const max = values.reduce((highest, value) => Math.max(highest, value), Number.NEGATIVE_INFINITY)
  return {
    p50: round(percentile(values, 50)),
    p95: round(percentile(values, 95)),
    max: values.length ? round(max) : null,
    n: values.length,
  }
}

function mean(values: number[]): number | null {
  return values.length ? values.reduce((total, value) => total + value, 0) / values.length : null
}

function maximum(values: number[]): number | null {
  return values.length ? values.reduce((highest, value) => Math.max(highest, value), Number.NEGATIVE_INFINITY) : null
}

/** Parses `ps -o time=` output such as 0:00.01, 1:23.45 or 1-02:03:04.05 into seconds. */
function parseCpuTime(value: string): number {
  const [days, clock] = value.includes("-") ? [Number(value.split("-")[0]), value.split("-")[1]] : [0, value]
  return days * 86_400 + clock.split(":").reduce((total, part) => total * 60 + Number(part), 0)
}

async function readPs(pid: number): Promise<{ cpuSeconds: number; rssKb: number } | null> {
  try {
    const { stdout } = await execFileAsync("ps", ["-o", "time=", "-o", "rss=", "-p", String(pid)])
    const [time, rss] = stdout.trim().split(/\s+/)
    const cpuSeconds = parseCpuTime(time)
    const rssKb = Number(rss)
    return Number.isFinite(cpuSeconds) && Number.isFinite(rssKb) ? { cpuSeconds, rssKb } : null
  } catch {
    return null
  }
}

async function findListeningPid(port: string): Promise<number | null> {
  try {
    const { stdout } = await execFileAsync("lsof", ["-nP", "-iTCP:" + port, "-sTCP:LISTEN", "-t"])
    const first = Number(stdout.split("\n")[0])
    return Number.isInteger(first) && first > 0 ? first : null
  } catch {
    return null
  }
}

/** One human client. Sends movement at 20 Hz, a sync probe each second and an interaction every 5 s. */
class Seat {
  view: RoomView | null = null
  collecting = false
  readonly rtts: number[] = []
  readonly intervals: number[] = []
  /** Refusal notices, such as an interaction at the wrong station. */
  notices = 0
  snapshots = 0
  snapshotBytes = 0
  malformed = 0
  probesLost = 0
  inputs = 0
  inputBytes = 0
  /** Time spent in the shift phase while collecting. Rounds that end early stop counting here. */
  shiftMs = 0
  private timers: NodeJS.Timeout[] = []
  private probeAt: number | null = null
  private lastSnapshotAt: number | null = null
  private lastMoveAt: number | null = null
  private sequence = 0
  private mask = 0
  private maskUntil = 0
  private interactions = 0

  constructor(readonly room: Room) {
    room.onMessage("view", (view: RoomView) => {
      this.view = view
      // A view answers the probe. A view broadcast caused by another player can answer it early.
      if (this.probeAt !== null) {
        if (this.collecting) this.rtts.push(performance.now() - this.probeAt)
        this.probeAt = null
      }
    })
    room.onMessage("notice", () => {
      this.notices++
    })
    room.onMessage("movement", (bytes: Uint8Array) => {
      // The server sends no snapshots after the round ends, so only shift-phase snapshots count.
      if (!this.collecting || this.view?.phase !== "shift") {
        this.lastSnapshotAt = null
        return
      }
      const now = performance.now()
      if (decodeSnapshot(bytes) === null) this.malformed++
      if (this.lastSnapshotAt !== null) this.intervals.push(now - this.lastSnapshotAt)
      this.lastSnapshotAt = now
      this.snapshots++
      this.snapshotBytes += bytes.byteLength
    })
  }

  start() {
    this.collecting = true
    this.lastMoveAt = null
    this.timers = [
      setInterval(() => this.move(), INPUT_MS),
      setInterval(() => this.probe(), PROBE_MS),
      setInterval(() => this.interact(), INTERACT_MS),
    ]
  }

  stop() {
    this.collecting = false
    for (const timer of this.timers) clearInterval(timer)
    this.timers = []
  }

  private move() {
    const now = performance.now()
    // Clients stop sending input once the round ends, as a player would.
    if (this.view?.phase !== "shift") {
      this.lastMoveAt = null
      return
    }
    if (this.lastMoveAt !== null) this.shiftMs += now - this.lastMoveAt
    this.lastMoveAt = now
    if (now >= this.maskUntil) {
      this.mask = DIRECTIONS[Math.floor(Math.random() * DIRECTIONS.length)]
      this.maskUntil = now + 1_000 + Math.random() * 2_000
    }
    this.sequence = (this.sequence + 1) & 0xffff
    const bytes = encodeInput(this.sequence, this.mask)
    this.room.sendBytes("input", bytes)
    this.inputs++
    this.inputBytes += bytes.byteLength
  }

  private probe() {
    if (this.probeAt !== null) this.probesLost++
    this.probeAt = performance.now()
    this.room.send("sync")
  }

  private interact() {
    this.room.send("interact", this.interactions++ % 2 === 0 ? "take" : "drop")
  }
}

type Joins = { attempted: number; failed: number; errors: Map<string, number> }

async function attempt<T>(joins: Joins, action: () => Promise<T>): Promise<T | null> {
  joins.attempted++
  try {
    return await action()
  } catch (error) {
    joins.failed++
    const message = error instanceof Error ? error.message : String(error)
    joins.errors.set(message, (joins.errors.get(message) ?? 0) + 1)
    return null
  }
}

type RoomRun = { seats: Seat[]; inShift: boolean }

/** Opens one room, fills it, readies every client and starts the shift. */
async function openRoom(client: Client, seatCount: number, joins: Joins): Promise<RoomRun> {
  const humans = seatCount === 4 ? 2 : seatCount
  const run: RoomRun = { seats: [], inShift: false }
  const host = await attempt(joins, () => client.create(ROOM_TYPE, { name: NAMES[0], version: VERSION }))
  if (!host) return run
  // Each Seat attaches its handlers as soon as its room exists, before the next join can publish a view.
  run.seats.push(new Seat(host))
  for (let index = 1; index < humans; index++) {
    const room = await attempt(joins, () => client.joinById(host.roomId, { name: NAMES[index], version: VERSION }))
    if (room) run.seats.push(new Seat(room))
  }
  const hostSeat = run.seats[0]
  // Bots fill only up to MIN_PLAYERS, so 8-seat rooms are all clients.
  if (seatCount > humans) hostSeat.room.send("bots", true)
  if (!await until(() => hostSeat.view?.players.length === seatCount, 5_000)) return run
  for (const seat of run.seats) seat.room.send("ready")
  if (!await until(() => hostSeat.view?.players.every((player) => player.ready) === true, 5_000)) return run
  hostSeat.room.send("start")
  run.inShift = await until(() => run.seats.every((seat) => seat.view?.phase === "shift"), INTRO_MS + 6_000)
  return run
}

type Sample = { cpu: number[]; rssMb: number[]; heapMb: number[] }

/** Samples CPU and memory of the server process once a second, and heap from /metrics when present. */
function startSampler(origin: URL, pid: number | null, metricsAvailable: boolean) {
  const sample: Sample = { cpu: [], rssMb: [], heapMb: [] }
  let previous: { cpuSeconds: number; at: number } | null = null
  let running = true
  const once = async () => {
    if (pid !== null) {
      const reading = await readPs(pid)
      if (reading) {
        const at = performance.now()
        if (previous && at > previous.at) {
          sample.cpu.push(((reading.cpuSeconds - previous.cpuSeconds) / ((at - previous.at) / 1000)) * 100)
        }
        previous = { cpuSeconds: reading.cpuSeconds, at }
        sample.rssMb.push(reading.rssKb / 1024)
      }
    }
    if (metricsAvailable) {
      const metrics = await getMetrics(origin, false)
      if (metrics) sample.heapMb.push(metrics.memoryMb.heapUsed)
    }
  }
  const loop = (async () => {
    await once()
    while (running) {
      await delay(1_000)
      if (running) await once()
    }
  })()
  return {
    async stop() {
      running = false
      await loop
      return sample
    },
  }
}

async function runScenario(origin: URL, rooms: number, seatCount: number, options: Options, pid: number | null, metricsAvailable: boolean): Promise<ScenarioResult> {
  const idleRooms = await waitForIdle(origin, 30_000)
  if (idleRooms > 0) throw new Error("Server has " + idleRooms + " open room(s). Run only against an idle server.")
  const client = new Client(origin.origin)
  const joins: Joins = { attempted: 0, failed: 0, errors: new Map() }
  const runs = await Promise.all(Array.from({ length: rooms }, () => openRoom(client, seatCount, joins)))
  const live = runs.flatMap((run) => run.seats)
  const shifting = runs.filter((run) => run.inShift).flatMap((run) => run.seats)
  const notices = shifting.reduce((total, seat) => total + seat.notices, 0)

  const harnessLoop = monitorEventLoopDelay({ resolution: 1 })
  harnessLoop.enable()
  harnessLoop.reset()
  if (metricsAvailable) await getMetrics(origin, true)
  const sampler = startSampler(origin, pid, metricsAvailable)
  const windowStart = performance.now()
  for (const seat of shifting) seat.start()
  await delay(options.windowS * 1_000)
  for (const seat of shifting) seat.stop()
  const windowS = (performance.now() - windowStart) / 1_000
  const serverAfter = metricsAvailable ? await getMetrics(origin, false) : null
  const sample = await sampler.stop()
  harnessLoop.disable()

  await Promise.allSettled(live.map((seat) => seat.room.leave()))
  const leftoverRooms = await waitForIdle(origin, 30_000)

  const intervals = shifting.flatMap((seat) => seat.intervals)
  // Rates use measured shift time, so rounds that end early are not averaged with idle results time.
  const seatSeconds = shifting.reduce((total, seat) => total + seat.shiftMs, 0) / 1_000
  const meanShiftS = shifting.length ? seatSeconds / shifting.length : 0
  const seatMinutes = seatSeconds / 60
  const snapshotBytes = shifting.reduce((total, seat) => total + seat.snapshotBytes, 0)
  const inputBytes = shifting.reduce((total, seat) => total + seat.inputBytes, 0)
  const errors = Object.fromEntries(joins.errors)
  return {
    rooms,
    seats: seatCount,
    seatedPerRoom: runs.map((run) => run.seats[0]?.view?.players.length ?? 0),
    botsPerRoom: runs.map((run) => run.seats[0]?.view?.players.filter((player) => player.bot).length ?? 0),
    roomsInShift: runs.filter((run) => run.inShift).length,
    joins: { attempted: joins.attempted, failed: joins.failed, errors },
    windowS: round(windowS) ?? windowS,
    roundsEndedInWindow: runs.filter((run) => run.inShift && run.seats[0]?.view?.phase !== "shift").length,
    shiftSecondsPerSeat: round(meanShiftS),
    leftoverRooms,
    client: {
      rttMs: summary(shifting.flatMap((seat) => seat.rtts)),
      snapshotIntervalMs: summary(intervals),
      jitterMs: summary(intervals.map((interval) => Math.abs(interval - SNAPSHOT_MS))),
      stallsPerSeatMinute: seatMinutes > 0 ? round(intervals.filter((interval) => interval > STALL_MS).length / seatMinutes) : null,
      snapshotsPerSeatPerS: seatSeconds > 0 ? round(shifting.reduce((total, seat) => total + seat.snapshots, 0) / seatSeconds) : null,
      malformedSnapshots: shifting.reduce((total, seat) => total + seat.malformed, 0),
      probesLost: live.reduce((total, seat) => total + seat.probesLost, 0),
      noticesPerSeatMinute: seatMinutes > 0 ? round(notices / seatMinutes) : null,
      inputBytesPerS: meanShiftS > 0 ? round(inputBytes / meanShiftS) : null,
      snapshotBytesPerS: meanShiftS > 0 ? round(snapshotBytes / meanShiftS) : null,
      snapshotBytesPerSeatPerS: seatSeconds > 0 ? round(snapshotBytes / seatSeconds) : null,
    },
    server: {
      eventLoopMs: serverAfter && {
        p50: serverAfter.eventLoopDelayMs.p50,
        p95: serverAfter.eventLoopDelayMs.p95,
        p99: serverAfter.eventLoopDelayMs.p99,
        max: serverAfter.eventLoopDelayMs.max,
      },
      cpuPercent: pid === null ? null : { mean: round(mean(sample.cpu)), max: round(maximum(sample.cpu)) },
      rssMb: pid === null ? null : { max: round(maximum(sample.rssMb)) },
      heapUsedMb: metricsAvailable ? { max: round(maximum(sample.heapMb)) } : null,
    },
    harnessEventLoopMs: {
      p50: round(harnessLoop.percentile(50) / 1e6),
      p95: round(harnessLoop.percentile(95) / 1e6),
      max: round(harnessLoop.max / 1e6),
    },
  }
}

const cell = (value: number | null | undefined, digits = 1) => value === null || value === undefined ? "n/a" : value.toFixed(digits)

function printTables(results: ScenarioResult[]) {
  console.log("\n### Client side\n")
  console.log("| Rooms | Seats | Seated per room | Joins failed | Shift s per seat | RTT p50 / p95 (ms) | Snapshot p50 / p95 (ms) | Jitter p95 (ms) | Stalls per seat-min | Input B/s | Snapshot B/s | Snapshot B/s per seat |")
  console.log("| ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |")
  for (const r of results) {
    const c = r.client
    const seated = r.seatedPerRoom.map((count, index) => `${count} (${r.botsPerRoom[index]} bots)`).join(", ")
    console.log(`| ${r.rooms} | ${r.seats} | ${seated} | ${r.joins.failed}/${r.joins.attempted} | ${cell(r.shiftSecondsPerSeat)} | ${cell(c.rttMs.p50)} / ${cell(c.rttMs.p95)} | ${cell(c.snapshotIntervalMs.p50)} / ${cell(c.snapshotIntervalMs.p95)} | ${cell(c.jitterMs.p95)} | ${cell(c.stallsPerSeatMinute)} | ${cell(c.inputBytesPerS, 0)} | ${cell(c.snapshotBytesPerS, 0)} | ${cell(c.snapshotBytesPerSeatPerS, 0)} |`)
  }
  console.log("\n### Server and harness\n")
  console.log("| Rooms | Seats | Loop p50 / p95 / max (ms) | CPU mean / max (%) | RSS max (MB) | Heap max (MB) | Harness loop p95 (ms) | Rounds ended in window | Rooms open after leave |")
  console.log("| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |")
  for (const r of results) {
    const s = r.server
    const loop = s.eventLoopMs ? `${cell(s.eventLoopMs.p50, 2)} / ${cell(s.eventLoopMs.p95, 2)} / ${cell(s.eventLoopMs.max, 2)}` : "n/a"
    console.log(`| ${r.rooms} | ${r.seats} | ${loop} | ${cell(s.cpuPercent?.mean)} / ${cell(s.cpuPercent?.max)} | ${cell(s.rssMb?.max, 0)} | ${cell(s.heapUsedMb?.max, 0)} | ${cell(r.harnessEventLoopMs.p95, 2)} | ${r.roundsEndedInWindow} of ${r.roomsInShift} | ${r.leftoverRooms} |`)
  }
}

async function main() {
  const options = parseOptions(process.argv.slice(2))
  const health = await getHealth(options.origin).catch((error: unknown) =>
    fail(`Cannot reach ${options.origin.origin}/health: ${error instanceof Error ? error.message : String(error)}`))
  if (health.rooms !== 0) fail(`The server has ${health.rooms} open room(s). Run only against an idle server with no players.`)
  const metricsAvailable = (await getMetrics(options.origin, false)) !== null
  const port = options.origin.port || (options.origin.protocol === "https:" ? "443" : "80")
  const pid = options.pid ?? (LOOPBACK.has(options.origin.hostname) ? await findListeningPid(port) : null)
  if (pid === null) console.error("No server process found on this port. CPU and resident memory are not sampled.")
  if (!metricsAvailable) console.error("/metrics is not available. Start the server with METRICS=1 for event-loop and heap figures.")

  const results: ScenarioResult[] = []
  for (const seats of options.seats) {
    for (const rooms of options.rooms) {
      console.error(`Scenario: ${rooms} room(s), ${seats} seats, ${options.windowS} s measured`)
      results.push(await runScenario(options.origin, rooms, seats, options, pid, metricsAvailable))
    }
  }
  printTables(results)
  if (options.json) {
    const { stdout } = await execFileAsync("git", ["rev-parse", "--short", "HEAD"]).catch(() => ({ stdout: "unknown\n" }))
    const report = {
      generatedAt: new Date().toISOString(),
      commit: stdout.trim(),
      node: process.version,
      platform: `${process.platform} ${process.arch}`,
      server: { build: health.build, pid, metricsAvailable, origin: options.origin.origin },
      windowS: options.windowS,
      scenarios: results,
    }
    await writeFile(options.json, JSON.stringify(report, null, 2) + "\n")
    console.error("Wrote " + options.json)
  }
}

main().catch((error: unknown) => fail(error instanceof Error ? error.stack ?? error.message : String(error)))
