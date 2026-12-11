import { type SVGProps } from "react"
import { type Seal } from "../shared/world"

/**
 * Midnight Manifest icon family.
 * 24 × 24 grid, 2 px round strokes, `currentColor` so CSS controls tint.
 * Every icon is decorative by default (aria-hidden). Pair it with visible text
 * or pass `title` to expose a text alternative.
 */
const paths = {
  fish: (
    <>
      <path d="M6 12C9 5 16 4 22 12C16 20 9 19 6 12L2 8v8l4-4M11 7l-1-3 6 2" />
      <circle cx="17" cy="11" r=".8" fill="currentColor" />
    </>
  ),
  crate: (
    <>
      <rect x="3.5" y="6" width="17" height="13" rx="1.5" />
      <path d="M3.5 10.5h17M8 6v13M16 6v13" />
      <path d="M9.5 3.5h5l1.5 2.5h-8z" />
    </>
  ),
  scale: (
    <>
      <path d="M12 4v15M7 19h10" />
      <path d="M5 7h14" />
      <path d="M5 7l-2.5 6h5zM19 7l-2.5 6h5z" />
      <circle cx="12" cy="4" r="1.2" />
    </>
  ),
  boat: (
    <>
      <path d="M3 14h18l-2.5 5h-13z" />
      <path d="M12 3v11M12 4l6 7h-6" />
      <path d="M2.5 21.5c1.5 0 1.5-1 3-1s1.5 1 3 1 1.5-1 3-1 1.5 1 3 1 1.5-1 3-1 1.5 1 3 1" />
    </>
  ),
  stamp: (
    <>
      <path d="M9.5 3.5h5v4.5c0 1.2 1 2 2 2.6l1.5 1v2.4H6v-2.4l1.5-1c1-.6 2-1.4 2-2.6z" />
      <path d="M5 17.5h14M7 20.5h10" />
    </>
  ),
  evidence: (
    <>
      <circle cx="10.5" cy="10.5" r="6" />
      <path d="M15 15l5.5 5.5" />
      <path d="M8 10.5h5M10.5 8v5" />
    </>
  ),
  bell: (
    <>
      <path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2H4.5z" />
      <path d="M10 21h4M12 3v2" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  lantern: (
    <>
      <path d="M12 2.5v2.5M9 5h6" />
      <path d="M8 7.5h8l-1 10H9z" />
      <path d="M7 7.5h10M7 17.5h10M12 17.5v3" />
      <path d="M12 10.5c-1.2 1.3-1.2 2.7 0 4 1.2-1.3 1.2-2.7 0-4z" />
    </>
  ),
  crew: (
    <>
      <circle cx="12" cy="5.5" r="2" />
      <path d="M12 7.5v13M7.5 11h9" />
      <path d="M4.5 14a7.5 7 0 0 0 15 0" />
      <path d="M4.5 14l-1.5 1.5M19.5 14l1.5 1.5" />
    </>
  ),
  smuggler: (
    <>
      <path d="M3 9.5c3-1.5 6-1.5 9 0 3-1.5 6-1.5 9 0-.3 4-2.6 6.5-5.5 6.5-2 0-2.8-1.2-3.5-2.4-.7 1.2-1.5 2.4-3.5 2.4C5.6 16 3.3 13.5 3 9.5z" />
      <path d="M6.5 11.5h3M14.5 11.5h3" />
    </>
  ),
  share: (
    <>
      <path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1" />
      <path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1" />
    </>
  ),
  settings: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1" />
    </>
  ),
  soundOn: (
    <>
      <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" />
      <path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" />
    </>
  ),
  soundOff: (
    <>
      <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" />
      <path d="M16 9.5l5 5M21 9.5l-5 5" />
    </>
  ),
  warning: (
    <>
      <path d="M12 3.5l9.5 16.5h-19z" />
      <path d="M12 10v4.5M12 17.5v.01" />
    </>
  ),
  check: <path d="M4.5 12.5l5 5 10-11" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  drop: (
    <>
      <path d="M12 3.5v11M7.5 10l4.5 4.5 4.5-4.5" />
      <path d="M4.5 20.5h15" />
    </>
  ),
  hand: (
    <>
      <path d="M8 12.5V6a1.5 1.5 0 0 1 3 0v5.5V4.5a1.5 1.5 0 0 1 3 0v7V6a1.5 1.5 0 0 1 3 0v8.5c0 3.6-2.4 6-6 6-2.6 0-4.1-1.2-5.4-3.3L4 14a1.5 1.5 0 0 1 2.4-1.8z" />
    </>
  ),
  players: (
    <>
      <circle cx="9" cy="8" r="3" />
      <path d="M3.5 19.5a5.5 5.5 0 0 1 11 0" />
      <circle cx="17" cy="9" r="2.3" />
      <path d="M15.5 14.2a4.5 4.5 0 0 1 5.5 4.3" />
    </>
  ),
  offline: (
    <>
      <path d="M2.5 9a14 14 0 0 1 4-2.5M21.5 9A14 14 0 0 0 11 5.6" />
      <path d="M5.5 12.5a9 9 0 0 1 3.5-2M18.5 12.5a9 9 0 0 0-3-1.9" />
      <path d="M9 16a4.5 4.5 0 0 1 6 0M12 19.5v.01" />
      <path d="M3.5 3.5l17 17" />
    </>
  ),
  jam: (
    <>
      <path d="M14.5 5.5a4 4 0 0 0 4.6 5.3l-8.6 8.6a2 2 0 0 1-2.8-2.8l8.6-8.6A4 4 0 0 0 14.5 5.5z" />
      <path d="M4 4l4 4M8 4L4 8" />
    </>
  ),
  closedPier: (
    <>
      <rect x="3" y="9" width="18" height="4" rx="1" />
      <path d="M6 13v7M18 13v7M7 9l4 4M13 9l4 4" />
    </>
  ),
  tide: (
    <>
      <path d="M3 8.5c2-2 4-2 6 0s4 2 6 0 4-2 6 0" />
      <path d="M3 13c2-2 4-2 6 0s4 2 6 0 4-2 6 0" />
      <path d="M12 21v-4M9.5 19.5L12 17l2.5 2.5" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 11v5.5M12 7.5v.01" />
    </>
  ),
  practice: (
    <>
      <path d="M5 4.5h11.5a2.5 2.5 0 0 1 2.5 2.5v13H7.5A2.5 2.5 0 0 1 5 17.5z" />
      <path d="M5 17.5A2.5 2.5 0 0 1 7.5 15H19" />
      <path d="M9 8.5h6M9 11.5h4" />
    </>
  ),
  fullscreen: <path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />,
  exitFullscreen: <path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5" />,
  rotate: (
    <>
      <rect x="7.5" y="3" width="9" height="15" rx="1.8" transform="rotate(-90 12 12)" />
      <path d="M4.5 6.5A8.5 8.5 0 0 1 12 3l-1.5-1.5M19.5 17.5A8.5 8.5 0 0 1 12 21l1.5 1.5" />
    </>
  ),
} as const

export type IconName = keyof typeof paths

type IconProps = Omit<SVGProps<SVGSVGElement>, "children"> & {
  name: IconName
  size?: number
  title?: string
}

export function Icon({ name, size = 20, title, ...rest }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor"
      strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" focusable="false"
      role={title ? "img" : undefined} aria-hidden={title ? undefined : true} aria-label={title}
      className={"icon" + (rest.className ? " " + rest.className : "")} {...rest}>
      {title && <title>{title}</title>}
      {paths[name]}
    </svg>
  )
}

/**
 * Seal glyphs. Shapes are filled so they stay legible at small sizes and are
 * never distinguished by colour alone: callers always render the seal name too.
 */
export function SealShape({ seal, size = 20, title }: { seal: Seal; size?: number; title?: string }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} focusable="false" className="seal-shape"
      data-seal={seal.toLowerCase()} role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true} aria-label={title}>
      {title && <title>{title}</title>}
      <g fill="currentColor" fillOpacity={0.22} stroke="currentColor" strokeWidth={2} strokeLinejoin="round">
        {seal === "Square" && <rect x="4.5" y="4.5" width="15" height="15" rx="1.5" />}
        {seal === "Triangle" && <path d="M12 3.5l9 16h-18z" />}
        {seal === "Circle" && <circle cx="12" cy="12" r="8" />}
      </g>
    </svg>
  )
}

/** Brand mark: a lantern inside a diamond, used in the header and favicon. */
export function BrandMark({ size = 32 }: { size?: number }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true" focusable="false" className="brand-mark">
      <path d="M32 3l29 29-29 29L3 32z" fill="#4d3928" stroke="#a07c52" strokeWidth="2.5" />
      <path d="M32 15v4M27 19h10" stroke="#ffd58b" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M25.5 23h13l-1.8 17h-9.4z" fill="#ffd58b" fillOpacity=".24" stroke="#ffd58b" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M32 27c-2 2.1-2 4.6 0 6.8 2-2.2 2-4.7 0-6.8z" fill="#ffd58b" />
      <path d="M32 40v6" stroke="#ffd58b" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  )
}
