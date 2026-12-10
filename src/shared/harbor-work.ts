import type { MarketLayout, Point } from "./world"

export const FISH_WAIT_MS = 8_000
export const UNLOAD_MS = 3_000
export const WORK_REST_MS = 15_000

export type DockWorkAction = "unload" | "cast" | "reel"
export type DockWork = {
  unload: { state: "available" | "working" | "resting"; ms: number; by: number | null }
  fishing: { state: "available" | "waiting" | "ready" | "resting"; ms: number }
  unloaded: number
  catches: number
  contribution: number
}

export function dockWorkPoints(layout: MarketLayout): { unload: Point; fishing: Point } {
  const { west, east } = layout.piers
  return { unload: { x: west.x + 3.4, z: west.z }, fishing: { x: east.x - 3.4, z: east.z } }
}
