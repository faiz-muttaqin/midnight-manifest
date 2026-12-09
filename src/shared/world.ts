export type Point = { x: number; z: number }
export type Pier = "west" | "east"
export type Seal = "Square" | "Triangle" | "Circle"

export const TICK_MS = 50
export const MAX_PLAYERS = 8
export const ROUND_MS = 6 * 60 * 1_000
export const AUDIT_MS = 25_000
export const CLOSURE_MS = 20_000
export const INTERACT_RANGE = 1.55
export const SPAWNS: Point[] = Array.from({ length: MAX_PLAYERS }, (_, slot) => ({
  x: (slot - 3.5) * 1.1,
  z: 3.9,
}))

export const MOVE = { up: 1, down: 2, left: 4, right: 8 } as const
const SPEED = 3.7
const PLAYER_RADIUS = 0.24
export const BOUNDS = { minX: -9.4, maxX: 9.4, minZ: -5.6, maxZ: 5.6 }

export const CRATES: ReadonlyArray<{ seal: Seal; kg: number; position: Point }> = [
  { seal: "Square", kg: 12, position: { x: -2.9, z: -3.25 } },
  { seal: "Triangle", kg: 18, position: { x: 0, z: -3.25 } },
  { seal: "Circle", kg: 24, position: { x: 2.9, z: -3.25 } },
]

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

export function within(a: Point, b: Point, radius = INTERACT_RANGE) {
  return (a.x - b.x) ** 2 + (a.z - b.z) ** 2 <= radius ** 2
}

export function walkable(x: number, z: number) {
  return BOUNDS.minX <= x && x <= BOUNDS.maxX &&
    BOUNDS.minZ <= z && z <= BOUNDS.maxZ &&
    !OBSTACLES.some((obstacle) =>
      Math.abs(x - obstacle.x) < obstacle.w / 2 + PLAYER_RADIUS &&
      Math.abs(z - obstacle.z) < obstacle.d / 2 + PLAYER_RADIUS)
}

export function step(position: Point, mask: number, ms: number): Point {
  const x = Number(Boolean(mask & MOVE.right)) - Number(Boolean(mask & MOVE.left))
  const z = Number(Boolean(mask & MOVE.down)) - Number(Boolean(mask & MOVE.up))
  if (!x && !z) return position

  const speed = SPEED * ms / 1_000 / Math.hypot(x, z)
  const nextX = position.x + speed * x
  const nextZ = position.z + speed * z
  const resolvedX = walkable(nextX, position.z) ? nextX : position.x
  const resolvedZ = walkable(resolvedX, nextZ) ? nextZ : position.z
  return { x: resolvedX, z: resolvedZ }
}

export function pierLabel(pier: Pier) {
  return pier === "west" ? "West Pier" : "East Pier"
}
