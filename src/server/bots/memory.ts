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

  /** A new round or a rematch. The role stays until the next view shows it. */
  reset() {
    this.targetCrate = null
    this.avoidCrates.clear()
    this.lastCarry = null
    this.shareSeenAt = null
    this.voteSeenAt = null
    this.voteAt = null
  }

  postpone(ms: number) {
    if (this.shareSeenAt !== null) this.shareSeenAt += ms
    for (const [crate, until] of this.avoidCrates) this.avoidCrates.set(crate, until + ms)
  }
}
