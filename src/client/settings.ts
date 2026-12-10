import { useSyncExternalStore } from "react"

export type MotionSetting = "system" | "reduce" | "full"
export type TouchMode = "joystick" | "dpad"
export type TextSize = "default" | "large"
export type FullscreenSetting = "auto" | "off"
export type CameraSetting = "standard" | "perspective"
export type ScenerySetting = "current" | "preview"
export type Settings = {
  motion: MotionSetting; touch: TouchMode | "auto"; text: TextSize; fullscreen: FullscreenSetting; camera: CameraSetting
  scenery: ScenerySetting
}

const KEY = "midnight-manifest:settings"
const defaults: Settings = { motion: "system", touch: "auto", text: "default", fullscreen: "auto", camera: "standard", scenery: "preview" }

function load(): Settings {
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Settings>
    return {
      motion: ["system", "reduce", "full"].includes(stored.motion as string) ? stored.motion! : defaults.motion,
      touch: ["auto", "joystick", "dpad"].includes(stored.touch as string) ? stored.touch! : defaults.touch,
      text: ["default", "large"].includes(stored.text as string) ? stored.text! : defaults.text,
      fullscreen: ["auto", "off"].includes(stored.fullscreen as string) ? stored.fullscreen! : defaults.fullscreen,
      camera: ["standard", "perspective"].includes(stored.camera as string) ? stored.camera! : defaults.camera,
      scenery: ["current", "preview"].includes(stored.scenery as string) ? stored.scenery! : defaults.scenery,
    }
  } catch {
    return defaults
  }
}

/** Writes motion, text size, camera and scenery to the root element. The 3D scene reads data-motion, data-camera and data-scenery. */
export function applySettings(settings: Settings) {
  const root = document.documentElement
  if (settings.motion === "system") delete root.dataset.motion
  else root.dataset.motion = settings.motion
  if (settings.camera === "perspective") root.dataset.camera = "perspective"
  else delete root.dataset.camera
  if (settings.scenery === "preview") root.dataset.scenery = "preview"
  else delete root.dataset.scenery
  if (settings.text === "large") root.dataset.text = "large"
  else delete root.dataset.text
}

/** `?scenery=preview` turns the preview on for this visit only. It is not saved unless the setting itself is changed. */
function sceneryFromUrl(): ScenerySetting | null {
  try {
    const value = new URLSearchParams(window.location.search).get("scenery")
    return value === "preview" || value === "current" ? value : null
  } catch {
    return null
  }
}

let saved = load()
let current: Settings = { ...saved, scenery: sceneryFromUrl() ?? saved.scenery }
const listeners = new Set<() => void>()

export function updateSettings(patch: Partial<Settings>) {
  current = { ...current, ...patch }
  saved = { ...saved, ...patch }
  try {
    localStorage.setItem(KEY, JSON.stringify(saved))
  } catch {
    // Storage can be unavailable in private browsing. The setting still applies for this visit.
  }
  applySettings(current)
  listeners.forEach((listener) => listener())
}

export function getSettings() {
  return current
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

/**
 * Input detection. A device can have touch and a keyboard at the same time (Android
 * tablet with a keyboard, touchscreen laptop), so each is tracked on its own:
 * - touch: any coarse pointer is present, or a finger has touched the screen;
 * - keyboard: the primary pointer is fine (desktop), or a key has been pressed.
 */
const anyTouchQuery = "(any-pointer: coarse)"
const primaryTouchQuery = "(pointer: coarse)"
type Inputs = { touch: boolean; keyboard: boolean }
const inputListeners = new Set<() => void>()
let seen = { touch: false, keyboard: false }
let inputs: Inputs = { touch: false, keyboard: true }

function readInputs(): Inputs {
  const touch = seen.touch || window.matchMedia(anyTouchQuery).matches
  const keyboard = seen.keyboard || !window.matchMedia(primaryTouchQuery).matches
  if (touch !== inputs.touch || keyboard !== inputs.keyboard) inputs = { touch, keyboard }
  return inputs
}

function markSeen(kind: "touch" | "keyboard") {
  if (seen[kind]) return
  seen = { ...seen, [kind]: true }
  // Lets CSS show key hints on touch devices once a keyboard is actually used.
  if (kind === "keyboard") document.documentElement.dataset.keyboard = "used"
  for (const listener of inputListeners) listener()
}

if (typeof window !== "undefined") {
  window.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "touch") markSeen("touch")
  }, { capture: true, passive: true })
  window.addEventListener("keydown", (event) => {
    if (!event.repeat && !event.metaKey && !event.ctrlKey && !event.altKey) markSeen("keyboard")
  }, { capture: true })
}

export function useInputs() {
  return useSyncExternalStore(
    (listener) => {
      const queries = [anyTouchQuery, primaryTouchQuery].map((query) => window.matchMedia(query))
      for (const query of queries) query.addEventListener("change", listener)
      inputListeners.add(listener)
      return () => {
        for (const query of queries) query.removeEventListener("change", listener)
        inputListeners.delete(listener)
      }
    },
    readInputs,
    () => inputs,
  )
}

/**
 * Movement controls. Touch controls show whenever touch input exists, or on any device
 * once the player picks a mode in settings; the default touch mode is the joystick.
 * Keyboard controls are always active, and their hints show when a keyboard is present.
 */
export function useTouchControls(): { mode: TouchMode; visible: boolean; keyboard: boolean } {
  const [settings] = useSettings()
  const { touch, keyboard } = useInputs()
  const mode = settings.touch === "auto" ? (touch ? "joystick" : "dpad") : settings.touch
  return { mode, visible: touch || settings.touch !== "auto", keyboard }
}
