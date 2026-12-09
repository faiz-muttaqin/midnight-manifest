/**
 * Player looks, shared by the lobby portraits (SVG, no Three.js) and the 3D scene.
 * Each seat has its own body colour AND its own headwear shape, so players can be told
 * apart without relying on colour. Looks depend only on the seat, never on the role.
 */
export type Headwear = "conical" | "headscarf" | "cap" | "bun" | "bucket" | "headband" | "beanie" | "sunhat"

export type PlayerLook = {
  /** Shirt colour, also used for name-tag borders. */
  body: string
  /** Darker shade of the body colour for the sash and cuffs. */
  accent: string
  skin: string
  hair: string
  headwear: Headwear
  /** Colour of the headwear itself. */
  hat: string
}

const looks: PlayerLook[] = [
  { body: "#53d4aa", accent: "#24785e", skin: "#e9c29a", hair: "#2b1d16", headwear: "conical", hat: "#e7c97a" },
  { body: "#f3b36e", accent: "#a8622a", skin: "#a8744f", hair: "#1d1411", headwear: "headscarf", hat: "#c24f4a" },
  { body: "#7eaef6", accent: "#2f5ea8", skin: "#f1d0b0", hair: "#5a3a22", headwear: "cap", hat: "#2c3f63" },
  { body: "#e685a5", accent: "#a33d62", skin: "#c98e62", hair: "#22170f", headwear: "bun", hat: "#22170f" },
  { body: "#ebd46d", accent: "#9a8424", skin: "#8d5a3b", hair: "#1a1210", headwear: "bucket", hat: "#4f6b4a" },
  { body: "#a991e4", accent: "#5f47a3", skin: "#dcae84", hair: "#3a2a20", headwear: "headband", hat: "#ffd58b" },
  { body: "#f38a76", accent: "#a8402f", skin: "#b98257", hair: "#2a1c14", headwear: "beanie", hat: "#2f5d63" },
  { body: "#92cbd5", accent: "#3f7f8a", skin: "#efc9a4", hair: "#6b4a2e", headwear: "sunhat", hat: "#d9b26a" },
]

export const playerLook = (slot: number) => looks[((slot % looks.length) + looks.length) % looks.length]

/** Body colour for a seat. Kept for existing callers. */
export const seatColor = (slot: number) => playerLook(slot).body

export const headwearName: Record<Headwear, string> = {
  conical: "straw hat",
  headscarf: "headscarf",
  cap: "cap",
  bun: "hair bun",
  bucket: "bucket hat",
  headband: "headband",
  beanie: "beanie",
  sunhat: "sun hat",
}
