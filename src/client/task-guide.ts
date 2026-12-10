import type { JobAction, RoomView } from "../shared/protocol"
import {
  FULL_CHECK_MS, JAM_ACT_MS, PIERS_LIST, PREP_MS, QUICK_CHECK_MS, REPAIR_MS, SCALE_CHECK_MS, SLOW_LOAD_MS,
  pierLabel, pierStation, stationPoint, type MarketLayout, type Point,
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

export function nextTask(view: RoomView, layout: MarketLayout, position: Point): TaskTarget | null {
  if (view.phase !== "shift" || view.me.job) return null
  if (view.me.carry === null) {
    if ((view.warehouseStock ?? 0) > 0) return { point: layout.warehouse, label: "Collect at Warehouse" }
    let nearest: Point | null = null
    for (const crate of view.crates) {
      if (crate.arrived && !crate.loaded && crate.carrier === null &&
        (!nearest || distance(position, crate.position) < distance(position, nearest))) nearest = crate.position
    }
    return nearest ? { point: nearest, label: "Pick up a crate" } : null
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
