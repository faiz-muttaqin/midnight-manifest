import { useSyncExternalStore } from "react"

export type MotionSetting = "system" | "reduce" | "full"
export type TouchMode = "joystick" | "dpad"
export type TextSize = "default" | "large"
export type Settings = { motion: MotionSetting; touch: TouchMode | "auto"; text: TextSize }

const KEY = "midnight-manifest:settings"
const defaults: Settings = { motion: "system", touch: "auto", text: "default" }

function load(): Settings {
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Settings>
    return {
      motion: ["system", "reduce", "full"].includes(stored.motion as string) ? stored.motion! : defaults.motion,
      touch: ["auto", "joystick", "dpad"].includes(stored.touch as string) ? stored.touch! : defaults.touch,
      text: ["default", "large"].includes(stored.text as string) ? stored.text! : defaults.text,
    }
  } catch {
    return defaults
  }
}

/** Writes motion and text size to the root element. The 3D scene reads data-motion. */
export function applySettings(settings: Settings) {
  const root = document.documentElement
  if (settings.motion === "system") delete root.dataset.motion
  else root.dataset.motion = settings.motion
  if (settings.text === "large") root.dataset.text = "large"
  else delete root.dataset.text
}

let current = load()
const listeners = new Set<() => void>()

export function updateSettings(patch: Partial<Settings>) {
  current = { ...current, ...patch }
  try {
    localStorage.setItem(KEY, JSON.stringify(current))
  } catch {
    // Storage can be unavailable in private browsing. The setting still applies for this visit.
  }
  applySettings(current)
  listeners.forEach((listener) => listener())
}

export function initSettings() {
  applySettings(current)
}

export function useSettings() {
  const settings = useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
    () => current,
    () => defaults,
  )
  return [settings, updateSettings] as const
}

const coarseQuery = "(pointer: coarse)"

function useCoarsePointer() {
  return useSyncExternalStore(
    (listener) => {
      const query = window.matchMedia(coarseQuery)
      query.addEventListener("change", listener)
      return () => query.removeEventListener("change", listener)
    },
    () => window.matchMedia(coarseQuery).matches,
    () => false,
  )
}

/**
 * Touch movement controls. They show on touch devices, or on any device once the
 * player picks a mode in settings. The default mode on touch devices is the joystick.
 */
export function useTouchControls(): { mode: TouchMode; visible: boolean } {
  const [settings] = useSettings()
  const coarse = useCoarsePointer()
  const mode = settings.touch === "auto" ? (coarse ? "joystick" : "dpad") : settings.touch
  return { mode, visible: coarse || settings.touch !== "auto" }
}
