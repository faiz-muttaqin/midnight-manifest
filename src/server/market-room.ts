import { matchesPreset, presetIds, presets } from "../shared/presets"
import { dockWorkPoints, type DockWorkAction } from "../shared/harbor-work"
import { HarborWork } from "./harbor-work"
import { randomBytes, randomInt, randomUUID } from "node:crypto"
import { Room, ServerError, type Client } from "@colyseus/core"
import {
  BOT_DIFFICULTIES, MAX_NAME_LENGTH, NAMES, VERSION, decodeInput, displayName, encodeSnapshot, newer, quantizedPosition,
  CLAIM_KINDS, type BotDifficulty, type Claim, type ClaimAck, type Evidence, type JobAction, type MeetingEvent, type MeetingStage, type Movement, type Phase, type Role, type RoomView, type ScaleEntry, type StoryEvent,
} from "../shared/protocol"
import {
  AUDIT_MS, CARGO_PROFILES, INTERACT_RANGE, CLOSURE_MS, CRATES, DEFAULT_LAYOUT, INTRO_MS, INVESTIGATIONS, MAX_PLAYERS,
  CLAIM_BURST, CLAIM_HISTORY, CLAIM_REFILL_MS, CLAIMS_PER_SEAT,
  JOBS, MEETING_DISCUSSION_MS, MEETING_MS, MEETING_RESULT_MS, MEETING_VOTE_MS, PIERS_LIST, PREPARED_MS, PREP_MS, ROUND_MS,
  SLOW_LOAD_MS, ARRIVALS, HARBOURS, ORDERS, SCALES, CARRY_MS, CARRY_WARN_MS, PORT_RECYCLE_MS, PORT_SCALE_CAPACITY, PORT_SMUGGLED_PENALTY, portGapMs, portPace, portQuota, portSlots, portStartOpen, SCALE_CHECK_MS, FULL_CHECK_MS, QUICK_CHECK_MS, WAVE_AT_MS, TIDE_CLOSE_MS, TIDE_EARLIEST_MS, TIDE_LATEST_MS, TIDE_WARN_MS,
  placesFor, waveOf, type ArrivalId, type FlowId, type HarbourId, type JobsId, type OrdersId, type ScaleId,
  JAM_ACT_MS, JAM_COOLDOWN_MS, JAM_MS, REPAIR_MS, SABOTAGES, SABOTAGE_PLANS, STATIONS, STATION_LABELS,
  pierStation, stationAt, stationPier, stationPoint, type SabotageId, type StationId,
  cargoCount, cargoFor, type CargoProfileId, type InvestigationId, type PlaceId,
  TICK_MS, getLayout, pierLabel, step, within, type MarketLayout, type Pier, type Point, type Seal,
} from "../shared/world"
import { BotController } from "./bot-controller"
import {
  BUILD_ID_PATTERN, actionLabel, createTelemetry, type ActionLabel, type RejectionReason,
  type Telemetry, type TelemetryEvent, type TelemetryFields,
} from "./telemetry"

type Player = {
  slot: number
  name: string
  bot: BotController | null
  online: boolean
  departed: boolean
  ready: boolean
  role: Role | null
  position: Point
  carry: number | null
  charges: number
  found: Evidence | null
  vote: Pier | null
  sequence: number
  seenInput: boolean
  mask: number
  movedAt: number
  actedAt: number
  sortAt: number
  carryUntil: number
  /** G0 1g.2: the carry warning has been sent for this crate, and the pause state last published to this seat. */
  carryWarned: boolean
  carryPaused: boolean
  pickupHold: { crate: number; until: number } | null
  deliveries: number
  sharedFindings: number
  /** A3: a random per-round pseudonym for telemetry (never a name, a session or an address), this round's counts, and the survey answered flag. */
  seat: string
  stats: SeatStats
  surveyed: boolean
  /** A timed job at a station (B2 pier jobs, E2 jam and repair). It completes in tick() and stops if the player leaves. */
  job: { action: JobAction; station: StationId; until: number; crate: number | null } | null
}

/** What one human seat did this round, for the playtest telemetry (A3). Counted where each event is recorded. */
type SeatStats = {
  pickups: number; quickChecks: number; fullChecks: number; loads: number; swaps: number; found: number; shared: number
  claims: number; votes: number; preps: number; jams: number; repairs: number; expiries: number
  onlineMs: number; idleMs: number; pausedMs: number; firstActionMs: number | null
}
const emptyStats = (): SeatStats => ({
  pickups: 0, quickChecks: 0, fullChecks: 0, loads: 0, swaps: 0, found: 0, shared: 0, claims: 0, votes: 0, preps: 0, jams: 0, repairs: 0,
  expiries: 0, onlineMs: 0, idleMs: 0, pausedMs: 0, firstActionMs: null,
})

type Reply = (text: string) => void

type Cargo = {
  id: number
  position: Point
  expectedSeal: Seal
  seal: Seal
  kg: number
  loaded: boolean
  carrier: number | null
  alteredAt: Pier | null
  checked: boolean
  /** Waves arrival (G0): the wave this crate comes in, and whether it has reached the Warehouse. */
  wave: number
  arrived: boolean
  arriveAt: number
  /** Manifest orders (G0): the pier this crate must go to, or null when any open pier will do. */
  destination: Pier | null
  /** `checks` (B2): the last check this crate passed, and whether it went aboard with a swapped seal. */
  check: "none" | "quick" | "full"
  smuggled: boolean
  /** Port shift: when this order went aboard, so its slot can take the next order. */
  loadedAt: number
}

const codeCharacters = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"
const botNames = ["Lantern", "Tide", "Reed", "Kite", "Otter", "Fern", "Pebble", "Rain"]
const ignoreNotice: Reply = () => {}
const reservedCodes = new Set<string>()
/** How long a player who set a crate down, or let its carry time run out, must wait to take that crate again. */
export const PICKUP_HOLD_MS = 12_000
export { CARRY_MS }
const configuredMinimum = Number(process.env.MIN_PLAYERS ?? 4)
const minimumPlayers = Number.isInteger(configuredMinimum) &&
  configuredMinimum >= 2 && configuredMinimum <= MAX_PLAYERS ? configuredMinimum : 4
const configuredLimit = Number(process.env.MAX_ROOMS ?? 24)
export const roomLimit = Number.isInteger(configuredLimit) && configuredLimit > 0 ? configuredLimit : 24
const configuredBuild = (process.env.BUILD_ID ?? "").trim()
export const BUILD_ID = BUILD_ID_PATTERN.test(configuredBuild) ? configuredBuild : "dev"

// Process-wide sink. Disabled unless TELEMETRY_DIR is set. Tests replace it with setTelemetry().
let telemetry: Telemetry = createTelemetry({ dir: process.env.TELEMETRY_DIR, build: BUILD_ID })

export function setTelemetry(sink: Telemetry) {
  const previous = telemetry
  telemetry = sink
  return previous
}

export function currentTelemetry() {
  return telemetry
}

export function activeRoomCount() {
  return reservedCodes.size
}

function makeCode() {
  let code: string
  do {
    code = Array.from({ length: 6 }, () => codeCharacters[randomInt(codeCharacters.length)]).join("")
  } while (reservedCodes.has(code))
  reservedCodes.add(code)
  return code
}

/**
 * `destinations` holds one pier per crate under manifest orders, and is empty otherwise. Under waves,
 * only the first wave is at the Warehouse before the shift starts; beginShift() times the others.
 */
function prepareCargo(layout: MarketLayout, count = 3, arrival: ArrivalId = "start", destinations: readonly Pier[] = []): Cargo[] {
  return cargoFor(layout, count).map(({ position, seal, kg }, id) => {
    const wave = arrival === "waves" ? waveOf(id, count) : 0
    return {
      id, position, expectedSeal: seal, seal, kg, loaded: false, carrier: null,
      alteredAt: null, checked: false, wave, arrived: wave === 0, arriveAt: 0, destination: destinations[id] ?? null, check: "none", smuggled: false, loadedAt: 0,
    }
  })
}

const capital = (text: string) => text[0].toUpperCase() + text.slice(1)

function createPlayer(slot: number, name: string, position: Point, bot: BotController | null = null): Player {
  return {
    slot, name, bot, online: true, departed: false, ready: bot !== null, role: null,
    position, carry: null, charges: 0, found: null, vote: null,
    sequence: 0, seenInput: false, mask: 0, movedAt: 0, actedAt: -Infinity, sortAt: -Infinity,
    carryUntil: 0, carryWarned: false, carryPaused: false, pickupHold: null, deliveries: 0, sharedFindings: 0, seat: "", stats: emptyStats(), surveyed: false, job: null,
  }
}

export class MarketRoom extends Room {
  maxClients = MAX_PLAYERS
  maxMessagesPerSecond = 45
  patchRate = null

  private phase: Phase = "lobby"
  private players = new Map<string, Player>()
  private host: number | null = null
  private fillOverride: boolean | null = null
  private botDifficulty: BotDifficulty = "normal"
  private layout = DEFAULT_LAYOUT
  private cargoProfile: CargoProfileId = "baseline"
  /**
   * A new room starts as a Port shift with its full preset (DEC-018, a provisional playtest default). Standard stays selectable as
   * the baseline: configureFlow("classic") puts every option back to its default. Keep these values in step with configureFlow.
   */
  private investigation: InvestigationId = "M2"
  private jobs: JobsId = "standard"
  private harborWork = false
  private dockWork = new HarborWork()
  private sorting: { id: string; destination: Pier } | null = null
  private sabotage: SabotageId = "seals"
  /** Jammed stations (E2). `from` is kept for the station log; `until` is when the jam wears off. */
  private jams: Record<StationId, { from: number; until: number } | null> = { weighhouse: null, west_pier: null, east_pier: null }
  /**
   * Carry time stands still while a seat waits at, or works at, the shared scale (G0 1g.1). A queue is a rule of the room,
   * so it must not cost anyone their crate. Fields, not constants, so the research harness can compare with and without.
   */
  protected protectQueuedCarry = true
  /**
   * How many checks the Weighhouse runs at once (G0 1g.1). 1 is the shared scale as built. With more, `scaleState.by` names a
   * seat only when every scale is in use (the one that frees first), so "free" means a scale is available. A field so the
   * research harness can compare capacities; the lobby does not offer it.
   */
  protected scaleCapacity = 0
  /** The capacity in force: the field when set, else the Port shift's two scales, else one. */
  private capacity() {
    return this.scaleCapacity || (this.flow === "port" ? PORT_SCALE_CAPACITY : 1)
  }
  /** Jam length and cooldown. Fields, not constants, so the research harness can compare values. */
  protected jamMs = JAM_MS
  protected jamCooldownMs = JAM_COOLDOWN_MS
  /** The Smuggler may not jam again before this time. */
  private jamReadyAt = 0
  /** Station log (E2): each jam as a window on the departure clock. It names the station and times, never the actor. */
  private stationLog: { station: StationId; from: number; to: number | null }[] = []
  private arrival: ArrivalId = "start"
  private orders: OrdersId = "manifest"
  private flow: FlowId = "port"
  /**
   * Port shift state. `aboard` is the server's record of every order aboard (truth: which were smuggled).
   * `quickAboard` is public, taken from the check log. `returns` are recalled crates waiting for a slot.
   */
  private port: {
    served: number; smuggledAboard: number; quickAboard: number; nextArrivalAt: number; recalled: number
    aboard: { crate: number; smuggled: boolean; swappedAt: Pier | null; seal: Seal }[]
    returns: { pier: Pier; seal: Seal }[]
  } | null = null
  private scale: ScaleId = "checks"
  private harbour: HarbourId = "none"
  /**
   * The seeded tide window (P6). Times are on this room's clock. It stays hidden until `warnAt`, and is then
   * public. `pending` and `warned` come before the closure, `closed` while the pier is shut, `done` after.
   */
  private tide: {
    pier: Pier; stage: "pending" | "warned" | "closed" | "done"; warnAt: number; startAt: number; until: number; lastAt: number
  } | null = null
  /** Every check at the scale this shift (`checks`), oldest first. The view shows the latest few. */
  private scaleChecks: ScaleEntry[] = []
  /** When each pier's preparation runs out (B2). Zero when not prepared. */
  private prepared: Record<Pier, number> = { west: 0, east: 0 }
  /** The Harbor Meeting in progress (C0). `eligible` is the seat roster fixed when it was called. */
  private meeting: {
    id: string; stage: MeetingStage; began: number; stageEnd: number; eligible: Set<number>; pier: Pier | null
    claims: MeetingEvent[]; seq: number
    /** Per seat: rate-limit bucket, accepted count, and answers to every message ID already processed. */
    seats: Map<number, { tokens: number; at: number; accepted: number; answers: Map<string, ClaimAck> }>
  } | null = null
  private cargo = prepareCargo(this.layout)
  private evidence: Evidence[] = []
  private story: StoryEvent[] = []
  private roundEnd = 0
  private introEnd = 0
  private auditEnd = 0
  private auditBegan = 0
  private auditUsed = false
  private auditReport: string | null = null
  private closure: { pier: Pier; until: number } | null = null
  private result: RoomView["result"] = null
  private tickNumber = 0
  private sealLog: Record<Pier, Set<number>> = { west: new Set(), east: new Set() }
  private roomTag = randomBytes(6).toString("hex")
  private roundId: string | null = null
  private roundStartedAt = 0
  private shuttingDown = false

  protected now() {
    return performance.now()
  }

  protected chooseSmuggler(playerCount: number) {
    return randomInt(playerCount)
  }

  /** One ordered pier per crate: as even a split as the count allows, shuffled so routes vary between shifts. */
  protected chooseDestinations(count: number): Pier[] {
    const piers = Array.from({ length: count }, (_, index) => PIERS_LIST[index % PIERS_LIST.length])
    for (let index = piers.length - 1; index > 0; index--) {
      const other = randomInt(index + 1)
      ;[piers[index], piers[other]] = [piers[other], piers[index]]
    }
    return piers
  }

  /**
   * The pier of one replacement order in a Port shift (G0 1g.3): West or East with equal chance. It has its own hook because a
   * batch of one through chooseDestinations is never shuffled and always came out West, so every order after a slot's first was
   * ordered to West Pier. The harness overrides this to seed the draw, so paired runs share their orders.
   */
  protected chooseReplacement(): Pier {
    return PIERS_LIST[randomInt(PIERS_LIST.length)]
  }

  /**
   * The pier and start of this shift's tide window, in ms after the shift begins. Overridden by the harness
   * so paired runs share a seed. The Smuggler never sees or influences this: it is chosen on the server.
   */
  protected chooseTide(): { pier: Pier; startMs: number } {
    return {
      pier: PIERS_LIST[randomInt(PIERS_LIST.length)],
      startMs: TIDE_EARLIEST_MS + randomInt(Math.floor((TIDE_LATEST_MS - TIDE_EARLIEST_MS) / 1_000) + 1) * 1_000,
    }
  }

  onCreate(options: { version?: number }) {
    if (options.version !== VERSION) throw new ServerError(4216, "Reload to get the current game version.")
    if (reservedCodes.size >= roomLimit) throw new ServerError(4216, "All rooms are occupied. Try again shortly.")
    this.roomId = makeCode()
    this.setPrivate()
    this.onMessage("sync", (client) => this.sendView(client))
    this.onMessage("ready", (client) => this.toggleReady(client))
    this.onMessage("start", (client) => this.startRound(client))
    this.onMessage("again", (client) => this.rematch(client))
    this.onMessage("bots", (client, enabled: unknown) => this.configureBots(client, enabled))
    this.onMessage("botDifficulty", (client, value: unknown) => this.configureBotDifficulty(client, value))
    this.onMessage("layout", (client, id: unknown) => this.configureLayout(client, id))
    this.onMessage("cargo", (client, id: unknown) => this.configureCargo(client, id))
    this.onMessage("investigation", (client, id: unknown) => this.configureInvestigation(client, id))
    this.onMessage("harborWork", (client, enabled: unknown) => this.configureHarborWork(client, enabled))
    this.onMessage("jobs", (client, id: unknown) => this.configureJobs(client, id))
    this.onMessage("sabotage", (client, id: unknown) => this.configureSabotage(client, id))
    this.onMessage("arrival", (client, id: unknown) => this.configureArrival(client, id))
    this.onMessage("orders", (client, id: unknown) => this.configureOrders(client, id))
    this.onMessage("harbour", (client, id: unknown) => this.configureHarbour(client, id))
    this.onMessage("scale", (client, id: unknown) => this.configureScale(client, id))
    this.onMessage("flow", (client, id: unknown) => this.configureFlow(client, id))
    this.onMessage("sort", (client, payload: unknown) => {
      const player = this.players.get(client.sessionId)
      if (player) this.sortCargo(player, payload, (text) => this.notice(client, text))
    })
    this.onMessage("interact", (client, action: unknown) => {
      const player = this.players.get(client.sessionId)
      if (player) this.interact(player, action, (text) => this.notice(client, text))
    })
    this.onMessage("share", (client) => {
      const player = this.players.get(client.sessionId)
      if (player) this.shareEvidence(player)
    })
    this.onMessage("audit", (client) => {
      const player = this.players.get(client.sessionId)
      if (player) this.startAudit((text) => this.notice(client, text))
    })
    this.onMessage("vote", (client, pier: unknown) => {
      const player = this.players.get(client.sessionId)
      if (player && this.vote(player, pier) && (this.phase === "audit" || this.phase === "meeting")) this.sendView(client)
    })
    this.onMessage("claim", (client, payload: unknown) => {
      const player = this.players.get(client.sessionId)
      const ack = player && this.claim(player, payload)
      if (ack) client.send("claimAck", ack)
    })
    this.onMessage("survey", (client, payload: unknown) => this.survey(client, payload))
    this.onMessageBytes("input", (client, bytes: Uint8Array) => this.input(client, bytes))
    this.track("room_create")
  }

  onDispose() {
    reservedCodes.delete(this.roomId)
  }

  // Called by Colyseus during graceful shutdown, before clients are disconnected.
  onBeforeShutdown() {
    this.shuttingDown = true
    super.onBeforeShutdown()
  }

  onJoin(client: Client, options: { name?: unknown; version?: number }) {
    if (options.version !== VERSION) throw new ServerError(4216, "Reload to get the current game version.")
    if (this.phase !== "lobby") throw new ServerError(4216, "This shift is already underway.")
    const requested = displayName(options.name)
    if (options.name !== undefined && requested === null) throw new ServerError(4216, "Enter a valid display name.")
    if (this.fillOverride === null && this.humanCount() === 1) {
      // A second human turns automatic fill off. Free the bot colors before seating the guest.
      for (const [id, player] of this.players) if (player.bot) this.players.delete(id)
    } else {
      this.removeLastBot()
    }
    const slot = this.availableSlot()
    if (slot < 0) throw new ServerError(4216, "This room is full.")
    const name = this.uniqueName(requested ?? NAMES[slot])
    this.players.set(client.sessionId, createPlayer(slot, name, this.layout.spawns[slot]))
    this.track("room_join", { players: this.humanCount() })
    this.host ??= slot
    this.syncBotSeats()
    this.publish()
  }

  private availableSlot() {
    const occupied = new Set([...this.players.values()].map((player) => player.slot))
    return this.layout.spawns.findIndex((_, index) => !occupied.has(index))
  }

  private uniqueName(requested: string) {
    const taken = new Set([...this.players.values()].map((player) => player.name.toLowerCase()))
    let candidate = requested
    for (let number = 2; taken.has(candidate.toLowerCase()); number++) {
      const suffix = " " + number
      candidate = Array.from(requested).slice(0, MAX_NAME_LENGTH - suffix.length).join("").trimEnd() + suffix
    }
    return candidate
  }

  private humanCount() {
    return [...this.players.values()].filter((player) => !player.bot && !player.departed).length
  }

  private fillWithBots() {
    return this.fillOverride ?? this.humanCount() === 1
  }

  private removeLastBot() {
    const entry = [...this.players].reverse().find(([, player]) => player.bot)
    if (entry) this.players.delete(entry[0])
  }

  private syncBotSeats() {
    if (this.phase !== "lobby") return
    const humans = this.humanCount()
    const desired = this.fillWithBots() && humans > 0 ? Math.max(0, minimumPlayers - humans) : 0
    const bots = this.players.size - humans
    for (let count = bots; count > desired; count--) this.removeLastBot()
    for (let count = bots; count < desired; count++) {
      const slot = this.availableSlot()
      if (slot < 0) break
      const bot = new BotController(randomInt(0x100000000))
      this.players.set("bot:" + slot, createPlayer(slot, this.uniqueName(botNames[slot]), this.layout.spawns[slot], bot))
    }
  }

  private configureBots(client: Client, enabled: unknown) {
    if (this.phase !== "lobby" || this.players.get(client.sessionId)?.slot !== this.host ||
      typeof enabled !== "boolean") return
    this.fillOverride = enabled
    this.syncBotSeats()
    this.publish()
  }

  private configureBotDifficulty(client: Client, value: unknown) {
    if (this.phase !== "lobby" || this.players.get(client.sessionId)?.slot !== this.host ||
      !BOT_DIFFICULTIES.some((level) => level === value) || value === this.botDifficulty) return
    this.botDifficulty = value as BotDifficulty
    for (const player of this.players.values()) player.ready = player.bot !== null
    this.publish()
  }

  private configureLayout(client: Client, id: unknown) {
    if (this.phase !== "lobby" || this.players.get(client.sessionId)?.slot !== this.host ||
      (id !== "compact" && id !== "canals") || id === this.layout.id) return
    this.layout = getLayout(id)
    this.cargo = prepareCargo(this.layout)
    for (const player of this.players.values()) {
      player.position = this.layout.spawns[player.slot]
      player.ready = player.bot !== null
    }
    this.publish()
  }

  private configureHarborWork(client: Client, enabled: unknown) {
    if (this.phase !== "lobby" || this.players.get(client.sessionId)?.slot !== this.host ||
      typeof enabled !== "boolean" || enabled === this.harborWork) return
    this.harborWork = enabled
    for (const player of this.players.values()) player.ready = player.bot !== null
    this.publish()
  }

  private configureJobs(client: Client, id: unknown) {
    if (this.phase !== "lobby" || this.players.get(client.sessionId)?.slot !== this.host ||
      !JOBS.some((variant) => variant === id) || id === this.jobs) return
    this.jobs = id as JobsId
    for (const player of this.players.values()) player.ready = player.bot !== null
    this.publish()
  }

  private configureArrival(client: Client, id: unknown) {
    if (this.phase !== "lobby" || this.players.get(client.sessionId)?.slot !== this.host ||
      !ARRIVALS.some((variant) => variant === id) || id === this.arrival) return
    this.arrival = id as ArrivalId
    for (const player of this.players.values()) player.ready = player.bot !== null
    this.publish()
  }

  private configureOrders(client: Client, id: unknown) {
    if (this.phase !== "lobby" || this.players.get(client.sessionId)?.slot !== this.host ||
      !ORDERS.some((variant) => variant === id) || id === this.orders) return
    this.orders = id as OrdersId
    for (const player of this.players.values()) player.ready = player.bot !== null
    this.publish()
  }

  /** Apply the complete host selection in one update, including switches back to Port. */
  private configureFlow(client: Client, id: unknown) {
    if (this.phase !== "lobby" || this.players.get(client.sessionId)?.slot !== this.host) return
    const preset = presetIds.find(key => key === id)
    if (!preset || matchesPreset({
      flow: this.flow, arrival: this.arrival, jobs: this.jobs, scale: this.scale, orders: this.orders,
      investigation: this.investigation, sabotage: this.sabotage, harbour: this.harbour, harborWork: this.harborWork,
    }, preset)) return
    Object.assign(this, presets[preset])
    for (const player of this.players.values()) player.ready = player.bot !== null
    this.publish()
  }

  private configureHarbour(client: Client, id: unknown) {
    if (this.phase !== "lobby" || this.players.get(client.sessionId)?.slot !== this.host ||
      !HARBOURS.some((variant) => variant === id) || id === this.harbour) return
    this.harbour = id as HarbourId
    for (const player of this.players.values()) player.ready = player.bot !== null
    this.publish()
  }

  private configureSabotage(client: Client, id: unknown) {
    if (this.phase !== "lobby" || this.players.get(client.sessionId)?.slot !== this.host ||
      !SABOTAGES.some((variant) => variant === id) || id === this.sabotage) return
    this.sabotage = id as SabotageId
    for (const player of this.players.values()) player.ready = player.bot !== null
    this.publish()
  }

  private configureScale(client: Client, id: unknown) {
    if (this.phase !== "lobby" || this.players.get(client.sessionId)?.slot !== this.host ||
      !SCALES.some((variant) => variant === id) || id === this.scale) return
    this.scale = id as ScaleId
    for (const player of this.players.values()) player.ready = player.bot !== null
    this.publish()
  }

  private configureInvestigation(client: Client, id: unknown) {
    if (this.phase !== "lobby" || this.players.get(client.sessionId)?.slot !== this.host ||
      !INVESTIGATIONS.some((variant) => variant === id) || id === this.investigation) return
    this.investigation = id as InvestigationId
    for (const player of this.players.values()) player.ready = player.bot !== null
    this.publish()
  }

  private configureCargo(client: Client, id: unknown) {
    if (this.phase !== "lobby" || this.players.get(client.sessionId)?.slot !== this.host ||
      !CARGO_PROFILES.some((profile) => profile === id) || id === this.cargoProfile) return
    this.cargoProfile = id as CargoProfileId
    for (const player of this.players.values()) player.ready = player.bot !== null
    this.publish()
  }

  onDrop(client: Client) {
    this.markOffline(client)
    // During shutdown the seat is not held, so Colyseus runs onLeave straight away and shutdown can finish.
    if (this.shuttingDown) return
    this.track("reconnect_start")
    this.allowReconnection(client, 30).catch(() => this.track("reconnect_expired"))
  }

  onReconnect(client: Client) {
    const player = this.players.get(client.sessionId)
    if (!player) return
    player.online = true
    player.mask = 0
    this.host ??= player.slot
    this.track("reconnect_success")
    this.publish()
  }

  onLeave(client: Client) {
    const player = this.markOffline(client)
    if (!player) return
    if (this.phase === "lobby" || this.phase === "results") {
      this.players.delete(client.sessionId)
    } else {
      player.departed = true
      if (player.carry !== null) this.track("crate_return", { crate: player.carry, cause: "departed" })
      this.releaseCargo(player, true)
    }
    this.syncBotSeats()
    this.publish()
  }

  private markOffline(client: Client) {
    const player = this.players.get(client.sessionId)
    if (!player) return null
    player.online = false
    if (this.dockWork.isUnloading(player.slot)) this.dockWork.cancelUnloading()
    player.mask = 0
    if (this.host === player.slot) {
      this.host = [...this.players.values()].find((candidate) => candidate.online && !candidate.bot)?.slot ?? null
    }
    this.publish()
    return player
  }

  private publish() {
    for (const client of this.clients) this.sendView(client)
  }

  private sendView(client: Client) {
    const me = this.players.get(client.sessionId)
    if (me) client.send("view", this.viewFor(me))
  }

  protected viewFor(me: Player): RoomView {
    const now = this.now()
    const held = me.carry === null ? null : this.cargo[me.carry]
    return {
      code: this.roomId,
      phase: this.phase,
      // The departure clock is full during the intro and frozen during a paused meeting (M2).
      clockMs: this.phase === "intro" ? ROUND_MS
        : Math.max(0, this.roundEnd - (this.meeting && this.investigation === "M2" ? this.meeting.began : now)),
      introMs: this.phase === "intro" ? Math.max(0, this.introEnd - now) : 0,
      auditMs: Math.max(0, this.auditEnd - now),
      closedPier: this.closure?.pier ?? null,
      remainingClosureMs: Math.max(0, (this.closure?.until ?? 0) - now),
      auditUsed: this.auditUsed,
      auditReport: this.auditReport,
      host: this.host,
      minimumPlayers,
      fillWithBots: this.fillWithBots(),
      botDifficulty: this.botDifficulty,
      layout: this.layout.id,
      cargoProfile: this.cargoProfile,
      investigation: this.investigation,
      jobs: this.jobs,
      sorting: this.jobs === "sorting" ? this.sorting : null,
      arrival: this.arrival,
      dockWork: this.harborWork ? this.dockWork.view(me.slot, this.meeting && this.investigation === "M2" ? this.meeting.began : now) : undefined,
      warehouseOffers: this.arrival === "warehouse" && this.orders === "manifest"
        ? this.warehouseOrders(me, now).reduce((counts, item) => {
          if (item.destination) counts[item.destination]++
          return counts
        }, { west: 0, east: 0 }) : undefined,
      warehouseStock: this.arrival === "warehouse" ? this.cargo.filter((crate) => !crate.arrived && !crate.loaded).length : undefined,
      orders: this.orders,
      flow: this.flow,
      telemetry: telemetry.enabled,
      quota: this.flow === "port" ? portQuota(this.players.size, this.layout.id) : null,
      quickAboard: this.flow === "port" ? this.port?.quickAboard ?? 0 : 0,
      harbour: this.harbour,
      tide: this.tideView(now),
      scale: this.scale,
      scaleState: this.scaleState(now),
      scaleLog: this.scaleChecks.slice(-12),
      nextWave: this.nextWave(now),
      preparedMs: {
        west: Math.max(0, this.prepared.west - (this.meeting && this.investigation === "M2" ? this.meeting.began : now)),
        east: Math.max(0, this.prepared.east - (this.meeting && this.investigation === "M2" ? this.meeting.began : now)),
      },
      sabotage: this.sabotage,
      jammedMs: Object.fromEntries(STATIONS.map((station) => [station,
        Math.max(0, (this.jams[station]?.until ?? 0) - (this.meeting && this.investigation === "M2" ? this.meeting.began : now))])) as Record<StationId, number>,
      meeting: this.meeting && {
        id: this.meeting.id,
        stage: this.meeting.stage,
        stageMs: Math.max(0, this.meeting.stageEnd - now),
        eligible: this.meeting.eligible.size,
        submitted: [...this.players.values()].filter((player) =>
          this.meeting?.eligible.has(player.slot) && player.vote !== null).length,
        claims: this.meeting.claims,
      },
      delivered: this.flow === "port" ? this.port?.served ?? 0 : this.cargo.filter((crate) => crate.loaded).length,
      evidence: this.evidence,
      players: [...this.players.values()].map(({ slot, name, ready, online, bot }) =>
        ({ slot, name, ready, online, bot: bot !== null })),
      crates: this.cargo.map(({ id, position, carrier, expectedSeal, kg, loaded, arrived, destination, check }) =>
        ({ id, position, carrier, expectedSeal, kg, loaded, arrived, destination, check })),
      me: {
        slot: me.slot, role: me.role, carry: me.carry, carrySeal: held?.seal ?? null,
        verified: held?.checked ?? false, sabotageLeft: me.charges, found: me.found, voted: me.vote !== null, vote: me.vote,
        jamCooldownMs: me.role === "smuggler" ? Math.max(0, this.jamReadyAt - now) : 0,
        job: me.job && { action: me.job.action, pier: stationPier(me.job.station), station: me.job.station, ms: Math.max(0, me.job.until - now) },
        deliveries: me.deliveries, sharedFindings: me.sharedFindings,
        carryMs: me.carry === null ? null : Math.max(0, me.carryUntil - this.carryReference(now)),
        carryPause: me.carry === null ? null : this.carryPause(me),
      },
      result: this.result,
    }
  }

  /** What every seat may see of the tide window: nothing before the warning, then the warning, then the closure. */
  private tideView(now: number): RoomView["tide"] {
    const tide = this.tide
    if (!tide || (tide.stage !== "warned" && tide.stage !== "closed")) return null
    if (tide.stage === "closed") return { pier: tide.pier, stage: "closed", ms: Math.max(0, tide.until - now) }
    const reference = this.meeting && this.investigation === "M2" ? this.meeting.began : now
    return { pier: tide.pier, stage: "warning", ms: Math.max(0, tide.startAt - reference) }
  }

  /**
   * Why this seat's carry time stands still, if it does: it is at the shared scale needing a check, the tide holds a pier, or an
   * audit or meeting is running. These are the same pauses that keep the carry time from running (see tick, advanceTide and the
   * audit and meeting resume code); this only reports them to the carrier.
   */
  private carryPause(player: Player): RoomView["me"]["carryPause"] {
    if (this.phase === "audit" || this.phase === "meeting") return "meeting"
    if (this.tide?.stage === "closed") return "tide"
    return this.protectQueuedCarry && this.atScaleForCheck(player) ? "scale" : null
  }

  /** The clock the remaining carry time is read against: frozen at the start of an audit or meeting, whose pause is added back on resume. */
  private carryReference(now: number) {
    return this.phase === "audit" ? this.auditBegan : this.phase === "meeting" && this.meeting ? this.meeting.began : now
  }

  /** True while this seat is next to the shared scale needing a check for the crate it carries, or is being checked. */
  private atScaleForCheck(player: Player) {
    if (this.scale === "single" || !player.online || player.carry === null) return false
    if (player.job?.action === "check" || player.job?.action === "quick" || player.job?.action === "full") return true
    const crate = this.cargo[player.carry]
    const needs = this.scale === "checks" ? crate.check !== "full" : !crate.checked
    return needs && !player.job && within(player.position, this.layout.weighhouse, INTERACT_RANGE + 1)
  }

  /** The shared scale: who is inspecting, for how long, and how many seats wait beside it with a crate that has not been inspected. */
  private scaleState(now: number): RoomView["scaleState"] {
    if (this.scale === "single") return { busyMs: 0, by: null, queue: 0 }
    const users = [...this.players.values()].filter((player) => player.job?.action === "check" ||
      player.job?.action === "quick" || player.job?.action === "full")
    const using = users.length >= this.capacity()
      ? users.reduce((first, next) => (next.job?.until ?? 0) < (first.job?.until ?? 0) ? next : first) : undefined
    const waiting = [...this.players.values()].filter((player) => !users.includes(player) && player.online && !player.job &&
      player.carry !== null && (this.scale === "checks" ? this.cargo[player.carry].check !== "full" : !this.cargo[player.carry].checked) &&
      within(player.position, this.layout.weighhouse, INTERACT_RANGE + 1)).length
    return { busyMs: using?.job ? Math.max(0, using.job.until - now) : 0, by: using?.slot ?? null, queue: waiting }
  }

  /** The next wave still to reach the Warehouse, with the time left on the departure clock's frame of reference. */
  private nextWave(now: number): RoomView["nextWave"] {
    if (this.flow === "port" || this.arrival === "warehouse") return null
    if (this.phase !== "shift" && this.phase !== "audit" && this.phase !== "meeting") return null
    const waiting = this.cargo.filter((crate) => !crate.arrived)
    if (!waiting.length) return null
    const at = Math.min(...waiting.map((crate) => crate.arriveAt))
    const reference = this.meeting && this.investigation === "M2" ? this.meeting.began : now
    return { inMs: Math.max(0, at - reference), count: waiting.filter((crate) => crate.arriveAt === at).length }
  }

  private notice(client: Client, text: string) {
    client.send("notice", text)
  }

  // Sends the same notice as before. Telemetry records only the stable reason code.
  private refuse(reply: Reply, action: ActionLabel, reason: RejectionReason, text: string, player?: Player) {
    this.track("interaction_rejected", { action, reason }, player)
    reply(text)
  }

  // Telemetry is observational. A failing sink must never affect gameplay.
  private track<E extends TelemetryEvent>(name: E, fields?: TelemetryFields[E], player?: Player) {
    if (player?.bot) return
    if (player) this.countSeat(player, name, fields)
    try {
      telemetry.event(name, fields, {
        room: this.roomTag,
        round: this.roundId,
        t: this.roundId === null ? null : Math.round(this.now() - this.roundStartedAt),
        seat: player && player.seat !== "" ? player.seat : undefined,
      })
    } catch {
      // Swallowed by design. The sink counts its own failures.
    }
  }

  /**
   * The optional post-round survey (A3). Only while results show, only when telemetry is on, once per human seat per round, three fixed
   * choices at most, no free text. Anything else in the message is dropped by the telemetry schema.
   */
  private survey(client: Client, payload: unknown) {
    const player = this.players.get(client.sessionId)
    if (!player || player.bot || player.surveyed || this.phase !== "results" || this.roundId === null || !telemetry.enabled) return
    if (typeof payload !== "object" || payload === null) return
    const { mastery, autonomy, again } = payload as Record<string, unknown>
    const scale = (value: unknown) => typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 5 ? value : undefined
    const fields = {
      ...(scale(mastery) !== undefined && { mastery: scale(mastery) }),
      ...(scale(autonomy) !== undefined && { autonomy: scale(autonomy) }),
      ...(again === "yes" || again === "maybe" || again === "no" ? { again } : {}),
    } as TelemetryFields["survey"]
    if (Object.keys(fields).length === 0) return
    player.surveyed = true
    this.track("survey", fields, player)
  }

  /** Adds one recorded action to the seat's round counts, and notes when its first one happened. */
  private countSeat<E extends TelemetryEvent>(player: Player, name: E, fields?: TelemetryFields[E]) {
    const stats = player.stats
    const outcome = (fields as { outcome?: string } | undefined)?.outcome
    const key = name === "crate_pickup" ? "pickups"
      : name === "crate_inspect" ? (outcome === "quick" ? "quickChecks" : "fullChecks")
      : name === "crate_load" ? "loads" : name === "sabotage" ? "swaps" : name === "evidence_found" ? "found"
      : name === "evidence_shared" ? "shared" : name === "claim_sent" ? "claims" : name === "audit_vote" ? "votes"
      : name === "pier_prepared" ? "preps" : name === "station_jam" ? "jams" : name === "station_repair" ? "repairs"
      : name === "crate_return" && (fields as { cause?: string } | undefined)?.cause === "timeout" ? "expiries" : null
    if (key === null) return
    stats[key]++
    if (key !== "expiries") stats.firstActionMs ??= Math.max(0, Math.round(this.now() - this.roundStartedAt))
  }

  private toggleReady(client: Client) {
    const player = this.players.get(client.sessionId)
    if (!player || this.phase !== "lobby") return
    player.ready = !player.ready
    this.publish()
  }

  private startRound(client: Client) {
    const me = this.players.get(client.sessionId)
    if (this.phase !== "lobby" || me?.slot !== this.host) return
    const roster = [...this.players.values()]
    if (roster.length < minimumPlayers || !roster.every((player) => player.ready && player.online)) {
      this.refuse((text) => this.notice(client, text), "start", "not_all_ready", "Everyone must be ready and connected to start.")
      return
    }
    this.lock()
    this.dockWork = new HarborWork()
    const smuggler = roster[this.chooseSmuggler(roster.length)]
    const portShift = this.flow === "port"
    const crateCount = portShift ? portSlots(roster.length) : cargoCount(this.cargoProfile, roster.length)
    this.cargo = prepareCargo(this.layout, crateCount, portShift ? "start" : this.arrival,
      this.orders === "manifest" ? this.chooseDestinations(crateCount) : [])
    this.port = portShift ? { served: 0, smuggledAboard: 0, quickAboard: 0, nextArrivalAt: 0, recalled: 0, aboard: [], returns: [] } : null
    if (portShift) for (const crate of this.cargo.slice(portStartOpen(roster.length))) crate.arrived = false
    if (this.arrival === "warehouse") for (const crate of this.cargo) crate.arrived = false
    this.result = null
    this.evidence = []
    this.story = []
    this.closure = null
    this.tide = null
    this.auditEnd = 0
    this.auditReport = null
    this.auditUsed = false
    this.meeting = null
    this.sealLog = { west: new Set(), east: new Set() }
    this.jams = { weighhouse: null, west_pier: null, east_pier: null }
    this.jamReadyAt = 0
    this.stationLog = []
    this.scaleChecks = []
    // Everyone reads their role during a shared intro. Nobody can move or act, and the
    // departure clock has not started. beginShift() starts all of it for every seat at once.
    this.roundEnd = 0
    this.introEnd = this.now() + INTRO_MS
    this.phase = "intro"
    for (const player of roster) {
      player.role = player === smuggler ? "smuggler" : "crew"
      player.position = this.layout.spawns[player.slot]
      player.charges = player === smuggler ? SABOTAGE_PLANS[this.sabotage].budget : 0
      player.carry = null
      player.found = null
      player.vote = null
      player.mask = 0
      player.sortAt = -Infinity
      player.seenInput = false
      player.sequence = 0
      player.carryUntil = 0
      player.pickupHold = null
      player.deliveries = 0
      player.sharedFindings = 0
      player.seat = randomBytes(4).toString("hex")
      player.stats = emptyStats()
      player.surveyed = false
      player.job = null
    }
    this.prepared = { west: 0, east: 0 }
    this.sorting = this.jobs === "sorting" ? { id: randomUUID(), destination: this.chooseReplacement() } : null
    this.publish()
    this.setSimulationInterval(() => this.tick(), TICK_MS)
  }

  private beginShift() {
    const now = this.now()
    const roster = [...this.players.values()]
    this.phase = "shift"
    this.roundEnd = now + ROUND_MS
    this.roundId = randomUUID()
    this.roundStartedAt = now
    if (this.port) {
      // Orders not at the Warehouse yet arrive one gap apart, and the next order after them one gap later.
      const gap = portGapMs(roster.length)
      let late = 0
      for (const crate of this.cargo) if (!crate.arrived) crate.arriveAt = now + ++late * gap
      this.port.nextArrivalAt = now + (late + 1) * gap
    } else for (const crate of this.cargo) crate.arriveAt = now + WAVE_AT_MS[crate.wave]
    if (this.harbour === "tide") {
      const { pier, startMs } = this.chooseTide()
      this.tide = { pier, stage: "pending", warnAt: now + startMs - TIDE_WARN_MS, startAt: now + startMs, until: 0, lastAt: 0 }
    }
    for (const player of roster) {
      player.mask = 0
      player.movedAt = 0
      player.bot?.reset(now, this.botDifficulty)
    }
    for (const player of roster) if (!player.bot && player.role) this.track("seat_start", { role: player.role }, player)
    const botSeats = roster.filter((player) => player.bot).length
    this.track("round_start", {
      players: roster.length, minimumPlayers, at: new Date().toISOString(), introMs: INTRO_MS, layout: this.layout.id,
      cargoProfile: this.cargoProfile, crates: this.cargo.length, investigation: this.investigation, jobs: this.jobs, sabotage: this.sabotage,
      arrival: this.arrival, orders: this.orders, harbour: this.harbour, flow: this.flow,
      ...(botSeats > 0 && { botSeats, botDifficulty: this.botDifficulty }),
    })
    this.publish()
  }

  private tick() {
    const now = this.now()
    if (this.phase === "intro") {
      if (now < this.introEnd) return
      this.beginShift()
    }
    if (this.phase === "meeting") this.advanceMeeting(now)
    // A paused meeting (M2) stops the departure clock; it is moved on when the shift resumes.
    if (now >= this.roundEnd && !(this.phase === "meeting" && this.investigation === "M2")) {
      if (this.port) this.departPort()
      else this.finishRound("smuggler")
      return
    }
    if (this.closure && now >= this.closure.until) {
      this.closure = null
      this.publish()
    }
    this.advanceTide(now)
    if (this.phase === "audit" && now >= this.auditEnd) this.resolveAudit()
    if (this.phase === "shift") this.expireJams(now)
    this.advanceWaves(now)
    this.advancePort(now)

    for (const player of this.players.values()) {
      if (this.protectQueuedCarry && this.phase === "shift" && player.carry !== null && this.atScaleForCheck(player)) player.carryUntil += TICK_MS
      if (this.phase === "shift" && player.carry !== null) this.watchCarry(player, now)
      else player.carryPaused = false
      if (this.phase === "shift" && player.carry !== null && now >= player.carryUntil) {
        player.pickupHold = { crate: player.carry, until: now + PICKUP_HOLD_MS }
        this.track("crate_return", { crate: player.carry, cause: "timeout" }, player)
        this.tell("returned", player, player.carry, null)
        this.releaseCargo(player, true)
        const client = this.clients.find((candidate) => this.players.get(candidate.sessionId) === player)
        if (client) this.notice(client, "The crate returned to the Warehouse after the carry time expired.")
        this.publish()
      }
      let moved = false
      if (player.online && this.phase === "shift" && now - player.movedAt <= 350) {
        const next = step(player.position, player.mask, TICK_MS, this.layout)
        moved = next.x !== player.position.x || next.z !== player.position.z
        player.position = next
      }
      // A3: online shift time, and the part of it with no motion and no job. Humans only, and only while the shift runs.
      if (this.phase === "shift" && player.online && !player.bot) {
        player.stats.onlineMs += TICK_MS
        if (!moved && !player.job && !this.dockWork.isUnloading(player.slot)) player.stats.idleMs += TICK_MS
      }
    }
    if (this.phase === "shift") {
      this.advanceJobs(now)
      if (this.harborWork) this.advanceDockWork(now)
    }
    if (this.phase === "results") return
    this.tickNumber = (this.tickNumber + 1) & 0xffff
    if (this.tickNumber % 2 !== 0) return

    const positions = [...this.players.values()].filter((player) => player.online)
    for (const client of this.clients) {
      const player = this.players.get(client.sessionId)
      if (player) client.sendBytes("movement", encodeSnapshot(this.tickNumber, player.sequence, positions))
    }
    if (this.clients.length && positions.some((player) => player.bot)) {
      const observed = positions.map(({ slot, position }) => ({ slot, position: quantizedPosition(position) }))
      for (const player of positions) if (player.bot) this.advanceBot(player, observed, now)
    }
  }

  /**
   * Runs the tide window (P6): a public warning, one pier closed for TIDE_CLOSE_MS, then an automatic reopening.
   * It reuses the audit's pier closure, so loading and preparing at that pier are refused and timed jobs stop.
   * The closure waits for work to be running and for any audit closure to end. Carry timers pause while it lasts,
   * so a crate in hand is never lost to it. A paused meeting (M2) holds the schedule.
   */
  private advanceTide(now: number) {
    const tide = this.tide
    if (!tide || tide.stage === "done") return
    if (this.phase !== "shift" && this.phase !== "audit" && this.phase !== "meeting") return
    const held = Boolean(this.meeting && this.investigation === "M2")
    if (tide.stage === "pending" && !held && now >= tide.warnAt) {
      tide.stage = "warned"
      this.track("harbour_event", { kind: "warning", pier: tide.pier })
      this.noticeAll(pierLabel(tide.pier) + " closes for the tide in " + TIDE_WARN_MS / 1_000 + " seconds.")
      this.publish()
    }
    if (tide.stage === "warned" && !held && this.phase === "shift" && !this.closure && now >= tide.startAt) {
      tide.stage = "closed"
      tide.until = now + TIDE_CLOSE_MS
      tide.lastAt = now
      this.closure = { pier: tide.pier, until: tide.until }
      this.track("harbour_event", { kind: "closed", pier: tide.pier })
      this.tell("tide", null, null, tide.pier)
      this.noticeAll(pierLabel(tide.pier) + " is closed for the tide. Crates in hand stay valid.")
      this.publish()
    } else if (tide.stage === "closed") {
      const reopened = this.closure === null
      const replaced = this.closure !== null && this.closure.until !== tide.until
      // Carry time stands still while the tide holds a pier shut. Audit and meeting pauses already protect it elsewhere.
      const upTo = Math.min(now, tide.until)
      if (this.phase === "shift") {
        for (const player of this.players.values()) if (player.carry !== null) player.carryUntil += upTo - tide.lastAt
      }
      tide.lastAt = upTo
      if (reopened || replaced) {
        tide.stage = "done"
        // An audit that closes a pier in the meantime ends the tide window early without a "reopened" line.
        if (reopened) {
          this.track("harbour_event", { kind: "reopened", pier: tide.pier })
          this.tell("reopened", null, null, tide.pier)
          this.noticeAll(pierLabel(tide.pier) + " has reopened.")
          this.publish()
        }
      }
    }
  }

  private noticeAll(text: string) {
    for (const client of this.clients) this.notice(client, text)
  }

  /** Brings in every wave that is due. Everyone is told, so the arrival is a shared, visible event. */
  private advanceWaves(now: number) {
    if (this.arrival === "warehouse") return
    if ((this.arrival !== "waves" && !this.port) || (this.phase !== "shift" && this.phase !== "audit" && this.phase !== "meeting")) return
    if (this.meeting && this.investigation === "M2") return
    const due = this.cargo.filter((crate) => !crate.arrived && now >= crate.arriveAt)
    if (!due.length) return
    for (const crate of due) crate.arrived = true
    // A Port shift stream is constant, so arrivals are silent: the orders on the dock are the cue.
    if (this.port) return this.publish()
    const text = due.length === 1 ? "Cargo arrived: 1 crate at the Warehouse." : "Cargo arrived: " + due.length + " crates at the Warehouse."
    for (const client of this.clients) this.notice(client, text)
    this.publish()
  }

  private advanceBot(player: Player, positions: Movement[], now: number) {
    const intent = player.bot?.decide({ view: this.viewFor(player), positions, now })
    if (!intent) return
    player.mask = intent.mask
    player.movedAt = now
    switch (intent.action?.type) {
      case "interact": this.interact(player, intent.action.interaction, ignoreNotice); break
      case "share": this.shareEvidence(player); break
      case "vote": this.vote(player, intent.action.pier); break
      case "audit": this.startAudit(ignoreNotice); break
    }
  }

  private input(client: Client, bytes: Uint8Array) {
    const input = decodeInput(bytes)
    const player = this.players.get(client.sessionId)
    if (!input || !player || this.phase !== "shift") return
    if (player.seenInput && !newer(input.sequence, player.sequence)) return
    player.seenInput = true
    player.sequence = input.sequence
    player.mask = input.mask
    player.movedAt = this.now()
  }

  private warehouseOrders(player: Player, now: number) {
    return this.cargo.filter(item => !item.arrived && !item.loaded && item.carrier === null &&
      !(player.pickupHold?.crate === item.id && player.pickupHold.until > now))
  }

  private interact(player: Player, action: unknown, reply: Reply) {
    if (this.phase !== "shift" || this.now() >= this.roundEnd) return
    if (this.now() - player.actedAt < 180) return
    player.actedAt = this.now()
    const crate = player.carry === null ? null : this.cargo[player.carry]
    const destination = action === "collectWest" ? "west" : action === "collectEast" ? "east" : null
    const label = actionLabel(destination ? "collect" : action)
    if (this.dockWork.isUnloading(player.slot)) return reply("Finish unloading or step away.")
    if (player.job) return this.refuse(reply, label, "busy", "Finish the job at the pier first, or step away to stop it.", player)
    if (action === "unload" || action === "cast" || action === "reel") return this.interactDockWork(player, action, reply)
    if (action === "prep" && this.jobs !== "standard") return this.prepare(player, reply)
    if (action === "jam") return this.startJam(player, reply)
    if (action === "repair") return this.startRepair(player, reply)
    if (this.arrival === "warehouse" && (action === "collect" || destination && this.orders === "manifest")) {
      if (crate) return this.refuse(reply, label, "hands_full", "Set your crate down before collecting another order.", player)
      if (!within(player.position, this.layout.warehouse)) return this.refuse(reply, label, "wrong_station", "Move closer to the Warehouse.", player)
      const matches = (item: Cargo) => !destination || item.destination === destination
      const target = this.warehouseOrders(player, this.now()).find(matches)
      if (!target) {
        const held = this.cargo.some(item => !item.arrived && !item.loaded && matches(item))
        return this.refuse(reply, label, held ? "pickup_hold" : "not_near_crate",
          held ? "Let someone else collect that order, or wait a few seconds."
            : destination ? pierLabel(destination) + " sold out. Choose another order." : "No orders are ready at the Warehouse.", player)
      }
      target.arrived = true
      target.carrier = player.slot
      player.carry = target.id
      player.carryUntil = this.now() + CARRY_MS
      player.carryWarned = false
      this.track("crate_pickup", { crate: target.id }, player)
      reply("Order collected. Take it to the Weighhouse.")
      return this.publish()
    }
    if (action === "take" && !crate) {
      const nearby = this.cargo.filter((item) =>
        item.arrived && !item.loaded && item.carrier === null && within(player.position, item.position))
      const target = nearby.find((item) => !(player.pickupHold?.crate === item.id && player.pickupHold.until > this.now()))
      if (!target && nearby.length) {
        return this.refuse(reply, label, "pickup_hold",
          "You just had this crate. Let someone else take it, or wait a few seconds.", player)
      }
      if (!target) return this.refuse(reply, label, "not_near_crate", "Move closer to an available crate.", player)
      target.carrier = player.slot
      player.carry = target.id
      this.track("crate_pickup", { crate: target.id }, player)
      player.carryUntil = this.now() + CARRY_MS
      player.carryWarned = false
      reply("Take the crate to the Weighhouse.")
      return this.publish()
    }

    if (!crate) return this.refuse(reply, label, "no_crate", "Pick up a crate first.", player)
    if (action === "drop") {
      // Setting a crate down does not restart its carry time: the same player waits before taking it again.
      player.pickupHold = { crate: crate.id, until: this.now() + PICKUP_HOLD_MS }
      this.releaseCargo(player, false)
      return this.publish()
    }
    if (action === "weigh" && within(player.position, this.layout.weighhouse)) {
      if (this.jammed("weighhouse")) {
        return this.refuse(reply, "weigh", "station_jammed", "The scale is jammed. Repair it first.", player)
      }
      if (this.scale === "checks") return this.startCheck(player, crate, "full", reply)
      return this.scale === "shared" ? this.startInspection(player, crate, reply) : this.weigh(player, crate, reply)
    }
    if (action === "quick" && this.scale === "checks" && within(player.position, this.layout.weighhouse)) {
      if (this.jammed("weighhouse")) {
        return this.refuse(reply, "quick", "station_jammed", "The scale is jammed. Repair it first.", player)
      }
      return this.startCheck(player, crate, "quick", reply)
    }
    if (action === "stamp" || action === "load") {
      const stations = action === "stamp" ? this.layout.stamps : this.layout.piers
      const pier = PIERS_LIST.find((candidate) => within(player.position, stations[candidate]))
      if (pier) {
        if (action === "stamp") return this.stamp(player, crate, pier, reply)
        return this.load(player, crate, pier, reply)
      }
    }
    this.refuse(reply, label, "wrong_station", "Move closer to the right station.", player)
  }

  private interactDockWork(player: Player, action: DockWorkAction, reply: Reply) {
    if (!this.harborWork || !player.online) return
    if (player.carry !== null) return reply("Set your crate down first.")
    const stations = dockWorkPoints(this.layout)
    const point = action === "unload" ? stations.unload : stations.fishing
    if (!within(player.position, point)) return reply("Move closer to the work area.")
    const message = this.dockWork.interact(action, player.slot, this.now())
    if (!message) return reply("That job is not available yet.")
    reply(message)
    this.publish()
  }

  private advanceDockWork(now: number) {
    const landing = dockWorkPoints(this.layout).unload
    if (this.dockWork.advance(now, (slot) => [...this.players.values()].some((player) =>
      player.slot === slot && player.online && !player.departed && player.carry === null &&
      !player.job && within(player.position, landing)))) this.publish()
  }

  /**
   * Shared scale: one inspection at a time. It is a timed job, so it frees itself when it ends, and a seat that
   * walks away, disconnects or is caught in an investigation releases it at once. The result is the ordinary
   * inspection (see weigh), applied when the job commits.
   */
  private startInspection(player: Player, crate: Cargo, reply: Reply) {
    if (this.scaleState(this.now()).by !== null) {
      return this.refuse(reply, "weigh", "scale_busy", "The scale is in use. Wait for the inspection to finish.", player)
    }
    player.job = { action: "check", station: "weighhouse", until: this.now() + SCALE_CHECK_MS, crate: crate.id }
    reply("Inspecting. Stay at the scale.")
    this.publish()
  }

  /**
   * B2 (`checks`): the shared scale with two kinds of check, one at a time. Same rules as startInspection: a timed
   * job that frees itself, validated on start and commit.
   */
  private startCheck(player: Player, crate: Cargo, kind: "quick" | "full", reply: Reply) {
    const label = kind === "quick" ? "quick" : "weigh"
    if (this.scaleState(this.now()).by !== null) {
      return this.refuse(reply, label, "scale_busy", "The scale is in use. Wait for the check to finish.", player)
    }
    if (crate.check === "full" || kind === "quick" && crate.check === "quick") {
      return this.refuse(reply, label, "already_checked", "This crate already had that check.", player)
    }
    player.job = { action: kind, station: "weighhouse", until: this.now() + (kind === "quick" ? QUICK_CHECK_MS : FULL_CHECK_MS), crate: crate.id }
    reply(kind === "quick" ? "Quick check. Stay at the scale." : "Full check. Stay at the scale.")
    this.publish()
  }

  private finishCheck(player: Player, crate: Cargo, kind: "quick" | "full", reply: Reply) {
    this.scaleChecks.push({ crate: crate.id, kind, slot: player.slot })
    if (kind === "full") return this.weigh(player, crate, reply)
    // A quick check reads the lot and lets the crate go to a pier. It does not look at the seal.
    this.track("crate_inspect", { crate: crate.id, outcome: "quick" }, player)
    crate.checked = true
    crate.check = "quick"
    reply("Quick check done. The seal was not verified.")
    this.publish()
  }

  private weigh(player: Player, crate: Cargo, reply: Reply) {
    if (crate.alteredAt && player.found?.crate !== crate.id) {
      this.track("crate_inspect", { crate: crate.id, outcome: "mismatch" }, player)
      crate.checked = false
      crate.check = "none"
      this.recordFinding(player, crate, crate.alteredAt)
      reply("Seal mismatch. Share the evidence or inspect again to replace the seal.")
    } else {
      this.track("crate_inspect", { crate: crate.id, outcome: "verified" }, player)
      crate.seal = crate.expectedSeal
      crate.alteredAt = null
      crate.checked = true
      crate.check = this.scale === "checks" ? "full" : "none"
      reply("Crate verified. Take it to an open pier.")
    }
    this.publish()
  }

  // Records evidence once per crate. Repeat visits keep the same finding.
  private recordFinding(player: Player, crate: Cargo, pier: Pier) {
    const isNew = player.found?.crate !== crate.id
    player.found = { crate: crate.id, pier, reporter: player.name }
    if (isNew) {
      this.track("evidence_found", { crate: crate.id }, player)
      this.tell("found", player, crate.id, pier)
    }
  }

  /** Adds a line to the round story. It stays on the server until the results screen. */
  private tell(kind: StoryEvent["kind"], player: Player | null, crate: number | null, pier: Pier | null, station?: StationId) {
    if (this.phase !== "shift" && this.phase !== "audit" && this.phase !== "meeting") return
    this.story.push({
      atMs: Math.max(0, Math.round(this.now() - this.roundStartedAt)), kind, slot: player?.slot ?? null, crate, pier,
      ...(station && { station }),
    })
  }

  private stamp(player: Player, crate: Cargo, pier: Pier, reply: Reply) {
    if (player.role !== "smuggler") return this.refuse(reply, "stamp", "wrong_role", "This seal cannot be changed.", player)
    const plan = SABOTAGE_PLANS[this.sabotage]
    if (player.charges < plan.swapCost) return this.refuse(reply, "stamp", "no_charges", "This seal cannot be changed.", player)
    if (crate.alteredAt) return this.refuse(reply, "stamp", "seal_locked", "This seal cannot be changed.", player)
    const alternate = CRATES.find((item) => item.seal !== crate.expectedSeal)
    if (!alternate) return
    crate.seal = alternate.seal
    crate.alteredAt = pier
    this.sealLog[pier].add(crate.id)
    this.track("sabotage", { pier }, player)
    this.tell("swap", player, crate.id, pier)
    crate.checked = false
    crate.check = "none"
    player.charges -= plan.swapCost
    reply("Seal changed.")
    this.publish()
  }

  private load(player: Player, crate: Cargo, pier: Pier, reply: Reply) {
    if (this.closure?.pier === pier) {
      return this.refuse(reply, "load", "pier_closed", pierLabel(pier) + " is temporarily closed.", player)
    }
    if (this.jammed(pierStation(pier))) {
      return this.refuse(reply, "load", "station_jammed", pierLabel(pier) + " is jammed. Repair it first.", player)
    }
    if (crate.destination !== null && crate.destination !== pier) {
      return this.refuse(reply, "load", "wrong_pier",
        "This crate is ordered to " + pierLabel(crate.destination) + ". " + pierLabel(pier) + " cannot take it.", player)
    }
    // B2: a quick-checked crate may load even if its seal was swapped. That is the contract's trade-off.
    if (!crate.checked || crate.seal !== crate.expectedSeal && !(this.scale === "checks" && crate.check === "quick")) {
      if (crate.alteredAt) this.recordFinding(player, crate, crate.alteredAt)
      this.refuse(reply, "load", "needs_verification", "This crate needs verification at the Weighhouse.", player)
      return this.publish()
    }
    // Pier-prep jobs (B2): an unprepared pier takes a timed load; a prepared one is instant.
    if (this.jobs !== "standard" && this.prepared[pier] <= this.now()) {
      player.job = { action: "load", station: pierStation(pier), until: this.now() + SLOW_LOAD_MS, crate: crate.id }
      reply("Loading. Stay at " + pierLabel(pier) + ".")
      return this.publish()
    }
    this.completeLoad(player, crate, pier, reply)
  }

  private completeLoad(player: Player, crate: Cargo, pier: Pier, reply: Reply) {
    crate.loaded = true
    crate.carrier = null
    crate.smuggled = this.scale === "checks" && crate.seal !== crate.expectedSeal
    player.carry = null
    player.deliveries++
    this.track("crate_load", { crate: crate.id, pier }, player)
    this.tell("loaded", player, crate.id, pier)
    if (this.port) {
      crate.loadedAt = this.now()
      this.port.served++
      this.port.aboard.push({ crate: crate.id, smuggled: crate.smuggled, swappedAt: crate.alteredAt, seal: crate.seal })
      if (crate.smuggled) this.port.smuggledAboard++
      if (crate.check === "quick") this.port.quickAboard++
      reply("Order loaded.")
      return this.publish()
    }
    if (this.cargo.every((item) => item.loaded)) return this.finishRound(this.cargo.some((item) => item.smuggled) ? "smuggler" : "crew")
    reply("Crate loaded.")
    this.publish()
  }

  /** The task id makes duplicate and concurrent submissions safe. The server owns the outcome. */
  private sortCargo(player: Player, payload: unknown, reply: Reply) {
    if (this.jobs !== "sorting" || this.phase !== "shift" || this.now() >= this.roundEnd || !player.online) return
    if (this.now() - player.sortAt < 180) return
    player.sortAt = this.now()
    if (!payload || typeof payload !== "object") return
    const { id, destination } = payload as Record<string, unknown>
    if (!this.sorting || id !== this.sorting.id || (destination !== "west" && destination !== "east")) return
    if (player.carry !== null || player.job || !within(player.position, this.layout.stamps.west)) {
      reply("Stand at the sorting stall with empty hands.")
      return
    }
    if (destination !== this.sorting.destination) {
      reply("That label belongs in the other tray. Try again.")
      return
    }
    if (this.closure?.pier === destination || this.jammed(pierStation(destination))) {
      reply(pierLabel(destination) + " is unavailable. Try when it reopens.")
      return
    }
    if (this.prepared[destination] > this.now()) {
      reply(pierLabel(destination) + " is already prepared.")
      return
    }
    this.prepared[destination] = this.now() + PREPARED_MS
    this.track("pier_prepared", { pier: destination }, player)
    this.tell("prepared", player, null, destination)
    this.sorting = { id: randomUUID(), destination: destination === "west" ? "east" : "west" }
    reply(pierLabel(destination) + " is prepared. Orders load faster.")
    this.publish()
  }

  private prepare(player: Player, reply: Reply) {
    if (player.carry !== null) return this.refuse(reply, "prep", "no_crate", "Set your crate down before preparing a pier.", player)
    const pier = PIERS_LIST.find((candidate) => within(player.position, this.layout.piers[candidate]))
    if (!pier) return this.refuse(reply, "prep", "wrong_station", "Move closer to a pier.", player)
    if (this.closure?.pier === pier) {
      return this.refuse(reply, "prep", "pier_closed", pierLabel(pier) + " is temporarily closed.", player)
    }
    if (this.jammed(pierStation(pier))) {
      return this.refuse(reply, "prep", "station_jammed", pierLabel(pier) + " is jammed. Repair it first.", player)
    }
    if (this.prepared[pier] > this.now()) {
      return this.refuse(reply, "prep", "already_prepared", pierLabel(pier) + " is already prepared.", player)
    }
    player.job = { action: "prep", station: pierStation(pier), until: this.now() + PREP_MS, crate: null }
    reply("Preparing " + pierLabel(pier) + ". Stay close.")
    this.publish()
  }

  /** Finishes or stops timed station jobs. Leaving the station, losing the crate, a closure or a jam stops a job. */
  private advanceJobs(now: number) {
    for (const player of this.players.values()) {
      const job = player.job
      if (!job) continue
      const reply = (text: string) => {
        const client = this.clients.find((candidate) => this.players.get(candidate.sessionId) === player)
        if (client) this.notice(client, text)
      }
      const pier = stationPier(job.station)
      const check = job.action === "check" || job.action === "quick" || job.action === "full"
      const pierWork = job.action !== "repair" && !check
      const stopped = !player.online || player.departed || pierWork && pier !== null && this.closure?.pier === pier ||
        !within(player.position, stationPoint(this.layout, job.station)) || (job.action === "load" || check) && player.carry !== job.crate ||
        (job.action === "load" || job.action === "prep" || check) && this.jammed(job.station, now) ||
        job.action === "repair" && !this.jammed(job.station, now)
      if (stopped) {
        player.job = null
        const done = job.action === "repair" && !this.jammed(job.station, now)
        reply(done ? "Someone already repaired it."
          : { load: "Loading", prep: "Preparing", jam: "Working", repair: "Repairing", check: "Inspecting", quick: "Inspecting", full: "Inspecting" }[job.action] + " stopped.")
        this.publish()
      } else if (now >= job.until) {
        player.job = null
        if (check) {
          if (job.action === "check") this.weigh(player, this.cargo[job.crate!], reply)
          else this.finishCheck(player, this.cargo[job.crate!], job.action as "quick" | "full", reply)
        } else if (job.action === "prep") {
          this.prepared[pier!] = now + PREPARED_MS
          this.track("pier_prepared", { pier: pier! }, player)
          this.tell("prepared", player, null, pier)
          reply(pierLabel(pier!) + " is prepared. Crates load there instantly for a while.")
          this.publish()
        } else if (job.action === "jam") {
          this.completeJam(player, job.station, now, reply)
        } else if (job.action === "repair") {
          this.completeRepair(player, job.station, now, reply)
        } else {
          this.completeLoad(player, this.cargo[job.crate!], pier!, reply)
          if (this.phase === "results") return
        }
      }
    }
  }

  // E2 station jam. The departure clock time a jam is logged against, so an M2 pause never shows in the log.
  private gameMs(now: number) {
    return Math.max(0, ROUND_MS - (this.roundEnd - now))
  }

  private jammed(station: StationId, now = this.now()) {
    return (this.jams[station]?.until ?? 0) > now
  }

  /** Ends a jam and closes its station-log window. `to` is on the departure clock. */
  private closeJam(station: StationId, to: number) {
    this.jams[station] = null
    const open = this.stationLog.filter((entry) => entry.station === station && entry.to === null).at(-1)
    if (open) open.to = to
  }

  private expireJams(now: number) {
    for (const station of STATIONS) {
      const jam = this.jams[station]
      if (jam && now >= jam.until) {
        this.closeJam(station, jam.from + this.jamMs)
        this.publish()
      }
    }
  }

  /** The Smuggler starts a short job at a station with empty hands. It looks like any other work at that station. */
  private startJam(player: Player, reply: Reply) {
    const plan = SABOTAGE_PLANS[this.sabotage]
    const now = this.now()
    if (player.role !== "smuggler" || plan.jamCost === null) {
      return this.refuse(reply, "jam", "wrong_role", "Nothing to do here.", player)
    }
    const station = stationAt(this.layout, player.position)
    if (!station) return this.refuse(reply, "jam", "wrong_station", "Move closer to a station.", player)
    if (player.carry !== null) return this.refuse(reply, "jam", "hands_full", "Set your crate down first.", player)
    if (this.jammed(station, now)) return this.refuse(reply, "jam", "already_jammed", "Already jammed.", player)
    const pier = stationPier(station)
    if (pier && this.closure?.pier === pier) {
      return this.refuse(reply, "jam", "pier_closed", pierLabel(pier) + " is temporarily closed.", player)
    }
    if (player.charges < plan.jamCost) return this.refuse(reply, "jam", "no_charges", "Nothing to do here.", player)
    if (now < this.jamReadyAt) return this.refuse(reply, "jam", "jam_cooldown", "Not yet. Give it a few seconds.", player)
    player.job = { action: "jam", station, until: now + JAM_ACT_MS, crate: null }
    reply("Working at " + STATION_LABELS[station] + ". Stay close.")
    this.publish()
  }

  private completeJam(player: Player, station: StationId, now: number, reply: Reply) {
    const plan = SABOTAGE_PLANS[this.sabotage]
    if (plan.jamCost === null || player.charges < plan.jamCost || now < this.jamReadyAt || this.jammed(station, now)) {
      this.publish()
      return
    }
    player.charges -= plan.jamCost
    this.jamReadyAt = now + this.jamCooldownMs
    const from = this.gameMs(now)
    this.jams[station] = { from, until: now + this.jamMs }
    this.stationLog.push({ station, from, to: null })
    this.track("station_jam", { station }, player)
    this.tell("jammed", player, null, stationPier(station), station)
    reply("Done. " + capital(STATION_LABELS[station]) + " is jammed.")
    this.publish()
  }

  /** Anyone can repair a jam, with or without a crate in hand. */
  private startRepair(player: Player, reply: Reply) {
    const station = stationAt(this.layout, player.position)
    if (!station) return this.refuse(reply, "repair", "wrong_station", "Move closer to a station.", player)
    if (!this.jammed(station)) return this.refuse(reply, "repair", "not_jammed", "Nothing to repair here.", player)
    player.job = { action: "repair", station, until: this.now() + REPAIR_MS, crate: null }
    reply("Repairing " + STATION_LABELS[station] + ". Stay close.")
    this.publish()
  }

  private completeRepair(player: Player, station: StationId, now: number, reply: Reply) {
    const jam = this.jams[station]
    if (!jam || jam.until <= now) return
    this.closeJam(station, this.gameMs(now))
    this.track("station_repair", { station, ms: Math.max(0, Math.round(this.jamMs - (jam.until - now))) }, player)
    this.tell("repaired", player, null, stationPier(station), station)
    reply(capital(STATION_LABELS[station]) + " works again.")
    this.publish()
  }

  /** What an audit reads from the station log: time windows at the closed pier and the Weighhouse, never who. */
  private stationReport(pier: Pier | null) {
    if (this.sabotage !== "jam" || !pier) return ""
    const clock = (ms: number) => Math.floor(ms / 60_000) + ":" + String(Math.floor(ms / 1_000) % 60).padStart(2, "0")
    const lines = [pierStation(pier), "weighhouse" as StationId].flatMap((station) => {
      const windows = this.stationLog.filter((entry) => entry.station === station)
        .map((entry) => entry.to === null ? "from " + clock(entry.from) + ", still jammed" : clock(entry.from) + " to " + clock(entry.to))
      return windows.length ? [capital(STATION_LABELS[station]) + " log: jammed " + windows.join(", ")] : []
    })
    return " " + (lines.length ? lines.join(". ") + "." : "No jams are logged at " + pierLabel(pier) + " or the Weighhouse.")
  }

  /**
   * Tells the carrier when the pause state of their carry time changes (the client counts down on its own between views), and
   * warns them once when 8 s are left. The warning is a notice, so it is text and reaches screen readers through the toast.
   */
  private watchCarry(player: Player, now: number) {
    const pause = this.carryPause(player)
    const paused = pause !== null
    if (pause === "scale" && !player.bot) player.stats.pausedMs += TICK_MS
    if (paused !== player.carryPaused) {
      player.carryPaused = paused
      this.publish()
    }
    if (!paused && !player.carryWarned && player.carryUntil - now <= CARRY_WARN_MS && player.carryUntil > now) {
      player.carryWarned = true
      const client = this.clients.find((candidate) => this.players.get(candidate.sessionId) === player)
      if (client) this.notice(client, "Your crate goes back to the Warehouse in " + Math.ceil((player.carryUntil - now) / 1_000) + " s. Load it or drop it.")
    }
  }

  private releaseCargo(player: Player, backToWarehouse: boolean) {
    if (player.carry === null) return
    const crate = this.cargo[player.carry]
    crate.position = backToWarehouse ? this.layout.cargoSlots[crate.id] : player.position
    crate.carrier = null
    if (backToWarehouse && this.arrival === "warehouse") crate.arrived = false
    player.carry = null
    player.carryWarned = false
  }

  private shareEvidence(player: Player) {
    const found = player.found
    if (this.phase !== "shift" || !found || this.evidence.some((item) =>
      item.crate === found.crate && item.pier === found.pier)) return
    this.evidence.push(found)
    this.track("evidence_shared", { crate: found.crate }, player)
    this.tell("shared", player, found.crate, found.pier)
    player.sharedFindings++
    this.publish()
  }

  private startAudit(reply: Reply) {
    // B2: a quick-checked crate already aboard is public, so it is grounds to call an audit without shared evidence.
    if (this.phase !== "shift" || this.auditUsed || !this.evidence.length && !this.quickAboard()) return
    if (this.investigation !== "M0") return this.startMeeting(reply)
    if (this.roundEnd - this.now() <= AUDIT_MS) {
      return this.refuse(reply, "audit", "no_time_for_audit", "There is not enough time left for an audit.")
    }
    this.auditUsed = true
    this.stopJobs()
    this.phase = "audit"
    this.auditBegan = this.now()
    this.auditEnd = this.auditBegan + AUDIT_MS
    for (const player of this.players.values()) player.mask = 0
    this.track("audit_called", { variant: "M0" })
    this.publish()
  }

  private vote(player: Player, pier: unknown) {
    if (pier !== "west" && pier !== "east" || player.vote) return false
    if (this.phase === "meeting") {
      if (this.meeting?.stage !== "voting" || !this.meeting.eligible.has(player.slot)) return false
      player.vote = pier
      this.track("audit_vote", undefined, player)
      this.advanceMeeting(this.now())
      return true
    }
    if (this.phase !== "audit" || this.now() >= this.auditEnd) return false
    player.vote = pier
    this.track("audit_vote", undefined, player)
    if ([...this.players.values()].every((candidate) => !candidate.online || candidate.vote)) {
      this.resolveAudit()
    }
    return true
  }

  /** Investigations stop work, so timed pier jobs are cancelled rather than finishing in the background. */
  private stopJobs() {
    this.dockWork.cancelUnloading()
    for (const player of this.players.values()) player.job = null
  }

  // C0 Harbor Meeting: discussion, then voting, then a short result, then the shift resumes.
  private startMeeting(reply: Reply) {
    const now = this.now()
    // With the clock running (M1) the whole meeting must fit before departure.
    if (this.investigation === "M1" && this.roundEnd - now <= MEETING_MS) {
      return this.refuse(reply, "audit", "no_time_for_audit", "There is not enough time left for a Harbor Meeting.")
    }
    this.auditUsed = true
    this.stopJobs()
    this.phase = "meeting"
    this.meeting = {
      id: randomUUID(), stage: "discussion", began: now, stageEnd: now + MEETING_DISCUSSION_MS, pier: null,
      claims: [], seq: 0, seats: new Map(),
      eligible: new Set([...this.players.values()].filter((player) => !player.departed).map((player) => player.slot)),
    }
    for (const player of this.players.values()) {
      player.mask = 0
      player.vote = null
    }
    this.track("audit_called", { variant: this.investigation })
    this.publish()
  }

  /**
   * Quick claims (C0b). The author is the sender's seat. The claim is checked for shape and
   * room references only, never for truth. Every attempt costs a rate-limit token, so invalid
   * or retried traffic is capped too. A repeated message ID gets its first answer again.
   */
  private claim(player: Player, payload: unknown): ClaimAck | null {
    const request = typeof payload === "object" && payload !== null ? payload as Record<string, unknown> : null
    const clientMsgId = request?.clientMsgId
    if (typeof clientMsgId !== "string" || !/^[A-Za-z0-9_-]{1,40}$/.test(clientMsgId)) return null
    const meeting = this.meeting
    if (this.phase !== "meeting" || !meeting || meeting.stage === "result" || request?.meetingId !== meeting.id ||
      !meeting.eligible.has(player.slot)) return { clientMsgId, ok: false, reason: "closed" }
    const now = this.now()
    const seat = meeting.seats.get(player.slot) ?? { tokens: CLAIM_BURST, at: now, accepted: 0, answers: new Map() }
    meeting.seats.set(player.slot, seat)
    const previous = seat.answers.get(clientMsgId)
    if (previous) return previous
    if (seat.answers.size >= CLAIMS_PER_SEAT * 3) return { clientMsgId, ok: false, reason: "limit" }
    seat.tokens = Math.min(CLAIM_BURST, seat.tokens + (now - seat.at) / CLAIM_REFILL_MS)
    seat.at = now
    let answer: ClaimAck
    if (seat.tokens < 1) {
      answer = { clientMsgId, ok: false, reason: "rate_limited" }
    } else {
      seat.tokens -= 1
      const claim = JSON.stringify(payload).length <= 1_024 ? this.checkClaim(request?.claim, player) : null
      if (!claim) answer = { clientMsgId, ok: false, reason: "invalid" }
      else if (seat.accepted >= CLAIMS_PER_SEAT) answer = { clientMsgId, ok: false, reason: "limit" }
      else {
        seat.accepted++
        meeting.claims.push({ seq: ++meeting.seq, authorSlot: player.slot, atMeetingMs: Math.round(now - meeting.began), claim })
        if (meeting.claims.length > CLAIM_HISTORY) meeting.claims.splice(0, meeting.claims.length - CLAIM_HISTORY)
        this.track("claim_sent", { kind: claim.kind }, player)
        answer = { clientMsgId, ok: true }
        this.publish()
      }
    }
    seat.answers.set(clientMsgId, answer)
    return answer
  }

  /** Returns a clean copy of a well-formed claim that names real seats, places and crates, or null. */
  private checkClaim(value: unknown, author: Player): Claim | null {
    if (typeof value !== "object" || value === null) return null
    const claim = value as Record<string, unknown>
    const kind = CLAIM_KINDS.find((entry) => entry === claim.kind)
    const places: unknown[] = placesFor(this.layout.id)
    const seat = (slot: unknown) => typeof slot === "number" && slot !== author.slot &&
      [...this.players.values()].some((player) => player.slot === slot && !player.departed)
    const place = places.includes(claim.placeId) ? claim.placeId as PlaceId : null
    const keys = Object.keys(claim).sort().join(",")
    switch (kind) {
      case "saw":
        return keys === "kind,placeId,subjectSlot" && seat(claim.subjectSlot) && place
          ? { kind, subjectSlot: claim.subjectSlot as number, placeId: place } : null
      case "was_at":
      case "need_witness":
        return keys === "kind,placeId" && place ? { kind, placeId: place } : null
      case "cargo_mismatch":
        return keys === "crateId,kind" && Number.isInteger(claim.crateId) && (claim.crateId as number) >= 0 &&
          (claim.crateId as number) < this.cargo.length ? { kind, crateId: claim.crateId as number } : null
      case "suspect":
        return keys === "kind,subjectSlot" && seat(claim.subjectSlot) ? { kind, subjectSlot: claim.subjectSlot as number } : null
      default:
        return null
    }
  }

  private advanceMeeting(now: number) {
    const meeting = this.meeting
    if (!meeting) return
    if (meeting.stage === "discussion" && now >= meeting.stageEnd) {
      meeting.stage = "voting"
      meeting.stageEnd = now + MEETING_VOTE_MS
      this.publish()
    } else if (meeting.stage === "voting") {
      // Early finish once every connected eligible seat has voted. Disconnected seats abstain.
      const waiting = [...this.players.values()].some((player) =>
        meeting.eligible.has(player.slot) && player.online && !player.departed && player.vote === null)
      if (now < meeting.stageEnd && waiting) return
      const ballots = [...this.players.values()].filter((player) => meeting.eligible.has(player.slot)).map((player) => player.vote)
      const { pier, outcome, logHit, report } = this.tally(ballots)
      if (pier && logHit) this.recallSmuggled(pier)
      if (this.port) this.portRecall()
      meeting.pier = pier
      this.auditReport = report
      this.track("audit_resolved", { outcome, logHit, variant: this.investigation })
      meeting.stage = "result"
      meeting.stageEnd = now + MEETING_RESULT_MS
      this.publish()
    } else if (meeting.stage === "result" && now >= meeting.stageEnd) {
      this.resumeAfterMeeting(now)
    }
  }

  /** Back to work from the same positions. Deadlines move once, by the meeting's length. */
  private resumeAfterMeeting(now: number) {
    const meeting = this.meeting!
    const elapsed = now - meeting.began
    const paused = this.investigation === "M2"
    if (paused) {
      this.roundEnd += elapsed
      for (const crate of this.cargo) if (!crate.arrived) crate.arriveAt += elapsed
      if (this.port) this.port.nextArrivalAt += elapsed
      this.dockWork.postpone(elapsed)
      for (const pier of PIERS_LIST) if (this.prepared[pier] > meeting.began) this.prepared[pier] += elapsed
      if (this.tide && (this.tide.stage === "pending" || this.tide.stage === "warned")) {
        this.tide.warnAt += elapsed
        this.tide.startAt += elapsed
      }
      for (const station of STATIONS) {
        const jam = this.jams[station]
        if (jam && jam.until > meeting.began) jam.until += elapsed
      }
      if (this.jamReadyAt > meeting.began) this.jamReadyAt += elapsed
    }
    for (const player of this.players.values()) {
      // Carry time is protected in both variants, as in the pier audit.
      if (player.carry !== null) player.carryUntil += elapsed
      if (paused && player.pickupHold) player.pickupHold.until += elapsed
      if (paused) player.bot?.postpone(elapsed)
      player.mask = 0
      player.movedAt = 0
    }
    // The closure starts when work resumes, not while players read the result.
    if (meeting.pier) this.closure = { pier: meeting.pier, until: now + CLOSURE_MS }
    this.tell("meeting", null, null, meeting.pier)
    this.meeting = null
    this.phase = "shift"
    this.publish()
  }

  private tally(ballots: (Pier | null)[]) {
    const west = ballots.filter((pier) => pier === "west").length
    const east = ballots.filter((pier) => pier === "east").length
    if (west === east) {
      return {
        pier: null, outcome: west === 0 ? "none" as const : "tie" as const, logHit: false,
        report: west === 0 ? "No votes were cast. Both piers remain open." : "The vote tied. Both piers remain open.",
      }
    }
    const pier: Pier = west > east ? "west" : "east"
    const found = [...this.sealLog[pier]]
    return {
      pier, outcome: "closed" as const, logHit: found.length > 0,
      report: (found.length
        ? pierLabel(pier) + " log confirms seal changes on " + found.map((id) => "crate " + (id + 1)).join(", ") + "."
        : pierLabel(pier) + " log shows no seal changes.") + this.stationReport(pier),
    }
  }

  private resolveAudit() {
    const now = this.now()
    for (const player of this.players.values()) {
      if (player.carry !== null) player.carryUntil += now - this.auditBegan
    }
    const votes = [...this.players.values()].map((player) => player.vote)
    const west = votes.filter((pier) => pier === "west").length
    const east = votes.filter((pier) => pier === "east").length
    let outcome: "closed" | "tie" | "none" = "none"
    let logHit = false
    if (west === east) {
      outcome = west === 0 ? "none" : "tie"
      this.auditReport = west === 0 ? "No votes were cast. Both piers remain open." : "The vote tied. Both piers remain open."
    } else {
      const pier = west > east ? "west" : "east"
      this.closure = { pier, until: now + CLOSURE_MS }
      const found = [...this.sealLog[pier]]
      outcome = "closed"
      logHit = found.length > 0
      if (logHit) this.recallSmuggled(pier)
      this.auditReport = (found.length
        ? pierLabel(pier) + " log confirms seal changes on " + found.map((id) => "crate " + (id + 1)).join(", ") + "."
        : pierLabel(pier) + " log shows no seal changes.") + this.stationReport(pier)
    }
    if (this.port) this.portRecall()
    this.track("audit_resolved", { outcome, logHit, variant: "M0" })
    this.tell("audit", null, null, this.closure && outcome === "closed" ? this.closure.pier : null)
    this.auditEnd = 0
    this.phase = "shift"
    this.publish()
  }

  private quickAboard() {
    if (this.port) return this.port.quickAboard > 0
    return this.scale === "checks" && this.cargo.some((crate) => crate.loaded && crate.check === "quick")
  }

  /**
   * B2 recovery: when an audit or meeting closes a pier and that pier's seal log shows swaps, every smuggled crate
   * from that log is recalled. It goes back to the Warehouse unloaded with its check cleared, so the Crew must
   * inspect it fully and load it again. The recall is on the round story.
   */
  private recallSmuggled(pier: Pier) {
    for (const id of this.sealLog[pier]) {
      const crate = this.cargo[id]
      if (!crate.loaded || !crate.smuggled) continue
      crate.loaded = false
      crate.smuggled = false
      crate.checked = false
      crate.check = "none"
      crate.carrier = null
      crate.position = this.layout.cargoSlots[crate.id]
      this.tell("recalled", null, crate.id, pier)
    }
  }

  /** Port shift: the ship leaves. The Crew needs the quota of verified orders after the smuggled crates are counted against it. */
  private departPort() {
    const port = this.port!
    const honest = port.served - port.smuggledAboard
    const net = honest - PORT_SMUGGLED_PENALTY * port.smuggledAboard
    const quota = portQuota(this.players.size, this.layout.id)
    const winner: Role = net >= quota ? "crew" : "smuggler"
    const smuggled = port.smuggledAboard > 0
      ? " " + port.smuggledAboard + " smuggled " + (port.smuggledAboard === 1 ? "crate" : "crates") + " aboard counted for nothing and cost " + PORT_SMUGGLED_PENALTY * port.smuggledAboard + " more."
      : ""
    const reason = (winner === "crew"
      ? "The ship left with " + net + " verified orders, " + (net === quota ? "exactly the " : "above the ") + quota + " needed."
      : "The ship left with " + net + " verified orders, short of the " + quota + " needed.") + smuggled
    this.finishRound(winner, reason)
  }

  /**
   * Port shift: the audit reads the harbour log of both piers. Every smuggled crate aboard is recalled, whatever the
   * vote decided (the vote only chooses which pier is closed). It leaves the ship, stops counting as served, and returns
   * to the Warehouse as an order with its swapped seal, so the Crew must fully check it and load it again.
   */
  private portRecall() {
    const port = this.port!
    const now = this.now()
    for (const entry of port.aboard.filter((item) => item.smuggled)) {
      port.aboard.splice(port.aboard.indexOf(entry), 1)
      port.served--
      port.smuggledAboard--
      port.quickAboard--
      port.recalled++
      if (entry.swappedAt) port.returns.push({ pier: entry.swappedAt, seal: entry.seal })
      this.tell("recalled", null, entry.crate, entry.swappedAt)
    }
    void now
  }

  /** Gives every order that has been aboard long enough its slot back, with the next order. */
  private advancePort(now: number) {
    const port = this.port
    if (!port || this.phase !== "shift") return
    const gap = portGapMs(this.players.size)
    for (const crate of this.cargo) {
      if (!crate.loaded || now < crate.loadedAt + PORT_RECYCLE_MS) continue
      crate.loaded = false
      crate.carrier = null
      crate.position = this.layout.cargoSlots[crate.id]
      crate.checked = false
      crate.check = "none"
      crate.smuggled = false
      crate.alteredAt = null
      crate.seal = crate.expectedSeal
      crate.destination = this.orders === "manifest" ? this.chooseReplacement() : null
      this.sealLog.west.delete(crate.id)
      this.sealLog.east.delete(crate.id)
      for (const player of this.players.values()) if (player.pickupHold?.crate === crate.id) player.pickupHold = null
      const returned = port.returns.shift()
      if (returned) {
        // A recalled crate comes back at once, with the seal that was swapped, and must be fully checked.
        crate.seal = returned.seal
        crate.alteredAt = returned.pier
        crate.arrived = this.arrival !== "warehouse"
        crate.arriveAt = now
      } else {
        crate.arrived = false
        crate.arriveAt = Math.max(now, port.nextArrivalAt)
        port.nextArrivalAt = crate.arriveAt + gap
      }
      this.publish()
    }
  }

  private finishRound(winner: Role, reasonOverride?: string) {
    const smuggled = this.cargo.some((crate) => crate.smuggled)
    const smuggler = [...this.players.values()].find((player) => player.role === "smuggler")
    const wasActive = this.phase === "shift" || this.phase === "audit" || this.phase === "meeting"
    this.dockWork.cancelUnloading()
    this.phase = "results"
    this.result = {
      winner,
      smuggler: smuggler?.name ?? "Unknown",
      reason: reasonOverride ?? (winner === "crew"
        ? "The crew loaded all " + this.cargo.length + " verified crates before the ship left."
        : smuggled
          ? "The ship left with a swapped crate aboard. It only had a quick check, so nobody verified its seal."
          : "The ship left before the crew could load all " + this.cargo.length + " verified crates."),
      story: this.story,
    }
    if (wasActive) {
      const port = this.port
      const quota = port ? portQuota(this.players.size, this.layout.id) : undefined
      const honest = port ? port.served - port.smuggledAboard : 0
      this.track("round_end", {
        winner,
        delivered: port ? port.served : this.cargo.filter((crate) => crate.loaded).length,
        durationMs: Math.round(this.now() - this.roundStartedAt),
        flow: this.flow,
        ...(port && quota !== undefined && {
          quota, served: port.served, net: honest - PORT_SMUGGLED_PENALTY * port.smuggledAboard, smuggled: port.smuggledAboard,
          cause: winner === "crew" ? "quota_met" as const : port.smuggledAboard > 0 && honest >= quota ? "smuggled" as const : "quota_missed" as const,
          pace: portPace(port.served, quota, 0).state as "on" | "close" | "behind", audit: this.auditUsed, recalled: port.recalled,
        }),
      })
      for (const player of this.players.values()) {
        if (player.bot || !player.role) continue
        const { stats } = player
        this.track("seat_summary", {
          role: player.role, onlineS: Math.round(stats.onlineMs / 1_000), idleS: Math.round(stats.idleMs / 1_000),
          ...(stats.firstActionMs !== null && { firstActionS: Math.round(stats.firstActionMs / 1_000) }),
          pickups: stats.pickups, quickChecks: stats.quickChecks, fullChecks: stats.fullChecks, loads: stats.loads, swaps: stats.swaps,
          found: stats.found, shared: stats.shared, claims: stats.claims, votes: stats.votes, preps: stats.preps, jams: stats.jams,
          repairs: stats.repairs, expiries: stats.expiries, pausedS: Math.round(stats.pausedMs / 1_000),
        } as TelemetryFields["seat_summary"], player)
      }
    }
    this.setSimulationInterval()
    this.publish()
  }

  private rematch(client: Client) {
    if (this.phase !== "results" || this.players.get(client.sessionId)?.slot !== this.host) return
    this.track("rematch")
    for (const [id, player] of this.players) {
      if (player.departed) this.players.delete(id)
      player.ready = player.bot !== null
      player.role = null
      player.carry = null
      player.found = null
      player.vote = null
    }
    this.phase = "lobby"
    this.dockWork = new HarborWork()
    this.cargo = prepareCargo(this.layout)
    this.port = null
    this.evidence = []
    this.story = []
    this.auditUsed = false
    this.meeting = null
    this.auditReport = null
    this.closure = null
    this.tide = null
    this.jams = { weighhouse: null, west_pier: null, east_pier: null }
    this.jamReadyAt = 0
    this.stationLog = []
    this.result = null
    this.roundEnd = 0
    this.auditEnd = 0
    this.unlock()
    this.roundId = null
    this.syncBotSeats()
    this.publish()
  }
}
