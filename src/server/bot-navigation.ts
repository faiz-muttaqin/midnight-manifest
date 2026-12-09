import { MOVE, TICK_MS, step, walkable, within, type MarketLayout, type Point } from "../shared/world"

const CELL_SIZE = .25
export const BOT_REACH = 1.1
const CACHE_LIMIT = 24
const MOVE_MASKS = [
  MOVE.up, MOVE.down, MOVE.left, MOVE.right,
  MOVE.up | MOVE.left, MOVE.up | MOVE.right, MOVE.down | MOVE.left, MOVE.down | MOVE.right,
]

function distanceSquared(a: Point, b: Point) {
  return (a.x - b.x) ** 2 + (a.z - b.z) ** 2
}

class FlowGrid {
  private columns: number
  private rows: number
  private cells: (Point & { reachable: boolean })[]
  private neighbors: number[][]
  private fields = new Map<number, Int16Array>()

  constructor(private layout: MarketLayout) {
    const { bounds } = layout
    this.columns = Math.floor((bounds.maxX - bounds.minX) / CELL_SIZE) + 1
    this.rows = Math.floor((bounds.maxZ - bounds.minZ) / CELL_SIZE) + 1
    this.cells = Array.from({ length: this.columns * this.rows }, (_, index) => {
      const x = bounds.minX + (index % this.columns) * CELL_SIZE
      const z = bounds.minZ + Math.floor(index / this.columns) * CELL_SIZE
      return { x, z, reachable: walkable(x, z, layout) }
    })
    this.neighbors = this.cells.map(({ reachable }, index) => {
      if (!reachable) return []
      const column = index % this.columns
      const row = Math.floor(index / this.columns)
      const adjacent = []
      if (column > 0) adjacent.push(index - 1)
      if (column + 1 < this.columns) adjacent.push(index + 1)
      if (row > 0) adjacent.push(index - this.columns)
      if (row + 1 < this.rows) adjacent.push(index + this.columns)
      return adjacent.filter((candidate) => this.cells[candidate].reachable)
    })
  }

  private indexAt(point: Point) {
    const { bounds } = this.layout
    const column = Math.min(this.columns - 1, Math.max(0, Math.round((point.x - bounds.minX) / CELL_SIZE)))
    const row = Math.min(this.rows - 1, Math.max(0, Math.round((point.z - bounds.minZ) / CELL_SIZE)))
    return row * this.columns + column
  }

  private fieldFor(target: Point) {
    const key = this.indexAt(target)
    const cached = this.fields.get(key)
    if (cached) return cached

    const distances = new Int16Array(this.cells.length).fill(-1)
    const queue = new Uint16Array(this.cells.length)
    let tail = 0
    for (const [index, cell] of this.cells.entries()) {
      if (cell.reachable && within(cell, this.cells[key], BOT_REACH - CELL_SIZE)) {
        distances[index] = 0
        queue[tail++] = index
      }
    }
    for (let head = 0; head < tail; head++) {
      const index = queue[head]
      for (const neighbor of this.neighbors[index]) {
        if (distances[neighbor] >= 0) continue
        distances[neighbor] = distances[index] + 1
        queue[tail++] = neighbor
      }
    }

    if (this.fields.size === CACHE_LIMIT) {
      const first = this.fields.keys().next()
      if (!first.done) this.fields.delete(first.value)
    }
    this.fields.set(key, distances)
    return distances
  }

  heading(position: Point, target: Point) {
    const field = this.fieldFor(target)
    let best = 0
    let bestCost = Infinity
    for (const mask of MOVE_MASKS) {
      const first = step(position, mask, TICK_MS, this.layout)
      const next = step(first, mask, TICK_MS, this.layout)
      if (distanceSquared(position, next) < .001) continue
      const distance = field[this.indexAt(next)]
      if (distance < 0) continue
      // Prefer the heading closest to the target among cells with the same grid distance.
      const cost = distance + .4 * distanceSquared(next, target) / 1_000
      if (cost < bestCost) {
        best = mask
        bestCost = cost
      }
    }
    return best
  }
}

const grids = new Map<MarketLayout, FlowGrid>()

/** Follow a reverse distance field using the same collider as human players. */
export function headingTo(position: Point, target: Point, layout: MarketLayout) {
  if (within(position, target, BOT_REACH)) return 0
  let grid = grids.get(layout)
  if (!grid) {
    grid = new FlowGrid(layout)
    grids.set(layout, grid)
  }
  return grid.heading(position, target)
}
