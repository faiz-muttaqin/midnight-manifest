import type { BotDifficulty } from "../shared/protocol"
import { getLayout } from "../shared/world"
import { GOALS, PORT_STRIKE, selectGoal, type Seat } from "./bots/goals"
import { BotMemory } from "./bots/memory"
import { Pacer } from "./bots/pacer"
import { StationFsm } from "./bots/station"
import { WAIT, type BotIntent, type BotObservation, type Context, type DeliberationSample, type GoalId } from "./bots/types"

export type { BotAction, BotIntent, BotObservation, DeliberationSample, GoalId } from "./bots/types"

/**
 * One bot seat: a utility-scored goal selector over small per-goal state machines (see
 * docs/bots.md). Each decision senses the observation, scores every goal, runs the winner's
 * state machine and returns one intent. The seat has no access to server truth: it reads the same
 * `RoomView` and rounded positions a human client receives.
 */
export class BotController {
  private pacer: Pacer
  private memory = new BotMemory()
  private station: StationFsm
  private seat: Seat
  /** The goal picked on the latest decision, for tests and offline tracing. Never sent to clients. */
  lastGoal: GoalId | null = null
  /** Optional measurement hook for the simulator. Unset in production. */
  onDeliberation?: (sample: DeliberationSample) => void

  /**
   * `etiquette` (default on) lets a bot leave a free crate to a human seat that is nearer and walking
   * towards it. The simulator turns it off to measure the rule on its own.
   */
  /**
   * `share` (default on) bounds how much of the team's work a bot takes while a human is working
   * (see bots/share.ts). The simulator turns it off to measure it on its own.
   */
  constructor(private readonly seed: number, difficulty: BotDifficulty = "normal", etiquette = true, share = true) {
    this.pacer = new Pacer(seed, difficulty)
    const sample = (kind: DeliberationSample["kind"], since: number, now: number) =>
      this.onDeliberation?.({ kind, role: this.memory.role, difficulty: this.pacer.difficulty, waitedMs: now - since })
    this.station = new StationFsm(this.pacer, sample)
    this.seat = { memory: this.memory, pacer: this.pacer, station: this.station, sample, etiquette, share }
  }

  reset(now: number, difficulty: BotDifficulty = "normal") {
    this.pacer.reset(now, difficulty)
    // A separate hash of the seed, so drawing the strike time never changes the reaction-time sequence.
    const hashed = Math.imul(this.seed ^ 0x9e3779b9, 2246822519) >>> 0
    this.memory.strikeRemainingMs = PORT_STRIKE.minMs + (hashed % (PORT_STRIKE.maxMs - PORT_STRIKE.minMs + 1))
    this.station.reset()
    this.memory.reset()
    this.lastGoal = null
  }

  /** Moves every pending deadline later, for a meeting that paused gameplay (M2). */
  postpone(ms: number) {
    this.pacer.postpone(ms)
    this.station.postpone(ms)
    this.memory.postpone(ms)
  }

  /** Reads the observation into a context, and updates what the seat remembers about itself. */
  private sense({ view, positions, now }: BotObservation): Context {
    const { memory } = this
    if (view.phase === "audit" || view.phase === "meeting" && view.meeting?.stage === "voting") {
      memory.role = view.me.role
      return { stage: "vote", view, now }
    }
    if (view.phase !== "shift") return { stage: "off", view, now }
    memory.role = view.me.role
    const position = positions.find((player) => player.slot === view.me.slot)?.position
    if (!position) return { stage: "off", view, now }
    // A crate set down without being loaded is ignored for a while, so the bot does not pick it straight up.
    if (view.me.carry === null && memory.lastCarry !== null && !view.crates[memory.lastCarry]?.loaded) {
      memory.avoidCrates.set(memory.lastCarry, now + 12_000)
    }
    memory.lastCarry = view.me.carry
    this.observeWork(view, positions, now)
    for (const crate of view.crates) {
      if (crate.carrier === null) continue
      const seen = memory.handlers.get(crate.id) ?? new Set<number>()
      seen.add(crate.carrier)
      memory.handlers.set(crate.id, seen)
    }
    const others = positions.filter((player) => player.slot !== view.me.slot).map((player) => player.position)
    return { stage: "shift", view, now, position, layout: getLayout(view.layout), positions, previous: memory.seen, others }
  }

  /** Records who carried what, who moved, and when cargo arrived, from the view alone. */
  private observeWork(view: BotObservation["view"], positions: BotObservation["positions"], now: number) {
    const { memory } = this
    memory.startedAt ??= now
    for (const crate of view.crates) if (crate.carrier !== null) memory.lastCarrier.set(crate.id, crate.carrier)
    for (const { slot, position } of positions) {
      const before = memory.seen.get(slot)
      if (before && (before.x !== position.x || before.z !== position.z)) memory.lastMoved.set(slot, now)
    }
    const arrived = view.crates.filter((crate) => crate.arrived).length
    if (arrived > memory.arrivedCount) memory.cargoChangedAt = now
    memory.arrivedCount = arrived
  }

  decide(observation: BotObservation): BotIntent {
    const context = this.sense(observation)
    const goal = selectGoal(GOALS, context, this.seat)
    for (const other of GOALS) if (other !== goal) other.release?.(context, this.seat)
    this.lastGoal = goal?.id ?? null
    const intent = goal?.run(context, this.seat) ?? WAIT
    if (context.stage === "shift") this.memory.remember(context.positions)
    return intent
  }
}
