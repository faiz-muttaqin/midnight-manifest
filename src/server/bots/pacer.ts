import type { BotDifficulty } from "../../shared/protocol"

const reactionTimes: Record<BotDifficulty, { minimum: number; spread: number }> = {
  easy: { minimum: 1600, spread: 1000 },
  normal: { minimum: 600, spread: 700 },
  hard: { minimum: 230, spread: 430 },
}

/**
 * The seat's reaction clock: one seeded sampler and one action cooldown shared by every goal, so
 * both roles draw the same delays in the same order. The order of draws is part of the contract
 * (a different order changes every later decision for the seed).
 */
export class Pacer {
  /** No action before this time, whatever goal asks. */
  nextActionAt = 0

  constructor(private seed: number, public difficulty: BotDifficulty = "normal") {}

  /** One reaction delay for the current difficulty. Advances the seed. */
  delay() {
    const { minimum, spread } = reactionTimes[this.difficulty]
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0
    return minimum + this.seed % spread
  }

  reset(now: number, difficulty: BotDifficulty) {
    this.difficulty = difficulty
    this.nextActionAt = now + this.delay()
  }

  /** True once the cooldown has passed. */
  ready(now: number) {
    return now >= this.nextActionAt
  }

  /** Starts a fresh cooldown after acting. */
  cooldown(now: number) {
    this.nextActionAt = now + this.delay()
  }

  postpone(ms: number) {
    this.nextActionAt += ms
  }
}
