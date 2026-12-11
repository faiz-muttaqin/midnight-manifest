import { dockWorkPoints, FISH_WAIT_MS, UNLOAD_MS, WORK_REST_MS, type DockWork } from "../shared/harbor-work"
import type { JobAction, RoomView } from "../shared/protocol"
import {
  FULL_CHECK_MS, JAM_ACT_MS, PIERS_LIST, PREP_MS, QUICK_CHECK_MS, REPAIR_MS, SCALE_CHECK_MS, SLOW_LOAD_MS,
  pierLabel, pierStation, stationPoint, within, type MarketLayout, type Point,
} from "../shared/world"

export type TaskTarget = { point: Point; label: string; blocked?: boolean }
export type WorkProgress = { point: Point; end: number; duration: number }

const durations: Record<JobAction, number> = {
  check: SCALE_CHECK_MS, quick: QUICK_CHECK_MS, full: FULL_CHECK_MS,
  load: SLOW_LOAD_MS, prep: PREP_MS, jam: JAM_ACT_MS, repair: REPAIR_MS,
}

export function workProgress(view: RoomView, layout: MarketLayout, receivedAt: number): WorkProgress | null {
  const job = view.me.job
  return view.phase === "shift" && job ? {
    point: stationPoint(layout, job.station), end: receivedAt + job.ms, duration: durations[job.action],
  } : null
}

function distance(a: Point, b: Point) {
  return (a.x - b.x) ** 2 + (a.z - b.z) ** 2
}

export function dockAction(work: DockWork, station: "unload" | "fishing") {
  if (station === "unload") return work.unload.state === "available"
    ? { action: "unload", verb: "Unload boat", icon: "boat" } as const : null
  if (work.fishing.state === "available") return { action: "cast", verb: "Cast line", icon: "hand" } as const
  return work.fishing.state === "ready" ? { action: "reel", verb: "Land catch", icon: "hand" } as const : null
}

export type DockCue = { label: string; ready: boolean; end?: number; duration?: number }

export function dockActivity(view: RoomView, receivedAt: number): [DockCue, DockCue] | undefined {
  const work = view.dockWork
  if (!work) return
  const unload: DockCue = {
    label: { available: "Boat landing", working: "Unloading", resting: "Next boat" }[work.unload.state],
    ready: work.unload.state === "available",
  }
  if (!unload.ready) {
    unload.end = receivedAt + work.unload.ms
    unload.duration = work.unload.state === "working" ? UNLOAD_MS : WORK_REST_MS
  }
  const fishing: DockCue = {
    label: { available: "Fishing spot", waiting: "Line cast", ready: "Bite!", resting: "Next cast" }[work.fishing.state],
    ready: work.fishing.state === "available" || work.fishing.state === "ready",
  }
  if (!fishing.ready) {
    fishing.end = receivedAt + work.fishing.ms
    fishing.duration = work.fishing.state === "waiting" ? FISH_WAIT_MS : WORK_REST_MS
  }
  return [unload, fishing]
}

function cargoTarget(view: RoomView, layout: MarketLayout, position: Point): TaskTarget | null {
  const offers = view.warehouseOffers
  const count = offers ? offers.west + offers.east : view.warehouseStock ?? 0
  if (count > 0) return { point: layout.warehouse, label: "Collect at Warehouse" }
  let nearest: Point | null = null
  for (const crate of view.crates) {
    if (crate.arrived && !crate.loaded && crate.carrier === null &&
      (!nearest || distance(position, crate.position) < distance(position, nearest))) nearest = crate.position
  }
  return nearest ? { point: nearest, label: "Pick up a crate" } : null
}

export function nextTask(view: RoomView, layout: MarketLayout, position: Point): TaskTarget | null {
  if (view.phase !== "shift" || view.me.job || view.dockWork?.unload.by === view.me.slot) return null
  if (view.me.carry === null) {
    const work = view.dockWork
    const points = work ? dockWorkPoints(layout) : null
    const dockTargets = work && points ? (["unload", "fishing"] as const).flatMap((station) => {
      const job = dockAction(work, station)
      return job ? [{ point: points[station], label: job.verb }] : []
    }) : []
    const nearby = dockTargets.find((target) => within(position, target.point))
    if (nearby) return nearby
    const cargo = cargoTarget(view, layout, position)
    if (cargo) return cargo
    return dockTargets.sort((a, b) => distance(position, a.point) - distance(position, b.point))[0] ?? null
  }
  if (!view.me.verified) {
    const jammed = view.jammedMs.weighhouse > 0
    const label = jammed ? "Repair the scale" : view.me.found?.crate === view.me.carry ? "Recheck the seal" : "Check at Weighhouse"
    return { point: layout.weighhouse, label }
  }
  const ordered = view.crates[view.me.carry]?.destination
  const available = PIERS_LIST.filter((pier) => pier !== view.closedPier)
  const working = available.filter((pier) => view.jammedMs[pierStation(pier)] === 0)
  const options = working.length ? working : available
  const pier = ordered ?? options.reduce((best, next) =>
    distance(position, layout.piers[best]) <= distance(position, layout.piers[next]) ? best : next)
  const blocked = pier === view.closedPier
  const verb = blocked ? "Wait for " : view.jammedMs[pierStation(pier)] > 0 ? "Repair " : "Load at "
  return { point: layout.piers[pier], label: verb + pierLabel(pier), blocked }
}

/** Prefer a working, prepared pier. Keep the two ticket positions stable as stock changes. */
export function dispatchOrder(view: Pick<RoomView, "warehouseOffers" | "closedPier" | "jammedMs" | "preparedMs" | "tide" | "jobs">, pier: "west" | "east") {
  const count = view.warehouseOffers?.[pier] ?? 0
  const status = view.closedPier === pier ? "Closed"
    : view.jammedMs[pierStation(pier)] > 0 ? "Jammed"
    : view.tide?.pier === pier ? "Tide soon"
    : view.jobs === "standard" || view.preparedMs[pier] > 0 ? "Instant load" : "3s load"
  const priority = { Closed: 0, Jammed: 1, "Tide soon": 2, "3s load": 3, "Instant load": 4 }[status]
  return {
    pier, count, status, priority,
    action: pier === "west" ? "collectWest" as const : "collectEast" as const,
  }
}

export type JobCard = TaskTarget & {
  id: "cargo" | "sort" | "fishing" | "unload" | "west" | "east"
  icon: "crate" | "stamp" | "boat" | "lantern" | "fish"
  detail: string
  ms?: number
}

/** Public station state only. Picking a route is private and never reserves the job. */
export function jobCards(view: RoomView, layout: MarketLayout, position: Point): JobCard[] {
  if (view.phase !== "shift" || view.me.job || view.me.carry !== null || view.dockWork?.unload.by === view.me.slot) return []
  const cargo = cargoTarget(view, layout, position)
  const cards: JobCard[] = [
    { id: "cargo", icon: "crate", label: "Cargo", point: layout.warehouse, ...cargo,
      detail: cargo ? "Weigh, then deliver to the pier" : "No free orders", blocked: !cargo },
  ]
  if (view.sorting) {
    const pier = view.sorting.destination
    const ms = view.preparedMs[pier]
    const blocked = pier === view.closedPier || view.jammedMs[pierStation(pier)] > 0
    cards.push({ id: "sort", label: "Sort at west stall", point: layout.stamps.west, icon: "stamp",
      detail: pierLabel(pier) + (blocked ? " unavailable" : ms ? " ready" : " · Speed up loading"),
      blocked: blocked || ms > 0, ms })
  }
  const work = view.dockWork
  if (work) {
    const points = dockWorkPoints(layout)
    const fishing = dockAction(work, "fishing")
    const unload = dockAction(work, "unload")
    cards.push({ id: "fishing", point: points.fishing, label: fishing?.verb ?? "Fishing", icon: "fish",
      detail: { available: "East · Cast and come back", waiting: "Waiting for a bite", ready: "East · A fish is biting!", resting: "Next cast" }[work.fishing.state],
      blocked: !fishing, ms: work.fishing.ms })
    cards.push({ id: "unload", point: points.unload, label: "Unload boat", icon: "boat",
      detail: { available: "West · Stay for 3 seconds", working: "In progress", resting: "Next boat" }[work.unload.state],
      blocked: !unload, ms: work.unload.ms })
  }
  if (view.jobs !== "standard") {
    for (const pier of PIERS_LIST) {
      if (view.preparedMs[pier] || view.closedPier === pier || view.jammedMs[pierStation(pier)]) continue
      cards.push({ id: pier, label: "Prepare " + pierLabel(pier), icon: "lantern", point: layout.piers[pier],
        detail: "3 seconds · Fast loads for 40s" })
    }
  }
  return cards
}
