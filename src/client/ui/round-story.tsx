import { type PlayerView, type StoryEvent } from "../../shared/protocol"
import { STATION_LABELS, TIDE_CLOSE_MS, pierLabel } from "../../shared/world"
import { Icon, type IconName } from "../icons"
import { PlayerAvatar } from "./avatar"
import { seatColor } from "./player-color"

const icons: Record<StoryEvent["kind"], IconName> = {
  swap: "stamp", found: "scale", shared: "evidence", loaded: "boat", prepared: "lantern", audit: "bell", meeting: "players", returned: "clock", recalled: "crate", jammed: "jam", repaired: "jam", tide: "tide", reopened: "check",
}

function clock(ms: number) {
  const seconds = Math.floor(ms / 1000)
  return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0")
}

function sentence({ kind, crate, pier, station }: StoryEvent) {
  const box = crate === null ? "a crate" : "crate " + (crate + 1)
  switch (kind) {
    case "swap": return "swapped the seal on " + box + " at the " + (pier ? pierLabel(pier) + " " : "") + "stamp table"
    case "found": return "found the seal mismatch on " + box
    case "shared": return "shared the finding on " + box
    case "loaded": return "loaded " + box + (pier ? " at " + pierLabel(pier) : "")
    case "prepared": return "prepared " + (pier ? pierLabel(pier) : "a pier") + " so crates load instantly"
    case "jammed": return "jammed " + (station ? STATION_LABELS[station] : "a station")
    case "repaired": return "repaired " + (station ? STATION_LABELS[station] : "a station")
    case "returned": return "held " + box + " too long, so it went back to the Warehouse"
    case "recalled": return "The audit recalled " + box + " from the ship. It went back to the Warehouse to be inspected again"
    case "audit": return pier ? "The audit closed " + pierLabel(pier) + " for 20 seconds" : "The audit closed no pier"
    case "meeting": return pier ? "The Harbor Meeting closed " + pierLabel(pier) + " for 20 seconds" : "The Harbor Meeting closed no pier"
    case "tide": return "The tide closed " + (pier ? pierLabel(pier) : "a pier") + " for " + TIDE_CLOSE_MS / 1_000 + " seconds. Nobody caused it"
    case "reopened": return (pier ? pierLabel(pier) : "The pier") + " reopened after the tide"
  }
}

/** What happened this round, revealed on the results screen. Every line is a server record. */
export function RoundStory({ story, players, smugglerSlot }: {
  story: readonly StoryEvent[]
  players: readonly PlayerView[]
  smugglerSlot: number | null
}) {
  if (!story.length) return null
  return (
    <section className="round-story" aria-labelledby="round-story-title">
      <h2 id="round-story-title">What happened</h2>
      <ol>
        {story.map((line, index) => {
          const seat = line.slot === null ? null : players.find((player) => player.slot === line.slot)
          return (
            <li key={index} data-kind={line.kind}>
              <time>{clock(line.atMs)}</time>
              <Icon name={icons[line.kind]} />
              <span>
                {line.slot !== null && <>
                  {seat && <PlayerAvatar slot={seat.slot} size={22} />}
                  <bdi className="story-name" style={seat ? { color: seatColor(seat.slot) } : undefined}>
                    {seat?.name ?? "A player"}
                  </bdi>
                  {line.slot === smugglerSlot && <small className="story-role"> (Smuggler)</small>}{" "}
                </>}
                {sentence(line)}.
              </span>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
