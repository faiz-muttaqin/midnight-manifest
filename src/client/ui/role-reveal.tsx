import { useEffect } from "react"
import crewArt from "../assets/art/role-crew.webp"
import smugglerArt from "../assets/art/role-smuggler.webp"
import { Icon, type IconName } from "../icons"
import { Countdown } from "./countdown"
import { Modal } from "./modal"

const art = { crew: crewArt, smuggler: smugglerArt }

const AUTO_DISMISS_MS = 2_500

const content: Record<"crew" | "smuggler", {
  title: string
  goal: (crates: number, quota: number | null) => string
  verbs: { icon: IconName; text: string }[]
}> = {
  crew: {
    title: "You are Crew",
    goal: (crates, quota) => quota
      ? "Serve " + quota + " verified orders before the boat leaves. Check each one, then take it to its pier."
      : "Load all " + crates + " verified crates before the boat leaves.",
    verbs: [{ icon: "scale", text: "Inspect seals" }, { icon: "boat", text: "Load crates" }],
  },
  smuggler: {
    title: "You are the Smuggler",
    goal: (crates, quota) => quota
      ? "Keep the Crew below " + quota + " verified orders by departure. A swapped crate that goes aboard after only a quick check counts against them."
      : "Run out the departure clock before all " + crates + " verified crates are aboard.",
    verbs: [{ icon: "stamp", text: "Swap seals" }, { icon: "crew", text: "Blend in" }],
  },
}

/**
 * Private role card. During the shared intro it shows when the shift starts and the screen
 * closes it when the server starts the shift; Skip only hides the card. Opened automatically
 * at any other time (a reconnect mid-shift) it closes by itself. Escape or the button close it.
 */
export function RoleReveal({ role, sabotage = "seals", auto, onClose, startsIn, crates = 3, quota = null }: {
  role: "crew" | "smuggler"
  /** E2: with the station jam on, the role card names the jam and the repair. */
  sabotage?: "seals" | "jam"
  crates?: number
  /** Port shift: the quota of verified orders. Null in the Standard shift. */
  quota?: number | null
  auto: boolean
  onClose: () => void
  startsIn?: { ms: number; receivedAt: number }
}) {
  const { title, goal } = content[role]
  const verbs = sabotage === "jam"
    ? role === "smuggler"
      ? [{ icon: "stamp" as const, text: "Swap seals" }, { icon: "jam" as const, text: "Jam stations" }, { icon: "crew" as const, text: "Blend in" }]
      : [...content.crew.verbs, { icon: "jam" as const, text: "Repair jams" }]
    : content[role].verbs
  const intro = startsIn !== undefined
  useEffect(() => {
    if (!auto || intro) return
    const timer = window.setTimeout(onClose, AUTO_DISMISS_MS)
    return () => window.clearTimeout(timer)
  }, [auto, intro])

  return (
    <Modal className="role-dialog" labelledBy="role-title" onClose={onClose}>
      <div className="role-card" data-role={role}>
        <img className="role-art" src={art[role]} alt="" width="640" height="800" decoding="async" />
        <span className="role-icon"><Icon name={role} size={44} /></span>
        <p className="eyebrow">Your role · private</p>
        <h2 id="role-title" data-autofocus tabIndex={-1}>{title}</h2>
        <p className="role-goal">{goal(crates, quota)}</p>
        <ul className="role-verbs">
          {verbs.map((verb) => (
            <li key={verb.text}><Icon name={verb.icon} />{verb.text}</li>
          ))}
        </ul>
        {startsIn && <p className="role-start" role="status">
          Shift starts in <Countdown ms={startsIn.ms} receivedAt={startsIn.receivedAt} />
        </p>}
        <button type="button" className="primary" onClick={onClose}>{auto ? "Skip" : "Close"}</button>
      </div>
    </Modal>
  )
}
