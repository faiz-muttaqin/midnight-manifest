/**
 * Player colours, shared by the lobby (no Three.js) and the 3D scene.
 * Colour is never the only cue: the lobby also shows the seat number and name.
 */
const colors = ["#53d4aa", "#f3b36e", "#7eaef6", "#e685a5", "#ebd46d", "#a991e4", "#f38a76", "#92cbd5"]
export const seatColor = (slot: number) => colors[slot % colors.length]
