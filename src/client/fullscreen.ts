import { useSyncExternalStore } from "react"
import { getSettings } from "./settings"

/**
 * Full screen and landscape play.
 *
 * Browsers only allow full screen from a user gesture (a tap or key press), so this is
 * entered from the Ready, Start shift and practice buttons, never on page load.
 * Orientation lock works on Android Chrome while in full screen. iPhone Safari supports
 * neither for web pages, so the game also works in portrait and shows a rotate hint.
 */
type LockableOrientation = ScreenOrientation & {
  lock?: (orientation: "landscape") => Promise<void>
  unlock?: () => void
}

function orientation() {
  return (typeof screen === "undefined" ? undefined : screen.orientation) as LockableOrientation | undefined
}

export function fullscreenSupported() {
  return typeof document !== "undefined" && document.fullscreenEnabled === true &&
    typeof document.documentElement.requestFullscreen === "function"
}

/** Phones and tablets: touch is the primary input. Laptops with touchscreens are left alone. */
function touchFirst() {
  return window.matchMedia("(pointer: coarse)").matches
}

/**
 * Enter full screen and try to lock landscape. Must be called synchronously inside a
 * gesture handler: requestFullscreen runs before the first await.
 */
export async function enterPlayMode() {
  if (!fullscreenSupported()) return false
  try {
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen({ navigationUI: "hide" })
  } catch {
    return false
  }
  try {
    await orientation()?.lock?.("landscape")
  } catch {
    // Not supported here (desktop, iPad) or refused. Portrait still works.
  }
  return true
}

export async function exitPlayMode() {
  try {
    orientation()?.unlock?.()
  } catch {
    // Nothing locked.
  }
  if (typeof document !== "undefined" && document.fullscreenElement) {
    await document.exitFullscreen().catch(() => {})
  }
}

/** Gesture hook for play buttons: enters play mode on phones and tablets unless turned off. */
export function autoEnterPlayMode() {
  if (getSettings().fullscreen === "off" || !touchFirst()) return
  void enterPlayMode()
}

export function useFullscreen() {
  return useSyncExternalStore(
    (listener) => {
      document.addEventListener("fullscreenchange", listener)
      return () => document.removeEventListener("fullscreenchange", listener)
    },
    () => Boolean(document.fullscreenElement),
    () => false,
  )
}

/** True on a touch-first device held upright, where a wider view would help. */
export function usePortraitTouch() {
  const query = "(orientation: portrait) and (pointer: coarse)"
  return useSyncExternalStore(
    (listener) => {
      const media = window.matchMedia(query)
      media.addEventListener("change", listener)
      return () => media.removeEventListener("change", listener)
    },
    () => window.matchMedia(query).matches,
    () => false,
  )
}
