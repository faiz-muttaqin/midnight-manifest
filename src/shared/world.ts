export type Point = { x: number; z: number }
export type Pier = "west" | "east"
export type Seal = "Square" | "Triangle" | "Circle"
export type LayoutId = "compact" | "canals"

export const TICK_MS = 50
/** How long a seat may carry one crate before it goes back to the Warehouse, and when the carrier is warned (G0 1g.2). */
export const CARRY_MS = 24_000
export const CARRY_WARN_MS = 8_000
export const MAX_PLAYERS = 8
export const ROUND_MS = 6 * 60 * 1_000
/** Shared role intro before every shift. The departure clock, movement and bots all start when it ends. */
export const INTRO_MS = 3_000
export const AUDIT_MS = 25_000
export const CLOSURE_MS = 20_000

/**
 * Investigation variants (experiment C0). M0 is the current pier audit and the default.
 * M1 is a Harbor Meeting while the departure clock keeps running; M2 pauses every gameplay
 * timer for the meeting. Each round allows one audit or one meeting, never both.
 */
export type InvestigationId = "M0" | "M1" | "M2"
export const INVESTIGATIONS: readonly InvestigationId[] = ["M0", "M1", "M2"]
export const MEETING_DISCUSSION_MS = 45_000
export const MEETING_VOTE_MS = 15_000
export const MEETING_RESULT_MS = 2_000
export const MEETING_MS = MEETING_DISCUSSION_MS + MEETING_VOTE_MS + MEETING_RESULT_MS

/**
 * Job variants (experiment B2). `standard` loads instantly. `prep` makes loading at an
 * unprepared pier a 3 s job at the pier, and lets anyone with empty hands prepare a pier
 * (3 s) so it loads instantly for the next 40 s. Help is optional: an unprepared pier still works.
 */
export type JobsId = "standard" | "prep" | "sorting"
export const JOBS: readonly JobsId[] = ["standard", "prep", "sorting"]
export const PREP_MS = 3_000
export const PREPARED_MS = 40_000
export const SLOW_LOAD_MS = 3_000

/**
 * Sabotage variants (experiment E2). `seals` is the current default: two seal swaps. `jam` adds a
 * station jam on a point budget: the Smuggler spends 4 points, a swap costs 2 and a jam costs 1, so the
 * old plan (two swaps) is still available. A jam is a short job at a station with empty hands. It
 * refuses that station's action for JAM_MS unless anyone repairs it (REPAIR_MS, any role, any hands).
 * One cooldown covers the Smuggler's jams, so a station cannot be held for the whole shift.
 */
export type SabotageId = "seals" | "jam"
export const SABOTAGES: readonly SabotageId[] = ["seals", "jam"]
export const SABOTAGE_PLANS: Record<SabotageId, { budget: number; swapCost: number; jamCost: number | null }> = {
  seals: { budget: 2, swapCost: 1, jamCost: null },
  jam: { budget: 4, swapCost: 2, jamCost: 1 },
}
export const JAM_MS = 20_000
export const JAM_ACT_MS = 2_000
export const REPAIR_MS = 3_000
export const JAM_COOLDOWN_MS = 25_000
/** Seal swaps a Smuggler can still make with this many points. */
export function swapsLeft(sabotage: SabotageId, points: number) {
  return Math.floor(points / SABOTAGE_PLANS[sabotage].swapCost)
}

/** Stations that can jam. Stamp tables are not jammable: they stay the place for a swap. */
export type StationId = "weighhouse" | "west_pier" | "east_pier"
export const STATIONS: readonly StationId[] = ["weighhouse", "west_pier", "east_pier"]
export const STATION_LABELS: Record<StationId, string> = {
  weighhouse: "the Weighhouse scale", west_pier: "West Pier", east_pier: "East Pier",
}
export function pierStation(pier: Pier): StationId {
  return pier === "west" ? "west_pier" : "east_pier"
}
export function stationPier(station: StationId): Pier | null {
  return station === "west_pier" ? "west" : station === "east_pier" ? "east" : null
}
export function stationPoint(layout: MarketLayout, station: StationId): Point {
  return station === "weighhouse" ? layout.weighhouse : layout.piers[stationPier(station)!]
}
export function stationAt(layout: MarketLayout, position: Point): StationId | null {
  return STATIONS.find((station) => within(position, stationPoint(layout, station))) ?? null
}

/**
 * Cargo arrival (experiment G0, option O1). `start` is the default: every crate is at the Warehouse
 * when the shift begins. `waves` splits the crates across timed arrivals so there is work to
 * sequence over the shift. Total crates follow the cargo profile either way.
 */
export type ArrivalId = "start" | "waves" | "warehouse"
export const ARRIVALS: readonly ArrivalId[] = ["start", "waves", "warehouse"]
/** When each wave reaches the Warehouse, measured from the start of the shift (after the intro). */
export const WAVE_AT_MS: readonly number[] = [0, 80_000, 160_000]

/** Which wave a crate belongs to: crates split as evenly as possible, earlier waves taking the extra. */
export function waveOf(index: number, count: number) {
  const waves = WAVE_AT_MS.length
  const base = Math.floor(count / waves)
  const extra = count % waves
  let first = 0
  for (let wave = 0; wave < waves; wave++) {
    const size = base + (wave < extra ? 1 : 0)
    if (index < first + size) return wave
    first += size
  }
  return waves - 1
}

/**
 * Cargo orders (experiment G0, option O2). `any` is the default: a verified crate loads at either
 * open pier. `manifest` gives every crate a destination pier, and the other pier refuses it.
 */
export type OrdersId = "any" | "manifest"
export const ORDERS: readonly OrdersId[] = ["any", "manifest"]

/**
 * Harbour events (experiment P6, option O5). `none` is the default. `tide` adds one public, seeded tide
 * window per shift: a warning, then one pier is closed for a short time. The server owns the schedule, so
 * no seat can trigger or delay it. Crates in hand stay valid and the pier reopens by itself.
 */
export type HarbourId = "none" | "tide"
export const HARBOURS: readonly HarbourId[] = ["none", "tide"]
/** How far ahead the HUD warns, and how long the pier stays closed. */
export const TIDE_WARN_MS = 20_000
export const TIDE_CLOSE_MS = 15_000
/** The closure starts between these times after the shift begins, so never in the first 30 s and never near departure. */
export const TIDE_EARLIEST_MS = 30_000
export const TIDE_LATEST_MS = 120_000

/**
 * Weighhouse variants (experiment G0, card P3, step B1). `single` is the default: an instant inspection with no
 * limit on how many seats use the Weighhouse at once. `shared` serves one crate at a time: an inspection is a
 * timed job at the scale (fictional duration), seats wait for a free scale, and the result is the same as before.
 */
export type ScaleId = "single" | "shared" | "checks"
export const SCALES: readonly ScaleId[] = ["single", "shared", "checks"]
export const SCALE_CHECK_MS = 2_000
/**
 * B2 (`checks`): the shared scale with two kinds of check. A quick check (1 s) lets a crate load without verifying
 * its seal. A full check (3 s) verifies it as the Standard inspection does. See docs/g0-pacing-report.md for the
 * scoring and goal contract: a swapped crate loaded after only a quick check is smuggled aboard.
 */
export const QUICK_CHECK_MS = 1_000
export const FULL_CHECK_MS = 3_000

/**
 * Shift flow (experiment G0 step 1g, the "Port shift" profile). `classic` is the default: the ship leaves the
 * moment the last crate is loaded. `port` runs to departure. Orders keep arriving at the Warehouse at a rate set
 * per seat, a loaded order is replaced by a new one, and the Crew wins by serving a quota of verified orders by
 * departure. A smuggled crate aboard is worth nothing and costs PORT_SMUGGLED_PENALTY orders. See
 * docs/g0-pacing-report.md for the scoring and goal contract.
 */
export type FlowId = "classic" | "port"
export const FLOWS: readonly FlowId[] = ["classic", "port"]
/** Order arrivals per seat per minute, an upper limit: a new order arrives at most this fast. */
export const PORT_RATE_PER_SEAT = 4.5
/** Crate slots in play, so open orders per seat stay near 1.0 to 1.5 (never more than the Warehouse holds). */
export function portSlots(seats: number) {
  return Math.min(MAX_PLAYERS, Math.max(4, Math.ceil(seats * 1.25)))
}
/** Orders at the Warehouse when the shift starts. */
export function portStartOpen(seats: number) {
  return Math.min(portSlots(seats), Math.max(3, Math.ceil(seats * .75)))
}
/** Milliseconds between order arrivals. */
export function portGapMs(seats: number) {
  return Math.round(60_000 / (PORT_RATE_PER_SEAT * seats))
}
/**
 * Verified orders the Crew must have served by departure, by seat count and layout. Each value is the median clean
 * (honest) throughput of the simulated bot Crew (Normal, the Port shift preset, cooperative human proxy) minus 4. One smuggled
 * crate costs 4 (it adds one to the count, and counts for nothing and costs 3 more), so a Crew that serves normally just
 * absorbs one. Recalibrated in 1g.3 on the fixed order stream (each replacement order is West or East with equal chance; before
 * that every replacement was West, which made the East leg rare). Measured at 4, 6 and 8 seats; 5 and 7 are the midpoint
 * rounded up, 3 is three quarters of the 4-seat value and 2 is half of it less 2. Those are not measured. Calibrated to bots,
 * like the table it replaces: a hypothesis to recalibrate with human sessions.
 */
export const PORT_QUOTA: Record<LayoutId, Record<number, number>> = {
  canals: { 2: 29, 3: 46, 4: 61, 5: 81, 6: 100, 7: 111, 8: 122 },
  compact: { 2: 41, 3: 64, 4: 85, 5: 111, 6: 137, 7: 151, 8: 164 },
}
export function portQuota(seats: number, layout: LayoutId) {
  return PORT_QUOTA[layout][Math.min(8, Math.max(2, seats))]
}
/**
 * Checks the Weighhouse runs at once in a Port shift (1g.1). One scale gave a queue p90 of 10.6 s, above the 8 s target, and
 * capped throughput so hard at 6 and 8 seats that more seats served no more orders. Two scales bring the p90 under 4 s, and
 * the quick or full choice is unchanged. The quota table above was recalibrated for it.
 */
export const PORT_SCALE_CAPACITY = 2

/**
 * Pace against the quota (1g.1), for the HUD. It needs 30 s of shift to say anything. "on" projects at least the quota at the
 * current rate, "close" within 10% of it, "behind" less. The rate is orders served per second of shift, so a paused meeting
 * (the clock stands still) does not distort it. A projection, not a promise: the rate changes during a shift.
 */
export type PortPace = { state: "early" | "on" | "close" | "behind"; projected: number }
export function portPace(served: number, quota: number, clockMs: number): PortPace {
  const elapsed = ROUND_MS - clockMs
  if (elapsed < 30_000) return { state: "early", projected: 0 }
  const projected = Math.round(served / elapsed * ROUND_MS)
  return { state: projected >= quota ? "on" : projected >= quota * .9 ? "close" : "behind", projected }
}

/** Each smuggled crate aboard counts for nothing and also costs this many verified orders. */
export const PORT_SMUGGLED_PENALTY = 3
/** A loaded order stays on its boat this long, then its slot takes the next order. */
export const PORT_RECYCLE_MS = 1_500

/** Static places a quick claim can name (C0b). Live positions are never offered. */
export type PlaceId = "warehouse" | "weighhouse" | "west_pier" | "east_pier" | "west_stamp" | "east_stamp" |
  "north_crossing" | "canal_walk"
const PLACE_LABELS: Record<PlaceId, string> = {
  warehouse: "the Warehouse", weighhouse: "the Weighhouse", west_pier: "West Pier", east_pier: "East Pier",
  west_stamp: "the West stamp table", east_stamp: "the East stamp table",
  north_crossing: "North Crossing", canal_walk: "Canal Walk",
}
export function placesFor(layout: LayoutId): PlaceId[] {
  const common: PlaceId[] = ["warehouse", "weighhouse", "west_stamp", "west_pier", "east_stamp", "east_pier"]
  return layout === "canals" ? [...common, "north_crossing", "canal_walk"] : common
}
export function placeLabel(place: PlaceId) {
  return PLACE_LABELS[place]
}
/** Quick-claim limits: a burst of 3, then one every 1.25 s; at most 20 per seat and 50 shown per meeting. */
export const CLAIM_BURST = 3
export const CLAIM_REFILL_MS = 1_250
export const CLAIMS_PER_SEAT = 20
export const CLAIM_HISTORY = 50
export const INTERACT_RANGE = 1.55
export const SPAWNS: Point[] = Array.from({ length: MAX_PLAYERS }, (_, slot) => ({
  x: (slot - 3.5) * 1.1,
  z: 3.9,
}))

export const MOVE = { up: 1, down: 2, left: 4, right: 8 } as const
const SPEED = 3.7
export const PLAYER_RADIUS = 0.24
export const BOUNDS = { minX: -9.4, maxX: 9.4, minZ: -5.6, maxZ: 5.6 }

export const CRATES: ReadonlyArray<{ seal: Seal; kg: number; position: Point }> = [
  { seal: "Square", kg: 12, position: { x: -2.9, z: -3.25 } },
  { seal: "Triangle", kg: 18, position: { x: 0, z: -3.25 } },
  { seal: "Circle", kg: 24, position: { x: 2.9, z: -3.25 } },
]

export type CrateSpec = { seal: Seal; kg: number; position: Point }
const SEALS: readonly Seal[] = ["Square", "Triangle", "Circle"]

/**
 * Cargo profiles. `baseline` is the original three crates. `scaled` (experiment B1) needs one
 * crate per seat, at least three. Crate IDs are stable indices; seal shapes repeat, so players
 * tell crates apart by number. The profile is fixed for a shift and its rematches.
 */
export type CargoProfileId = "baseline" | "scaled"
export const CARGO_PROFILES: readonly CargoProfileId[] = ["baseline", "scaled"]
export const MAX_CRATES = MAX_PLAYERS

export function cargoCount(profile: CargoProfileId, seats: number) {
  return profile === "scaled" ? Math.min(MAX_CRATES, Math.max(3, seats)) : 3
}

/** The first three slots are the baseline crates, so the baseline profile is unchanged. */
export function cargoFor(layout: MarketLayout, count: number): CrateSpec[] {
  return layout.cargoSlots.slice(0, count).map((position, index) => ({
    seal: SEALS[index % SEALS.length], kg: 12 + (index % 3) * 6 + Math.floor(index / 3) * 2, position,
  }))
}

export const WEIGHHOUSE: Point = { x: -6.15, z: -0.65 }
export const PIERS: Record<Pier, Point> = { west: { x: -6.8, z: 4.5 }, east: { x: 6.8, z: 4.5 } }
export const STAMPS: Record<Pier, Point> = { west: { x: -7.8, z: 1.8 }, east: { x: 7.8, z: 1.8 } }
export const PIERS_LIST = ["west", "east"] as const
export const OBSTACLES = [
  { x: -6.05, z: -2.7, w: 2.2, d: 1.2 },
  { x: 5.5, z: -2.85, w: 2.5, d: 1.55 },
  { x: -1.85, z: 0.95, w: 1.55, d: 0.75 },
  { x: 4.2, z: 0.2, w: 0.85, d: 1.45 },
]

type Obstacle = Point & { w: number; d: number; kind?: "canal" | "stall" }

export type MarketLayout = {
  id: LayoutId
  label: string
  bounds: typeof BOUNDS
  obstacles: readonly Obstacle[]
  crates: typeof CRATES
  /** Crate positions at the Warehouse, in order. Holds MAX_CRATES slots. */
  cargoSlots: readonly Point[]
  spawns: readonly Point[]
  warehouse: Point
  weighhouse: Point
  piers: typeof PIERS
  stamps: typeof STAMPS
}

const compact: MarketLayout = {
  id: "compact", label: "Compact market", bounds: BOUNDS, obstacles: OBSTACLES,
  crates: CRATES, spawns: SPAWNS, warehouse: { x: 0, z: -4.6 },
  cargoSlots: [
    ...CRATES.map((crate) => crate.position),
    { x: -1.45, z: -4.45 }, { x: 1.45, z: -4.45 }, { x: -4.35, z: -4.45 }, { x: 4.35, z: -4.45 }, { x: 0, z: -5.1 },
  ],
  weighhouse: WEIGHHOUSE, piers: PIERS, stamps: STAMPS,
}

const canals: MarketLayout = {
  id: "canals", label: "Canal market",
  bounds: { minX: -14, maxX: 14, minZ: -8.25, maxZ: 8.25 },
  obstacles: [
    { x: 0, z: -.9, w: 4.8, d: 5.3, kind: "canal" },
    { x: -6.8, z: -2.4, w: 2.6, d: 3.3, kind: "stall" },
    { x: 6.6, z: -1.85, w: 3.2, d: 3.5, kind: "stall" },
    { x: -5.3, z: 4.1, w: 2.6, d: 1.2, kind: "stall" },
    { x: 3.15, z: 3.8, w: 2.1, d: 1.5, kind: "stall" },
    { x: 9.7, z: -5.4, w: 2.6, d: 2, kind: "stall" },
  ],
  crates: CRATES.map((crate, index) => ({
    ...crate, position: { x: (index - 1) * 4.3, z: -6.4 },
  })),
  cargoSlots: [
    { x: -4.3, z: -6.4 }, { x: 0, z: -6.4 }, { x: 4.3, z: -6.4 },
    { x: -2.15, z: -7.3 }, { x: 2.15, z: -7.3 }, { x: -6.45, z: -6.4 }, { x: 6.45, z: -6.4 }, { x: -8.6, z: -6.4 },
  ],
  spawns: SPAWNS.map(({ x }) => ({ x, z: 5.9 })),
  warehouse: { x: 0, z: -7.6 },
  weighhouse: { x: -10.8, z: -.4 },
  piers: { west: { x: -10.2, z: 6.5 }, east: { x: 10.2, z: 6.5 } },
  stamps: { west: { x: -11.8, z: 3.5 }, east: { x: 11.8, z: 3.5 } },
}

export const DEFAULT_LAYOUT = canals
export const MARKET_LAYOUTS = [canals, compact] as const

export function getLayout(id: LayoutId): MarketLayout {
  return id === "canals" ? canals : compact
}

export function within(a: Point, b: Point, radius = INTERACT_RANGE) {
  return (a.x - b.x) ** 2 + (a.z - b.z) ** 2 <= radius ** 2
}

export function walkable(x: number, z: number, layout = compact) {
  const { bounds, obstacles } = layout
  return bounds.minX <= x && x <= bounds.maxX &&
    bounds.minZ <= z && z <= bounds.maxZ &&
    !obstacles.some((obstacle) =>
      Math.abs(x - obstacle.x) < obstacle.w / 2 + PLAYER_RADIUS &&
      Math.abs(z - obstacle.z) < obstacle.d / 2 + PLAYER_RADIUS)
}

export function step(position: Point, mask: number, ms: number, layout = compact): Point {
  const x = Number(Boolean(mask & MOVE.right)) - Number(Boolean(mask & MOVE.left))
  const z = Number(Boolean(mask & MOVE.down)) - Number(Boolean(mask & MOVE.up))
  if (!x && !z) return position

  const speed = SPEED * ms / 1_000 / Math.hypot(x, z)
  const nextX = position.x + speed * x
  const nextZ = position.z + speed * z
  const resolvedX = walkable(nextX, position.z, layout) ? nextX : position.x
  const resolvedZ = walkable(resolvedX, nextZ, layout) ? nextZ : position.z
  return { x: resolvedX, z: resolvedZ }
}

export function pierLabel(pier: Pier) {
  return pier === "west" ? "West Pier" : "East Pier"
}
