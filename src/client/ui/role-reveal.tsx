import { useEffect } from "react"
import crewArt from "../assets/art/role-crew.webp"
import smugglerArt from "../assets/art/role-smuggler.webp"
import { Icon, type IconName } from "../icons"
import { Modal } from "./modal"

const art = { crew: crewArt, smuggler: smugglerArt }

const AUTO_DISMISS_MS = 2_500

const content: Record<"crew" | "smuggler", {
  title: string
  goal: string
  verbs: { icon: IconName; text: string }[]
}> = {
  crew: {
    title: "You are Crew",
    goal: "Load three verified crates before the boat leaves.",
    verbs: [{ icon: "scale", text: "Inspect seals" }, { icon: "boat", text: "Load crates" }],
  },
  smuggler: {
    title: "You are the Smuggler",
    goal: "Run out the departure clock before three verified crates are aboard.",
    verbs: [{ icon: "stamp", text: "Swap seals" }, { icon: "crew", text: "Blend in" }],
  },
}

/** Private role card. Closes by itself when opened automatically, or on Escape or the button. */
export function RoleReveal({ role, auto, onClose }: { role: "crew" | "smuggler"; auto: boolean; onClose: () => void }) {
  const { title, goal, verbs } = content[role]
  useEffect(() => {
    if (!auto) return
    const timer = window.setTimeout(onClose, AUTO_DISMISS_MS)
    return () => window.clearTimeout(timer)
  }, [auto])

  return (
    <Modal className="role-dialog" labelledBy="role-title" onClose={onClose}>
      <div className="role-card" data-role={role}>
        <img className="role-art" src={art[role]} alt="" width="640" height="800" decoding="async" />
        <span className="role-icon"><Icon name={role} size={44} /></span>
        <p className="eyebrow">Your role · private</p>
        <h2 id="role-title" data-autofocus tabIndex={-1}>{title}</h2>
        <p className="role-goal">{goal}</p>
        <ul className="role-verbs">
          {verbs.map((verb) => (
            <li key={verb.text}><Icon name={verb.icon} />{verb.text}</li>
          ))}
        </ul>
        <button type="button" className="primary" onClick={onClose}>{auto ? "Skip" : "Close"}</button>
      </div>
    </Modal>
  )
}
