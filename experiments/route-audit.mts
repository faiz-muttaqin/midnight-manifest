// E1A-0: route and carry-slack audit of the current layouts. Measurement only: no runtime, rule or layout change.
//
//   npx tsx experiments/route-audit.mts                       Markdown tables for Compact, Canal and the two static variants
//   npx tsx experiments/route-audit.mts --json                the same numbers as JSON
//   npx tsx experiments/route-audit.mts --expiries=FILE       also tabulate carry expiries by ordered destination from a
//                                                             bot-matrix run:  npx tsx experiments/bot-matrix.mts port-route > FILE
//
// Method. Routes are measured on the real collider: `walkable` and `step` from src/shared/world.ts, with the interaction range
// 1.55. A walk stops at the first tick whose position is within range of the target, as a player pressing the action would.
// Each figure is a replayed `step` walk, not a grid length: the walker picks, every 50 ms tick, the one of the eight input masks
// whose next `step` position has the lowest distance in a reverse distance field (8-direction Dijkstra on a grid, seeded with
// every cell within range of the target). The grid only steers; ticks and moved distance come from `step`. The grid resolution
// is checked once (0.25, 0.10 and 0.05 units). The bot walker uses `headingTo` from bot-navigation.ts (stop range 1.1).
// Not modelled: input latency, other bodies, reaction time, queueing (the pause covers it), a different route chosen by a human.
//
// Carry clock. The rule is copied from MarketRoom: the clock runs from pickup, stands still while the seat is within
// INTERACT_RANGE + 1 of the scale with a crate that still needs a check (and during the check job itself), and a quick check
// leaves the crate "needing" a full check, so the clock also stands still on the way out until the seat is beyond that radius.
import { readFileSync } from "node:fs"
import {
  CARRY_MS, CARRY_WARN_MS, FULL_CHECK_MS, INTERACT_RANGE, MOVE, QUICK_CHECK_MS, SPAWNS, TICK_MS,
  getLayout, step, walkable, within,
  type MarketLayout, type Pier, type Point,
} from "../src/shared/world"
import { BOT_REACH, headingTo } from "../src/server/bot-navigation"

const SPEED = 3.7
const PAUSE_RANGE = INTERACT_RANGE + 1
const PLAYER_RADIUS = 0.24
const MASKS = [
  MOVE.up, MOVE.down, MOVE.left, MOVE.right,
  MOVE.up | MOVE.left, MOVE.up | MOVE.right, MOVE.down | MOVE.left, MOVE.down | MOVE.right,
]
const PIER_IDS: Pier[] = ["west", "east"]

// ---------------------------------------------------------------- layouts

type Variant = { name: string; note: string; layout: MarketLayout }

function variants(): Variant[] {
  const compact = getLayout("compact")
  const canal = getLayout("canals")
  const centre = { x: 0, z: 3.6 }
  const narrowEast = (layout: MarketLayout): MarketLayout => ({
    ...layout,
    obstacles: layout.obstacles.map((obstacle) => obstacle.x === 6.6 && obstacle.z === -1.85 ? { ...obstacle, w: 2.0 } : obstacle),
  })
  const centred: MarketLayout = { ...canal, weighhouse: centre }
  return [
    { name: "Compact", note: "current", layout: compact },
    { name: "Canal", note: "current", layout: canal },
    { name: "Canal E1A-CS", note: "static: Weighhouse at (0, 3.6)", layout: centred },
    { name: "Canal E1A-CS+BP", note: "static: E1A-CS and east stall width 2.0 (R-LEVEL definition of E1A-BP)", layout: narrowEast(centred) },
    { name: "Canal BP only", note: "static: east stall width 2.0, Weighhouse unchanged", layout: narrowEast(canal) },
  ]
}

// ---------------------------------------------------------------- grid and distance fields

class MinHeap {
  private keys: number[] = []
  private values: number[] = []
  get size() { return this.keys.length }
  push(key: number, value: number) {
    let index = this.keys.length
    this.keys.push(key); this.values.push(value)
    while (index > 0) {
      const parent = (index - 1) >> 1
      if (this.keys[parent] <= key) break
      this.keys[index] = this.keys[parent]; this.values[index] = this.values[parent]
      index = parent
    }
    this.keys[index] = key; this.values[index] = value
  }
  pop(): [number, number] {
    const topKey = this.keys[0]; const topValue = this.values[0]
    const key = this.keys.pop()!; const value = this.values.pop()!
    if (this.keys.length) {
      let index = 0
      for (;;) {
        let child = index * 2 + 1
        if (child >= this.keys.length) break
        if (child + 1 < this.keys.length && this.keys[child + 1] < this.keys[child]) child++
        if (this.keys[child] >= key) break
        this.keys[index] = this.keys[child]; this.values[index] = this.values[child]
        index = child
      }
      this.keys[index] = key; this.values[index] = value
    }
    return [topKey, topValue]
  }
}

class Grid {
  readonly cols: number
  readonly rows: number
  readonly ok: Uint8Array
  constructor(readonly layout: MarketLayout, readonly h: number) {
    const { bounds } = layout
    this.cols = Math.floor((bounds.maxX - bounds.minX) / h) + 1
    this.rows = Math.floor((bounds.maxZ - bounds.minZ) / h) + 1
    this.ok = new Uint8Array(this.cols * this.rows)
    for (let index = 0; index < this.ok.length; index++) {
      const point = this.point(index)
      this.ok[index] = walkable(point.x, point.z, layout) ? 1 : 0
    }
  }
  point(index: number): Point {
    return { x: this.layout.bounds.minX + (index % this.cols) * this.h, z: this.layout.bounds.minZ + Math.floor(index / this.cols) * this.h }
  }
  /** Distance (units, 8-direction metric) from every cell to the nearest seed cell. Infinity where unreachable. */
  field(seed: (point: Point) => boolean): Field {
    const distance = new Float64Array(this.ok.length).fill(Infinity)
    const heap = new MinHeap()
    for (let index = 0; index < this.ok.length; index++) {
      if (this.ok[index] && seed(this.point(index))) { distance[index] = 0; heap.push(0, index) }
    }
    const diagonal = this.h * Math.SQRT2
    while (heap.size) {
      const [cost, index] = heap.pop()
      if (cost > distance[index]) continue
      const column = index % this.cols
      const row = (index - column) / this.cols
      for (let dz = -1; dz <= 1; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dz) continue
          const nc = column + dx; const nr = row + dz
          if (nc < 0 || nr < 0 || nc >= this.cols || nr >= this.rows) continue
          const next = nr * this.cols + nc
          if (!this.ok[next]) continue
          // No corner cutting: a diagonal needs both orthogonal neighbours free.
          if (dx && dz && (!this.ok[row * this.cols + nc] || !this.ok[nr * this.cols + column])) continue
          const total = cost + (dx && dz ? diagonal : this.h)
          if (total < distance[next]) { distance[next] = total; heap.push(total, next) }
        }
      }
    }
    return new Field(this, distance)
  }
}

class Field {
  constructor(readonly grid: Grid, readonly d: Float64Array) {}
  /** Bilinear value over the finite corners around a point. */
  at(point: Point): number {
    const { grid } = this
    const fx = (point.x - grid.layout.bounds.minX) / grid.h
    const fz = (point.z - grid.layout.bounds.minZ) / grid.h
    const c0 = Math.min(grid.cols - 1, Math.max(0, Math.floor(fx)))
    const r0 = Math.min(grid.rows - 1, Math.max(0, Math.floor(fz)))
    const tx = Math.min(1, Math.max(0, fx - c0)); const tz = Math.min(1, Math.max(0, fz - r0))
    let sum = 0; let weight = 0
    for (let dr = 0; dr <= 1; dr++) {
      for (let dc = 0; dc <= 1; dc++) {
        const column = Math.min(grid.cols - 1, c0 + dc); const row = Math.min(grid.rows - 1, r0 + dr)
        const value = this.d[row * grid.cols + column]
        if (!Number.isFinite(value)) continue
        const w = (dc ? tx : 1 - tx) * (dr ? tz : 1 - tz)
        sum += w * value; weight += w
      }
    }
    return weight > 0 ? sum / weight : Infinity
  }
  /** Value at the nearest cell, for start points and reachability. */
  near(point: Point): number {
    const { grid } = this
    const column = Math.min(grid.cols - 1, Math.max(0, Math.round((point.x - grid.layout.bounds.minX) / grid.h)))
    const row = Math.min(grid.rows - 1, Math.max(0, Math.round((point.z - grid.layout.bounds.minZ) / grid.h)))
    return this.d[row * grid.cols + column]
  }
}

// ---------------------------------------------------------------- walkers

type Walk = { ok: boolean; end: Point; positions: Point[]; ticks: number; length: number }

/** Human-ideal walker: a reverse field steers; `step` moves. Stops at the first tick within `range` of the target. */
function walkField(layout: MarketLayout, field: Field, from: Point, target: Point, range = INTERACT_RANGE): Walk {
  let position = from
  const positions: Point[] = [] // position at the start of each tick
  let length = 0
  for (let tick = 0; tick < 4_000; tick++) {
    if (within(position, target, range)) return { ok: true, end: position, positions, ticks: tick, length }
    positions.push(position)
    let best = position; let bestValue = Infinity; let bestMask = 0
    for (const mask of MASKS) {
      const next = step(position, mask, TICK_MS, layout)
      if (next.x === position.x && next.z === position.z) continue
      const value = field.at(next) + 1e-4 * ((next.x - target.x) ** 2 + (next.z - target.z) ** 2)
      if (value < bestValue) { bestValue = value; best = next; bestMask = mask }
    }
    if (!bestMask) return { ok: false, end: position, positions, ticks: tick, length }
    length += Math.hypot(best.x - position.x, best.z - position.z)
    position = best
  }
  return { ok: false, end: position, positions, ticks: 4_000, length }
}

/** Bot walker: the real `headingTo` (4-neighbour flow field at 0.25, stop range BOT_REACH). */
function walkBot(layout: MarketLayout, from: Point, target: Point): Walk {
  let position = from
  const positions: Point[] = []
  let length = 0
  for (let tick = 0; tick < 4_000; tick++) {
    const mask = headingTo(position, target, layout)
    if (!mask) return { ok: within(position, target, BOT_REACH), end: position, positions, ticks: tick, length }
    positions.push(position)
    const next = step(position, mask, TICK_MS, layout)
    length += Math.hypot(next.x - position.x, next.z - position.z)
    position = next
  }
  return { ok: false, end: position, positions, ticks: 4_000, length }
}

// ---------------------------------------------------------------- carry clock

type Carry = {
  ok: boolean
  /** Walking distance of the two legs, units. */
  leg1: number; leg2: number
  /** Walking time of the two legs, seconds, whether or not the clock runs. */
  walk1: number; walk2: number
  /** Seconds of carry clock used. Paused: the Port shift rule. Unpaused: the clock never stands still. */
  usedPausedFull: number; usedPausedQuick: number; usedUnpausedFull: number; usedUnpausedQuick: number
}

/** Account the carry clock for a replayed slot-to-scale-to-pier walk. */
function carryClock(layout: MarketLayout, first: Walk, second: Walk): Carry {
  const scale = layout.weighhouse
  const free = (position: Point) => within(position, scale, PAUSE_RANGE)
  const counted1 = first.positions.filter((position) => !free(position)).length
  const counted2Full = second.ticks
  const counted2Quick = second.positions.filter((position) => !free(position)).length
  const seconds = (ticks: number) => ticks * TICK_MS / 1_000
  return {
    ok: first.ok && second.ok,
    leg1: first.length, leg2: second.length, walk1: seconds(first.ticks), walk2: seconds(second.ticks),
    usedPausedFull: seconds(counted1 + counted2Full), usedPausedQuick: seconds(counted1 + counted2Quick),
    usedUnpausedFull: seconds(first.ticks + second.ticks) + FULL_CHECK_MS / 1_000,
    usedUnpausedQuick: seconds(first.ticks + second.ticks) + QUICK_CHECK_MS / 1_000,
  }
}

// ---------------------------------------------------------------- measurement of one layout

type Fields = { scale: Field; pier: Record<Pier, Field>; slot: Field[]; station: Record<string, Field> }

function fieldsFor(layout: MarketLayout, grid: Grid, range = INTERACT_RANGE): Fields {
  const around = (target: Point) => (point: Point) => within(point, target, range)
  return {
    scale: grid.field(around(layout.weighhouse)),
    pier: { west: grid.field(around(layout.piers.west)), east: grid.field(around(layout.piers.east)) },
    slot: layout.cargoSlots.map((slot) => grid.field(around(slot))),
    station: Object.fromEntries([
      ["warehouse", layout.warehouse], ["west_stamp", layout.stamps.west], ["east_stamp", layout.stamps.east],
    ].map(([name, point]) => [name as string, grid.field(around(point as Point))])),
  }
}

const stats = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b)
  const at = (fraction: number) => sorted[Math.min(sorted.length - 1, Math.floor(fraction * sorted.length))]
  return { n: sorted.length, p50: at(.5), p90: at(.9), max: sorted[sorted.length - 1], min: sorted[0], mean: sorted.reduce((a, b) => a + b, 0) / (sorted.length || 1) }
}

type Pair = { slot: number; dest: Pier; carry: Carry; botCarry: Carry; edgeCarry: Carry; straight: number; cycle: number }

type Measured = {
  variant: Variant
  reach: { unreachable: string[]; components: number; stranded: number; walkableCells: number; tightest: { a: string; b: string; gap: number }[] }
  warehouse: { toScale: Walk; scaleApproach: Point; scaleStraight: number; fromScale: Record<Pier, Walk>; scaleToPierStraight: Record<Pier, number> }
  spawnToSlot: { spawn: number; slot: number; seconds: number; straight: number }[]
  pairs: Pair[]
}

function measure(variant: Variant, h = .1): Measured {
  const { layout } = variant
  const grid = new Grid(layout, h)
  const f = fieldsFor(layout, grid)
  const scale = layout.weighhouse

  // Reachability: every key point, from every spawn, by replayed walk and by field.
  const unreachable: string[] = []
  const named: [string, Point, Field][] = [
    ...layout.cargoSlots.map((slot, index): [string, Point, Field] => [`slot ${index}`, slot, f.slot[index]]),
    ["Weighhouse", scale, f.scale], ["West pier", layout.piers.west, f.pier.west], ["East pier", layout.piers.east, f.pier.east],
    ["West stamp", layout.stamps.west, f.station.west_stamp], ["East stamp", layout.stamps.east, f.station.east_stamp],
    ["Warehouse", layout.warehouse, f.station.warehouse],
  ]
  for (const [name, point, field] of named) {
    // A station centre may sit inside a collider; only the in-range area has to be reachable (the player never stands on it).
    for (const [index, spawn] of layout.spawns.entries()) {
      if (!walkable(spawn.x, spawn.z, layout)) { unreachable.push(`spawn ${index} is not walkable`); continue }
      if (!Number.isFinite(field.near(spawn))) unreachable.push(`${name} from spawn ${index}`)
    }
    if (!Number.isFinite(field.at(point)) && !named.some(() => false)) {
      const anyInRange = field.d.some((value) => value === 0)
      if (!anyInRange) unreachable.push(`${name}: no walkable cell within range`)
    }
  }
  // Walkable pockets: connected components of the walkable grid, and cells not in the spawn component.
  const spawnField = grid.field((point) => within(point, layout.spawns[0], h))
  let stranded = 0; let walkableCells = 0
  for (let index = 0; index < grid.ok.length; index++) if (grid.ok[index]) { walkableCells++; if (!Number.isFinite(spawnField.d[index])) stranded++ }
  const seen = new Uint8Array(grid.ok.length)
  let components = 0
  for (let start = 0; start < grid.ok.length; start++) {
    if (!grid.ok[start] || seen[start]) continue
    components++
    const stack = [start]; seen[start] = 1
    while (stack.length) {
      const index = stack.pop()!
      const column = index % grid.cols; const row = (index - column) / grid.cols
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nc = column + dc; const nr = row + dr
        if (nc < 0 || nr < 0 || nc >= grid.cols || nr >= grid.rows) continue
        const next = nr * grid.cols + nc
        if (grid.ok[next] && !seen[next]) { seen[next] = 1; stack.push(next) }
      }
    }
  }

  const warehouseWalk = walkField(layout, f.scale, layout.warehouse, scale)
  const approach = warehouseWalk.end
  const fromScale = {
    west: walkField(layout, f.pier.west, approach, layout.piers.west),
    east: walkField(layout, f.pier.east, approach, layout.piers.east),
  }

  const spawnToSlot = layout.spawns.flatMap((spawn, spawnIndex) => layout.cargoSlots.map((slot, slotIndex) => {
    const walk = walkField(layout, f.slot[slotIndex], spawn, slot)
    return { spawn: spawnIndex, slot: slotIndex, seconds: walk.ticks * TICK_MS / 1_000, straight: Math.hypot(spawn.x - slot.x, spawn.z - slot.z) }
  }))

  const pairs: Pair[] = []
  for (const [slotIndex, slot] of layout.cargoSlots.entries()) {
    // Best-case pickup point: the cell within range of the slot with the shortest walk to the scale.
    let edge = slot; let edgeValue = Infinity
    for (let index = 0; index < grid.ok.length; index++) {
      if (!grid.ok[index]) continue
      const point = grid.point(index)
      if (within(point, slot) && f.scale.d[index] < edgeValue) { edgeValue = f.scale.d[index]; edge = point }
    }
    for (const dest of PIER_IDS) {
      const first = walkField(layout, f.scale, slot, scale)
      const second = walkField(layout, f.pier[dest], first.end, layout.piers[dest])
      const botFirst = walkBot(layout, slot, scale)
      const botSecond = walkBot(layout, botFirst.end, layout.piers[dest])
      const edgeFirst = walkField(layout, f.scale, edge, scale)
      const edgeSecond = walkField(layout, f.pier[dest], edgeFirst.end, layout.piers[dest])
      // Return leg for the cycle: from the pier back to this slot, stopping in range, then the carry from that point.
      const back = walkField(layout, f.slot[slotIndex], layout.piers[dest], slot)
      const cycleFirst = walkField(layout, f.scale, back.end, scale)
      const cycleSecond = walkField(layout, f.pier[dest], cycleFirst.end, layout.piers[dest])
      pairs.push({
        slot: slotIndex, dest,
        carry: carryClock(layout, first, second), botCarry: carryClock(layout, botFirst, botSecond), edgeCarry: carryClock(layout, edgeFirst, edgeSecond),
        straight: Math.hypot(slot.x - scale.x, slot.z - scale.z) + Math.hypot(scale.x - layout.piers[dest].x, scale.z - layout.piers[dest].z),
        cycle: (back.ticks + cycleFirst.ticks + cycleSecond.ticks) * TICK_MS / 1_000,
      })
    }
  }
  return {
    variant,
    reach: { unreachable, components, stranded, walkableCells, tightest: tightestGaps(layout) },
    warehouse: {
      toScale: warehouseWalk, scaleApproach: approach, scaleStraight: Math.hypot(layout.warehouse.x - scale.x, layout.warehouse.z - scale.z),
      fromScale, scaleToPierStraight: {
        west: Math.hypot(scale.x - layout.piers.west.x, scale.z - layout.piers.west.z),
        east: Math.hypot(scale.x - layout.piers.east.x, scale.z - layout.piers.east.z),
      },
    },
    spawnToSlot, pairs,
  }
}

/** Narrowest passages: gap between two inflated colliders (or a collider and the bounds), where their extents overlap on the other axis. */
function tightestGaps(layout: MarketLayout) {
  type Box = { name: string; x0: number; x1: number; z0: number; z1: number }
  const boxes: Box[] = layout.obstacles.map((obstacle, index) => ({
    name: `${obstacle.kind ?? "block"} ${index} (${obstacle.x}, ${obstacle.z})`,
    x0: obstacle.x - obstacle.w / 2 - PLAYER_RADIUS, x1: obstacle.x + obstacle.w / 2 + PLAYER_RADIUS,
    z0: obstacle.z - obstacle.d / 2 - PLAYER_RADIUS, z1: obstacle.z + obstacle.d / 2 + PLAYER_RADIUS,
  }))
  const { bounds } = layout
  const walls: Box[] = [
    { name: "west edge", x0: -1e3, x1: bounds.minX, z0: -1e3, z1: 1e3 }, { name: "east edge", x0: bounds.maxX, x1: 1e3, z0: -1e3, z1: 1e3 },
    { name: "north edge", x0: -1e3, x1: 1e3, z0: -1e3, z1: bounds.minZ }, { name: "south edge", x0: -1e3, x1: 1e3, z0: bounds.maxZ, z1: 1e3 },
  ]
  const all = [...boxes, ...walls]
  const gaps: { a: string; b: string; gap: number }[] = []
  for (let i = 0; i < all.length; i++) {
    for (let j = i + 1; j < all.length; j++) {
      const a = all[i]; const b = all[j]
      const overlapX = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)
      const overlapZ = Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0)
      if (overlapX > 0 && overlapZ > 0) continue // inflated boxes merge: no passage between them
      let gap: number | null = null
      if (overlapZ > 0) gap = Math.max(a.x0 - b.x1, b.x0 - a.x1)
      else if (overlapX > 0) gap = Math.max(a.z0 - b.z1, b.z0 - a.z1)
      if (gap !== null && gap > 0 && gap < 8) gaps.push({ a: a.name, b: b.name, gap })
    }
  }
  return gaps.sort((p, q) => p.gap - q.gap).slice(0, 4)
}

// ---------------------------------------------------------------- grid sensitivity

function sensitivity(variant: Variant) {
  const { layout } = variant
  return [.25, .1, .05].map((h) => {
    const grid = new Grid(layout, h)
    const f = fieldsFor(layout, grid)
    const rows = layout.cargoSlots.flatMap((slot, index) => PIER_IDS.map((dest) => {
      const first = walkField(layout, f.scale, slot, layout.weighhouse)
      const second = walkField(layout, f.pier[dest], first.end, layout.piers[dest])
      // Grid length of the same two legs: field value at the start (shortest octile length to the in-range area).
      const gridLength = f.scale.near(slot) + f.pier[dest].near(first.end)
      return { replay: first.length + second.length, grid: gridLength, used: carryClock(layout, first, second).usedPausedFull }
    }))
    return { h, replay: stats(rows.map((r) => r.replay)), grid: stats(rows.map((r) => r.grid)), used: rows.map((r) => r.used) }
  })
}

// ---------------------------------------------------------------- report

const f1 = (value: number) => value.toFixed(1)
const f2 = (value: number) => value.toFixed(2)
const row = (cells: (string | number)[]) => "| " + cells.join(" | ") + " |"
const slotLabel = (index: number) => `slot ${index}`
const CARRY_S = CARRY_MS / 1_000
const WARN_S = CARRY_WARN_MS / 1_000

function report(measured: Measured[], json: boolean) {
  const sens = measured.filter((m) => ["Compact", "Canal"].includes(m.variant.name)).map((m) => ({ variant: m.variant.name, rows: sensitivity(m.variant) }))
  if (json) {
    return JSON.stringify({
      speed: SPEED, range: INTERACT_RANGE, carrySeconds: CARRY_S,
      variants: measured.map((m) => ({ ...m.variant, layout: undefined, reach: m.reach, pairs: m.pairs })), sensitivity: sens,
    }, null, 1)
  }
  const out: string[] = []
  const sec = (walk: Walk) => walk.ticks * TICK_MS / 1_000

  out.push("### Reachability and tight passages", "")
  out.push(row(["Layout", "Unreachable key points", "Walkable components", "Walkable area outside the spawn component", "Narrowest passages (centre clearance, u)"]))
  out.push(row(["---", "---", "---", "---", "---"]))
  for (const m of measured) {
    out.push(row([
      m.variant.name, m.reach.unreachable.length ? m.reach.unreachable.join("; ") : "none", m.reach.components,
      m.reach.stranded === 0 ? "0 cells" : `${m.reach.stranded} of ${m.reach.walkableCells} cells`,
      m.reach.tightest.map((gap) => `${f2(gap.gap)} (${gap.a} to ${gap.b})`).join("; "),
    ]))
  }

  out.push("", "### Warehouse, scale and pier legs (replayed `step` walk, range 1.55)", "")
  out.push("Detour is the walked length against the straight line from the start to the edge of the interaction range (centre distance minus 1.55).", "")
  out.push(row(["Layout", "Warehouse to scale u (s)", "Detour", "Scale to West pier u (s)", "Detour", "Scale to East pier u (s)", "Detour", "East / West time", "Straight East / West (centres)", "Slot to scale s: p50 / p90 / max"]))
  out.push(row(["---", "---", "---", "---", "---", "---", "---", "---", "---", "---"]))
  for (const m of measured) {
    const w = m.warehouse
    const scale = m.variant.layout.weighhouse
    const edge = (from: Point, to: Point) => Math.max(.01, Math.hypot(from.x - to.x, from.z - to.z) - INTERACT_RANGE)
    const toScale = stats(m.pairs.filter((pair) => pair.dest === "west").map((pair) => pair.carry.walk1))
    out.push(row([
      m.variant.name, `${f1(w.toScale.length)} (${f2(sec(w.toScale))})`, f2(w.toScale.length / edge(m.variant.layout.warehouse, scale)),
      `${f1(w.fromScale.west.length)} (${f2(sec(w.fromScale.west))})`, f2(w.fromScale.west.length / edge(w.scaleApproach, m.variant.layout.piers.west)),
      `${f1(w.fromScale.east.length)} (${f2(sec(w.fromScale.east))})`, f2(w.fromScale.east.length / edge(w.scaleApproach, m.variant.layout.piers.east)),
      f2(sec(w.fromScale.east) / sec(w.fromScale.west)), f2(w.scaleToPierStraight.east / w.scaleToPierStraight.west),
      `${f1(toScale.p50)} / ${f1(toScale.p90)} / ${f1(toScale.max)}`,
    ]))
  }

  out.push("", "### Spawn to cargo slot (every spawn to every slot, seconds)", "")
  out.push(row(["Layout", "p50", "p90", "max", "mean detour vs straight"]))
  out.push(row(["---", "---", "---", "---", "---"]))
  for (const m of measured) {
    const s = stats(m.spawnToSlot.map((entry) => entry.seconds))
    const ratio = m.spawnToSlot.reduce((sum, entry) => sum + entry.seconds * SPEED / entry.straight, 0) / m.spawnToSlot.length
    out.push(row([m.variant.name, f2(s.p50), f2(s.p90), f2(s.max), f2(ratio)]))
  }

  out.push("", "### Carry leg by ordered destination (slot centre to scale to pier, all slots of the layout)", "",
    "Walk is the walking time of the two legs. Left is the carry clock left out of 24 s: with the pause at the scale (Port shift, full check, then quick check) and without any pause (the check time and the time beside the scale count). Flagged pairs leave under 8 s.", "")
  out.push(row(["Layout", "Order", "Walk p50 / p90 / max (s)", "Length p50 / max (u)", "Left, paused, full: p50 / min", "Left, paused, quick: min", "Left, unpaused, full: min", "Pairs under 8 s (paused / unpaused)"]))
  out.push(row(["---", "---", "---", "---", "---", "---", "---", "---"]))
  for (const m of measured) {
    for (const dest of PIER_IDS) {
      const pairs = m.pairs.filter((pair) => pair.dest === dest)
      const walk = stats(pairs.map((pair) => pair.carry.walk1 + pair.carry.walk2))
      const len = stats(pairs.map((pair) => pair.carry.leg1 + pair.carry.leg2))
      const full = stats(pairs.map((pair) => CARRY_S - pair.carry.usedPausedFull))
      const quick = stats(pairs.map((pair) => CARRY_S - pair.carry.usedPausedQuick))
      const unpaused = stats(pairs.map((pair) => CARRY_S - pair.carry.usedUnpausedFull))
      out.push(row([
        m.variant.name, dest === "west" ? "West" : "East", `${f1(walk.p50)} / ${f1(walk.p90)} / ${f1(walk.max)}`, `${f1(len.p50)} / ${f1(len.max)}`,
        `${f1(full.p50)} / ${f1(full.min)}`, f1(quick.min), f1(unpaused.min),
        `${pairs.filter((pair) => CARRY_S - pair.carry.usedPausedFull < WARN_S).length} / ${pairs.filter((pair) => CARRY_S - pair.carry.usedUnpausedFull < WARN_S).length} of ${pairs.length}`,
      ]))
    }
  }

  out.push("", "### East against West after detours (carry walking time, slot centre)", "")
  out.push(row(["Layout", "East p50 / West p50", "East max / West max", "East minus West, median per slot (s)", "Slots where East is the longer carry"]))
  out.push(row(["---", "---", "---", "---", "---"]))
  for (const m of measured) {
    const time = (dest: Pier) => m.pairs.filter((pair) => pair.dest === dest).map((pair) => pair.carry.walk1 + pair.carry.walk2)
    const west = time("west"); const east = time("east")
    const diffs = west.map((value, index) => east[index] - value)
    out.push(row([
      m.variant.name, f2(stats(east).p50 / stats(west).p50), f2(stats(east).max / stats(west).max), f1(stats(diffs).p50),
      `${diffs.filter((d) => d > 0).length} of ${diffs.length}`,
    ]))
  }

  out.push("", "### Full cycle and walkers (seconds of walking; cycle = pier back to the slot, then the carry from where the return stopped)", "")
  out.push(row(["Layout", "Order", "Cycle p50 / p90 / max (human ideal)", "Carry walk p50 (human, slot centre)", "Carry walk p50 (human, pickup at range edge)", "Carry walk p50 (bot walker, stop 1.1)", "Bot walk max"]))
  out.push(row(["---", "---", "---", "---", "---", "---", "---"]))
  for (const m of measured) {
    for (const dest of PIER_IDS) {
      const pairs = m.pairs.filter((pair) => pair.dest === dest)
      const cycle = stats(pairs.map((pair) => pair.cycle))
      const w = (select: (pair: Pair) => Carry) => stats(pairs.map((pair) => select(pair).walk1 + select(pair).walk2))
      out.push(row([
        m.variant.name, dest === "west" ? "West" : "East", `${f1(cycle.p50)} / ${f1(cycle.p90)} / ${f1(cycle.max)}`,
        f1(w((pair) => pair.carry).p50), f1(w((pair) => pair.edgeCarry).p50), f1(w((pair) => pair.botCarry).p50), f1(w((pair) => pair.botCarry).max),
      ]))
    }
  }

  out.push("", "### Per slot (Compact and Canal, current layouts): carry walk in seconds, slot centre, human ideal", "")
  for (const name of ["Compact", "Canal"]) {
    const m = measured.find((entry) => entry.variant.name === name)!
    out.push(`**${name}**`, "", row(["Slot", "Position", "To scale (s)", "West order: walk / left (paused, full)", "East order: walk / left (paused, full)", "East minus West (s)"]))
    out.push(row(["---", "---", "---", "---", "---", "---"]))
    for (const [index, slot] of m.variant.layout.cargoSlots.entries()) {
      const west = m.pairs.find((pair) => pair.slot === index && pair.dest === "west")!
      const east = m.pairs.find((pair) => pair.slot === index && pair.dest === "east")!
      const cell = (pair: Pair) => `${f1(pair.carry.walk1 + pair.carry.walk2)} / ${f1(CARRY_S - pair.carry.usedPausedFull)}`
      out.push(row([slotLabel(index), `(${slot.x}, ${slot.z})`, f1(west.carry.walk1), cell(west), cell(east), f1(east.carry.walk1 + east.carry.walk2 - west.carry.walk1 - west.carry.walk2)]))
    }
    out.push("")
  }

  out.push("### Grid resolution (replayed walk against grid length, all slots and both orders)", "")
  out.push(row(["Layout", "Grid h (u)", "Replayed carry length p50 / max (u)", "Grid length p50 / max (u)", "Carry clock used p50 / max (s, paused, full)"]))
  out.push(row(["---", "---", "---", "---", "---"]))
  for (const entry of sens) {
    for (const s of entry.rows) {
      const used = stats(s.used)
      out.push(row([entry.variant, s.h, `${f2(s.replay.p50)} / ${f2(s.replay.max)}`, `${f2(s.grid.p50)} / ${f2(s.grid.max)}`, `${f2(used.p50)} / ${f2(used.max)}`]))
    }
  }
  return out.join("\n")
}

// ---------------------------------------------------------------- expiries by ordered destination (bot-matrix rounds)

type CarryEntry = [crate: number, dest: "west" | "east" | null, kind: "pick" | "expire", crew: 0 | 1]
type Round = { seats: number; layout: string; policy: string; seed: number; carryLog?: CarryEntry[]; flow: string }

function expiryTables(file: string) {
  const parsed = JSON.parse(readFileSync(file, "utf8")) as { suite: string; rounds: Round[] }
  const rounds = parsed.rounds.filter((round) => round.flow === "port" && round.carryLog)
  if (!rounds.length) return "No Port shift rounds with a carryLog in " + file + ". Run `bot-matrix.mts port-route` from this branch."
  const out: string[] = [`Source: ${rounds.length} Port shift rounds (suite ${parsed.suite}). Crew carriers only; the human-proxy seat is a Crew or the Smuggler seat as the suite sets it.`, ""]
  const rate = (pick: number, expire: number) => pick ? `${(expire / pick * 100).toFixed(1)}%` : "n/a"
  out.push(row(["Layout", "Seats", "Rounds", "West: carries", "West: expiries", "West rate", "East: carries", "East: expiries", "East rate", "East / West rate"]))
  out.push(row(["---", "---", "---", "---", "---", "---", "---", "---", "---", "---"]))
  const key = (round: Round) => `${round.layout}|${round.seats}`
  const groups = new Map<string, Round[]>()
  for (const round of rounds) groups.set(key(round), [...(groups.get(key(round)) ?? []), round])
  const totals = (list: Round[], dest: string, kind: string, crew: 0 | 1 = 1) => list.reduce((sum, round) =>
    sum + (round.carryLog as CarryEntry[]).filter((entry) => entry[1] === dest && entry[2] === kind && entry[3] === crew).length, 0)
  const emit = (label: string, seats: string, list: Round[]) => {
    const wp = totals(list, "west", "pick"); const we = totals(list, "west", "expire")
    const ep = totals(list, "east", "pick"); const ee = totals(list, "east", "expire")
    out.push(row([label, seats, list.length, wp, we, rate(wp, we), ep, ee, rate(ep, ee), wp && ep && we ? ((ee / ep) / (we / wp)).toFixed(2) : "n/a"]))
  }
  for (const [name, list] of [...groups.entries()].sort()) emit(name.split("|")[0] === "canals" ? "Canal" : "Compact", name.split("|")[1], list)
  for (const layout of ["compact", "canals"]) emit((layout === "canals" ? "Canal" : "Compact") + " all", "4, 6, 8", rounds.filter((round) => round.layout === layout))

  out.push("", "By cargo slot, all seat counts (carries / expiries, West order then East order). Slot numbers follow `cargoSlots`.", "")
  for (const layout of ["compact", "canals"]) {
    const list = rounds.filter((round) => round.layout === layout)
    const slots = [...new Set(list.flatMap((round) => (round.carryLog as CarryEntry[]).map((entry) => entry[0])))].sort((a, b) => a - b)
    out.push(`**${layout === "canals" ? "Canal" : "Compact"}**`, "", row(["Slot", "West carries", "West expiries", "East carries", "East expiries"]), row(["---", "---", "---", "---", "---"]))
    for (const slot of slots) {
      const count = (dest: string, kind: string) => list.reduce((sum, round) => sum + (round.carryLog as CarryEntry[]).filter((entry) => entry[0] === slot && entry[1] === dest && entry[2] === kind && entry[3] === 1).length, 0)
      out.push(row([slot, count("west", "pick"), count("west", "expire"), count("east", "pick"), count("east", "expire")]))
    }
    out.push("")
  }
  return out.join("\n")
}

// ---------------------------------------------------------------- main

const args = process.argv.slice(2)
const expiryFile = args.find((argument) => argument.startsWith("--expiries="))?.split("=")[1]
const measured = variants().map((variant) => measure(variant))
console.log(report(measured, args.includes("--json")))
if (expiryFile) console.log("\n### Carry expiries by ordered destination (bot rounds)\n\n" + expiryTables(expiryFile))
void SPAWNS
