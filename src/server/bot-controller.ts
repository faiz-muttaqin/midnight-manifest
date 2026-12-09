import type { BotDifficulty, Interaction, Movement, RoomView } from "../shared/protocol"
import {
  PIERS_LIST, SLOW_LOAD_MS, getLayout, within, type MarketLayout, type Pier, type Point,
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

/** A bot carrying a crate it will not load sets it down once it is this close to the Weighhouse. */
const ABANDON_DISTANCE = 3.2
/** A considering bot goes back to travelling only after it drifts this far past its reach. */
const DEPARTURE_HYSTERESIS = .4

/** One post-arrival (or post-trigger) decision, for offline measurement. Never sent to clients. */
export type DeliberationSample = {
  kind: Interaction | "share" | "vote"
  role: "crew" | "smuggler" | null
  difficulty: BotDifficulty
  /** From arriving at the station (or seeing the trigger) to acting. */
  waitedMs: number
}

/**
 * The spatial goal the bot is working on. Identity is the action plus its target, so a new
 * target or action resets it. The reaction delay is sampled once, on arrival.
 */
type Goal = { key: string; arrivedAt: number | null; readyAt: number }

function distanceSquared(a: Point, b: Point) {
  return (a.x - b.x) ** 2 + (a.z - b.z) ** 2
}

export class BotController {
  private nextActionAt = 0
  private targetCrate: number | null = null
  private avoidCrates = new Map<number, number>()
  private voteAt: number | null = null
  private auditSeenAt: number | null = null
  private lastCarry: number | null = null
  private goal: Goal | null = null
  private shareSeenAt: number | null = null
  private role: DeliberationSample["role"] = null
  /** Optional measurement hook for the simulator. Unset in production. */
  onDeliberation?: (sample: DeliberationSample) => void

  constructor(private seed: number, private difficulty: BotDifficulty = "normal") {}

  reset(now: number, difficulty: BotDifficulty = "normal") {
    this.difficulty = difficulty
    this.nextActionAt = now + this.reactionDelay()
    this.goal = null
    this.shareSeenAt = null
    this.targetCrate = null
    this.avoidCrates.clear()
    this.voteAt = null
    this.auditSeenAt = null
    this.lastCarry = null
  }

  private reactionDelay() {
    const { minimum, spread } = reactionTimes[this.difficulty]
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0
    return minimum + this.seed % spread
  }

  /** Moves every pending deadline later, for a meeting that paused gameplay (M2). */
  postpone(ms: number) {
    this.nextActionAt += ms
    if (this.goal) this.goal.readyAt += ms
    if (this.goal?.arrivedAt != null) this.goal.arrivedAt += ms
    if (this.shareSeenAt !== null) this.shareSeenAt += ms
    for (const [crate, until] of this.avoidCrates) this.avoidCrates.set(crate, until + ms)
  }

  private sample(kind: DeliberationSample["kind"], since: number, now: number) {
    this.onDeliberation?.({ kind, role: this.role, difficulty: this.difficulty, waitedMs: now - since })
  }

  /** Non-spatial actions (share, vote): one cooldown, measured from when the bot saw the trigger. */
  private act(action: BotAction, now: number, since: number): BotIntent {
    if (now < this.nextActionAt) return WAIT
    this.nextActionAt = now + this.reactionDelay()
    this.sample(action.type === "interact" ? action.interaction : action.type, since, now)
    return { mask: 0, action }
  }

  /**
   * Travelling, then considering, then acting. The reaction delay starts on arrival, not while
   * walking, and waits for the later of that delay and any earlier action cooldown rather than
   * adding them up. Leaving the station by more than the hysteresis margin returns to travelling.
   */
  private atStation(position: Point, target: Point, action: Interaction, now: number, layout: MarketLayout,
    reach = BOT_REACH): BotIntent {
    const key = action + ":" + target.x + "," + target.z
    if (this.goal?.key !== key) this.goal = { key, arrivedAt: null, readyAt: 0 }
    const goal = this.goal
    if (goal.arrivedAt !== null && !within(position, target, reach + DEPARTURE_HYSTERESIS)) goal.arrivedAt = null
    if (goal.arrivedAt === null) {
      if (!within(position, target, reach)) return { mask: headingTo(position, target, layout) }
      goal.arrivedAt = now
      goal.readyAt = Math.max(this.nextActionAt, now + this.reactionDelay())
    }
    if (now < goal.readyAt) return WAIT
    // A rejected action (someone else took the crate) is retried after a fresh delay, not every tick.
    goal.readyAt = now + this.reactionDelay()
    this.nextActionAt = goal.readyAt
    this.sample(action, goal.arrivedAt, now)
    return { mask: 0, action: { type: "interact", interaction: action } }
  }

  decide({ view, positions, now }: BotObservation): BotIntent {
    // Bots vote in a pier audit, or in a Harbor Meeting once voting opens. They wait through discussion.
    if (view.phase === "audit" || view.phase === "meeting" && view.meeting?.stage === "voting") {
      this.auditSeenAt ??= now
      this.voteAt ??= now + this.reactionDelay()
      this.role = view.me.role
      if (view.me.voted || now < this.voteAt) return WAIT
      const evidencePier = view.evidence.at(-1)?.pier ?? "west"
      const pier = view.me.role === "smuggler"
        ? evidencePier === "west" ? "east" : "west"
        : evidencePier
      return this.act({ type: "vote", pier }, now, this.auditSeenAt)
    }

    this.voteAt = null
    this.auditSeenAt = null
    if (view.phase !== "shift") return WAIT
    this.role = view.me.role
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
      this.shareSeenAt ??= now
      return this.act({ type: "share" }, now, this.shareSeenAt)
    }
    this.shareSeenAt = null

    // A timed pier job (B2) needs the bot to stay put until it finishes.
    if (view.me.job) return WAIT

    if (view.me.carry === null) {
      const available = view.crates.filter((crate) =>
        !crate.loaded && crate.carrier === null && (this.avoidCrates.get(crate.id) ?? 0) <= now)
      const target = available.find((crate) => crate.id === this.targetCrate) ??
        available.reduce<(typeof available)[number] | null>((best, crate) => {
          const distance = distanceSquared(position, crate.position)
          return best === null || distance < distanceSquared(position, best.position) ? crate : best
        }, null)
      this.targetCrate = target?.id ?? null
      if (target) return this.atStation(position, target.position, "take", now, layout)
      // Nothing to carry: help by preparing the nearest open pier that is not prepared yet.
      const unprepared = view.jobs === "prep"
        ? PIERS_LIST.filter((pier) => pier !== view.closedPier && view.preparedMs[pier] === 0) : []
      if (!unprepared.length) return WAIT
      const pier = unprepared.reduce((best, candidate) =>
        distanceSquared(position, layout.piers[candidate]) < distanceSquared(position, layout.piers[best]) ? candidate : best)
      return this.atStation(position, layout.piers[pier], "prep", now, layout)
    }

    this.targetCrate = null
    const held = view.crates.find((crate) => crate.id === view.me.carry)
    if (!held) return WAIT
    if (view.me.role === "smuggler") {
      // After a swap, or with the last crate, walk towards the Weighhouse as if to inspect it,
      // then set the crate down on the way instead of dropping it beside the stamp table.
      const swapped = view.me.carrySeal !== held.expectedSeal
      if (swapped || (view.delivered === view.crates.length - 1 && view.me.sabotageLeft === 0)) {
        return this.atStation(position, layout.weighhouse, "drop", now, layout, ABANDON_DISTANCE)
      }
      if (view.me.sabotageLeft > 0) {
        const stamp = distanceSquared(position, layout.stamps.west) <= distanceSquared(position, layout.stamps.east)
          ? layout.stamps.west : layout.stamps.east
        return this.atStation(position, stamp, "stamp", now, layout)
      }
    }

    if (!view.me.verified) return this.atStation(position, layout.weighhouse, "weigh", now, layout)

    // Pick the open pier with the lowest expected time: walking, plus the timed load at an
    // unprepared pier in the pier-prep variant (B2). Straight-line distance is a rough guide.
    const cost = (pier: Pier) => {
      const walkMs = Math.sqrt(distanceSquared(position, layout.piers[pier])) / 3.7 * 1_000
      return walkMs + (view.jobs === "prep" && view.preparedMs[pier] <= walkMs ? SLOW_LOAD_MS : 0)
    }
    const closest = PIERS_LIST.filter((pier) => pier !== view.closedPier)
      .reduce((best, pier) => cost(pier) < cost(best) ? pier : best)
    return this.atStation(position, layout.piers[closest], "load", now, layout)
  }
}
