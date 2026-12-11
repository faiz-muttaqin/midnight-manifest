import { PLAYER_RADIUS, walkable, within, type MarketLayout, type Point } from "../shared/world"

// Test the whole segment against each obstacle expanded by the same radius as step().
function clear(a: Point, b: Point, layout: MarketLayout) {
  return !layout.obstacles.some(box => {
    let start = 0, end = 1
    for (const axis of ["x", "z"] as const) {
      const radius = (axis === "x" ? box.w : box.d) / 2 + PLAYER_RADIUS
      const offset = box[axis] - a[axis]
      const delta = b[axis] - a[axis]
      if (!delta) {
        if (Math.abs(offset) >= radius) return false
        continue
      }
      const center = offset / delta, half = radius / Math.abs(delta)
      start = Math.max(start, center - half)
      end = Math.min(end, center + half)
      if (start >= end) return false
    }
    return true
  })
}

function distance(a: Point, b: Point) { return Math.hypot(a.x - b.x, a.z - b.z) }

// Build a small visibility graph once per map. Only the two endpoints move.
function buildGraph(layout: MarketLayout) {
  const corners = layout.obstacles.flatMap(box => [-1, 1].flatMap(dx => [-1, 1].map(dz => ({
    x: box.x + dx * (box.w / 2 + PLAYER_RADIUS + .18),
    z: box.z + dz * (box.d / 2 + PLAYER_RADIUS + .18),
  })))).filter(p => walkable(p.x, p.z, layout))
  const edges = corners.map(a => corners.map(b => clear(a, b, layout) ? distance(a, b) : Infinity))
  return { corners, edges }
}
const graphs = new WeakMap<MarketLayout, ReturnType<typeof buildGraph>>()

/** Shortest visible waypoints for a private hint. Never moves the player. */
export function routeTo(from: Point, target: Point, layout: MarketLayout): Point[] {
  if (within(from, target)) return []
  if (clear(from, target, layout)) return [target]
  if (!graphs.has(layout)) graphs.set(layout, buildGraph(layout))
  const { corners, edges } = graphs.get(layout)!
  const cost = corners.map(p => clear(from, p, layout) ? distance(from, p) : Infinity)
  const previous = corners.map(() => -1)
  const seen = new Set<number>()
  let best = Infinity, last = -1
  for (;;) {
    let next = -1
    for (let i = 0; i < corners.length; i++) {
      if (!seen.has(i) && cost[i] < best && (next < 0 || cost[i] < cost[next])) next = i
    }
    if (next < 0) break
    seen.add(next)
    const total = cost[next] + distance(corners[next], target)
    if (total < best && clear(corners[next], target, layout)) {
      best = total
      last = next
    }
    for (let i = 0; i < corners.length; i++) {
      const candidate = cost[next] + edges[next][i]
      if (candidate < cost[i]) {
        cost[i] = candidate
        previous[i] = next
      }
    }
  }
  if (last < 0) return []
  const path = [target]
  for (let i = last; i >= 0; i = previous[i]) path.push(corners[i])
  return path.reverse()
}
