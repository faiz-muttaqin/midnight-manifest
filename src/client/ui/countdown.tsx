import { useEffect, useState } from "react"

export function timeText(ms: number) {
  const seconds = Math.max(0, Math.ceil(ms / 1_000))
  return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0")
}

/** Counts down from a server value. It owns its timer so the screen around it does not re-render. */
export function Countdown({ ms, receivedAt }: { ms: number; receivedAt: number }) {
  const [, tick] = useState(0)
  useEffect(() => {
    const update = window.setInterval(() => tick((value) => value + 1), 250)
    return () => window.clearInterval(update)
  }, [])
  return <>{timeText(ms - Math.max(0, performance.now() - receivedAt))}</>
}
