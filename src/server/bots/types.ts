import type { BotDifficulty, Interaction, Movement, RoomView } from "../../shared/protocol"
import type { MarketLayout, Pier, Point } from "../../shared/world"

/** Everything a bot may read. The type has no field for server-only truth (seals, other roles). */
export type BotObservation = { view: RoomView; positions: readonly Movement[]; now: number }

export type BotAction = { type: "interact"; interaction: Interaction } |
  { type: "share" } | { type: "vote"; pier: Pier } | { type: "audit" }
export type BotIntent = { mask: number; action?: BotAction }
export const WAIT: BotIntent = { mask: 0 }

/** One post-arrival (or post-trigger) decision, for offline measurement. Never sent to clients. */
export type DeliberationSample = {
  kind: Interaction | "share" | "vote" | "audit"
  role: "crew" | "smuggler" | null
  difficulty: BotDifficulty
  /** From arriving at the station (or seeing the trigger) to acting. */
  waitedMs: number
}

/**
 * Where a decision happens. "vote" is a pier audit or the voting stage of a Harbor Meeting.
 * "shift" is the live round with this seat's position known. "off" is everything else
 * (lobby, intro, discussion, results, or a shift with no position yet): the bot waits.
 */
export type Stage = "vote" | "shift" | "off"

export type GoalId =
  | "vote" | "share" | "audit" | "hold" | "dispose" | "sabotage" | "repair" | "weigh" | "load" | "jam" | "fetch" | "prep" | "strand" | "idle"

type Base = {
  readonly view: RoomView
  readonly now: number
}

/** What the room shows this tick. A shift also knows this seat's position and the map. */
export type ShiftContext = Base & {
  readonly stage: "shift"
  readonly position: Point
  readonly layout: MarketLayout
  /** Where every other seat stands, from the same rounded snapshot a client gets. */
  readonly others: readonly Point[]
  /** Every visible seat's rounded position this tick, and where each was on the previous decision. */
  readonly positions: readonly Movement[]
  readonly previous: ReadonlyMap<number, Point>
}
export type Context = ShiftContext | (Base & { readonly stage: "vote" | "off" })

export const inShift = (context: Context): context is ShiftContext => context.stage === "shift"
