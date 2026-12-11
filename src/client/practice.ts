import { dockWorkPoints, FISH_WAIT_MS, UNLOAD_MS } from "../shared/harbor-work"
import { FULL_CHECK_MS, SLOW_LOAD_MS, getLayout, pierLabel, step, within, type Pier, type Point } from "../shared/world"
import type { CrateView } from "../shared/protocol"
import type { DockCue, WorkProgress } from "./task-guide"

const layout = getLayout("compact")
const dock = dockWorkPoints(layout)
export const lessons = ["collect", "check", "load", "cast", "sort", "unload", "reel", "done"] as const
export type Lesson = typeof lessons[number]

function stations(pier: Pier) {
  return {
    collect: { point: layout.warehouse, label: "Choose an order at the Warehouse", verb: "Collect order", icon: "crate" },
    check: { point: layout.weighhouse, label: "Weigh the crate at the Weighhouse", verb: "Full check", icon: "scale" },
    load: { point: layout.piers[pier], label: "Deliver to " + pierLabel(pier), verb: "Load crate", icon: "boat" },
    cast: { point: dock.fishing, label: "Cast a line at the fishing spot", verb: "Cast line", icon: "fish" },
    sort: { point: layout.stamps.west, label: "Leave the line · Sort at the west stall", verb: "Sort orders", icon: "stamp" },
    unload: { point: dock.unload, label: "Unload the boat at the landing", verb: "Unload boat", icon: "boat" },
    reel: { point: dock.fishing, label: "Return to the fishing spot", verb: "Land catch", icon: "fish" },
    done: null,
  } as const
}

const routes = { west: stations("west"), east: stations("east") }
const durations: Partial<Record<Lesson, number>> = { check: FULL_CHECK_MS, load: SLOW_LOAD_MS, unload: UNLOAD_MS }

/** Local rehearsal only. No room connection, rewards or match state. */
export class Practice {
  position: Point = { x: 0, z: -1.25 }
  lesson: Lesson = "collect"
  pier: Pier = "east"
  workMs = 0
  biteMs = 0
  sorting = false
  feedback = ""

  get station() { return routes[this.pier][this.lesson] }
  get nearby() { return !!this.station && within(this.position, this.station.point) }
  get carrying() { return this.lesson === "check" || this.lesson === "load" }
  get canAct() {
    return this.nearby && !this.workMs && !this.sorting && !(this.lesson === "reel" && this.biteMs)
  }

  snapshot() {
    return {
      lesson: this.lesson, station: this.station, working: this.workMs > 0, carrying: this.carrying,
      sorting: this.sorting, pier: this.pier, nearby: this.nearby, canAct: this.canAct,
      waiting: this.biteMs > 0, feedback: this.feedback, crate: this.crate(),
    }
  }

  act(pier: Pier = this.pier) {
    if (!this.canAct) return
    switch (this.lesson) {
      case "collect": this.pier = pier; this.lesson = "check"; break
      case "cast": this.biteMs = FISH_WAIT_MS; this.lesson = "sort"; break
      case "sort": this.feedback = ""; this.sorting = true; break
      case "reel": this.lesson = "done"; break
      default: this.workMs = durations[this.lesson] ?? 0
    }
  }

  sort(pier: Pier) {
    if (!this.sorting || !this.nearby) return
    if (pier !== this.pier) {
      this.feedback = "Try the tray that matches the shipping label."
      return
    }
    this.sorting = false
    this.lesson = "unload"
  }

  tick(mask: number, ms: number) {
    if (this.lesson === "done") return
    if (!this.sorting) this.position = step(this.position, mask, ms, layout)
    this.biteMs = Math.max(0, this.biteMs - ms)
    if (!this.workMs) return
    if (!this.nearby) {
      this.workMs = 0
      return
    }
    this.workMs = Math.max(0, this.workMs - ms)
    if (!this.workMs) this.lesson = this.lesson === "check" ? "load" : this.lesson === "load" ? "cast" : "reel"
  }

  crate(): CrateView {
    return {
      id: 0, expectedSeal: "Square", kg: 12, arrived: true, destination: this.pier,
      carrier: this.carrying ? 0 : null, loaded: !this.carrying, position: layout.warehouse,
      check: this.lesson === "check" ? "none" : "full",
    }
  }

  progress(now: number): WorkProgress | null {
    const duration = durations[this.lesson]
    if (!this.workMs || !duration || !this.station || this.lesson === "unload") return null
    return { point: this.station.point, duration, end: now + this.workMs }
  }

  cues(now: number): [DockCue, DockCue] | undefined {
    if (this.carrying || this.lesson === "collect" || this.lesson === "done") return
    return [
      this.workMs ? { label: "Unloading", ready: false, end: now + this.workMs, duration: UNLOAD_MS }
        : { label: this.lesson === "reel" ? "Unloaded ✓" : "Boat landing", ready: this.lesson === "unload" },
      this.biteMs ? { label: "Line cast", ready: false, end: now + this.biteMs, duration: FISH_WAIT_MS }
        : { label: this.lesson === "cast" ? "Fishing spot" : "Bite!", ready: this.lesson === "cast" || this.lesson === "reel" },
    ]
  }
}
