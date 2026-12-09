import type { Point } from "../../shared/world"
import type { Movement } from "../../shared/protocol"
import type { DeliberationSample } from "./types"

/**
 * What the seat remembers between ticks. It is filled only from observations (the view and the
 * visible positions), never from server truth. D2 adds bounded belief about other seats here.
 */
export class BotMemory {
  /** Crate the bot is walking to, kept so it does not flip between two equally near crates. */
  targetCrate: number | null = null
  /** Crates the bot set down itself, ignored until the time given (the 12 s re-pickup hold). */
  avoidCrates = new Map<number, number>()
  lastCarry: number | null = null
  /** When the bot first noticed a finding it has not shared, or an audit or meeting vote it has not cast. */
  shareSeenAt: number | null = null
  voteSeenAt: number | null = null
  /** When the bot may cast its vote. */
  voteAt: number | null = null
  role: DeliberationSample["role"] = null
  /** Each visible seat's position on the previous decision, to tell who is walking towards a crate. */
  seen = new Map<number, Point>()
  /** Bounded bot share: when each seat last moved, who last carried each crate, and when cargo last arrived. */
  lastMoved = new Map<number, number>()
  lastCarrier = new Map<number, number>()
  startedAt: number | null = null
  cargoChangedAt = 0
  arrivedCount = 0

  /** Every seat seen carrying each crate. A crate others have handled gets a full check at the shared scale. */
  handlers = new Map<number, Set<number>>()
  /** The check this bot chose for the crate it carries, so the choice holds while it walks and waits. */
  checkChoice: { crate: number; action: "weigh" | "quick" } | null = null

  /** Port shift: the time left on the departure clock at or below which the Smuggler bot starts to swap seals. */
  strikeRemainingMs = 0

  /** A new round or a rematch. The role stays until the next view shows it. */
  reset() {
    this.targetCrate = null
    this.avoidCrates.clear()
    this.lastCarry = null
    this.shareSeenAt = null
    this.voteSeenAt = null
    this.voteAt = null
    this.seen.clear()
    this.lastMoved.clear()
    this.lastCarrier.clear()
    this.startedAt = null
    this.cargoChangedAt = 0
    this.arrivedCount = 0
    this.handlers.clear()
    this.checkChoice = null
  }

  /** Stores this tick's positions for the next decision. Called after the goals have run. */
  remember(positions: readonly Movement[]) {
    this.seen.clear()
    for (const { slot, position } of positions) this.seen.set(slot, position)
  }

  postpone(ms: number) {
    if (this.shareSeenAt !== null) this.shareSeenAt += ms
    for (const [crate, until] of this.avoidCrates) this.avoidCrates.set(crate, until + ms)
  }
}
