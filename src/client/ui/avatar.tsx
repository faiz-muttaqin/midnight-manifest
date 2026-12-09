import { dockworkerLook as look } from "./player-color"

/**
 * The shared dockworker portrait, framed by the same lantern-lit disc for every seat.
 * Decorative by default; pass `label` when the portrait is the only thing naming a player.
 */
export function PlayerAvatar({ slot, size = 40, label }: { slot: number; size?: number; label?: string }) {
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
        <ellipse cx="32" cy="31" rx="12.5" ry="13.5" fill={look.skin} />
        <ellipse cx="27.2" cy="32.5" rx="1.6" ry="2" fill="#1b1512" />
        <ellipse cx="36.8" cy="32.5" rx="1.6" ry="2" fill="#1b1512" />
        <path d="M28.5 38.2c2 1.6 5 1.6 7 0" fill="none" stroke="#7a3f2c" strokeWidth="1.4" strokeLinecap="round" />
        <circle cx="24.5" cy="36.5" r="2" fill="#e88a7a" opacity=".35" />
        <circle cx="39.5" cy="36.5" r="2" fill="#e88a7a" opacity=".35" />
        <path d="M8 24L32 6l24 18c-6 3-15 4-24 4S14 27 8 24z" fill={look.hat} />
        <path d="M14 23.5c5 1.5 11 2.2 18 2.2s13-.7 18-2.2" fill="none" stroke="#b8974f" strokeWidth="1.2" />
        <path d="M22 14.5l20 0M17 19l30 0" stroke="#c9a85c" strokeWidth=".8" opacity=".7" />
      </g>
      <circle cx="32" cy="32" r="31" fill="none" stroke={look.body} strokeWidth="2" />
    </svg>
  )
}
