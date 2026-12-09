/**
 * Warehouse storehouse (ART-A01, preview). A fictional open-front godown drawn behind the cargo slots.
 *
 * Art only. Everything here is procedural geometry with flat colours, so there is no asset to clear and
 * no historical claim: the shapes are toy-like and the palette is the existing amber, timber and jade set.
 * It reads no game state and has no animation, so reduced motion needs no special case.
 *
 * Placement rules, enforced by `warehouse.test.ts`:
 * - Nothing stands inside the playable bounds or on the dock. The plan starts at the dock's back edge,
 *   so a player can never appear to walk into it, and no collider changes.
 * - The camera looks from the front, so only objects nearer the camera can hide something. Everything
 *   here is behind the slot row, and so cannot hide a player or an active crate.
 * - Decorative stock stays at least `STOCK_CLEARANCE` from every legal cargo slot and differs from an
 *   active crate by shape (sacks, bales, wider slatted boxes), muted colour and no seal or arrow mark.
 */
import {
  BoxGeometry, Color, CylinderGeometry, Euler, Group, InstancedMesh, Matrix4, MeshBasicMaterial, MeshLambertMaterial,
  Quaternion, SphereGeometry, Vector3,
} from "three"
import type { MarketLayout } from "../../shared/world"

type Kind = "box" | "post" | "sack" | "lamp"
export type Piece = {
  kind: Kind
  x: number; y: number; z: number
  w: number; h: number; d: number
  color: string
  /** Tilt about the x axis (roof) and turn about the y axis (lamps), in radians. */
  rx?: number
  ry?: number
}

/** Distance, in map units, kept between decorative stock and every legal cargo slot. */
export const STOCK_CLEARANCE = 1.2
/** Depth of the building behind the dock edge. */
const DEPTH = 1.5
const POST_HEIGHT = 1.5
/** The dock planks end at the bounds plus this margin (see buildDock in scene.ts). */
const DOCK_MARGIN = .4

export type WarehousePlan = {
  /** Edge of the dock facing the building. Pieces start here and extend towards -z. */
  frontZ: number
  xMin: number
  xMax: number
  pieces: Piece[]
  /** Footprints of the decorative stock: centre and half sizes in x and z. */
  stock: { x: number; z: number; hx: number; hz: number }[]
}

const piece = (kind: Kind, x: number, y: number, z: number, w: number, h: number, d: number, color: string,
               extra: Pick<Piece, "rx" | "ry"> = {}): Piece => ({ kind, x, y, z, w, h, d, color, ...extra })

/** Pure description of the building and its stock for one layout. */
export function planWarehouse(layout: MarketLayout): WarehousePlan {
  const { bounds, cargoSlots } = layout
  const frontZ = bounds.minZ - DOCK_MARGIN
  // One bay per two slots on the narrow Compact market, one per slot gap on Canal.
  const pitch = layout.id === "canals" ? 2.15 : 2.9
  const slotXs = cargoSlots.map((slot) => slot.x)
  const xMin = Math.min(...slotXs) - pitch / 2
  const bays = Math.ceil((Math.max(...slotXs) + pitch / 2 - xMin) / pitch - 1e-6)
  const xMax = xMin + bays * pitch
  const width = xMax - xMin
  const cx = (xMin + xMax) / 2
  const midZ = frontZ - DEPTH / 2
  const pieces: Piece[] = []
  const stock: WarehousePlan["stock"] = []

  // Deck: a base and planks in a darker tone than the dock, so the inside reads as a separate floor.
  pieces.push(piece("box", cx, -.29, midZ, width + .6, .5, DEPTH, "#533f37"))
  for (let strip = 0; strip < 3; strip++) {
    const stripDepth = DEPTH / 3
    pieces.push(piece("box", cx, -.08, frontZ - stripDepth * (strip + .5), width + .5, .12, stripDepth - .025,
      ["#8a5d42", "#815740", "#8d6044"][strip]))
  }
  // Threshold: a raised sill along the front edge of the deck.
  pieces.push(piece("box", cx, .015, frontZ - .09, width + .55, .09, .16, "#e0aa62"))

  // Back wall with a dark doorway behind every bay.
  const backZ = frontZ - DEPTH + .05
  pieces.push(piece("box", cx, .75, backZ, width + .3, 1.5, .1, "#6a4836"))
  for (let bay = 0; bay < bays; bay++) {
    pieces.push(piece("box", xMin + (bay + .5) * pitch, .5, backZ + .06, pitch * .6, .95, .03, "#2d2320"))
  }

  // Posts, a lintel, and a roof that slopes up away from the camera so its top face shows.
  const postZ = frontZ - .24
  for (let index = 0; index <= bays; index++) {
    const x = xMin + index * pitch
    pieces.push(piece("post", x, POST_HEIGHT / 2, postZ, .09, POST_HEIGHT, .09, "#73553c"))
    if (index % 2 === 0) {
      // Amber lamps hang in front of every second post, in the same shape as the dock lanterns.
      pieces.push(piece("lamp", x, POST_HEIGHT - .24, postZ + .16, .22, .22, .22, "#ffd58b", { ry: Math.PI / 4 }))
    }
  }
  pieces.push(piece("box", cx, POST_HEIGHT + .06, postZ, width + .3, .16, .2, "#8a5f3f"))
  const eave = { z: frontZ - .06, y: POST_HEIGHT + .14 }
  const ridge = { z: frontZ - DEPTH + .08, y: POST_HEIGHT + .5 }
  const run = eave.z - ridge.z
  const rise = ridge.y - eave.y
  const slope = Math.atan2(rise, run)
  const roofMidY = (eave.y + ridge.y) / 2
  const roofMidZ = (eave.z + ridge.z) / 2
  pieces.push(piece("box", cx, roofMidY, roofMidZ, width + .6, .1, Math.hypot(run, rise) + .16, "#8a5244", { rx: slope }))
  // Lighter ribs on the roof, one over each post, so the slope reads as tiles or boards.
  const ribNormal = .07
  for (let index = 0; index <= bays; index++) {
    pieces.push(piece("box", xMin + index * pitch, roofMidY + Math.cos(slope) * ribNormal, roofMidZ + Math.sin(slope) * ribNormal,
      .07, .05, Math.hypot(run, rise) + .1, "#b0735b", { rx: slope }))
  }
  pieces.push(piece("box", cx, POST_HEIGHT + .03, frontZ - .1, width + .65, .2, .06, "#5d3b33"))

  // Decorative stock: one pattern per bay, kept in muted cloth and slate tones.
  const stockZ = frontZ - .68
  const record = (x: number, z: number, hx: number, hz: number) => stock.push({ x, z, hx, hz })
  for (let bay = 0; bay < bays; bay++) {
    const x = xMin + (bay + .5) * pitch
    const pattern = bay % 4
    if (pattern === 0) {
      // Sacks: rounded, soft and a little different in size.
      for (const [dx, dz, lift, tone] of [[-.3, .06, 0, "#a89b7a"], [.12, -.03, 0, "#9a8b6a"], [-.1, -.02, .3, "#b0a384"]] as const) {
        pieces.push(piece("sack", x + dx, .19 + lift, stockZ + dz, .27, .2, .23, tone))
        record(x + dx, stockZ + dz, .27, .23)
      }
    } else if (pattern === 1) {
      // Bales: long strapped blocks in a grey-green tone, one stacked.
      pieces.push(piece("box", x, .17, stockZ, .72, .34, .46, "#7e8f86"))
      pieces.push(piece("box", x - .2, .17, stockZ, .045, .36, .48, "#4c3a30"))
      pieces.push(piece("box", x + .2, .17, stockZ, .045, .36, .48, "#4c3a30"))
      pieces.push(piece("box", x, .49, stockZ, .58, .3, .4, "#8a9a90"))
      record(x, stockZ, .36, .24)
    } else if (pattern === 2) {
      // Muted slatted boxes, wider than an active crate, with no seal and no arrow.
      pieces.push(piece("box", x - .22, .25, stockZ, .66, .5, .56, "#6f7b7d"))
      pieces.push(piece("box", x - .22, .25, stockZ + .005, .68, .07, .58, "#8f9c9a"))
      pieces.push(piece("box", x - .22, .74, stockZ, .56, .46, .5, "#657174"))
      pieces.push(piece("box", x + .36, .19, stockZ + .04, .4, .38, .4, "#7b8683"))
      record(x - .22, stockZ, .33, .28)
      record(x + .36, stockZ + .04, .2, .2)
    }
    // Pattern 3 is left open, so the doorway shows.
  }
  return { frontZ, xMin, xMax, pieces, stock }
}

const geometries: Record<Kind, () => BoxGeometry | CylinderGeometry | SphereGeometry> = {
  box: () => new BoxGeometry(1, 1, 1),
  lamp: () => new BoxGeometry(1, 1, 1),
  post: () => new CylinderGeometry(1, 1, 1, 8),
  sack: () => new SphereGeometry(1, 10, 6),
}

/** Builds the storehouse as four instanced meshes (boxes, posts, sacks, lamps). Dispose follows the scene's traverse. */
export function buildWarehouse(layout: MarketLayout) {
  const plan = planWarehouse(layout)
  const group = new Group()
  group.name = "scenery-warehouse"
  const matrix = new Matrix4()
  const quaternion = new Quaternion()
  const position = new Vector3()
  const scale = new Vector3()
  for (const kind of ["box", "post", "sack", "lamp"] as const) {
    const pieces = plan.pieces.filter((entry) => entry.kind === kind)
    if (!pieces.length) continue
    const material = kind === "lamp" ? new MeshBasicMaterial({ color: "#fff" }) : new MeshLambertMaterial({ color: "#fff" })
    const mesh = new InstancedMesh(geometries[kind](), material, pieces.length)
    pieces.forEach((entry, index) => {
      quaternion.setFromEuler(new Euler(entry.rx ?? 0, entry.ry ?? 0, 0))
      matrix.compose(position.set(entry.x, entry.y, entry.z), quaternion, scale.set(entry.w, entry.h, entry.d))
      mesh.setMatrixAt(index, matrix)
      mesh.setColorAt(index, new Color(entry.color))
    })
    mesh.frustumCulled = false
    group.add(mesh)
  }
  return group
}
