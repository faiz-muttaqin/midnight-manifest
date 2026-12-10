import type { Interaction, RoomView } from "../../shared/protocol"
import { headingTo } from "../bot-navigation"
import { PIERS_LIST, SLOW_LOAD_MS, type Pier, type Point } from "../../shared/world"
import type { BotMemory } from "./memory"
import { mayStartChain } from "./share"
import type { Pacer } from "./pacer"
import { jam, plannedSwaps, repair } from "./sabotage"
import type { StationFsm } from "./station"
import {
  WAIT, inShift, type BotAction, type BotIntent, type Context, type DeliberationSample, type GoalId, type ShiftContext,
} from "./types"

/** A bot carrying a crate it will not load sets it down once it is this close to the Weighhouse. */
const ABANDON_DISTANCE = 3.2
/** Straight-line walking speed used to compare piers, in units per second. */
const WALK_SPEED = 3.7

type Crate = RoomView["crates"][number]

/** What a goal may touch. Goals never reach into each other. */
export type Seat = {
  memory: BotMemory
  pacer: Pacer
  station: StationFsm
  /** Teammate etiquette: leave a free crate to a human seat that is nearer and walking towards it. */
  etiquette: boolean
  /** Bounded share: while a human is working, leave it crates and do not take more than a fair share. */
  share: boolean
  /** Reports one decision to the offline measurement hook. */
  sample: (kind: DeliberationSample["kind"], since: number, now: number) => void
}

/**
 * A goal scores itself from the context (zero or less means not applicable), and when picked runs
 * one step of its own small state machine and returns an intent. `release` runs on a tick where
 * another goal was picked, so a goal can drop state that only makes sense while it is active.
 */
export type Goal = {
  readonly id: GoalId
  score(context: Context, seat: Seat): number
  run(context: Context, seat: Seat): BotIntent
  release?(context: Context, seat: Seat): void
}

/**
 * Fixed utility tiers. In D1 every score is a constant tier, so the highest applicable tier wins
 * exactly as the old priority list did. D2 can replace a constant with a response curve (distance,
 * time left, belief) without touching the goals' state machines.
 */
export const TIER = {
  vote: 100, share: 90, audit: 85, hold: 80, dispose: 70, sabotage: 65, weigh: 50, load: 40, fetch: 30, prep: 20, strand: 5, idle: 1,
} as const

function distanceSquared(a: Point, b: Point) {
  return (a.x - b.x) ** 2 + (a.z - b.z) ** 2
}

/** One cooldown shared by the non-spatial actions (share, vote), measured from when the bot saw the trigger. */
function act(action: BotAction, seat: Seat, now: number, since: number): BotIntent {
  if (!seat.pacer.ready(now)) return WAIT
  seat.pacer.cooldown(now)
  seat.sample(action.type === "interact" ? action.interaction : action.type, since, now)
  return { mask: 0, action }
}

const held = (view: RoomView) => view.me.carry === null ? undefined : view.crates.find((crate) => crate.id === view.me.carry)

/** A human seat counts as heading for a crate when it is nearer than this bot and its distance shrank since the last look. */
const APPROACH_EPSILON = .02

function heldBySomeone(view: RoomView, slot: number) {
  return view.crates.some((crate) => crate.carrier === slot)
}

/**
 * Teammate etiquette, a cooperative rule and not a delay: the bot does not take a free crate a human
 * is nearer to and moving towards. It needs only what a client sees (which seats are bots, and the
 * rounded positions), and applies to both roles so it is no tell. A bot that is nearer, or a human who
 * stands still or already carries a crate, does not hold the bot back.
 */
function humanApproaching({ view, position, positions, previous }: ShiftContext, crate: Crate) {
  const mine = distanceSquared(position, crate.position)
  return view.players.some((player) => {
    if (player.bot || !player.online || player.slot === view.me.slot || heldBySomeone(view, player.slot)) return false
    const now = positions.find((entry) => entry.slot === player.slot)?.position
    const before = previous.get(player.slot)
    if (!now || !before) return false
    const nearer = distanceSquared(now, crate.position)
    return nearer < mine &&
      Math.sqrt(distanceSquared(before, crate.position)) - Math.sqrt(nearer) > APPROACH_EPSILON
  })
}

/** Crates this seat may walk to: arrived, free, unloaded, not one it just set down, not one a human is going for. */
function availableCrates(context: ShiftContext, { memory, etiquette, share }: Seat) {
  const { view, now } = context
  const free = view.crates.filter((crate) =>
    crate.arrived && !crate.loaded && crate.carrier === null && (memory.avoidCrates.get(crate.id) ?? 0) <= now &&
    !(etiquette && humanApproaching(context, crate)))
  // Over its share while a human works: no new chain. The bot prepares a pier or waits instead.
  return share && free.length && !mayStartChain(context, memory, free.length) ? [] : free
}

function unpreparedPiers({ view }: ShiftContext) {
  return view.jobs !== "standard"
    ? PIERS_LIST.filter((pier) => pier !== view.closedPier && view.preparedMs[pier] === 0) : []
}

/** Bots vote in a pier audit, or in a Harbor Meeting once voting opens. They wait through discussion. */
const vote: Goal = {
  id: "vote",
  score: ({ stage }) => stage === "vote" ? TIER.vote : 0,
  run({ view, now }, seat) {
    const { memory, pacer } = seat
    memory.voteSeenAt ??= now
    memory.voteAt ??= now + pacer.delay()
    if (view.me.voted || now < memory.voteAt) return WAIT
    const evidencePier = view.evidence.at(-1)?.pier ?? "west"
    const pier = view.me.role === "smuggler"
      ? evidencePier === "west" ? "east" : "west"
      : evidencePier
    return act({ type: "vote", pier }, seat, now, memory.voteSeenAt)
  },
  // Any tick that is not a vote starts the next vote afresh.
  release(_context, { memory }) {
    memory.voteAt = null
    memory.voteSeenAt = null
  },
}

/** A Crew seat that found a mismatch tells the room. */
const share: Goal = {
  id: "share",
  score({ stage, view }) {
    const found = view.me.found
    return stage === "shift" && found !== null && view.me.role === "crew" &&
      !view.evidence.some((item) => item.crate === found.crate && item.pier === found.pier) ? TIER.share : 0
  },
  run({ now }, seat) {
    seat.memory.shareSeenAt ??= now
    return act({ type: "share" }, seat, now, seat.memory.shareSeenAt)
  },
  release({ stage }, { memory }) {
    // Only a live shift clears it: a pause for a meeting keeps the pending share.
    if (stage === "shift") memory.shareSeenAt = null
  },
}

/**
 * Port shift: a Crew bot calls the one audit (a Harbor Meeting with the clock paused) for a late sweep, once a quick-checked
 * order is aboard and the shift is in its last 90 seconds. The sweep recalls every smuggled crate aboard. The Smuggler bot never
 * calls it. It uses only the public count of quick-checked orders aboard and the clock, and any Crew bot may be the one that acts.
 */
export const AUDIT_SWEEP_MS = 90_000
const audit: Goal = {
  id: "audit",
  score: ({ stage, view }) => stage === "shift" && view.flow === "port" && view.me.role === "crew" && view.quickAboard > 0 &&
    !view.auditUsed && view.clockMs <= AUDIT_SWEEP_MS && view.clockMs > 30_000 ? TIER.audit : 0,
  run: ({ now }, seat) => act({ type: "audit" }, seat, now, now),
}

/** A timed pier job (B2) needs the bot to stay put until it finishes. */
const hold: Goal = {
  id: "hold",
  score: ({ stage, view }) => stage === "shift" && view.me.job ? TIER.hold : 0,
  run: () => WAIT,
}

/** Shared shape of a goal that walks to a station and acts there, with the held crate in hand. */
function carryGoal(id: GoalId, tier: number, applies: (context: ShiftContext, crate: Crate, seat: Seat) => boolean,
  plan: (context: ShiftContext, crate: Crate) => { target: Point; action: Interaction; reach?: number }): Goal {
  return {
    id,
    score(context, seat) {
      if (!inShift(context)) return 0
      const crate = held(context.view)
      return crate && applies(context, crate, seat) ? tier : 0
    },
    run(context, seat) {
      if (!inShift(context)) return WAIT
      seat.memory.targetCrate = null
      const crate = held(context.view)
      if (!crate) return WAIT
      const { target, action, reach } = plan(context, crate)
      return seat.station.step(context.position, target, action, context.now, context.layout, reach)
    },
  }
}

/**
 * After a swap, or with the last crate, the Smuggler walks towards the Weighhouse as if to inspect
 * it, then sets the crate down on the way instead of dropping it beside the stamp table.
 */
const dispose = carryGoal("dispose", TIER.dispose,
  ({ view }, crate) => view.me.role === "smuggler" && view.scale !== "checks" &&
    (view.me.carrySeal !== crate.expectedSeal ||
      (view.delivered === view.crates.length - 1 && plannedSwaps(view) === 0)),
  ({ layout }) => ({ target: layout.weighhouse, action: "drop", reach: ABANDON_DISTANCE }))

/**
 * Port shift: the Smuggler bot works like a Crew seat until its strike time, which each bot draws once per shift from its
 * seed, uniformly between these bounds as time left on the departure clock. A swap before the late sweep (see the audit goal)
 * is recalled, so when to strike is the Smuggler's real decision. Only the port flow uses it. A tuning knob, not a rule.
 */
export const PORT_STRIKE = { minMs: 30_000, maxMs: 150_000 }

/** The Smuggler swaps a seal at the nearer stamp table while it has swaps left. */
const sabotage = carryGoal("sabotage", TIER.sabotage,
  // With quick checks a swapped crate is not set down (see dispose), so a seal already swapped is not swapped again.
  ({ view }, crate, { memory }) => view.me.role === "smuggler" && plannedSwaps(view) > 0 &&
    (view.scale !== "checks" || view.me.carrySeal === crate.expectedSeal) &&
    (view.flow !== "port" || view.clockMs <= memory.strikeRemainingMs),
  ({ layout, position }) => ({
    target: distanceSquared(position, layout.stamps.west) <= distanceSquared(position, layout.stamps.east)
      ? layout.stamps.west : layout.stamps.east,
    action: "stamp",
  }))

/**
 * At the shared scale (G0 card P3) a bot waits beside a busy scale instead of trying it, then inspects as usual.
 * The same rule and the same public information as a human: who is using the scale is on every seat's screen.
 */
/**
 * With quick and full checks (B2) a bot picks one once per crate and sticks to it: the Smuggler always takes the
 * quick check; Crew take a full check when nobody is waiting, when the crate has been in anyone else's hands, or when
 * the carried seal looks wrong, and a quick check otherwise. The Smuggler's habit is public in the check log.
 */
function checkAction({ view }: ShiftContext, { memory }: Seat, crate: Crate): "weigh" | "quick" {
  if (memory.checkChoice?.crate === crate.id) return memory.checkChoice.action
  const handledByOthers = [...(memory.handlers.get(crate.id) ?? [])].some((slot) => slot !== view.me.slot)
  const queueing = view.scaleState.queue > 0 || view.scaleState.by !== null
  const action = memory.role === "smuggler" ? "quick"
    : !queueing || handledByOthers || view.me.carrySeal !== crate.expectedSeal ? "weigh" : "quick"
  memory.checkChoice = { crate: crate.id, action }
  return action
}

const weigh: Goal = {
  id: "weigh",
  score(context) {
    if (!inShift(context)) return 0
    return held(context.view) && !context.view.me.verified ? TIER.weigh : 0
  },
  run(context, seat) {
    if (!inShift(context)) return WAIT
    seat.memory.targetCrate = null
    const crate = held(context.view)
    if (!crate) return WAIT
    const { view, position, layout, now } = context
    if (view.scale !== "single" && view.scaleState.by !== null && view.scaleState.by !== view.me.slot) {
      return { mask: headingTo(position, layout.weighhouse, layout) }
    }
    const action: Interaction = view.scale === "checks" ? checkAction(context, seat, crate) : "weigh"
    return seat.station.step(position, layout.weighhouse, action, now, layout)
  },
}

/**
 * A crate with a manifest order goes to its ordered pier, for both roles. Otherwise pick the open pier
 * with the lowest expected time: walking, plus the timed load at an unprepared pier in the pier-prep
 * variant (B2). Straight-line distance is a rough guide. When the ordered pier is closed by an audit,
 * the bot walks there and waits, and does not try to load until it reopens.
 */
const load: Goal = {
  id: "load",
  score(context) {
    if (!inShift(context)) return 0
    const crate = held(context.view)
    return crate && context.view.me.verified ? TIER.load : 0
  },
  run(context, seat) {
    if (!inShift(context)) return WAIT
    seat.memory.targetCrate = null
    const crate = held(context.view)
    if (!crate) return WAIT
    const { view, position, layout, now } = context
    const cost = (pier: Pier) => {
      const walkMs = Math.sqrt(distanceSquared(position, layout.piers[pier])) / WALK_SPEED * 1_000
      return walkMs + (view.jobs !== "standard" && view.preparedMs[pier] <= walkMs ? SLOW_LOAD_MS : 0)
    }
    const closest = crate.destination ?? PIERS_LIST.filter((pier) => pier !== view.closedPier)
      .reduce((best, pier) => cost(pier) < cost(best) ? pier : best)
    if (closest === view.closedPier) return { mask: headingTo(position, layout.piers[closest], layout) }
    return seat.station.step(position, layout.piers[closest], "load", now, layout)
  },
}

function canCollect(context: ShiftContext, seat: Seat) {
  const stock = context.view.arrival === "warehouse" ? context.view.warehouseStock ?? 0 : 0
  return stock > 0 && (!seat.share || mayStartChain(context, seat.memory, stock))
}

/** Empty-handed: walk to the nearest free crate and take it, keeping the same crate while it stays free. */
const fetch: Goal = {
  id: "fetch",
  score: (context, seat) =>
    inShift(context) && context.view.me.carry === null && (availableCrates(context, seat).length || canCollect(context, seat)) ? TIER.fetch : 0,
  run(context, seat) {
    if (!inShift(context)) return WAIT
    const { memory } = seat
    const available = availableCrates(context, seat)
    const target = available.find((crate) => crate.id === memory.targetCrate) ??
      available.reduce<Crate | null>((best, crate) => {
        const distance = distanceSquared(context.position, crate.position)
        return best === null || distance < distanceSquared(context.position, best.position) ? crate : best
      }, null)
    memory.targetCrate = target?.id ?? null
    if (!target) return canCollect(context, seat)
      ? seat.station.step(context.position, context.layout.warehouse, "collect", context.now, context.layout) : WAIT
    return seat.station.step(context.position, target.position, "take", context.now, context.layout)
  },
}

/** Nothing to carry: help by preparing the nearest open pier that is not prepared yet. */
const prep: Goal = {
  id: "prep",
  score: (context, seat) =>
    inShift(context) && context.view.me.carry === null && !availableCrates(context, seat).length &&
    unpreparedPiers(context).length ? TIER.prep : 0,
  run(context, seat) {
    if (!inShift(context)) return WAIT
    seat.memory.targetCrate = null
    const piers = unpreparedPiers(context)
    if (!piers.length) return WAIT
    const { position, layout } = context
    const pier = piers.reduce((best, candidate) =>
      distanceSquared(position, layout.piers[candidate]) < distanceSquared(position, layout.piers[best]) ? candidate : best)
    return seat.station.step(position, layout.piers[pier], "prep", context.now, layout)
  },
}

/** Carrying a crate the view does not list: wait. Cannot happen with a consistent room view. */
const strand: Goal = {
  id: "strand",
  score: ({ stage, view }) => stage === "shift" && view.me.carry !== null && !held(view) ? TIER.strand : 0,
  run(_context, { memory }) {
    memory.targetCrate = null
    return WAIT
  },
}

/** Empty-handed with nothing to do. */
const idle: Goal = {
  id: "idle",
  score: ({ stage, view }) => stage === "shift" && view.me.carry === null ? TIER.idle : 0,
  run(_context, { memory }) {
    memory.targetCrate = null
    return WAIT
  },
}

/** Declared in tier order. Ties go to the earlier goal. `repair` (55 or 25) and `jam` (35) are the E2 goals in sabotage.ts. */
export const GOALS: readonly Goal[] = [vote, share, audit, hold, dispose, sabotage, repair, weigh, load, jam, fetch, prep, strand, idle]

/** The applicable goal with the highest score, or null when every goal scores zero. */
export function selectGoal(goals: readonly Goal[], context: Context, seat: Seat): Goal | null {
  let best: Goal | null = null
  let bestScore = 0
  for (const goal of goals) {
    const score = goal.score(context, seat)
    if (score > bestScore) {
      best = goal
      bestScore = score
    }
  }
  return best
}
