import type { BotDifficulty, Interaction, Movement, RoomView } from "../shared/protocol"
import {
  PIERS_LIST, getLayout, within, type MarketLayout, type Pier, type Point,
} from "../shared/world"
import { BOT_REACH, headingTo } from "./bot-navigation"

export type BotObservation = { view: RoomView; positions: readonly Movement[]; now: number }

type BotAction = { type: "interact"; interaction: Interaction } |
  { type: "share" } | { type: "vote"; pier: Pier }
export type BotIntent = { mask: number; action?: BotAction }
const WAIT: BotIntent = { mask: 0 }
const reactionTimes: Record<BotDifficulty, { minimum: number; spread: number }> = {
  easy: { minimum: 1600, spread: 1000 },
  normal: { minimum: 600, spread: 700 },
  hard: { minimum: 230, spread: 430 },
}

/** Bots stand still while players read their private role card (2.5 s on the client). */
export const BOT_START_DELAY_MS = 2_500
/** A bot carrying a crate it will not load sets it down once it is this close to the Weighhouse. */
const ABANDON_DISTANCE = 3.2

function distanceSquared(a: Point, b: Point) {
  return (a.x - b.x) ** 2 + (a.z - b.z) ** 2
}

export class BotController {
  private nextActionAt = 0
  private targetCrate: number | null = null
  private avoidCrates = new Map<number, number>()
  private voteAt: number | null = null
  private lastCarry: number | null = null
  private startAt = 0
  /** The station the bot last reached. The reaction delay starts when it arrives somewhere new. */
  private arrivedAt: string | null = null

  constructor(private seed: number, private difficulty: BotDifficulty = "normal") {}

  reset(now: number, difficulty: BotDifficulty = "normal") {
    this.difficulty = difficulty
    this.startAt = now + BOT_START_DELAY_MS
    this.nextActionAt = this.startAt + this.reactionDelay()
    this.arrivedAt = null
    this.targetCrate = null
    this.avoidCrates.clear()
    this.voteAt = null
    this.lastCarry = null
  }

  private reactionDelay() {
    const { minimum, spread } = reactionTimes[this.difficulty]
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0
    return minimum + this.seed % spread
  }

  private act(action: BotAction, now: number): BotIntent {
    if (now < this.nextActionAt) return WAIT
    this.nextActionAt = now + this.reactionDelay()
    return { mask: 0, action }
  }

  private atStation(position: Point, target: Point, action: Interaction, now: number, layout: MarketLayout): BotIntent {
    if (!within(position, target, BOT_REACH)) {
      this.arrivedAt = null
      return { mask: headingTo(position, target, layout) }
    }
    // Like a person, a bot reacts after it arrives, not while it is still walking.
    const station = action + ":" + target.x + "," + target.z
    if (this.arrivedAt !== station) {
      this.arrivedAt = station
      this.nextActionAt = Math.max(this.nextActionAt, now + this.reactionDelay())
    }
    return this.act({ type: "interact", interaction: action }, now)
  }

  decide({ view, positions, now }: BotObservation): BotIntent {
    if (view.phase === "audit") {
      this.voteAt ??= now + this.reactionDelay()
      if (view.me.voted || now < this.voteAt) return WAIT
      const evidencePier = view.evidence.at(-1)?.pier ?? "west"
      const pier = view.me.role === "smuggler"
        ? evidencePier === "west" ? "east" : "west"
        : evidencePier
      return this.act({ type: "vote", pier }, now)
    }

    this.voteAt = null
    if (view.phase !== "shift" || now < this.startAt) return WAIT
    const layout = getLayout(view.layout)
    const position = positions.find((player) => player.slot === view.me.slot)?.position
    if (!position) return WAIT
    if (view.me.carry === null && this.lastCarry !== null && !view.crates[this.lastCarry]?.loaded) {
      this.avoidCrates.set(this.lastCarry, now + 12_000)
    }
    this.lastCarry = view.me.carry

    const found = view.me.found
    if (found && view.me.role === "crew" && !view.evidence.some((item) =>
      item.crate === found.crate && item.pier === found.pier)) {
      return this.act({ type: "share" }, now)
    }

    if (view.me.carry === null) {
      const available = view.crates.filter((crate) =>
        !crate.loaded && crate.carrier === null && (this.avoidCrates.get(crate.id) ?? 0) <= now)
      const target = available.find((crate) => crate.id === this.targetCrate) ??
        available.reduce<(typeof available)[number] | null>((best, crate) => {
          const distance = distanceSquared(position, crate.position)
          return best === null || distance < distanceSquared(position, best.position) ? crate : best
        }, null)
      this.targetCrate = target?.id ?? null
      return target ? this.atStation(position, target.position, "take", now, layout) : WAIT
    }

    this.targetCrate = null
    const held = view.crates.find((crate) => crate.id === view.me.carry)
    if (!held) return WAIT
    if (view.me.role === "smuggler") {
      // After a swap, or with the last crate, walk towards the Weighhouse as if to inspect it,
      // then set the crate down on the way instead of dropping it beside the stamp table.
      const swapped = view.me.carrySeal !== held.expectedSeal
      if (swapped || (view.delivered === view.crates.length - 1 && view.me.sabotageLeft === 0)) {
        return within(position, layout.weighhouse, ABANDON_DISTANCE)
          ? this.act({ type: "interact", interaction: "drop" }, now)
          : { mask: headingTo(position, layout.weighhouse, layout) }
      }
      if (view.me.sabotageLeft > 0) {
        const stamp = distanceSquared(position, layout.stamps.west) <= distanceSquared(position, layout.stamps.east)
          ? layout.stamps.west : layout.stamps.east
        return this.atStation(position, stamp, "stamp", now, layout)
      }
    }

    if (!view.me.verified) return this.atStation(position, layout.weighhouse, "weigh", now, layout)

    const openPiers = PIERS_LIST.filter((pier) => pier !== view.closedPier)
    const closest = openPiers.reduce((best, pier) =>
      distanceSquared(position, layout.piers[pier]) < distanceSquared(position, layout.piers[best]) ? pier : best)
    return this.atStation(position, layout.piers[closest], "load", now, layout)
  }
}
