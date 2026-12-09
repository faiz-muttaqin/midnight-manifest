/** The public 2D portrait and 3D model share one dockworker appearance. */
export const dockworkerLook = {
  body: "#53d4aa",
  accent: "#24785e",
  skin: "#e9c29a",
  hair: "#2b1d16",
  hat: "#e7c97a",
}

// Seat colours help identify names in the roster, name tags, claims and round story.
const seatColors = ["#53d4aa", "#f3b36e", "#7eaef6", "#e685a5", "#ebd46d", "#a991e4", "#f38a76", "#92cbd5"]
export const seatColor = (slot: number) => seatColors[((slot % seatColors.length) + seatColors.length) % seatColors.length]
