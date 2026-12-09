import { useEffect, useRef, useState, type FormEvent } from "react"
import { type CrateView, type Interaction, type RoomView } from "../shared/protocol"
import {
  CRATES, PIERS, PIERS_LIST, STAMPS, WEIGHHOUSE, pierLabel, step, within, type Pier, type Point,
} from "../shared/world"
import { type MovementSession } from "./session"
import { WorldBoard } from "./world-board"

function timeText(ms: number) {
  const seconds = Math.max(0, Math.ceil(ms / 1_000))
  return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0")
}

function useCountdown(receivedAt: number) {
  const [now, setNow] = useState(performance.now())
  useEffect(() => {
    const update = window.setInterval(() => setNow(performance.now()), 250)
    return () => window.clearInterval(update)
  }, [])
  return Math.max(0, now - receivedAt)
}

function nearbyAction(view: RoomView, position: Point): { action: Interaction; label: string } | null {
  if (view.phase !== "shift") return null
  if (view.me.carry === null) {
    return view.crates.some((crate) => crate.carrier === null && !crate.loaded && within(position, crate.position))
      ? { action: "take", label: "Pick up crate" } : null
  }
  if (within(position, WEIGHHOUSE)) return { action: "weigh", label: "Inspect seal" }
  if (view.me.role === "smuggler" && view.me.sabotageLeft > 0 &&
    PIERS_LIST.some((pier) => within(position, STAMPS[pier]))) {
    return { action: "stamp", label: "Swap seal" }
  }
  if (PIERS_LIST.some((pier) => within(position, PIERS[pier]))) return { action: "load", label: "Load crate" }
  return null
}

function EvidenceList({ view }: { view: RoomView }) {
  if (view.evidence.length === 0) return <p>No evidence has been shared.</p>
  return (
    <ul className="evidence-list">
      {view.evidence.map((item) => (
        <li key={item.crate + item.pier}>
          <strong>Crate {item.crate + 1} · {pierLabel(item.pier)}</strong>
          <span>Seal mismatch reported by {item.reporter}</span>
        </li>
      ))}
    </ul>
  )
}

function AuditPanel({ view, remaining, send, reconnecting }: {
  view: RoomView
  remaining: number
  send: (action: string, payload?: Pier) => void
  reconnecting: boolean
}) {
  const [pier, setPier] = useState<Pier | null>(null)
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (pier) send("vote", pier)
  }
  return (
    <div className="audit card">
      <p className="eyebrow">Audit · {timeText(remaining)}</p>
      <h2>Which pier should be checked?</h2>
      <p>The chosen pier closes for 20 seconds and its seal log opens.</p>
      <EvidenceList view={view} />
      {view.me.voted ? <p role="status" className="notice">Vote recorded. Waiting for the crew.</p> :
        <form onSubmit={submit}>
          <fieldset className="vote">
            <legend>Choose a pier</legend>
            {PIERS_LIST.map((option) => (
              <label key={option}>
                <input type="radio" name="pier" checked={pier === option}
                  onChange={() => setPier(option)} /> {pierLabel(option)}
              </label>
            ))}
          </fieldset>
          <button type="submit" className="primary" disabled={!pier || reconnecting}>Confirm vote</button>
        </form>}
    </div>
  )
}

export function GameScreen({ view, receivedAt, movement, notice, reconnecting, send }: {
  view: RoomView
  receivedAt: number
  movement: MovementSession
  notice: string
  reconnecting: boolean
  send: (action: string, payload?: Interaction | Pier) => void
}) {
  const [position, setPosition] = useState<Point>({ x: 0, z: 0 })
  const elapsed = useCountdown(receivedAt)
  const action = nearbyAction(view, position)
  const interact = () => { if (action && !reconnecting) send("interact", action.action) }
  const held = view.me.carry === null ? null : view.crates[view.me.carry]
  const found = view.me.found
  const shared = found && view.evidence.some((item) => item.crate === found.crate && item.pier === found.pier)

  return (
    <section className="shift">
      <header className="shift-status">
        <div className="role" data-role={view.me.role}><small>Your role</small>
          <strong>{view.me.role === "smuggler" ? "Smuggler" : "Crew"}</strong>
        </div>
        <div><small>Departure in</small><strong>{timeText(view.clockMs - elapsed)}</strong></div>
        <div><small>Crates aboard</small><strong>{view.delivered} / 3</strong></div>
      </header>

      {reconnecting && <p className="notice warning" role="status">Reconnecting to the shift…</p>}

      <div className="game-layout">
        <WorldBoard
          active={view.phase === "shift" && !reconnecting}
          advance={(mask, ms) => ({
            players: movement.advance(mask, ms), ownSlot: view.me.slot,
            crates: view.crates, closedPier: view.closedPier,
          })}
          onPosition={setPosition} interact={interact} actionLabel={action?.label ?? null}>
          {view.phase === "audit" && (
            <AuditPanel view={view} remaining={view.auditMs - elapsed} send={send} reconnecting={reconnecting} />
          )}
        </WorldBoard>

        <aside className="card game-panel">
          <h2>{view.me.role === "smuggler" ? "Delay the shipment" : "Load three verified crates"}</h2>
          <p>{view.me.role === "smuggler"
            ? "Carry a crate to a stamp table by either pier to swap its seal."
            : "Pick up a crate at the Warehouse, inspect it at the Weighhouse, then load it at either pier."}</p>

          {view.me.role === "smuggler" && <p className="notice">Seal swaps available · {view.me.sabotageLeft}</p>}
          {held && <div className="held">
            <div><strong>Crate {held.id + 1}</strong>
              <span>{view.me.carrySeal} seal · {held.kg} kg · {view.me.verified ? "Verified" : "Needs inspection"}</span>
            </div>
            <button className="secondary" type="button" onClick={() => send("interact", "drop")}
              disabled={reconnecting || view.phase !== "shift"}>Drop crate</button>
          </div>}
          {notice && <p className="notice" role="status">{notice}</p>}
          {view.closedPier && <p className="notice warning">
            {pierLabel(view.closedPier)} closed · {timeText(view.remainingClosureMs - elapsed)}
          </p>}
          <div className="game-evidence">
            <h3>Evidence</h3>
            <EvidenceList view={view} />
            {view.auditReport && <p className="notice">{view.auditReport}</p>}
            {found && !shared && (
              <button className="secondary" type="button" disabled={reconnecting || view.phase !== "shift"}
                onClick={() => send("share")}>Share seal mismatch</button>
            )}
            {!view.auditUsed && view.evidence.length > 0 && view.phase === "shift" && (
              <button className="secondary" type="button" disabled={reconnecting}
                onClick={() => send("audit")}>Call audit</button>
            )}
          </div>
          <small className="desktop-hint">WASD or arrow keys to move · E to interact</small>
        </aside>
      </div>
    </section>
  )
}

const trainingCrate: CrateView = {
  id: 0, position: CRATES[0].position, carrier: null, loaded: false, expectedSeal: "Square", kg: 12,
}

export function PracticeScreen({ exit }: { exit: () => void }) {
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

  return (
    <section className="shift">
      <header className="shift-status">
        <div><small>Learn the market</small><strong>Practice</strong></div>
        <button className="secondary" type="button" onClick={exit}>Back to rooms</button>
      </header>
      <div className="game-layout">
        <WorldBoard active={!done} onPosition={setPosition} interact={interact}
          actionLabel={nearby ? carrying ? "Inspect seal" : "Pick up crate" : null}
          advance={(mask, ms) => {
            avatar.current = step(avatar.current, mask, ms)
            return {
              ownSlot: 0, players: [{ slot: 0, position: avatar.current }],
              crates: [{ ...trainingCrate, carrier: carrying ? 0 : null }],
            }
          }} />
        <aside className="card game-panel">
          <h2>{done ? "Crate verified" : carrying ? "Go to the Weighhouse" : "Pick up a crate"}</h2>
          <p>{done ? "You matched the square seal. In a shift, load verified crates at either open pier."
            : carrying ? "Carry the crate to the scale and inspect its seal."
              : "Move toward the crate at the Warehouse. The action button lights up when you are close enough."}</p>
          {done ? <button type="button" className="primary" onClick={exit}>Back to rooms</button>
            : <small className="desktop-hint">WASD or arrow keys to move · E to interact</small>}
        </aside>
      </div>
    </section>
  )
}
