import { FISH_WAIT_MS, UNLOAD_MS, WORK_REST_MS, type DockWork, type DockWorkAction } from "../shared/harbor-work"

/** The shore crew shares each station. Only the live room advances deadlines and awards work. */
export class HarborWork {
  private unloading: { slot: number; until: number } | null = null
  private unloadRest = 0
  private castUntil = 0
  private fishRest = 0
  private bite = false
  private unloaded = 0
  private catches = 0
  private contributions = new Map<number, number>()

  view(slot: number, now: number): DockWork {
    const ms = (deadline: number) => Math.max(0, deadline - now)
    return {
      unload: this.unloading ? { state: "working", ms: ms(this.unloading.until), by: this.unloading.slot }
        : { state: this.unloadRest ? "resting" : "available", ms: ms(this.unloadRest), by: null },
      fishing: this.bite ? { state: "ready", ms: 0 }
        : this.castUntil ? { state: "waiting", ms: ms(this.castUntil) }
        : { state: this.fishRest ? "resting" : "available", ms: ms(this.fishRest) },
      unloaded: this.unloaded, catches: this.catches, contribution: this.contributions.get(slot) ?? 0,
    }
  }

  isUnloading(slot: number) { return this.unloading?.slot === slot }

  cancelUnloading() { this.unloading = null }

  interact(action: DockWorkAction, slot: number, now: number) {
    if (action === "unload") {
      if (this.unloading || this.unloadRest) return null
      this.unloading = { slot, until: now + UNLOAD_MS }
      return "Unloading · Stay at the landing"
    }
    if (action === "cast") {
      if (this.castUntil || this.bite || this.fishRest) return null
      this.castUntil = now + FISH_WAIT_MS
      return "Line cast · Return when it bites"
    }
    if (!this.bite) return null
    this.bite = false
    this.fishRest = now + WORK_REST_MS
    this.catches++
    this.credit(slot)
    return "Catch landed"
  }

  /** Returns true only when there is a state change worth publishing. */
  advance(now: number, canUnload: (slot: number) => boolean) {
    let changed = false
    if (this.unloading) {
      const { slot, until } = this.unloading
      if (!canUnload(slot)) {
        this.cancelUnloading()
        changed = true
      } else if (now >= until) {
        this.cancelUnloading()
        this.unloadRest = now + WORK_REST_MS
        this.unloaded++
        this.credit(slot)
        changed = true
      }
    }
    if (this.castUntil && now >= this.castUntil) {
      this.castUntil = 0
      this.bite = true
      changed = true
    }
    if (this.unloadRest && now >= this.unloadRest) {
      this.unloadRest = 0
      changed = true
    }
    if (this.fishRest && now >= this.fishRest) {
      this.fishRest = 0
      changed = true
    }
    return changed
  }

  postpone(ms: number) {
    if (this.castUntil) this.castUntil += ms
    if (this.unloadRest) this.unloadRest += ms
    if (this.fishRest) this.fishRest += ms
  }

  private credit(slot: number) {
    this.contributions.set(slot, (this.contributions.get(slot) ?? 0) + 1)
  }
}
