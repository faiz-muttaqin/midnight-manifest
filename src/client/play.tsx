import { useEffect, useMemo, useRef, useState } from "react"
import { type ClaimRequest, type CrateView, type Interaction, type RoomView, type SortRequest } from "../shared/protocol"
import {
  CRATES, PIERS_LIST, SABOTAGE_PLANS, STATIONS, STATION_LABELS, WEIGHHOUSE, getLayout, pierLabel, stationAt, stationPier, step, swapsLeft,
  portPace, within, type Pier, type Point, type StationId,
} from "../shared/world"
import { Icon } from "./icons"
import { type MovementSession } from "./session"
import {
  CargoPill, ClockPill, paceText, WavePill, ScalePill, ScaleLog, TideBanner, ClosedPierBanner, JammedStationBanner, PreparedPierBanner, StartingBanner, ConnectionPill, ContextAction, EvidenceButton, HeldCrate, Objective,
  ReconnectOverlay, RoleChip, RotateHint, SettingsButton, Toast, TopHud, FullscreenButton, type ContextChoice,
} from "./ui/hud"
import { RoleReveal } from "./ui/role-reveal"
import { MeetingSheet } from "./ui/meeting"
import { AuditSheet, EvidenceSheet } from "./ui/sheets"
import { type Notice } from "./ui/types"
import { WorldBoard } from "./world-board"
import { Modal } from "./ui/modal"

type Choice = ContextChoice & { action: Interaction }

const stationNoun = (station: StationId) => station === "weighhouse" ? "scale" : "pier"

function nearbyAction(view: RoomView, position: Point): Choice | null {
  const layout = getLayout(view.layout)
  const { weighhouse, stamps, piers } = layout
  if (view.phase !== "shift" || view.me.job) return null
  // E2: anyone can repair a jammed station, with or without a crate. It comes before that station's usual action.
  const station = stationAt(layout, position)
  if (station && view.jammedMs[station] > 0) return { action: "repair", verb: "Repair " + stationNoun(station) + " (3 s)", icon: "jam" }
  if (view.me.carry === null) {
    if (view.crates.some((crate) => crate.arrived && crate.carrier === null && !crate.loaded && within(position, crate.position))) {
      return { action: "take", verb: "Pick up", icon: "hand" }
    }
    if (view.arrival === "warehouse" && (view.warehouseStock ?? 0) > 0 && within(position, layout.warehouse)) {
      return { action: "collect", verb: "Collect order", icon: "hand" }
    }
    // Pier-prep jobs (B2): empty hands at an open, unprepared pier can prepare it.
    const pier = PIERS_LIST.find((candidate) => within(position, piers[candidate]))
    if (view.jobs !== "standard" && pier && pier !== view.closedPier && view.preparedMs[pier] === 0) {
      return { action: "prep", verb: "Prepare pier", icon: "lantern" }
    }
    // E2: the Smuggler can jam a station with empty hands. Only the Smuggler's own button shows this.
    const { jamCost } = SABOTAGE_PLANS[view.sabotage]
    const stationPierName = station && stationPier(station)
    if (station && view.me.role === "smuggler" && jamCost !== null && view.me.sabotageLeft >= jamCost &&
      view.me.jamCooldownMs === 0 && !(stationPierName && stationPierName === view.closedPier)) {
      return { action: "jam", verb: "Jam " + stationNoun(station), icon: "jam" }
    }
    return null
  }
  if (within(position, weighhouse)) {
    if (view.scale !== "checks") return { action: "weigh", verb: "Inspect seal", icon: "scale" }
    // With quick and full checks, the full check is the main action; the quick check is offered beside it.
    if (view.crates[view.me.carry]?.check !== "full") return { action: "weigh", verb: "Full check (3 s)", icon: "scale" }
  }
  if (view.me.role === "smuggler" && swapsLeft(view.sabotage, view.me.sabotageLeft) > 0 &&
    PIERS_LIST.some((pier) => within(position, stamps[pier]))) {
    return { action: "stamp", verb: "Swap seal", icon: "stamp" }
  }
  const pier = PIERS_LIST.find((candidate) => within(position, piers[candidate]))
  if (pier) {
    const slow = view.jobs !== "standard" && view.preparedMs[pier] === 0
    return { action: "load", verb: slow ? "Load crate (3 s)" : "Load crate", icon: "boat" }
  }
  return null
}

function objectiveFor(view: RoomView, sharedFinding: boolean) {
  if (view.phase === "intro") return "Read your role. Everyone starts moving together"
  if (view.phase === "audit") return "Vote for the pier to check"
  if (view.phase === "meeting") return "Harbor Meeting. Work resumes from the same spot when it ends"
  const { carry, verified, role, sabotageLeft, found, job } = view.me
  const quotaLeft = view.quota === null ? null : Math.max(0, view.quota - view.delivered)
  if (job) {
    if (job.action === "check") return "Inspecting at the scale. Stay close until it finishes"
    if (job.action === "quick" || job.action === "full") {
      return (job.action === "quick" ? "Quick check" : "Full check") + " at the scale. Stay close until it finishes"
    }
    const verb = { load: "Loading at ", prep: "Preparing ", jam: "Working at ", repair: "Repairing " }[job.action]
    return verb + (job.pier ? pierLabel(job.pier) : "the Weighhouse") + ". Stay close until it finishes"
  }
  // E2: a jam blocks the station this seat needs next. Say so, and that anyone can repair it.
  const jammed = STATIONS.filter((station) => view.jammedMs[station] > 0)
  const openPiers = PIERS_LIST.filter((pier) => pier !== view.closedPier)
  const blocked = carry === null ? null : !verified ? (view.jammedMs.weighhouse > 0 ? "weighhouse" : null)
    : (view.crates[carry].destination ? [view.crates[carry].destination!] : openPiers)
      .every((pier) => view.jammedMs[pier === "west" ? "west_pier" : "east_pier"] > 0)
      ? ((view.crates[carry].destination ?? openPiers[0]) === "east" ? "east_pier" : "west_pier") : null
  if (blocked) return "Jammed: " + STATION_LABELS[blocked] + ". Anyone can repair it in 3 s, or wait for it to clear"
  const plan = SABOTAGE_PLANS[view.sabotage]
  const jamHint = role === "smuggler" && plan.jamCost !== null && sabotageLeft >= plan.jamCost
    ? view.me.jamCooldownMs > 0 ? ". Your jam is cooling down" : ", or jam a station when nobody is watching" : ""
  if (carry === null) {
    const wait = view.nextWave && !view.crates.some((crate) => crate.arrived && !crate.loaded && crate.carrier === null)
    const text = view.arrival === "warehouse" && (view.warehouseStock ?? 0) > 0
      ? "Collect an order at the Warehouse"
      : view.arrival === "warehouse" && view.crates.some((crate) => crate.arrived && !crate.loaded && crate.carrier === null)
        ? "Pick up the crate left on the dock"
      : view.arrival === "warehouse" ? "No orders ready. Help the crew while the Warehouse restocks"
      : wait
      ? "No cargo at the Warehouse yet. The next wave is on its way" + (view.jobs !== "standard" ? ". Help by preparing a pier" : "")
      : view.jobs !== "standard" && view.crates.every((crate) => crate.loaded || crate.carrier !== null)
        ? "No free crate. Help by preparing a pier"
        : quotaLeft !== null ? "Pick up an order at the Warehouse. " + (view.quota ? paceText(portPace(view.delivered, view.quota, view.clockMs), view.quota) : "") +
          (quotaLeft === 0 ? ". The quota is met: keep it safe" : "") : "Pick up a crate at the Warehouse"
    return text +
      (jammed.length && role !== "smuggler" ? ". " + STATION_LABELS[jammed[0]][0].toUpperCase() + STATION_LABELS[jammed[0]].slice(1) + " is jammed: repair it to help" : "") + jamHint
  }
  const stamp = role === "smuggler" && swapsLeft(view.sabotage, sabotageLeft) > 0 ? ", or swap its seal at a stamp table by a pier" : ""
  if (found?.crate === carry && !sharedFinding) {
    return "Seal mismatch. Share it in Evidence, or inspect again to replace the seal" + stamp
  }
  if (!verified) {
    if (view.scale === "checks") return "Check it at the scale: a quick check is fast but skips the seal" + stamp
    return (view.scale === "shared" && view.scaleState.by !== null ? "The scale is busy. Wait beside it, then inspect the crate" : "Inspect it at the Weighhouse") + stamp
  }
  const destination = view.crates[carry].destination
  // Tide window (P6): the warning names the pier that is about to close, so the choice is visible before it happens.
  const closing = view.tide?.stage === "warning" ? view.tide.pier : null
  if (destination) {
    if (destination === view.closedPier) {
      return pierLabel(destination) + " is closed. This crate is ordered there, so wait for it to reopen" + stamp
    }
    return "Load it at " + pierLabel(destination) + ", where it is ordered" +
      (destination === closing ? ". The tide closes it soon, so go now or wait" : "") + stamp
  }
  if (closing && !view.closedPier) {
    return "Load it at " + pierLabel(PIERS_LIST.find((pier) => pier !== closing)!) + ". " + pierLabel(closing) + " closes for the tide soon" + stamp
  }
  const open = view.closedPier ? PIERS_LIST.find((pier) => pier !== view.closedPier) : null
  return (open ? "Load it at " + pierLabel(open) + ", the other pier is closed" : "Load it at an open pier") + stamp
}

/** Blocks repeat sends for a moment. Clears when the server answers or after 400 ms. */
function usePending(...answers: unknown[]) {
  const [pending, setPending] = useState(false)
  const guard = useRef(false)
  const timer = useRef(0)
  const stop = () => {
    window.clearTimeout(timer.current)
    guard.current = false
    setPending(false)
  }
  useEffect(stop, answers)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const begin = () => {
    guard.current = true
    setPending(true)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(stop, 400)
  }
  return { pending, guard, begin }
}

export function GameScreen({ view, receivedAt, movement, notice, reconnecting, paused, send, openSettings, leave }: {
  view: RoomView
  receivedAt: number
  movement: MovementSession
  notice: Notice | null
  reconnecting: boolean
  /** True while the settings dialog is open. */
  paused: boolean
  send: (action: string, payload?: Interaction | Pier | ClaimRequest | SortRequest) => void
  openSettings: () => void
  leave: () => void
}) {
  const [position, setPosition] = useState<Point>({ x: 0, z: 0 })
  const [reveal, setReveal] = useState<"auto" | "manual" | null>(
    view.phase === "intro" || view.phase === "shift" ? "auto" : null)
  const [evidenceOpen, setEvidenceOpen] = useState(false)
  const [sortingId, setSortingId] = useState<string | null>(null)
  const [sortFeedback, setSortFeedback] = useState("")
  const { pending, guard, begin } = usePending(view, notice)
  const jammedStations = useMemo(
    () => STATIONS.filter((station) => view.jammedMs[station] > 0), [view.jammedMs.weighhouse > 0, view.jammedMs.west_pier > 0, view.jammedMs.east_pier > 0])
  const names = useMemo(
    () => Object.fromEntries(view.players.map((player) =>
      [player.slot, player.bot ? player.name + " · Bot" : player.name])) as Record<number, string>,
    [view.players],
  )

  useEffect(() => {
    if (view.phase !== "shift") setEvidenceOpen(false)
    // The intro card closes itself when the server starts the shift for everyone.
    if (view.phase === "shift") setReveal((current) => current === "auto" ? null : current)
  }, [view.phase])

  // Tide window (P6): a short buzz where the browser supports it, once per warning. Skipped when motion is reduced.
  const tideStage = view.tide?.stage
  useEffect(() => {
    if (tideStage !== "warning" || document.documentElement.dataset.motion === "reduce") return
    navigator.vibrate?.([120, 80, 120])
  }, [tideStage])

  const action = nearbyAction(view, position)
  const quickCheck = view.scale === "checks" && view.phase === "shift" && !view.me.job && view.me.carry !== null &&
    view.crates[view.me.carry]?.check === "none" && within(position, getLayout(view.layout).weighhouse)
  const role = view.me.role ?? "crew"
  const held = view.me.carry === null ? null : view.crates[view.me.carry]
  const found = view.me.found
  const shared = Boolean(found && view.evidence.some((item) => item.crate === found.crate && item.pier === found.pier))
  const evidenceCount = view.evidence.length + (found && !shared ? 1 : 0) + (view.auditReport ? 1 : 0)
  const canAct = view.phase === "shift" && !reconnecting
  const active = canAct && !paused && !evidenceOpen && reveal === null && sortingId === null
  const atSorting = view.jobs === "sorting" && view.me.carry === null &&
    within(position, getLayout(view.layout).stamps.west)
  useEffect(() => {
    if (sortingId && (!canAct || !atSorting || view.sorting?.id !== sortingId)) setSortingId(null)
  }, [sortingId, canAct, atSorting, view.sorting?.id])
  useEffect(() => {
    if (sortingId && notice) setSortFeedback(notice.text)
  }, [notice?.id])

  const interact = () => {
    if (!action || !canAct || guard.current) return
    begin()
    send("interact", action.action)
  }

  return (
    <div className="shift-root">
      <WorldBoard
        layout={getLayout(view.layout)}
        active={active}
        advance={(mask, ms) => ({
          players: movement.advance(mask, ms), ownSlot: view.me.slot, sorting: view.jobs === "sorting", warehousePickup: view.arrival === "warehouse", warehouseStock: view.warehouseStock,
          crates: view.crates.filter((crate) => crate.arrived), closedPier: view.closedPier, jammed: jammedStations, names,
          tide: view.tide && { pier: view.tide.pier, stage: view.tide.stage },
        })}
        onPosition={setPosition} interact={interact}
        overlay={<>
          <TopHud
            left={<>
              <CargoPill delivered={view.delivered} total={view.crates.length} quota={view.quota} clockMs={view.clockMs} />
              {view.scale !== "single" && view.phase === "shift" && (
                <ScalePill state={view.scaleState} receivedAt={receivedAt} names={names} />
              )}
              {view.nextWave && view.phase !== "intro" && (
                <WavePill ms={view.nextWave.inMs} count={view.nextWave.count} receivedAt={receivedAt} />
              )}
              <ClockPill ms={view.clockMs} receivedAt={receivedAt} frozen={view.phase === "intro" || view.phase === "meeting" && view.investigation === "M2"} />
            </>}
            right={<>
              {reconnecting && <ConnectionPill />}
              <RoleChip role={role} onPress={() => setReveal("manual")} />
              <FullscreenButton />
              <SettingsButton onPress={openSettings} />
            </>}
            banner={<>
              {view.phase === "intro" && <StartingBanner ms={view.introMs} receivedAt={receivedAt} />}
              {view.jobs !== "standard" && PIERS_LIST.filter((pier) => view.preparedMs[pier] > 0).map((pier) => (
                <PreparedPierBanner key={pier} pier={pier} ms={view.preparedMs[pier]} receivedAt={receivedAt} />
              ))}
              {view.tide && view.phase !== "intro" && (
                <TideBanner pier={view.tide.pier} stage={view.tide.stage} ms={view.tide.ms} receivedAt={receivedAt} />
              )}
              {STATIONS.filter((station) => view.jammedMs[station] > 0).map((station) => (
                <JammedStationBanner key={station} label={STATION_LABELS[station][0].toUpperCase() + STATION_LABELS[station].slice(1)}
                  ms={view.jammedMs[station]} receivedAt={receivedAt} />
              ))}
              {view.closedPier && view.tide?.stage !== "closed" && (
                <ClosedPierBanner pier={view.closedPier} ms={view.remainingClosureMs} receivedAt={receivedAt} />
              )}
              <RotateHint />
            </>} />
          <Toast notice={notice} />
        </>}
        info={<>
          <Objective text={objectiveFor(view, shared)} />
          {view.scale === "checks" && <ScaleLog log={view.scaleLog} names={names} />}
          {held && view.me.carrySeal && (
            <HeldCrate crate={held} seal={view.me.carrySeal} verified={view.me.verified}
              carryMs={view.me.carryMs} carryPause={view.me.carryPause} receivedAt={receivedAt}
              onDrop={canAct ? () => send("interact", "drop") : undefined} />
          )}
        </>}
        side={<>
          {atSorting && view.sorting && (
            <button type="button" className="secondary sort-open" disabled={!canAct || paused || !!view.me.job}
              onClick={() => { setSortFeedback(""); setSortingId(view.sorting!.id) }}>
              <Icon name="crate" />Sort orders
            </button>
          )}
          <EvidenceButton count={evidenceCount} attention={Boolean(found && !shared)}
            onPress={() => setEvidenceOpen(true)} />
          {quickCheck && (
            <button type="button" className="secondary quick-check" disabled={!canAct || paused || pending}
              onClick={() => { if (canAct && !guard.current) { begin(); send("interact", "quick") } }}>
              <Icon name="scale" size={20} /><span>Quick check (1 s)</span>
            </button>
          )}
          <ContextAction choice={action} pending={pending} blocked={!canAct || paused} onPress={interact} />
        </>} />

      {sortingId && view.sorting && view.sorting.id === sortingId && (
        <Modal className="sheet sorting-sheet" labelledBy="sorting-title" onClose={() => setSortingId(null)}>
          <div className="sheet-body">
            <div className="sheet-head">
              <h2 id="sorting-title" data-autofocus tabIndex={-1}>Sort the order</h2>
              <button type="button" className="quiet icon-button" onClick={() => setSortingId(null)} aria-label="Close sorting">
                <Icon name="close" />
              </button>
            </div>
            <p>Match the label to a tray. A sorted order prepares that pier for faster loading.</p>
            <div className="sort-label">
              <span>Shipping label</span>
              <strong>{view.sorting.destination === "west" ? "← West Pier" : "East Pier →"}</strong>
            </div>
            <div className="sort-trays">
              {PIERS_LIST.map((pier) => (
                <button key={pier} type="button" className="secondary sort-tray" disabled={reconnecting || !canAct}
                  onClick={() => {
                    if (pier !== view.sorting!.destination) setSortFeedback("That label belongs in the other tray. Try again.")
                    else if (view.preparedMs[pier] > 0) setSortFeedback("That pier is already prepared. Try again when it needs supplies.")
                    else if (view.closedPier === pier || view.jammedMs[pier === "west" ? "west_pier" : "east_pier"] > 0) {
                      setSortFeedback("That pier is unavailable. Try again when it reopens.")
                    } else setSortFeedback("Sending order…")
                    send("sort", { id: sortingId, destination: pier })
                  }}>
                  <span aria-hidden="true">{pier === "west" ? "←" : "→"}</span>
                  {pierLabel(pier)}
                </button>
              ))}
            </div>
            <p role="status" aria-live="polite">{sortFeedback}</p>
          </div>
        </Modal>
      )}
      {reveal && <RoleReveal role={role} sabotage={view.sabotage} auto={reveal === "auto"} onClose={() => setReveal(null)} crates={view.crates.length} quota={view.quota}
        startsIn={view.phase === "intro" ? { ms: view.introMs, receivedAt } : undefined} />}
      {evidenceOpen && view.phase === "shift" && (
        <EvidenceSheet view={view} reconnecting={reconnecting} send={send} onClose={() => setEvidenceOpen(false)} />
      )}
      {view.phase === "audit" && (
        <AuditSheet view={view} receivedAt={receivedAt} reconnecting={reconnecting} send={send} />
      )}
      {view.phase === "meeting" && (
        <MeetingSheet view={view} receivedAt={receivedAt} reconnecting={reconnecting} send={send} />
      )}
      {reconnecting && <ReconnectOverlay onLeave={leave} />}
    </div>
  )
}

const trainingCrate: CrateView = {
  id: 0, position: CRATES[0].position, carrier: null, loaded: false, expectedSeal: "Square", kg: 12,
  arrived: true, destination: null, check: "none",
}

export function PracticeScreen({ exit, paused, openSettings }: {
  exit: () => void
  paused: boolean
  openSettings: () => void
}) {
  const avatar = useRef<Point>({ x: -2.9, z: -1.65 })
  const [position, setPosition] = useState(avatar.current)
  const [carrying, setCarrying] = useState(false)
  const [done, setDone] = useState(false)
  const nearby = within(position, carrying ? WEIGHHOUSE : trainingCrate.position)
  const interact = () => {
    if (!nearby || done) return
    if (carrying) setDone(true)
    else setCarrying(true)
  }
  const choice: ContextChoice | null = nearby && !done
    ? carrying ? { verb: "Inspect seal", icon: "scale" } : { verb: "Pick up", icon: "hand" }
    : null

  return (
    <div className="shift-root">
      <WorldBoard
        active={!done && !paused} onPosition={setPosition} interact={interact}
        advance={(mask, ms) => {
          avatar.current = step(avatar.current, mask, ms)
          return {
            ownSlot: 0, players: [{ slot: 0, position: avatar.current }],
            crates: [{ ...trainingCrate, carrier: carrying ? 0 : null }],
          }
        }}
        overlay={
          <TopHud
            left={<>
              <div className="pill"><Icon name="practice" /><span>Practice</span></div>
              <button type="button" className="pill" onClick={exit}>Back to rooms</button>
            </>}
            right={<><FullscreenButton /><SettingsButton onPress={openSettings} /></>}
            banner={<RotateHint />} />
        }
        info={<>
          <Objective text={done
            ? "Crate verified. You matched the square seal. In a shift, load verified crates at a pier. In a Port shift each order names its pier, and a quick check is faster but skips the seal"
            : carrying ? "Carry the crate to the Weighhouse and inspect its seal"
              : "Move to the crate at the Warehouse, then pick it up"} />
          {(carrying || done) && <HeldCrate crate={trainingCrate} seal="Square" verified={done} />}
        </>}
        side={done
          ? <button type="button" className="primary context-action" onClick={exit}>
            <Icon name="check" size={26} /><span className="verb">Back to rooms</span>
          </button>
          : <ContextAction choice={choice} pending={false} blocked={paused} onPress={interact} />} />
    </div>
  )
}
