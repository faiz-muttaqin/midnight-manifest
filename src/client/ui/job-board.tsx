import type { RoomView } from "../../shared/protocol"
import type { JobCard } from "../task-guide"
import { Icon } from "../icons"
import { Modal } from "./modal"
import { Countdown } from "./countdown"

export function JobBoard({ cards, view, receivedAt, choose, close }: {
  cards: JobCard[]
  view: RoomView
  receivedAt: number
  choose: (card: JobCard) => void
  close: () => void
}) {
  return (
    <Modal labelledBy="jobs-title" onClose={close} className="job-board">
      <div className="sheet-body">
        <div className="sheet-head">
          <div>
            <p className="eyebrow">Your route · Shift in progress</p>
            <h2 id="jobs-title" tabIndex={-1} data-autofocus>Choose a job</h2>
          </div>
          <button type="button" className="quiet icon-button" onClick={close} aria-label="Close jobs">
            <Icon name="close" />
          </button>
        </div>
        <div className="job-cards">
          {cards.map(card => (
            <button key={card.id} type="button" onClick={() => choose(card)} disabled={card.blocked}>
              <Icon name={card.icon} size={26} />
              <span>{card.label}<small>{card.detail}</small></span>
              {card.ms ? <Countdown ms={card.ms} receivedAt={receivedAt} /> : !card.blocked && <b aria-hidden>→</b>}
            </button>
          ))}
        </div>
        <p>Your deliveries <strong>{view.me.deliveries}</strong>
          {view.dockWork && <> · Side jobs <strong>{view.dockWork.contribution}</strong></>}
          {" · "}Only deliveries count toward the cargo goal.</p>
      </div>
    </Modal>
  )
}
