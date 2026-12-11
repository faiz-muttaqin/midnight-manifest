import { PIERS_LIST, pierLabel, type Pier } from "../../shared/world"
import { Icon } from "../icons"
import { Modal } from "./modal"

export function SortOrder({ destination, feedback, disabled, close, choose }: {
  destination: Pier
  feedback: string
  disabled?: boolean
  close: () => void
  choose: (pier: Pier) => void
}) {
  return (
    <Modal className="sheet sorting-sheet" labelledBy="sorting-title" onClose={close}>
      <div className="sheet-body">
        <div className="sheet-head">
          <h2 id="sorting-title" data-autofocus tabIndex={-1}>Sort the order</h2>
          <button type="button" className="quiet icon-button" onClick={close} aria-label="Close sorting">
            <Icon name="close" />
          </button>
        </div>
        <p>Match the label to a tray. A sorted order prepares that pier for faster loading.</p>
        <div className="sort-label">
          <span>Shipping label</span>
          <strong>{destination === "west" ? "← West Pier" : "East Pier →"}</strong>
        </div>
        <div className="sort-trays">
          {PIERS_LIST.map((pier) => (
            <button key={pier} type="button" className="secondary sort-tray" disabled={disabled}
              onClick={() => choose(pier)}>
              <span aria-hidden="true">{pier === "west" ? "←" : "→"}</span>
              {pierLabel(pier)}
            </button>
          ))}
        </div>
        <p role="status" aria-live="polite">{feedback}</p>
      </div>
    </Modal>
  )
}
