import type { DockWork, DockWorkAction } from "./harbor-work"
import {
  MAX_PLAYERS, type ArrivalId, type CargoProfileId, type OrdersId, type FlowId, type HarbourId, type ScaleId, type InvestigationId, type JobsId, type LayoutId, type Pier, type PlaceId, type Point, type SabotageId, type Seal, type StationId,
} from "./world"

export const VERSION = 21
export const ROOM_TYPE = "market"
export const ROOM_CODE = /^[A-Z2-9]{6}$/
export const NAMES = ["Sam", "Noor", "Linh", "Ari", "Mika", "Kai", "Remy", "Jules", "Robin", "June"] as const
export const MAX_NAME_LENGTH = 20

export function displayName(value: unknown) {
  if (typeof value !== "string" || value.length > MAX_NAME_LENGTH * 2) return null
  const name = value.normalize("NFC").trim().replace(/\s+/gu, " ")
  const length = Array.from(name).length
  if (length < 2 || length > MAX_NAME_LENGTH || !/^[\p{L}\p{N}][\p{L}\p{M}\p{N} .’'_\-]*$/u.test(name)) {
    return null
  }
  return name
}
export type SortRequest = { id: string; destination: Pier }
export type Phase = "lobby" | "intro" | "shift" | "audit" | "meeting" | "results"
export type Role = "crew" | "smuggler"
export const BOT_DIFFICULTIES = ["easy", "normal", "hard"] as const
export type BotDifficulty = (typeof BOT_DIFFICULTIES)[number]
export type Interaction = DockWorkAction | "collect" | "collectWest" | "collectEast" | "take" | "weigh" | "quick" | "stamp" | "load" | "drop" | "prep" | "jam" | "repair"
export type JobAction = "load" | "prep" | "check" | "quick" | "full" | "jam" | "repair"

export type PlayerView = {
  slot: number
  name: string
  ready: boolean
  online: boolean
  bot: boolean
}

export type CrateView = {
  id: number
  position: Point
  carrier: number | null
  loaded: boolean
  expectedSeal: Seal
  kg: number
  /** False while the crate is still on its way (waves arrival). Such a crate cannot be seen or taken. */
  arrived: boolean
  /** The pier this crate is ordered to (manifest orders), or null when any open pier will do. */
  destination: Pier | null
  /** The last check this crate passed at the scale (`checks` only). Public, as the check log is. */
  check: "none" | "quick" | "full"
}

/** One check at the scale (`checks` only), public to every seat. */
export type ScaleEntry = { crate: number; kind: "quick" | "full"; slot: number }

/** The shared scale (G0): who is inspecting, for how long, and how many seats wait with a crate. Idle in the default rules. */
export type ScaleState = { busyMs: number; by: number | null; queue: number }

export type Evidence = { crate: number; pier: Pier; reporter: string }

/**
 * One line of the round story, revealed only on the results screen. Times are relative to the
 * round start. `slot` is the acting seat. For "audit", `pier` is the closed pier or null. "tide" (the tide
 * closed `pier`) and "reopened" (the tide window ended) have no seat: the event belongs to the harbour.
 */
export type StoryKind = "swap" | "found" | "shared" | "loaded" | "prepared" | "audit" | "meeting" | "returned" | "recalled" | "jammed" | "repaired" | "tide" | "reopened"
export type StoryEvent = {
  atMs: number; kind: StoryKind; slot: number | null; crate: number | null; pier: Pier | null
  /** The station of a jam or repair (E2). */
  station?: StationId
}

export type RoomView = {
  code: string
  phase: Phase
  clockMs: number
  /** Time left in the shared role intro. Zero outside the intro phase. */
  introMs: number
  auditMs: number
  remainingClosureMs: number
  closedPier: Pier | null
  auditUsed: boolean
  auditReport: string | null
  players: PlayerView[]
  crates: CrateView[]
  host: number | null
  minimumPlayers: number
  fillWithBots: boolean
  botDifficulty: BotDifficulty
  layout: LayoutId
  /** Fixed for the shift. The crate target is `crates.length`. */
  cargoProfile: CargoProfileId
  /** Fixed for the shift: M0 pier audit, M1 meeting with the clock running, M2 meeting with gameplay paused. */
  investigation: InvestigationId
  /** Fixed for the shift: standard jobs, or the pier-preparation experiment (B2). */
  jobs: JobsId
  /** Public task shown at the sorting stall in the optional sorting experiment. */
  sorting?: { id: string; destination: Pier } | null
  /** Fixed for the shift: all cargo at the start, or timed waves (experiment G0). */
  arrival: ArrivalId
  /** Orders ready for collection inside the Warehouse (warehouse pickup mode only). */
  warehouseStock?: number
  /** Stock available to this seat after pickup holds, grouped by manifest destination. */
  warehouseOffers?: Record<Pier, number>
  dockWork?: DockWork
  /** Fixed for the shift: any pier, or each crate ordered to one pier (experiment G0). */
  orders: OrdersId
  /** Fixed for the shift: the ship leaves when the last crate is loaded, or the shift runs to departure with a quota (experiment G0 1g). */
  flow: FlowId
  /** True when the server records anonymous gameplay events (A3). The client shows the notice and the survey only then. */
  telemetry: boolean
  /** Port shift only: verified orders needed by departure, and how many quick-checked orders are aboard (public, from the check log). */
  quota: number | null
  quickAboard: number
  /** Fixed for the shift: no harbour event, or one seeded tide window that closes a pier (experiment P6). */
  harbour: HarbourId
  /**
   * The tide window, public to every seat. "warning": the pier will close in `ms`. "closed": it reopens in `ms`.
   * The closure itself also shows in `closedPier` and `remainingClosureMs`. Null before the warning and after reopening.
   */
  tide: { pier: Pier; stage: "warning" | "closed"; ms: number } | null
  /** Fixed for the shift: the default Weighhouse, or a shared scale that serves one crate at a time (experiment G0). */
  scale: ScaleId
  scaleState: ScaleState
  /** The most recent checks (`checks` only), oldest first. */
  scaleLog: ScaleEntry[]
  /** The next cargo wave still to arrive (waves arrival only). Null when none is pending. */
  nextWave: { inMs: number; count: number } | null
  /** Time left on each prepared pier (prep jobs only). Zero when not prepared. */
  preparedMs: Record<Pier, number>
  /** Fixed for the shift: current seal swaps, or swaps plus the station jam (E2). */
  sabotage: SabotageId
  /** Time left on each jammed station (E2, public). Zero when working. Never says who jammed it. */
  jammedMs: Record<StationId, number>
  /** The Harbor Meeting in progress. Shows how many seats voted, never who voted for what. */
  meeting: MeetingView | null
  delivered: number
  evidence: Evidence[]
  me: {
    slot: number
    role: Role | null
    carry: number | null
    carrySeal: Seal | null
    verified: boolean
    /** Sabotage points left (Smuggler only). Swaps cost `SABOTAGE_PLANS[sabotage].swapCost`, a jam `jamCost`. */
    sabotageLeft: number
    /** Time until the Smuggler may jam again. Zero for Crew and when ready. */
    jamCooldownMs: number
    found: Evidence | null
    voted: boolean
    /** Your own ballot, for your screen only. */
    vote: Pier | null
    /** A timed job in progress at a station: loading, preparing, jamming or repairing. `pier` is null at the Weighhouse. */
    job: { action: JobAction; pier: Pier | null; station: StationId; ms: number } | null
    deliveries: number
    /**
     * Time left before the crate you carry goes back to the Warehouse, for you only (like the crate itself). Null when you carry
     * nothing. While `carryPause` is set the time stands still: at the shared scale needing a check, while the tide holds a pier,
     * or during an audit or meeting.
     */
    carryMs: number | null
    carryPause: "scale" | "tide" | "meeting" | null
    sharedFindings: number
  }
  result: { winner: Role; smuggler: string; reason: string; story: StoryEvent[] } | null
}

export type MeetingStage = "discussion" | "voting" | "result"
/** A quick claim (C0b). A player's statement: the server checks its shape, never its truth. */
export type Claim =
  | { kind: "saw"; subjectSlot: number; placeId: PlaceId }
  | { kind: "was_at"; placeId: PlaceId }
  | { kind: "cargo_mismatch"; crateId: number }
  | { kind: "need_witness"; placeId: PlaceId }
  | { kind: "suspect"; subjectSlot: number }
export const CLAIM_KINDS = ["saw", "was_at", "cargo_mismatch", "need_witness", "suspect"] as const
export type ClaimRequest = { meetingId: string; clientMsgId: string; claim: Claim }
export type ClaimAck = { clientMsgId: string; ok: boolean; reason?: "rate_limited" | "invalid" | "closed" | "limit" }
/** The server assigns the author, sequence and times. */
export type MeetingEvent = { seq: number; authorSlot: number; atMeetingMs: number; claim: Claim }

export type MeetingView = {
  id: string
  stage: MeetingStage
  stageMs: number
  eligible: number
  submitted: number
  /** The most recent claims of this meeting, oldest first. */
  claims: MeetingEvent[]
}

export type Movement = { slot: number; position: Point }
export type Snapshot = { tick: number; ack: number; players: Movement[] }

const MOVE_BYTES = 4
const SNAPSHOT_HEADER = 6
const PLAYER_BYTES = 6
const COORDINATE_ORIGIN = 32
const POSITION_SCALE = 100
const INPUT_OPCODE = 1
const SNAPSHOT_OPCODE = 2

export function encodeInput(sequence: number, mask: number) {
  const bytes = new Uint8Array(MOVE_BYTES)
  const view = new DataView(bytes.buffer)
  view.setUint8(0, INPUT_OPCODE)
  view.setUint16(1, sequence, true)
  view.setUint8(3, mask)
  return bytes
}

function viewOf(bytes: Uint8Array) {
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
}

export function decodeInput(bytes: Uint8Array) {
  if (bytes.length !== MOVE_BYTES || bytes[0] !== INPUT_OPCODE || bytes[3] > 15) return null
  return { sequence: viewOf(bytes).getUint16(1, true), mask: bytes[3] }
}

export function newer(sequence: number, previous: number) {
  const difference = (sequence - previous) & 0xffff
  return difference > 0 && difference < 0x8000
}

function quantize(value: number) {
  return Math.round((value + COORDINATE_ORIGIN) * POSITION_SCALE)
}

function dequantize(value: number) {
  return value / POSITION_SCALE - COORDINATE_ORIGIN
}

export function quantizedPosition({ x, z }: Point): Point {
  return { x: dequantize(quantize(x)), z: dequantize(quantize(z)) }
}

export function encodeSnapshot(tick: number, ack: number, players: Movement[]) {
  const bytes = new Uint8Array(SNAPSHOT_HEADER + players.length * PLAYER_BYTES)
  const view = viewOf(bytes)
  view.setUint8(0, SNAPSHOT_OPCODE)
  view.setUint16(1, tick, true)
  view.setUint16(3, ack, true)
  view.setUint8(5, players.length)
  for (const [index, player] of players.entries()) {
    const offset = SNAPSHOT_HEADER + index * PLAYER_BYTES
    view.setUint8(offset, player.slot)
    view.setUint16(offset + 1, quantize(player.position.x), true)
    view.setUint16(offset + 3, quantize(player.position.z), true)
  }
  return bytes
}

export function decodeSnapshot(bytes: Uint8Array): Snapshot | null {
  if (bytes.length < SNAPSHOT_HEADER || bytes[0] !== SNAPSHOT_OPCODE) return null
  const size = bytes[5]
  if (size > MAX_PLAYERS || bytes.length !== SNAPSHOT_HEADER + size * PLAYER_BYTES) return null
  const view = viewOf(bytes)
  const players: Movement[] = []
  for (let index = 0; index < size; index++) {
    const offset = SNAPSHOT_HEADER + index * PLAYER_BYTES
    players.push({
      slot: view.getUint8(offset),
      position: {
        x: dequantize(view.getUint16(offset + 1, true)),
        z: dequantize(view.getUint16(offset + 3, true)),
      },
    })
  }
  return { tick: view.getUint16(1, true), ack: view.getUint16(3, true), players }
}
