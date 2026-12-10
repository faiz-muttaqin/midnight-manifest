import { useEffect, useState, type ReactNode } from "react"
import { type CrateView, type ScaleEntry, type ScaleState } from "../../shared/protocol"
import { CARRY_MS, CARRY_WARN_MS, ROUND_MS, pierLabel, portPace, type PortPace, type Pier, type Seal } from "../../shared/world"
import { enterPlayMode, exitPlayMode, fullscreenSupported, useFullscreen, usePortraitTouch } from "../fullscreen"
import { Icon, SealShape, type IconName } from "../icons"
import { Countdown, timeText } from "./countdown"
import { Modal } from "./modal"
import { type Notice } from "./types"

export type ContextChoice = { verb: string; icon: IconName }

/** Top of the map: left and right groups, with an optional banner underneath. */
export function TopHud({ left, right, banner }: { left: ReactNode; right: ReactNode; banner?: ReactNode }) {
  return (
    <header className="hud-top">
      <div className="hud-row">
        <div className="hud-group">{left}</div>
        <div className="hud-group">{right}</div>
      </div>
      {banner}
    </header>
  )
}

/** Pace against the quota as text and a symbol, never colour alone. */
export function paceText(pace: PortPace, quota: number) {
  if (pace.state === "early") return "Pace shows after 0:30"
  const label = pace.state === "on" ? "On pace" : pace.state === "close" ? "Close to pace" : "Behind pace"
  return label + ": on course for " + pace.projected + " of " + quota
}

export function CargoPill({ delivered, total, quota, clockMs }: { delivered: number; total: number; quota?: number | null; clockMs?: number }) {
  // Port shift: orders keep coming, so the pill counts served orders against the quota instead of showing pips.
  if (quota) {
    const pace = portPace(delivered, quota, clockMs ?? ROUND_MS)
    const symbol = pace.state === "on" ? "▲" : pace.state === "close" ? "●" : pace.state === "behind" ? "▼" : ""
    const short = pace.state === "on" ? "On pace" : pace.state === "close" ? "Close" : pace.state === "behind" ? "Behind" : ""
    return (
      <div className="pill" role="status" data-pace={pace.state}
        aria-label={"Orders served " + delivered + " of " + quota + " needed. " + paceText(pace, quota)}>
        <Icon name="crate" />
        <span>
          <span className="narrow-hide">Orders </span>{delivered}/{quota}
          {symbol && <> <span aria-hidden="true">{symbol}</span><span className="narrow-hide"> {short}</span></>}
        </span>
      </div>
    )
  }
  return (
    <div className="pill">
      <span className="pips" aria-hidden="true" data-many={total > 4}>
        {Array.from({ length: total }, (_, index) => <span key={index} className="pip" data-filled={index < delivered} />)}
      </span>
      <span><span className="narrow-hide">Cargo </span>{delivered}/{total}</span>
    </div>
  )
}

export function ClockPill({ ms, receivedAt, frozen = false }: { ms: number; receivedAt: number; frozen?: boolean }) {
  return (
    <div className="pill clock">
      <Icon name="clock" />
      <span className="sr-only">Departure in </span>
      {frozen ? timeText(ms) : <Countdown ms={ms} receivedAt={receivedAt} />}
    </div>
  )
}

/** Shown while the shared role intro runs, so players know when control starts. */
export function StartingBanner({ ms, receivedAt }: { ms: number; receivedAt: number }) {
  return (
    <div className="banner starting" role="status">
      <Icon name="clock" />
      <span>Shift starts in <Countdown ms={ms} receivedAt={receivedAt} /></span>
    </div>
  )
}

export function RoleChip({ role, onPress }: { role: "crew" | "smuggler"; onPress: () => void }) {
  const label = role === "smuggler" ? "Smuggler" : "Crew"
  return (
    <button type="button" className="pill role-chip" data-role={role} onClick={onPress}
      aria-haspopup="dialog" aria-label={"Your role: " + label + ". Show role card"}>
      <Icon name={role} />
      <span className="narrow-hide" aria-hidden="true">{label}</span>
    </button>
  )
}

export function ConnectionPill() {
  return (
    <div className="pill warn">
      <Icon name="offline" />
      <span>Reconnecting</span>
    </div>
  )
}

/** Toggles full screen (and landscape lock where the browser allows it). Hidden when unsupported. */
export function FullscreenButton() {
  const active = useFullscreen()
  if (!fullscreenSupported()) return null
  return (
    <button type="button" className="pill icon-button" aria-pressed={active}
      aria-label={active ? "Exit full screen" : "Full screen"}
      onClick={() => { if (active) void exitPlayMode(); else void enterPlayMode() }}>
      <Icon name={active ? "exitFullscreen" : "fullscreen"} />
    </button>
  )
}

let rotateHintDismissed = false

/** Suggests landscape on upright phones, where the browser cannot rotate for us (for example iPhone). */
export function RotateHint() {
  const portrait = usePortraitTouch()
  const [dismissed, setDismissed] = useState(rotateHintDismissed)
  if (!portrait || dismissed) return null
  return (
    <div className="rotate-hint" role="note">
      <Icon name="rotate" />
      <span>Turn your phone sideways for a wider view.</span>
      <button type="button" className="quiet icon-button" aria-label="Dismiss"
        onClick={() => { rotateHintDismissed = true; setDismissed(true) }}>
        <Icon name="close" size={16} />
      </button>
    </div>
  )
}

export function SettingsButton({ onPress }: { onPress: () => void }) {
  return (
    <button type="button" className="pill icon-button" onClick={onPress} aria-haspopup="dialog" aria-label="Settings">
      <Icon name="settings" />
    </button>
  )
}

export function Objective({ text }: { text: string }) {
  return (
    <p className="objective" aria-live="polite">
      <Icon name="lantern" />
      <span>{text}</span>
    </p>
  )
}

const PAUSE_TEXT = { scale: "Paused at the scale", tide: "Paused while the tide holds a pier", meeting: "Paused for the meeting" } as const

/** Time left on the carried crate, counted down locally from the value the server sent. Stands still while paused. */
export function useCarryRemaining(carryMs: number | null | undefined, paused: boolean, receivedAt: number | undefined) {
  const [, tick] = useState(0)
  useEffect(() => {
    if (carryMs == null || paused) return
    const update = window.setInterval(() => tick((value) => value + 1), 250)
    return () => window.clearInterval(update)
  }, [carryMs, paused, receivedAt])
  if (carryMs == null) return null
  return paused || receivedAt === undefined ? carryMs : Math.max(0, carryMs - (performance.now() - receivedAt))
}

/**
 * The carry timer: a ring that drains (a shape, so it works without colour) and text. It reads "Returns in 8 s", or why it is
 * paused. At the warning time the text is bold with a bar mark, and the server sends a notice once. No animation: the ring just
 * steps, so reduced motion needs nothing special.
 */
export function CarryTimer({ carryMs, carryPause, receivedAt }: {
  carryMs: number; carryPause: "scale" | "tide" | "meeting" | null; receivedAt?: number
}) {
  const remaining = useCarryRemaining(carryMs, carryPause !== null, receivedAt) ?? carryMs
  const seconds = Math.ceil(remaining / 1_000)
  const urgent = carryPause === null && remaining <= CARRY_WARN_MS
  const radius = 11
  const circumference = 2 * Math.PI * radius
  const fraction = Math.min(1, Math.max(0, remaining / CARRY_MS))
  return (
    <div className="carry-timer" data-urgent={urgent} data-paused={carryPause !== null}>
      <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" focusable="false">
        <circle cx="14" cy="14" r={radius} className="carry-ring-track" />
        <circle cx="14" cy="14" r={radius} className="carry-ring-fill" transform="rotate(-90 14 14)"
          strokeDasharray={circumference} strokeDashoffset={circumference * (1 - fraction)} />
        {carryPause !== null && <path d="M11 10v8M17 10v8" className="carry-ring-pause" />}
        {urgent && <path d="M14 8v7M14 18v1.5" className="carry-ring-alert" />}
      </svg>
      <span className="carry-text">
        {carryPause !== null ? PAUSE_TEXT[carryPause] : "Returns in " + seconds + " s"}
      </span>
    </div>
  )
}

export function HeldCrate({ crate, seal, verified, onDrop, carryMs, carryPause = null, receivedAt }: {
  crate: CrateView
  seal: Seal
  verified: boolean
  onDrop?: () => void
  carryMs?: number | null
  carryPause?: "scale" | "tide" | "meeting" | null
  receivedAt?: number
}) {
  return (
    <div className="held-row">
      <div className="held-chip" data-verified={verified}>
        <SealShape seal={seal} size={30} />
        <div>
          <strong>Crate {crate.id + 1} · {seal} seal</strong>
          <span>
            {crate.kg} kg · <Icon name={verified ? "check" : "info"} size={14} />
            {" "}{verified ? crate.check === "quick" ? "Quick check only" : "Verified" : "Needs inspection"}
          </span>
          {crate.destination && <DestinationTag pier={crate.destination} />}
          {carryMs != null && <CarryTimer carryMs={carryMs} carryPause={carryPause} receivedAt={receivedAt} />}
        </div>
      </div>
      {onDrop && (
        <button type="button" className="secondary drop-button" onClick={onDrop}>
          <Icon name="drop" />
          <span>Drop crate</span>
        </button>
      )}
    </div>
  )
}

/** A manifest order (G0): the pier this crate must go to, as an arrow and a name, never colour alone. */
export function DestinationTag({ pier }: { pier: Pier }) {
  return (
    <span className="dest-tag" data-pier={pier}>
      <span aria-hidden="true">{pier === "west" ? "◀" : "▶"}</span>
      {" "}Ordered to {pierLabel(pier)}
    </span>
  )
}

/** Shared scale (G0): whether the scale is in use, for how long, and how many seats wait. */
export function ScalePill({ state, receivedAt, names }: { state: ScaleState; receivedAt: number; names: Record<number, string> }) {
  const busy = state.by !== null
  return (
    <div className="pill scale-pill" data-busy={busy} role="status">
      <Icon name="scale" />
      <span>
        {busy ? <>Scale · <span className="scale-user">{names[state.by!] ?? "Someone"}</span> · <Countdown ms={state.busyMs} receivedAt={receivedAt} /></> : "Scale free"}
        {state.queue > 0 && <> · {state.queue} waiting</>}
      </span>
    </div>
  )
}

/** The public check log (`checks`): which crates only had a quick check, and who did it. */
export function ScaleLog({ log, names }: { log: ScaleEntry[]; names: Record<number, string> }) {
  if (!log.length) return null
  return (
    <ul className="scale-log" aria-label="Recent checks at the scale">
      {log.slice(-3).reverse().map((entry, index) => (
        <li key={log.length - index} data-kind={entry.kind}>
          Crate {entry.crate + 1} · {entry.kind === "quick" ? "Quick check" : "Full check"} · {names[entry.slot] ?? "Someone"}
        </li>
      ))}
    </ul>
  )
}

/** Cargo waves (G0): when the next crates reach the Warehouse. Pulses for the last few seconds before an arrival. */
export function WavePill({ ms, count, receivedAt }: { ms: number; count: number; receivedAt: number }) {
  return (
    <div className="pill wave-pill" data-soon={ms <= 10_000} role="status">
      <Icon name="crate" />
      <span>
        <span className="narrow-hide">Cargo in </span><Countdown ms={ms} receivedAt={receivedAt} />
        {" "}· {count} {count === 1 ? "crate" : "crates"}
      </span>
    </div>
  )
}

export function EvidenceButton({ count, attention, onPress }: { count: number; attention: boolean; onPress: () => void }) {
  return (
    <button type="button" className="secondary evidence-button" onClick={onPress} aria-haspopup="dialog"
      aria-label={"Evidence, " + count + (count === 1 ? " item" : " items")}>
      <Icon name="evidence" />
      <span>Evidence</span>
      <span className="badge" data-attention={attention} aria-hidden="true">{count}</span>
    </button>
  )
}

/** The one prominent action. Shows what E or a tap will do, or why it is unavailable. */
export function ContextAction({ choice, pending, blocked, onPress, working = false }: {
  choice: ContextChoice | null
  pending: boolean
  blocked: boolean
  working?: boolean
  onPress: () => void
}) {
  return (
    <button type="button" className="primary context-action" onClick={onPress}
      data-pending={pending} aria-busy={pending} aria-keyshortcuts="E"
      disabled={!choice || blocked}>
      <Icon name={choice?.icon ?? (working ? "clock" : "lantern")} size={26} />
      <span className="verb">{choice?.verb ?? (working ? "In progress" : "Move to a station")}</span>
      {choice && <kbd className="kbd-hint" aria-hidden="true">E</kbd>}
    </button>
  )
}

/**
 * The tide gauge (P6): a warning ahead of the closure, in text, icon and countdown. The same banner stays up while
 * the pier is closed by the tide. Nothing here depends on colour, and the event is public to every seat.
 */
export function TideBanner({ pier, stage, ms, receivedAt }: {
  pier: Pier; stage: "warning" | "closed"; ms: number; receivedAt: number
}) {
  return (
    <p className="banner tide" data-stage={stage} role="status">
      <Icon name="tide" />
      <span>
        {stage === "warning" ? "Tide rising · " + pierLabel(pier) + " closes in" : "Tide · " + pierLabel(pier) + " closed, reopens in"}
        {" "}<Countdown ms={ms} receivedAt={receivedAt} />
      </span>
    </p>
  )
}

export function ClosedPierBanner({ pier, ms, receivedAt }: { pier: Pier; ms: number; receivedAt: number }) {
  return (
    <p className="banner" role="status">
      <Icon name="closedPier" />
      <span>{pierLabel(pier)} closed</span>
      <span aria-hidden="true" className="banner-time"><Countdown ms={ms} receivedAt={receivedAt} /></span>
    </p>
  )
}

/** A jammed station (E2). Text and symbol say it; the station also carries a cross marker in the world. */
export function JammedStationBanner({ label, ms, receivedAt }: { label: string; ms: number; receivedAt: number }) {
  return (
    <p className="banner jammed" role="status">
      <Icon name="jam" />
      <span>{label} jammed · anyone can repair it</span>
      <span aria-hidden="true" className="banner-time"><Countdown ms={ms} receivedAt={receivedAt} /></span>
    </p>
  )
}

/** A pier prepared in the pier-prep experiment (B2): crates load there instantly until the time runs out. */
export function PreparedPierBanner({ pier, ms, receivedAt }: { pier: Pier; ms: number; receivedAt: number }) {
  return (
    <p className="banner prepared" role="status">
      <Icon name="lantern" />
      <span>{pierLabel(pier)} prepared · instant loading</span>
      <span aria-hidden="true" className="banner-time"><Countdown ms={ms} receivedAt={receivedAt} /></span>
    </p>
  )
}

/** Server notices. The live region stays mounted so screen readers pick up each message. */
export function Toast({ notice }: { notice: Notice | null }) {
  const [shown, setShown] = useState<Notice | null>(notice)
  useEffect(() => {
    setShown(notice)
    if (!notice) return
    const timer = window.setTimeout(() => setShown(null), 4_000)
    return () => window.clearTimeout(timer)
  }, [notice])
  return (
    <div className="toast-slot" role="status">
      {shown && <p className="toast" key={shown.id}>{shown.text}</p>}
    </div>
  )
}

export function ReconnectOverlay({ onLeave }: { onLeave?: () => void }) {
  return (
    <Modal className="reconnect" labelledBy="reconnect-text" dismissible={false} onClose={() => undefined}>
      <div className="reconnect-body">
        <p id="reconnect-text" role="status">
          <Icon name="offline" size={28} />
          <span>Reconnecting to the shift…</span>
        </p>
        {onLeave && <button type="button" className="quiet" onClick={onLeave}>Leave room</button>}
      </div>
    </Modal>
  )
}
