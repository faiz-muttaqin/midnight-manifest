import { useEffect, useState } from "react"
import { type Evidence, type RoomView } from "../../shared/protocol"
import { AUDIT_MS, CLOSURE_MS, MEETING_DISCUSSION_MS, MEETING_VOTE_MS, PIERS_LIST, pierLabel, type Pier } from "../../shared/world"
import { Icon } from "../icons"
import { Countdown } from "./countdown"
import { Modal } from "./modal"

type Send = (action: string, payload?: Pier) => void

function SharedItem({ item }: { item: Evidence }) {
  return (
    <li className="evidence-item" data-kind="shared">
      <p className="evidence-label"><Icon name="players" size={16} /> Shared by <bdi>{item.reporter}</bdi></p>
      <strong>Crate {item.crate + 1} · {pierLabel(item.pier)}</strong>
      <span>Seal mismatch</span>
    </li>
  )
}

function SharedList({ view }: { view: RoomView }) {
  if (view.evidence.length === 0) return <p>No evidence has been shared.</p>
  return <ul className="evidence-list">{view.evidence.map((item) => <SharedItem key={item.crate + item.pier} item={item} />)}</ul>
}

export function EvidenceSheet({ view, reconnecting, send, onClose }: {
  view: RoomView
  reconnecting: boolean
  send: Send
  onClose: () => void
}) {
  const found = view.me.found
  const privateFinding = found && !view.evidence.some((item) => item.crate === found.crate && item.pier === found.pier)
    ? found : null
  const empty = !privateFinding && view.evidence.length === 0 && !view.auditReport
  const canAudit = !view.auditUsed && view.evidence.length > 0 && view.phase === "shift"

  return (
    <Modal className="sheet" labelledBy="evidence-title" onClose={onClose}>
      <div className="sheet-body">
        <div className="sheet-head">
          <h2 id="evidence-title" data-autofocus tabIndex={-1}>Evidence</h2>
          <button type="button" className="quiet icon-button" onClick={onClose} aria-label="Close evidence">
            <Icon name="close" />
          </button>
        </div>

        {empty && <p>Nothing yet. A seal that does not match, found at the Weighhouse, becomes a private finding you can share.</p>}

        <ul className="evidence-list">
          {privateFinding && (
            <li className="evidence-item" data-kind="private">
              <p className="evidence-label"><Icon name="evidence" size={16} /> Your finding (private)</p>
              <strong>Crate {privateFinding.crate + 1} · {pierLabel(privateFinding.pier)}</strong>
              <span>Seal mismatch. Only you can see this until you share it.</span>
              <button type="button" className="secondary" disabled={reconnecting || view.phase !== "shift"}
                onClick={() => send("share")}>
                <Icon name="share" />Share finding
              </button>
            </li>
          )}
          {view.evidence.map((item) => <SharedItem key={item.crate + item.pier} item={item} />)}
          {view.auditReport && (
            <li className="evidence-item" data-kind="record">
              <p className="evidence-label"><Icon name="stamp" size={16} /> Verified pier log</p>
              <span>{view.auditReport}</span>
            </li>
          )}
        </ul>

        {canAudit && (
          <div className="audit-call">
            {view.investigation === "M0" ? (
              <p>The departure clock keeps running during the {AUDIT_MS / 1_000}-second vote.</p>
            ) : (
              <p>
                Everyone stops for a {MEETING_DISCUSSION_MS / 1_000}-second discussion and a {MEETING_VOTE_MS / 1_000}-second
                pier vote. {view.investigation === "M2" ? "The departure clock pauses." : "The departure clock keeps running."}
              </p>
            )}
            <button type="button" className="primary" disabled={reconnecting} onClick={() => send("audit")}>
              <Icon name="bell" />{view.investigation === "M0" ? "Call audit" : "Call Harbor Meeting"}
            </button>
          </div>
        )}
        {view.auditUsed && <p>{view.investigation === "M0" ? "The audit" : "The Harbor Meeting"} for this shift has been used.</p>}
        {!view.auditUsed && view.evidence.length === 0 &&
          <p>{view.investigation === "M0" ? "An audit" : "A Harbor Meeting"} can be called once evidence is shared.</p>}
      </div>
    </Modal>
  )
}

export function AuditSheet({ view, receivedAt, reconnecting, send }: {
  view: RoomView
  receivedAt: number
  reconnecting: boolean
  send: Send
}) {
  const [choice, setChoice] = useState<Pier | null>(null)
  const voted = view.me.voted
  const submitting = choice !== null && !voted

  useEffect(() => {
    if (!submitting) return
    const timer = window.setTimeout(() => setChoice(null), 1_500)
    return () => window.clearTimeout(timer)
  }, [submitting])

  const vote = (pier: Pier) => {
    if (voted || submitting || reconnecting) return
    setChoice(pier)
    send("vote", pier)
  }

  return (
    <Modal className="sheet audit-sheet" labelledBy="audit-title" dismissible={false} onClose={() => undefined}>
      <div className="sheet-body">
        <p className="eyebrow">Audit · <Countdown ms={view.auditMs} receivedAt={receivedAt} /></p>
        <h2 id="audit-title" data-autofocus tabIndex={-1}>Which pier should be checked?</h2>
        <p>
          The chosen pier closes for {CLOSURE_MS / 1_000} seconds and its seal log opens.
          The departure clock keeps running during the {AUDIT_MS / 1_000}-second vote.
        </p>
        <SharedList view={view} />
        <fieldset className="vote" disabled={voted}>
          <legend>Vote for a pier</legend>
          {PIERS_LIST.map((pier) => (
            <button key={pier} type="button" className="secondary vote-button" disabled={voted || submitting || reconnecting}
              data-chosen={choice === pier} onClick={() => vote(pier)}>
              <Icon name="boat" size={26} />
              {pierLabel(pier)}
            </button>
          ))}
        </fieldset>
        <p role="status" aria-live="polite" className={voted ? "notice" : undefined}>
          {voted ? "Vote recorded. Waiting for the crew." : submitting ? "Sending your vote…" : ""}
        </p>
      </div>
    </Modal>
  )
}
