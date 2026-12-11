import { JobBoard } from "./ui/job-board"
import { useEffect, useMemo, useRef, useState } from "react"
import { type ClaimRequest, type CrateView, type Interaction, type RoomView, type SortRequest } from "../shared/protocol"
import {
  CRATES, PIERS_LIST, SABOTAGE_PLANS, STATIONS, STATION_LABELS, WEIGHHOUSE, getLayout, pierLabel, stationAt, stationPier, step, swapsLeft,
  within, type Pier, type Point, type StationId,
} from "../shared/world"
import { Icon } from "./icons"
import { type MovementSession } from "./session"
import {
  CargoPill, ClockPill, WavePill, ScalePill, ScaleLog, TideBanner, ClosedPierBanner, JammedStationBanner, PreparedPierBanner, StartingBanner, ConnectionPill, ContextAction, EvidenceButton, HeldCrate, Objective,
  ReconnectOverlay, RoleChip, RotateHint, SettingsButton, Toast, TopHud, FullscreenButton, type ContextChoice,
} from "./ui/hud"
import { RoleReveal } from "./ui/role-reveal"
import { MeetingSheet } from "./ui/meeting"
import { AuditSheet, EvidenceSheet } from "./ui/sheets"
import { type Notice } from "./ui/types"
import { WorldBoard } from "./world-board"
import { Modal } from "./ui/modal"
import { jobCards, type JobCard, dispatchOrder, dockActivity, dockAction, nextTask, workProgress } from "./task-guide"
import { dockWorkPoints } from "../shared/harbor-work"

type Choice = ContextChoice & { action: Interaction }

const stationNoun = (station: StationId) => station === "weighhouse" ? "scale" : "pier"

function nearbyAction(view: RoomView, position: Point): Choice | null {
  const layout = getLayout(view.layout)
  const { weighhouse, stamps, piers } = layout
  if (view.phase !== "shift" || view.me.job || view.dockWork?.unload.by === view.me.slot) return null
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
    const work = view.dockWork
    if (work) {
      const points = dockWorkPoints(layout)
      const at = within(position, points.unload) ? "unload" : within(position, points.fishing) ? "fishing" : null
      const choice = at && dockAction(work, at)
      if (choice) return choice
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
  if (pier && view.me.verified && pier !== view.closedPier &&
    (view.crates[view.me.carry]?.destination == null || view.crates[view.me.carry]?.destination === pier)) {
    const slow = view.jobs !== "standard" && view.preparedMs[pier] === 0
    return { action: "load", verb: slow ? "Load crate (3 s)" : "Load crate", icon: "boat" }
  }
  return null
}

function objectiveFor(view: RoomView, target: string | undefined) {
  if (view.phase === "intro") return "Shift starts shortly"
  if (view.phase === "audit") return "Vote for a pier"
  if (view.phase === "meeting") return "Harbor Meeting"
  if (view.dockWork?.unload.by === view.me.slot) return "Unloading · Stay at the landing"
  const job = view.me.job
  if (job) return job.action === "check" || job.action === "quick" || job.action === "full"
    ? "Checking · Stay at scale" : "Working · Stay nearby"
  if (view.nextWave && !target) return "Waiting for cargo"
  return target ?? "Look for available work"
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

  const layout = getLayout(view.layout)
  const action = nearbyAction(view, position)
  const tickets = action?.action === "collect" && view.warehouseOffers
    ? PIERS_LIST.map(pier => dispatchOrder(view, pier)) : []
  const suggested = tickets.filter(ticket => ticket.count > 0).sort((a, b) => b.priority - a.priority || b.count - a.count)[0]
  const [jobsOpen, setJobsOpen] = useState(false)
  const [pin, setPin] = useState<JobCard["id"] | null>(null)
  const lastDelivery = useRef(view.me.deliveries)
  const cards = jobCards(view, layout, position)
  const pinned = cards.find(card => card.id === pin && !card.blocked)
  const target = pinned ?? nextTask(view, layout, position) ?? cards.find(card => !card.blocked) ?? null
  const showJobs = cards.length > 1
  useEffect(() => {
    if (!showJobs || reconnecting) setJobsOpen(false)
    if (pin && !pinned) setPin(null)
    // Suggest one nearby side job after delivery. It never blocks another cargo run.
    if (lastDelivery.current < view.me.deliveries) {
      const nearby = cards.find(card => !card.blocked && (card.id === "fishing" || card.id === "unload") &&
        within(position, card.point, 5))
      if (nearby) setPin(nearby.id)
    }
    lastDelivery.current = view.me.deliveries
  }, [showJobs, reconnecting, pin, pinned?.id, view.me.deliveries])
  const dockCues = dockActivity(view, receivedAt)
  const progress = workProgress(view, layout, receivedAt)
  const quickCheck = view.scale === "checks" && view.phase === "shift" && !view.me.job && view.me.carry !== null &&
    view.crates[view.me.carry]?.check === "none" && within(position, getLayout(view.layout).weighhouse)
  const role = view.me.role ?? "crew"
  const held = view.me.carry === null ? null : view.crates[view.me.carry]
  const found = view.me.found
  const shared = Boolean(found && view.evidence.some((item) => item.crate === found.crate && item.pier === found.pier))
  const evidenceCount = view.evidence.length + (found && !shared ? 1 : 0) + (view.auditReport ? 1 : 0)
  const canAct = view.phase === "shift" && !reconnecting
  const active = canAct && !paused && !evidenceOpen && !jobsOpen && reveal === null && sortingId === null
  const atSorting = view.jobs === "sorting" && view.me.carry === null &&
    within(position, getLayout(view.layout).stamps.west)
  useEffect(() => {
    if (sortingId && (!canAct || !atSorting || view.sorting?.id !== sortingId)) setSortingId(null)
  }, [sortingId, canAct, atSorting, view.sorting?.id])
  useEffect(() => {
    if (sortingId && notice) setSortFeedback(notice.text)
  }, [notice?.id])

  const canSort = atSorting && view.sorting && !view.me.job && !action && cards.some(card => card.id === "sort" && !card.blocked)
  const prompt: ContextChoice | null = canSort ? { verb: "Sort orders", icon: "stamp" }
    : suggested ? { verb: "Take " + pierLabel(suggested.pier) + " order", icon: "crate" }
    : tickets.length ? null : action
  const interact = (choice = tickets.length ? suggested?.action : action?.action) => {
    if (!active || guard.current) return
    if (canSort && view.sorting) {
      setSortFeedback("")
      setSortingId(view.sorting.id)
      setPin(null)
      return
    }
    if (!choice) return
    begin()
    send("interact", choice)
  }

  return (
    <div className="shift-root">
      <WorldBoard
        layout={layout}
        active={active}
        advance={(mask, ms) => ({
          players: movement.advance(mask, ms), ownSlot: view.me.slot, sorting: view.jobs === "sorting", warehousePickup: view.arrival === "warehouse", warehouseStock: view.warehouseStock,
          crates: view.crates.filter((crate) => crate.arrived), closedPier: view.closedPier, jammed: jammedStations, names,
          taskTarget: canAct ? target : null, workProgress: canAct ? progress : null,
          dockCues: canAct ? dockCues : undefined,
          uncheckedCarry: canAct && held !== null && !view.me.verified,
          tide: view.tide && { pier: view.tide.pier, stage: view.tide.stage },
        })}
        onPosition={setPosition} interact={() => interact()}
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
              {view.dockWork && <div className="pill dock-work-count" title="Harbor jobs completed">
                <Icon name="boat" /><span className="sr-only">Harbor jobs complete </span>
                {view.dockWork.unloaded + view.dockWork.catches}
              </div>}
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
          <div className="job-guide">
            {showJobs && <button type="button" className="choose-job" aria-label="Choose a job" aria-haspopup="dialog"
              disabled={!active} onClick={() => setJobsOpen(true)}><Icon name={view.dockWork?.fishing.state === "ready" ? "fish" : "practice"} />
              {view.dockWork?.fishing.state === "ready" ? "Bite!" : "Jobs"}</button>}
            {tickets.length ? (
              <div className="dispatch-tickets" role="group" aria-label="Warehouse orders">
                {tickets.map(ticket => (
                  <button key={ticket.pier} type="button" disabled={!active || pending || !ticket.count}
                    data-pier={ticket.pier} data-suggested={suggested === ticket}
                    onClick={() => interact(ticket.action)}>
                    <strong>{ticket.pier === "west" ? "← West" : "East →"} ×{ticket.count}</strong>
                    <small>{ticket.count ? ticket.status : "Out of stock"}</small>
                  </button>
                ))}
              </div>
            ) : <Objective text={objectiveFor(view, target?.label)} />}
          </div>
          {view.scale === "checks" && <ScaleLog log={view.scaleLog} names={names} />}
          {held && view.me.carrySeal && (
            <HeldCrate crate={held} seal={view.me.carrySeal} verified={view.me.verified}
              carryMs={view.me.carryMs} carryPause={view.me.carryPause} receivedAt={receivedAt}
              onDrop={canAct ? () => send("interact", "drop") : undefined} />
          )}
        </>}
        side={<>
          <EvidenceButton count={evidenceCount} attention={Boolean(found && !shared)}
            onPress={() => setEvidenceOpen(true)} />
          {quickCheck && (
            <button type="button" className="secondary quick-check" disabled={!canAct || paused || pending}
              onClick={() => { if (canAct && !guard.current) { begin(); send("interact", "quick") } }}>
              <Icon name="scale" size={20} /><span>Quick check (1 s)</span>
            </button>
          )}
          <ContextAction choice={prompt}
            working={!!view.me.job || view.dockWork?.unload.by === view.me.slot} pending={pending} blocked={!active} onPress={() => interact()} />
        </>} />

      {jobsOpen && showJobs && <JobBoard cards={cards} view={view} receivedAt={receivedAt}
        close={() => setJobsOpen(false)} choose={card => { setPin(card.id); setJobsOpen(false) }} />}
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
