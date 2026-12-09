import { appendFile, mkdir } from "node:fs/promises"
import { join } from "node:path"
import { clearInterval, setInterval } from "node:timers"
import { CLAIM_KINDS, type BotDifficulty, type Role } from "../shared/protocol"
import {
  ARRIVALS, FLOWS, HARBOURS, INVESTIGATIONS, JOBS, MAX_CRATES, MAX_PLAYERS, ORDERS, SABOTAGES, SCALES, STATIONS, type ArrivalId, type FlowId, type CargoProfileId, type OrdersId, type ScaleId, type InvestigationId, type JobsId, type LayoutId, type Pier,
  type HarbourId, type SabotageId, type StationId,
} from "../shared/world"

// Server-observable events from docs/playtesting.md. The client-side events listed there
// (session_start, interaction_shown/attempted/confirmed, move/idle aggregates, frame, rtt and
// correction buckets) are not emitted by this server.
export const TELEMETRY_EVENTS = [
  "room_create",
  "room_join",
  "round_start",
  "crate_pickup",
  "crate_inspect",
  "crate_load",
  "crate_return",
  "pier_prepared",
  "harbour_event",
  "sabotage",
  "station_jam",
  "station_repair",
  "evidence_found",
  "evidence_shared",
  "audit_called",
  "audit_vote",
  "audit_resolved",
  "claim_sent",
  "interaction_rejected",
  "round_end",
  "rematch",
  "reconnect_start",
  "reconnect_success",
  "reconnect_expired",
] as const
export type TelemetryEvent = (typeof TELEMETRY_EVENTS)[number]

const INTERACTION_LABELS = ["take", "drop", "weigh", "quick", "stamp", "load", "prep", "jam", "repair"] as const
const ACTION_LABELS = [...INTERACTION_LABELS, "audit", "start", "other"] as const
export type ActionLabel = (typeof ACTION_LABELS)[number]

export const REJECTION_REASONS = [
  "not_near_crate",
  "pickup_hold",
  "no_crate",
  "wrong_station",
  "wrong_role",
  "no_charges",
  "seal_locked",
  "pier_closed",
  "needs_verification",
  "no_time_for_audit",
  "not_all_ready",
  "busy",
  "already_prepared",
  "station_jammed",
  "jam_cooldown",
  "already_jammed",
  "not_jammed",
  "hands_full",
  "wrong_pier",
  "scale_busy",
  "already_checked",
] as const
export type RejectionReason = (typeof REJECTION_REASONS)[number]

/** Maps a client-supplied interaction name onto the closed label set, so free text never reaches telemetry. */
export function actionLabel(value: unknown): ActionLabel {
  return (INTERACTION_LABELS as readonly unknown[]).includes(value) ? (value as ActionLabel) : "other"
}

/** Operator-supplied build identifiers must match this pattern. Anything else is recorded as "unknown". */
export const BUILD_ID_PATTERN = /^[A-Za-z0-9._-]{1,64}$/

type NoFields = Record<never, never>

export type TelemetryFields = {
  room_create: NoFields
  room_join: { players: number }
  round_start: {
    players: number; minimumPlayers: number; at: string; introMs: number; layout?: LayoutId
    cargoProfile?: CargoProfileId; crates?: number; investigation?: InvestigationId; jobs?: JobsId; arrival?: ArrivalId; orders?: OrdersId; scale?: ScaleId; sabotage?: SabotageId; harbour?: HarbourId; flow?: FlowId; botSeats?: number; botDifficulty?: BotDifficulty
  }
  crate_pickup: { crate: number }
  crate_inspect: { crate: number; outcome: "verified" | "mismatch" | "quick" }
  crate_load: { crate: number; pier: Pier }
  crate_return: { crate: number; cause: "timeout" | "departed" }
  pier_prepared: { pier: Pier }
  harbour_event: { kind: "warning" | "closed" | "reopened"; pier: Pier }
  sabotage: { pier: Pier }
  station_jam: { station: StationId }
  station_repair: { station: StationId; ms: number }
  evidence_found: { crate: number }
  evidence_shared: { crate: number }
  audit_called: { variant: InvestigationId }
  audit_vote: NoFields
  audit_resolved: { outcome: "closed" | "tie" | "none"; logHit: boolean; variant: InvestigationId }
  claim_sent: { kind: (typeof CLAIM_KINDS)[number] }
  interaction_rejected: { action: ActionLabel; reason: RejectionReason }
  round_end: { winner: Role; delivered: number; durationMs: number }
  rematch: NoFields
  reconnect_start: NoFields
  reconnect_success: NoFields
  reconnect_expired: NoFields
}

/** Random identifiers and relative time. The room tag is never the join code. */
export type EventScope = { room: string | null; round: string | null; t: number | null }

export type TelemetryStats = {
  enabled: boolean
  buffered: number
  written: number
  dropped: number
  failed: number
}

export type Telemetry = {
  readonly enabled: boolean
  event<E extends TelemetryEvent>(name: E, fields?: TelemetryFields[E], scope?: EventScope): void
  flush(): Promise<void>
  close(): Promise<void>
  stats(): TelemetryStats
}

export const TELEMETRY_BUFFER_LIMIT = 1_000
const FLUSH_INTERVAL_MS = 2_000
const DAY_MS = 86_400_000
const ROOM_TAG = /^[0-9a-f]{12}$/
const ROUND_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
const ISO_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/
const PIER_NAMES = ["west", "east"] as const

type Value = number | boolean | string
type Rule = (value: unknown) => boolean

const integer = (min: number, max: number): Rule => (value) =>
  typeof value === "number" && Number.isInteger(value) && value >= min && value <= max
const oneOf = (allowed: readonly string[]): Rule => (value) =>
  typeof value === "string" && allowed.includes(value)
const flag: Rule = (value) => typeof value === "boolean"
// The only free-form string allowed: the absolute time that docs/playtesting.md asks for on round_start.
const isoTime: Rule = (value) =>
  typeof value === "string" && ISO_TIME.test(value) && !Number.isNaN(Date.parse(value))
const crateId = integer(0, MAX_CRATES - 1)
const playerCount = integer(0, MAX_PLAYERS)

// Allow-list per event. Keys not listed here, or values failing their rule, are dropped.
const SCHEMA: { readonly [E in TelemetryEvent]: Readonly<Record<string, Rule>> } = {
  room_create: {},
  room_join: { players: playerCount },
  round_start: {
    players: playerCount, minimumPlayers: integer(2, MAX_PLAYERS), at: isoTime, introMs: integer(0, 60_000), botSeats: playerCount,
    cargoProfile: oneOf(["baseline", "scaled"]), crates: integer(1, MAX_CRATES), investigation: oneOf(INVESTIGATIONS),
    jobs: oneOf(JOBS), arrival: oneOf(ARRIVALS), orders: oneOf(ORDERS), scale: oneOf(SCALES), sabotage: oneOf(SABOTAGES), harbour: oneOf(HARBOURS), flow: oneOf(FLOWS),
    layout: oneOf(["compact", "canals"]), botDifficulty: oneOf(["easy", "normal", "hard"]),
  },
  crate_pickup: { crate: crateId },
  crate_inspect: { crate: crateId, outcome: oneOf(["verified", "mismatch", "quick"]) },
  crate_load: { crate: crateId, pier: oneOf(PIER_NAMES) },
  crate_return: { crate: crateId, cause: oneOf(["timeout", "departed"]) },
  pier_prepared: { pier: oneOf(PIER_NAMES) },
  harbour_event: { kind: oneOf(["warning", "closed", "reopened"]), pier: oneOf(PIER_NAMES) },
  sabotage: { pier: oneOf(PIER_NAMES) },
  station_jam: { station: oneOf(STATIONS) },
  // `ms` is how long the station stayed jammed.
  station_repair: { station: oneOf(STATIONS), ms: integer(0, 3_600_000) },
  evidence_found: { crate: crateId },
  evidence_shared: { crate: crateId },
  audit_called: { variant: oneOf(INVESTIGATIONS) },
  audit_vote: {},
  audit_resolved: { outcome: oneOf(["closed", "tie", "none"]), logHit: flag, variant: oneOf(INVESTIGATIONS) },
  // Counts claim kinds only. Claim contents (who, where) are never recorded.
  claim_sent: { kind: oneOf(CLAIM_KINDS) },
  interaction_rejected: { action: oneOf(ACTION_LABELS), reason: oneOf(REJECTION_REASONS) },
  round_end: {
    winner: oneOf(["crew", "smuggler"]),
    delivered: integer(0, MAX_CRATES),
    durationMs: integer(0, DAY_MS),
  },
  rematch: {},
  reconnect_start: {},
  reconnect_success: {},
  reconnect_expired: {},
}

function cleanFields(name: TelemetryEvent, fields: unknown): Record<string, Value> {
  const clean: Record<string, Value> = {}
  if (typeof fields !== "object" || fields === null) return clean
  const rules: Readonly<Record<string, Rule>> = SCHEMA[name]
  for (const key of Object.keys(fields)) {
    if (!Object.hasOwn(rules, key)) continue
    const value = (fields as Record<string, unknown>)[key]
    if (rules[key](value)) clean[key] = value as Value
  }
  return clean
}

function envelopeOf(scope: EventScope | undefined) {
  const room = scope?.room
  const round = scope?.round
  const t = scope?.t
  return {
    room: typeof room === "string" && ROOM_TAG.test(room) ? room : null,
    round: typeof round === "string" && ROUND_ID.test(round) ? round : null,
    t: typeof t === "number" && Number.isInteger(t) && t >= 0 ? t : null,
  }
}

function disabledTelemetry(): Telemetry {
  return {
    enabled: false,
    event() {},
    async flush() {},
    async close() {},
    stats: () => ({ enabled: false, buffered: 0, written: 0, dropped: 0, failed: 0 }),
  }
}

type Pending = { file: string; line: string }

/**
 * Process-wide sink. Disabled unless `dir` is set. When enabled, events are buffered in memory and
 * appended as JSON Lines to `${dir}/events-YYYY-MM-DD.jsonl` (UTC date) every 2 seconds and on close.
 * Write failures are counted in `stats()`; they never throw into the caller.
 */
export function createTelemetry(options: { dir?: string; build: string }): Telemetry {
  const directory = options.dir?.trim() ?? ""
  if (directory === "") return disabledTelemetry()

  const build = BUILD_ID_PATTERN.test(options.build) ? options.build : "unknown"
  const counters = { written: 0, dropped: 0, failed: 0 }
  let buffer: Pending[] = []
  let timer: NodeJS.Timeout | undefined
  let closed = false
  let queue: Promise<void> = Promise.resolve()

  async function write(batch: Pending[]) {
    try {
      await mkdir(directory, { recursive: true, mode: 0o700 })
    } catch {
      counters.failed += batch.length
      return
    }
    const byFile = new Map<string, string[]>()
    for (const { file, line } of batch) byFile.set(file, [...(byFile.get(file) ?? []), line])
    for (const [file, lines] of byFile) {
      try {
        await appendFile(file, lines.map((line) => line + "\n").join(""), { mode: 0o600 })
        counters.written += lines.length
      } catch {
        counters.failed += lines.length
      }
    }
  }

  // Writes are chained so that lines reach each file in the order they were buffered.
  function flush(): Promise<void> {
    const batch = buffer
    buffer = []
    if (batch.length > 0) queue = queue.then(() => write(batch))
    return queue
  }

  return {
    enabled: true,
    event<E extends TelemetryEvent>(name: E, fields?: TelemetryFields[E], scope?: EventScope) {
      if (closed) return
      try {
        const context = envelopeOf(scope)
        const line = JSON.stringify({ e: name, build, ...context, ...cleanFields(name, fields) })
        const day = new Date().toISOString().slice(0, 10)
        if (buffer.length >= TELEMETRY_BUFFER_LIMIT) {
          buffer.shift()
          counters.dropped++
        }
        buffer.push({ file: join(directory, `events-${day}.jsonl`), line })
        if (!timer) {
          timer = setInterval(() => void flush(), FLUSH_INTERVAL_MS)
          timer.unref()
        }
      } catch {
        counters.failed++
      }
    },
    flush,
    async close() {
      if (!closed) {
        closed = true
        if (timer) clearInterval(timer)
        timer = undefined
      }
      await flush()
    },
    stats: () => ({ enabled: true, buffered: buffer.length, ...counters }),
  }
}
