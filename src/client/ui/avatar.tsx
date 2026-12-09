import { type ReactNode } from "react"
import { playerLook, type Headwear, type PlayerLook } from "./player-color"

/**
 * Vector portrait for a seat: head, shoulders and the seat's headwear on a lantern-lit disc.
 * Decorative by default; pass `label` when the portrait is the only thing naming a player.
 */
export function PlayerAvatar({ slot, size = 40, label }: { slot: number; size?: number; label?: string }) {
  const look = playerLook(slot)
  const clip = "avatar-clip-" + slot
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} className="player-avatar" focusable="false"
      role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <defs>
        <clipPath id={clip}><circle cx="32" cy="32" r="31" /></clipPath>
        <radialGradient id={clip + "-bg"} cx="50%" cy="38%" r="70%">
          <stop offset="0" stopColor="#21474b" />
          <stop offset="1" stopColor="#0c2a2e" />
        </radialGradient>
      </defs>
      <g clipPath={"url(#" + clip + ")"}>
        <rect width="64" height="64" fill={"url(#" + clip + "-bg)"} />
        {/* Shoulders and shirt with a diagonal sash. */}
        <path d="M8 66c1-13 10-20 24-20s23 7 24 20z" fill={look.body} />
        <path d="M20 49l26 17h-9L16 52z" fill={look.accent} />
        <path d="M27 45h10l-1 5h-8z" fill={look.skin} />
        {behindHead(look)}
        <ellipse cx="32" cy="31" rx="12.5" ry="13.5" fill={look.skin} />
        <ellipse cx="27.2" cy="32.5" rx="1.6" ry="2" fill="#1b1512" />
        <ellipse cx="36.8" cy="32.5" rx="1.6" ry="2" fill="#1b1512" />
        <path d="M28.5 38.2c2 1.6 5 1.6 7 0" fill="none" stroke="#7a3f2c" strokeWidth="1.4" strokeLinecap="round" />
        <circle cx="24.5" cy="36.5" r="2" fill="#e88a7a" opacity=".35" />
        <circle cx="39.5" cy="36.5" r="2" fill="#e88a7a" opacity=".35" />
        {onHead(look)}
      </g>
      <circle cx="32" cy="32" r="31" fill="none" stroke={look.body} strokeWidth="2" />
    </svg>
  )
}

/** Hair or cloth that sits behind the face. */
function behindHead(look: PlayerLook): ReactNode {
  switch (look.headwear) {
    case "headscarf": return <path d="M18 30c0-11 6-17 14-17s14 6 14 17v12c-2 2-4 3-6 3V30H24v15c-2 0-4-1-6-3z" fill={look.hat} />
    case "bun":
    case "headband": return <path d="M19 33c-1-12 5-19 13-19s14 7 13 19l-3-6H22z" fill={look.hair} />
    default: return null
  }
}

/** Headwear in front of the head. Shapes match the 3D models in scene.ts. */
function onHead(look: PlayerLook): ReactNode {
  const shapes: Record<Headwear, ReactNode> = {
    conical: <>
      <path d="M8 24L32 6l24 18c-6 3-15 4-24 4S14 27 8 24z" fill={look.hat} />
      <path d="M14 23.5c5 1.5 11 2.2 18 2.2s13-.7 18-2.2" fill="none" stroke="#b8974f" strokeWidth="1.2" />
      <path d="M22 14.5l20 0M17 19l30 0" stroke="#c9a85c" strokeWidth=".8" opacity=".7" />
    </>,
    headscarf: <>
      <path d="M18.5 26c1-9 6.5-13.5 13.5-13.5S44.5 17 45.5 26c-4-3-8-4.5-13.5-4.5S22.5 23 18.5 26z" fill={look.hat} />
      <circle cx="45" cy="24" r="3.2" fill={look.hat} />
      <path d="M20 24c3-1.6 7-2.4 12-2.4" fill="none" stroke="#fff3d8" strokeWidth="1.1" strokeDasharray="1.5 2.5" opacity=".55" />
    </>,
    cap: <>
      <path d="M18.5 25.5c0-8.5 6-13 13.5-13s13.5 4.5 13.5 13c-4-1.6-8.5-2.4-13.5-2.4s-9.5.8-13.5 2.4z" fill={look.hat} />
      <path d="M33 23.6c7.5-.8 14 .3 18.5 2.3-2.5 1.7-9 2.6-18.5 1.9z" fill="#22324f" />
      <circle cx="32" cy="13" r="1.6" fill="#ffd58b" />
    </>,
    bun: <>
      <path d="M19 27c0-8 6-12.5 13-12.5S45 19 45 27c-3-3-7-5-13-5s-10 2-13 5z" fill={look.hair} />
      <circle cx="32" cy="11" r="5.5" fill={look.hair} />
      <path d="M27 13.5h10" stroke="#ffd58b" strokeWidth="1.6" strokeLinecap="round" />
    </>,
    bucket: <>
      <path d="M21 24l2-10c2-2.5 5.5-3.5 9-3.5s7 1 9 3.5l2 10z" fill={look.hat} />
      <path d="M14 24.5c4-1.8 10-2.8 18-2.8s14 1 18 2.8c-4 2-10 3-18 3s-14-1-18-3z" fill={look.hat} />
      <path d="M22.5 19h19" stroke="#2f4a2c" strokeWidth="1.4" />
    </>,
    headband: <>
      <path d="M19 26c0-8 6-12.5 13-12.5S45 18 45 26c-3-2.5-7-3.5-13-3.5S22 23.5 19 26z" fill={look.hair} />
      <path d="M19.2 24.5c3.5-2.2 8-3.3 12.8-3.3s9.3 1.1 12.8 3.3v3.4c-3.5-2.2-8-3.3-12.8-3.3s-9.3 1.1-12.8 3.3z" fill={look.hat} />
    </>,
    beanie: <>
      <path d="M19 26c0-9 6-14.5 13-14.5S45 17 45 26z" fill={look.hat} />
      <rect x="18" y="23" width="28" height="5" rx="2.5" fill={look.hat} />
      <path d="M22 23v5M26 23v5M30 23v5M34 23v5M38 23v5M42 23v5" stroke="#1f3f44" strokeWidth="1" />
      <circle cx="32" cy="10" r="3.4" fill="#fff3d8" />
    </>,
    sunhat: <>
      <ellipse cx="32" cy="24" rx="24" ry="5.5" fill={look.hat} />
      <path d="M22 23c0-7 4.5-11 10-11s10 4 10 11z" fill={look.hat} />
      <path d="M22 21.5c3 1 6.5 1.4 10 1.4s7-.4 10-1.4v2.5c-3 1-6.5 1.4-10 1.4s-7-.4-10-1.4z" fill="#a33d62" />
    </>,
  }
  return shapes[look.headwear]
}
