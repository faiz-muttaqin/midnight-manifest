import { InAppSelect } from "./in-app-select"
import { useState } from "react"
import { CLAIM_KINDS, type Claim, type ClaimRequest, type PlayerView, type RoomView } from "../../shared/protocol"
import { placeLabel, placesFor, type PlaceId } from "../../shared/world"
import { Icon } from "../icons"
import { PlayerAvatar } from "./avatar"
import { seatColor } from "./player-color"

type Kind = Claim["kind"]
const kindLabels: Record<Kind, string> = {
  was_at: "I was at…", saw: "I saw someone…", cargo_mismatch: "A crate looked wrong", need_witness: "Need a witness at…",
  suspect: "I suspect…",
}

function seatName(players: readonly PlayerView[], slot: number) {
  return players.find((player) => player.slot === slot)?.name ?? "a player"
}

/** Plain-text sentence for a claim. Always a player's statement, never a verified fact. */
export function claimText(claim: Claim, players: readonly PlayerView[]) {
  switch (claim.kind) {
    case "saw": return "I saw " + seatName(players, claim.subjectSlot) + " near " + placeLabel(claim.placeId) + "."
    case "was_at": return "I was at " + placeLabel(claim.placeId) + "."
    case "cargo_mismatch": return "Crate " + (claim.crateId + 1) + " looked wrong."
    case "need_witness": return "Did anyone see who was at " + placeLabel(claim.placeId) + "?"
    case "suspect": return "I suspect " + seatName(players, claim.subjectSlot) + "."
  }
}

/** Claims of the current meeting, with a local mute per seat. Nothing here is checked for truth. */
export function ClaimList({ view, muted, toggleMute }: {
  view: RoomView
  muted: ReadonlySet<number>
  toggleMute: (slot: number) => void
}) {
  const claims = view.meeting?.claims ?? []
  const shown = claims.filter((line) => !muted.has(line.authorSlot))
  const authors = view.players.filter((player) => player.slot !== view.me.slot && !player.bot)
  return (
    <section className="claims" aria-labelledby="claims-title">
      <h3 id="claims-title" className="evidence-label"><Icon name="info" size={16} /> Claims (unverified)</h3>
      {shown.length === 0 && <p className="field-hint">No claims yet. Claims are what players say. They may be false.</p>}
      <ol className="claim-list">
        {shown.map((line) => (
          <li key={line.seq} className="claim-item">
            <PlayerAvatar slot={line.authorSlot} size={22} />
            <span>
              <bdi className="story-name" style={{ color: seatColor(line.authorSlot) }}>
                {seatName(view.players, line.authorSlot)}
              </bdi>
              <small className="claim-tag"> · claim</small>{" "}
              <bdi dir="auto">{claimText(line.claim, view.players)}</bdi>
            </span>
          </li>
        ))}
      </ol>
      {claims.length > shown.length && <p className="field-hint">{claims.length - shown.length} claims hidden from muted seats.</p>}
      {authors.length > 0 && (
        <div className="mute-row" role="group" aria-label="Mute claims by seat, on this device only">
          {authors.map((player) => (
            <button key={player.slot} type="button" className="quiet mute-button" aria-pressed={muted.has(player.slot)}
              onClick={() => toggleMute(player.slot)}>
              {muted.has(player.slot) ? "Unmute " : "Mute "}<bdi>{player.name}</bdi>
            </button>
          ))}
        </div>
      )}
    </section>
  )
}

/** Builds a quick claim from known seats, static places and this shift's crates. */
export function ClaimComposer({ view, disabled, send }: {
  view: RoomView
  disabled: boolean
  send: (request: ClaimRequest) => void
}) {
  const others = view.players.filter((player) => player.slot !== view.me.slot)
  const places = placesFor(view.layout)
  const [kind, setKind] = useState<Kind>("was_at")
  const [subject, setSubject] = useState(others[0]?.slot ?? 0)
  const [place, setPlace] = useState<PlaceId>(places[0])
  const [crate, setCrate] = useState(0)
  const meeting = view.meeting
  if (!meeting) return null

  const claim = (): Claim => {
    switch (kind) {
      case "saw": return { kind, subjectSlot: subject, placeId: place }
      case "suspect": return { kind, subjectSlot: subject }
      case "cargo_mismatch": return { kind, crateId: crate }
      default: return { kind, placeId: place }
    }
  }
  const submit = () => {
    if (disabled) return
    send({ meetingId: meeting.id, clientMsgId: Math.random().toString(36).slice(2, 14), claim: claim() })
  }
  const needsSubject = kind === "saw" || kind === "suspect"
  const needsPlace = kind === "saw" || kind === "was_at" || kind === "need_witness"

  return (
    <form className="claim-composer" onSubmit={(event) => { event.preventDefault(); submit() }}>
      <label htmlFor="claim-kind">Say</label>
      <InAppSelect id="claim-kind" value={kind} disabled={disabled} onChange={(value) => setKind(value as Kind)}>
        {CLAIM_KINDS.map((id) => <option key={id} value={id}>{kindLabels[id]}</option>)}
      </InAppSelect>
      {needsSubject && (
        <InAppSelect aria-label="Player" value={subject} disabled={disabled}
          onChange={(value) => setSubject(Number(value))}>
          {others.map((player) => <option key={player.slot} value={player.slot}>{player.name}</option>)}
        </InAppSelect>
      )}
      {needsPlace && (
        <InAppSelect aria-label="Place" value={place} disabled={disabled}
          onChange={(value) => setPlace(value as PlaceId)}>
          {places.map((id) => <option key={id} value={id}>{placeLabel(id)}</option>)}
        </InAppSelect>
      )}
      {kind === "cargo_mismatch" && (
        <InAppSelect aria-label="Crate" value={crate} disabled={disabled} onChange={(value) => setCrate(Number(value))}>
          {view.crates.map((item) => <option key={item.id} value={item.id}>Crate {item.id + 1}</option>)}
        </InAppSelect>
      )}
      <button type="submit" className="primary" disabled={disabled}><Icon name="share" />Send claim</button>
    </form>
  )
}
