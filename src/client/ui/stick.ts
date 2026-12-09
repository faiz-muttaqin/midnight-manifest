import { MOVE } from "../../shared/world"

/** Largest stick travel in CSS px. The stick base is drawn at twice this. */
export const STICK_RADIUS = 56
const DEAD_ZONE = 0.1
const HYSTERESIS_DEG = 10

/** Eight sectors, 45° wide, counter-clockwise from the right. */
const SECTORS = [
  MOVE.right,
  MOVE.right | MOVE.up,
  MOVE.up,
  MOVE.up | MOVE.left,
  MOVE.left,
  MOVE.left | MOVE.down,
  MOVE.down,
  MOVE.down | MOVE.right,
]

/**
 * Turns a stick offset (screen px, y down) into the four-bit MOVE mask.
 * Inside the dead zone nothing moves. Once a sector is chosen it holds until the
 * angle passes its edge by the hysteresis margin, so the mask does not flicker.
 */
export class StickTracker {
  private sector = -1

  reset() {
    this.sector = -1
  }

  mask(dx: number, dy: number) {
    if (Math.hypot(dx, dy) < STICK_RADIUS * DEAD_ZONE) {
      this.sector = -1
      return 0
    }
    const angle = (Math.atan2(-dy, dx) * 180 / Math.PI + 360) % 360
    if (this.sector >= 0) {
      const gap = Math.abs(((angle - this.sector * 45 + 540) % 360) - 180)
      if (gap <= 22.5 + HYSTERESIS_DEG) return SECTORS[this.sector]
    }
    this.sector = Math.round(angle / 45) % 8
    return SECTORS[this.sector]
  }
}
