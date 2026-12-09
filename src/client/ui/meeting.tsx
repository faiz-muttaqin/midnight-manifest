import { useEffect, useState } from "react"
import { type ClaimRequest, type RoomView } from "../../shared/protocol"
import { CLOSURE_MS, MEETING_DISCUSSION_MS, PIERS_LIST, pierLabel, type Pier } from "../../shared/world"
import { Icon } from "../icons"
import { ClaimComposer, ClaimList } from "./claims"
import { PlayerAvatar } from "./avatar"
import { Countdown } from "./countdown"
import { Modal } from "./modal"
import { seatColor } from "./player-color"

type Send = (action: string, payload?: Pier | ClaimRequest) => void

const stageTitle = { discussion: "Discuss", voting: "Vote", result: "Result" } as const

/**
 * Harbor Meeting (experiment C0). Protected discussion, then a pier vote, then the result.
 * The world is frozen behind it. Only the count of submitted ballots is shown, never who chose what.
 */
export function MeetingSheet({ view, receivedAt, reconnecting, send }: {
  view: RoomView
  receivedAt: number
  reconnecting: boolean
  send: Send
}) {
  const meeting = view.meeting
  const [choice, setChoice] = useState<Pier | null>(null)
  // Muting is local to this device and lasts for this meeting screen.
  const [muted, setMuted] = useState<ReadonlySet<number>>(new Set())
  const toggleMute = (slot: number) => setMuted((current) => {
    const next = new Set(current)
    if (!next.delete(slot)) next.add(slot)
    return next
  })
  const voted = view.me.vote !== null
  const submitting = choice !== null && !voted
  useEffect(() => {
    if (!submitting) return
    const timer = window.setTimeout(() => setChoice(null), 1_500)
    return () => window.clearTimeout(timer)
  }, [submitting])
  if (!meeting) return null
  const eligible = view.players.filter((player) => player.online || player.bot)
  const paused = view.investigation === "M2"

  const vote = (pier: Pier) => {
    if (voted || submitting || reconnecting || meeting.stage !== "voting") return
    setChoice(pier)
    send("vote", pier)
  }

  return (
    <Modal className="sheet meeting-sheet" labelledBy="meeting-title" dismissible={false} onClose={() => undefined}>
      <div className="sheet-body">
        <p className="eyebrow meeting-stage" role="status">
          Harbor Meeting · {stageTitle[meeting.stage]} · <Countdown ms={meeting.stageMs} receivedAt={receivedAt} />
        </p>
        <h2 id="meeting-title" data-autofocus tabIndex={-1}>
          {meeting.stage === "discussion" ? "Talk it through" : meeting.stage === "voting" ? "Which pier should be checked?" : "Meeting result"}
        </h2>
        <p className="meeting-clock">
          <Icon name="clock" size={16} />
          {paused ? "The departure clock and all work are paused until the meeting ends."
            : "The departure clock keeps running during the meeting."}
        </p>

        <section aria-labelledby="meeting-facts">
          <h3 id="meeting-facts" className="evidence-label"><Icon name="evidence" size={16} /> Shared evidence (verified)</h3>
          <ul className="evidence-list">
            {view.evidence.map((item) => (
              <li key={item.crate + item.pier} className="evidence-item" data-kind="shared">
                <strong>Crate {item.crate + 1} · seal mismatch · {pierLabel(item.pier)} stamp table</strong>
                <span>Shared by <bdi>{item.reporter}</bdi></span>
              </li>
            ))}
          </ul>
        </section>

        {meeting.stage === "discussion" && (
          <p>
            Say where you were and what you saw. Voting opens when the {MEETING_DISCUSSION_MS / 1_000}-second
            discussion ends. Claims can be false, including yours.
          </p>
        )}

        <ClaimList view={view} muted={muted} toggleMute={toggleMute} />
        {meeting.stage !== "result" && (
          <ClaimComposer view={view} disabled={reconnecting} send={(request) => send("claim", request)} />
        )}

        <ul className="meeting-roster" aria-label="Seats at the meeting">
          {eligible.map((player) => (
            <li key={player.slot}>
              <PlayerAvatar slot={player.slot} size={28} />
              <bdi style={{ color: seatColor(player.slot) }}>{player.name}</bdi>
              {player.bot && <small> · Bot</small>}
              {player.slot === view.me.slot && <small> (you)</small>}
            </li>
          ))}
        </ul>

        {meeting.stage === "voting" && (
          <>
            <p>The chosen pier closes for {CLOSURE_MS / 1_000} seconds when work resumes, and its seal log opens. A tie or no votes keeps both piers open.</p>
            <fieldset className="vote" disabled={voted}>
              <legend>Vote for a pier</legend>
              {PIERS_LIST.map((pier) => (
                <button key={pier} type="button" className="secondary vote-button"
                  disabled={voted || submitting || reconnecting}
                  data-chosen={(view.me.vote ?? choice) === pier} aria-pressed={view.me.vote === pier}
                  onClick={() => vote(pier)}>
                  <Icon name="boat" size={26} />
                  {pierLabel(pier)}
                </button>
              ))}
            </fieldset>
            <p role="status" aria-live="polite">
              {voted ? "You voted for " + pierLabel(view.me.vote!) + ". " : submitting ? "Sending your vote… " : ""}
              {meeting.submitted} of {meeting.eligible} seats have voted.
            </p>
          </>
        )}

        {meeting.stage === "result" && view.auditReport && (
          <p className="evidence-item" data-kind="record">
            <span className="evidence-label"><Icon name="stamp" size={16} /> Verified pier log</span>
            <span>{view.auditReport}</span>
          </p>
        )}
      </div>
    </Modal>
  )
}
