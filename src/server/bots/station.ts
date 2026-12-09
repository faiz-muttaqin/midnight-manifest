import { within, type MarketLayout, type Point } from "../../shared/world"
import type { Interaction } from "../../shared/protocol"
import { BOT_REACH, headingTo } from "../bot-navigation"
import type { Pacer } from "./pacer"
import { WAIT, type BotIntent } from "./types"

/** A considering bot goes back to travelling only after it drifts this far past its reach. */
const DEPARTURE_HYSTERESIS = .4

export type StationState = "travelling" | "considering"

/**
 * The state machine every spatial goal shares: travelling, then considering, then acting.
 * Identity is the action plus its target, so a new target or action resets it. The reaction
 * delay is sampled once, on arrival, and waits for the later of that delay and any earlier action
 * cooldown rather than adding them up. Leaving by more than the hysteresis margin returns to
 * travelling. One instance serves the whole seat, so switching goals and coming back keeps the
 * arrival time.
 */
export class StationFsm {
  private key: string | null = null
  private arrivedAt: number | null = null
  private readyAt = 0

  constructor(private pacer: Pacer, private onActed: (kind: Interaction, since: number, now: number) => void) {}

  get state(): StationState | null {
    return this.key === null ? null : this.arrivedAt === null ? "travelling" : "considering"
  }

  reset() {
    this.key = null
    this.arrivedAt = null
    this.readyAt = 0
  }

  /** Moves pending deadlines later, for a meeting that paused gameplay (M2). */
  postpone(ms: number) {
    if (this.key === null) return
    this.readyAt += ms
    if (this.arrivedAt !== null) this.arrivedAt += ms
  }

  step(position: Point, target: Point, action: Interaction, now: number, layout: MarketLayout,
    reach = BOT_REACH): BotIntent {
    const key = action + ":" + target.x + "," + target.z
    if (this.key !== key) {
      this.key = key
      this.arrivedAt = null
      this.readyAt = 0
    }
    if (this.arrivedAt !== null && !within(position, target, reach + DEPARTURE_HYSTERESIS)) this.arrivedAt = null
    if (this.arrivedAt === null) {
      if (!within(position, target, reach)) return { mask: headingTo(position, target, layout) }
      this.arrivedAt = now
      this.readyAt = Math.max(this.pacer.nextActionAt, now + this.pacer.delay())
    }
    if (now < this.readyAt) return WAIT
    // A rejected action (someone else took the crate) is retried after a fresh delay, not every tick.
    this.readyAt = now + this.pacer.delay()
    this.pacer.nextActionAt = this.readyAt
    this.onActed(action, this.arrivedAt, now)
    return { mask: 0, action: { type: "interact", interaction: action } }
  }
}
