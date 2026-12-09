import type { BotMemory } from "./memory"
import type { ShiftContext } from "./types"

/** A human seat counts as active while it moved within this long, or until it has had this long to start. */
export const ACTIVE_WINDOW_MS = 8_000
/** A crate reserved for an active human is released to the bots once nobody has taken it for this long. */
export const RESERVE_MS = 30_000
/** On top of 1/n, a bot may hold this much more of the team's started chains. */
export const SHARE_ALLOWANCE = .25

/**
 * Bounded bot share (G0, PR A): while an eligible human is working, a bot leaves enough free crates
 * for that human and does not start a chain once its own share of the team's chains is above fair.
 * Nothing here slows a bot or changes its reaction time. It reads only what a client sees: which
 * seats are bots, who carries which crate, which crates are loaded, and rounded positions.
 *
 * - Eligible human: an online human seat other than this one that moved within ACTIVE_WINDOW_MS
 *   (a human who has not moved yet counts for the first ACTIVE_WINDOW_MS of the shift).
 * - Entitlement: ceil(crates / seats) chains per eligible human, held back from the bots until
 *   the human has them or RESERVE_MS has passed since the last cargo arrived.
 * - Fair share: 1/seats plus SHARE_ALLOWANCE of the chains started so far (loaded or carried).
 *   A bot's first chain is always allowed.
 *
 * A chain is attributed to the last seat seen carrying a crate that is now loaded, or to the seat
 * carrying it now. Crates set down or returned do not count.
 */
export function mayStartChain(context: ShiftContext, memory: BotMemory, freeCrates: number) {
  const { view, now } = context
  const me = view.me.slot
  const seats = view.players.length
  const chainsBy = (slot: number) => view.crates.filter((crate) =>
    crate.carrier === slot || crate.loaded && memory.lastCarrier.get(crate.id) === slot).length
  const humans = view.players.filter((player) => !player.bot && player.online && player.slot !== me &&
    now - (memory.lastMoved.get(player.slot) ?? memory.startedAt ?? now) <= ACTIVE_WINDOW_MS)
  if (!humans.length) return true

  const entitlement = Math.ceil(view.crates.length / seats)
  const reserved = now - memory.cargoChangedAt > RESERVE_MS ? 0
    : humans.reduce((sum, human) => sum + Math.max(0, entitlement - chainsBy(human.slot)), 0)
  if (freeCrates - reserved < 1) return false

  const mine = chainsBy(me)
  const started = view.crates.filter((crate) => crate.loaded || crate.carrier !== null).length
  return mine < 1 || mine + 1 <= (started + 1) * (1 / seats + SHARE_ALLOWANCE)
}
