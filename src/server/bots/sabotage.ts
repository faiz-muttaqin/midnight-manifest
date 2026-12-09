import type { RoomView } from "../../shared/protocol"
import {
  PIERS_LIST, SABOTAGE_PLANS, STATIONS, pierStation, stationPier, stationPoint, swapsLeft, within, type Point, type StationId,
} from "../../shared/world"
import type { Goal, Seat } from "./goals"
import { WAIT, inShift, type BotIntent, type ShiftContext } from "./types"

/**
 * Station jam goals (E2). Both read only the room view and the visible positions, like every goal.
 * Utility tiers sit between the existing ones in goals.ts: fetch 30, weigh 50, sabotage 65.
 */
export const JAM_TIER = 35
/** Read by the jam goal. Only the research harness changes it, to compare orderings. */
export const TUNING = { jamTier: JAM_TIER }
export const REPAIR_NEEDED_TIER = 55
export const REPAIR_IDLE_TIER = 25

/** Another seat this close to a station is treated as able to see a jam there (half of the narrowest phone view). */
export const OBSERVE_RADIUS = 6
/** A Smuggler that has waited this long at an observed station gives up on it. */
const PATIENCE_MS = 6_000
const GIVE_UP_MS = 15_000

function distanceSquared(a: Point, b: Point) {
  return (a.x - b.x) ** 2 + (a.z - b.z) ** 2
}

/**
 * Seal swaps the Smuggler bot plans to make. With the jam on offer it keeps one point back for a jam, so a
 * budget of 4 becomes one swap and two jams, not two swaps. Without it this is just the swaps left.
 */
export function plannedSwaps(view: RoomView) {
  const { jamCost } = SABOTAGE_PLANS[view.sabotage]
  return swapsLeft(view.sabotage, Math.max(0, view.me.sabotageLeft - (jamCost ?? 0)))
}

const jammedNow = (view: RoomView, station: StationId) => view.jammedMs[station] > 0

/** True when another seat stands within sight of the station. */
export function observed(others: readonly Point[], station: Point) {
  return others.some((other) => distanceSquared(other, station) <= OBSERVE_RADIUS ** 2)
}

/** The nearest open pier, which a Crew bot with a verified crate would use. */
function nearestOpenPier({ view, position, layout }: ShiftContext) {
  const open = PIERS_LIST.filter((pier) => pier !== view.closedPier)
  if (!open.length) return null
  return open.reduce((best, pier) =>
    distanceSquared(position, layout.piers[pier]) < distanceSquared(position, layout.piers[best]) ? pier : best)
}

/**
 * The jammed station this Crew seat is blocked by, if any: the Weighhouse with an unverified crate in hand,
 * or the nearest open pier with a verified one.
 */
function blockedStation(context: ShiftContext): StationId | null {
  const { view } = context
  if (view.me.carry === null || view.crates[view.me.carry] === undefined) return null
  if (!view.me.verified) return jammedNow(view, "weighhouse") ? "weighhouse" : null
  // With manifest orders (G0) the crate can only load at its ordered pier.
  const pier = view.crates[view.me.carry].destination ?? nearestOpenPier(context)
  return pier && pier !== view.closedPier && jammedNow(view, pierStation(pier)) ? pierStation(pier) : null
}

/** An empty-handed seat helps with the nearest jammed station. */
function nearestJammed({ view, position, layout }: ShiftContext) {
  return STATIONS.filter((station) => jammedNow(view, station)).reduce<StationId | null>((best, station) =>
    best === null || distanceSquared(position, stationPoint(layout, station)) < distanceSquared(position, stationPoint(layout, best))
      ? station : best, null)
}

function repairTarget(context: ShiftContext): { station: StationId; tier: number } | null {
  if (context.view.me.role !== "crew") return null
  const blocked = blockedStation(context)
  if (blocked) return { station: blocked, tier: REPAIR_NEEDED_TIER }
  if (context.view.me.carry !== null) return null
  const station = nearestJammed(context)
  return station ? { station, tier: REPAIR_IDLE_TIER } : null
}

/**
 * Crew repair a station they are blocked by first. With empty hands and no crate left to fetch
 * (the fetch goal outranks this tier), they help with the nearest jam. A repair is a short job, so it needs no state.
 */
export const repair: Goal = {
  id: "repair",
  score(context) {
    if (!inShift(context) || context.view.me.job) return 0
    return repairTarget(context)?.tier ?? 0
  },
  run(context, seat) {
    if (!inShift(context)) return WAIT
    const target = repairTarget(context)
    if (!target) return WAIT
    seat.memory.targetCrate = null
    return seat.station.step(context.position, stationPoint(context.layout, target.station), "repair", context.now, context.layout)
  },
}

type JamState = { target: StationId | null; waitingSince: number | null; avoidUntil: Partial<Record<StationId, number>> }
const states = new WeakMap<Seat, JamState>()
const stateOf = (seat: Seat): JamState => {
  let state = states.get(seat)
  if (!state) states.set(seat, state = { target: null, waitingSince: null, avoidUntil: {} })
  return state
}

function canJam({ view, now }: ShiftContext, state: JamState) {
  const cost = SABOTAGE_PLANS[view.sabotage].jamCost
  return view.me.role === "smuggler" && cost !== null && view.me.sabotageLeft >= cost && view.me.carry === null &&
    view.me.jamCooldownMs === 0 && !view.me.job && view.delivered < view.crates.length &&
    candidates(view, state, now).length > 0
}

function candidates(view: RoomView, state: JamState, now: number) {
  return STATIONS.filter((station) => !jammedNow(view, station) && (state.avoidUntil[station] ?? 0) <= now &&
    (stationPier(station) === null || stationPier(station) !== view.closedPier))
}

/**
 * The Smuggler jams a station when nobody is in sight of it. It walks to the nearest candidate, waits there while
 * another seat could see it, and gives up on that station after a while to go back to blending in with crate work.
 */
export const jam: Goal = {
  id: "jam",
  score(context, seat) {
    return inShift(context) && canJam(context, stateOf(seat)) ? TUNING.jamTier : 0
  },
  run(context, seat) {
    if (!inShift(context)) return WAIT
    const state = stateOf(seat)
    const { view, now, position, layout } = context
    const options = candidates(view, state, now)
    // With a crate on its way (carried by another seat) every Crew seat must pass the Weighhouse, so it comes first.
    const busy = view.crates.some((crate) => crate.carrier !== null && crate.carrier !== view.me.slot)
    const rank = (station: StationId) =>
      (busy && station === "weighhouse" ? 0 : 1e6) + distanceSquared(position, stationPoint(layout, station))
    const target = state.target !== null && options.includes(state.target) ? state.target
      : options.reduce((best, station) => rank(station) < rank(best) ? station : best)
    state.target = target
    seat.memory.targetCrate = null
    const point = stationPoint(layout, target)
    if (within(position, point, 1.1) && observed(context.others, point)) {
      state.waitingSince ??= now
      if (now - state.waitingSince > PATIENCE_MS) {
        state.avoidUntil[target] = now + GIVE_UP_MS
        state.waitingSince = null
        state.target = null
      }
      return WAIT
    }
    state.waitingSince = null
    return seat.station.step(position, point, "jam", now, layout) as BotIntent
  },
  release(_context, seat) {
    const state = states.get(seat)
    if (state) {
      state.waitingSince = null
      state.target = null
    }
  },
}
