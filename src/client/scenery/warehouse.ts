/**
 * Warehouse storehouse (ART-A01, preview). A fictional open-front godown drawn behind the cargo slots.
 *
 * Art only. Everything here is procedural geometry with flat colours, so there is no asset to clear and
 * no historical claim. Layered shapes and the market’s timber, jade and amber palette carry the silhouette.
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
  /** Roof pitch, lamp yaw or brace tilt, in radians. */
  rx?: number
  ry?: number
  rz?: number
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
               extra: Pick<Piece, "rx" | "ry" | "rz"> = {}): Piece => ({ kind, x, y, z, w, h, d, color, ...extra })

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

  // A dark plinth and the narrow sill frame the playable planks in front of the warehouse.
  pieces.push(piece("box", cx, -.29, midZ, width + .6, .5, DEPTH, "#46372f"))
  for (const [index, tone] of ["#805844", "#77523f", "#6e4e3d"].entries()) {
    const stripDepth = DEPTH / 3
    pieces.push(piece("box", cx, -.08, frontZ - stripDepth * (index + .5), width + .5, .12, stripDepth - .025, tone))
  }
  pieces.push(piece("box", cx, .015, frontZ - .09, width + .55, .09, .16, "#bf9060"))

  const backZ = frontZ - DEPTH + .05
  pieces.push(piece("box", cx, .75, backZ, width + .3, 1.5, .1, "#5b4034"))
  const postZ = frontZ - .26
  for (let bay = 0; bay < bays; bay++) {
    const left = xMin + bay * pitch
    const x = left + .5 * pitch
    // Recessed bays, with a short timber transom and angled brackets under the front beam.
    pieces.push(piece("box", x, .53, backZ + .06, pitch * .67, 1.03, .03, "#302b27"))
    pieces.push(piece("box", x, 1.04, backZ + .084, pitch * .69, .095, .049, "#7b5741"))
    for (const side of [-1, 1]) {
      pieces.push(piece("box", x + side * (pitch / 2 - .16), 1.29, postZ, .09, .41, .13, "#996a49",
        { rz: side * .74 }))
    }
  }
  for (let index = 0; index <= bays; index++) {
    const x = xMin + index * pitch
    pieces.push(piece("post", x, POST_HEIGHT / 2, postZ, .105, POST_HEIGHT, .105, "#876047"))
    pieces.push(piece("box", x, .1, postZ, .28, .24, .26, "#62574b"))
    if (index % 2 === 0) {
      // Dark caps give the amber glass an outline without a light or bloom pass.
      const lampZ = postZ + .15
      pieces.push(piece("lamp", x, 1.18, lampZ, .16, .21, .16, "#ffd58b", { ry: Math.PI / 4 }))
      for (const y of [1.045, 1.315]) {
        pieces.push(piece("box", x, y, lampZ, .2, .06, .2, "#654836", { ry: Math.PI / 4 }))
      }
    }
  }
  pieces.push(piece("box", cx, POST_HEIGHT + .04, postZ, width + .3, .2, .22, "#946548"))

  // Three overlapping slate bands. The thin front edge and wider seams survive the follow camera crop.
  const eave = { z: frontZ - .09, y: POST_HEIGHT + .14 }
  const ridge = { z: frontZ - DEPTH + .12, y: POST_HEIGHT + .5 }
  const run = eave.z - ridge.z
  const rise = ridge.y - eave.y
  const slope = Math.atan2(rise, run)
  const roofLength = Math.hypot(run, rise)
  const roofMidY = (eave.y + ridge.y) / 2
  const roofMidZ = (eave.z + ridge.z) / 2
  const acrossRoof = (x: number, along: number, lift: number, w: number, h: number, d: number, color: string) =>
    piece("box", x, roofMidY - Math.sin(slope) * along + Math.cos(slope) * lift,
      roofMidZ + Math.cos(slope) * along + Math.sin(slope) * lift, w, h, d, color, { rx: slope })
  pieces.push(acrossRoof(cx, 0, 0, width + .58, .085, roofLength + .14, "#253f3d"))
  for (const [index, tone] of ["#40645b", "#3b5c53", "#35554f"].entries()) {
    pieces.push(acrossRoof(cx, roofLength * (index - 1) / 3, .06, width + .54, .07,
      roofLength / 3 + .075, tone))
  }
  for (let index = 0; index <= bays; index++) {
    pieces.push(acrossRoof(xMin + index * pitch, 0, .101, .065, .033, roofLength + .02, "#59756b"))
  }
  pieces.push(piece("box", cx, POST_HEIGHT + .045, frontZ - .085, width + .64, .15, .081, "#553e32"))
  pieces.push(piece("box", cx, POST_HEIGHT + .105, frontZ - .039, width + .64, .039, .03, "#b48459"))

  // Record the footprint of every decorative stock component, including straps and ties.
  const stockZ = frontZ - .71
  function addStock(kind: "box" | "sack", x: number, y: number, z: number, w: number, h: number, d: number, color: string) {
    pieces.push(piece(kind, x, y, z, w, h, d, color))
    const half = kind === "sack" ? 1 : .5
    stock.push({ x, z, hx: w * half, hz: d * half })
  }
  for (let bay = 0; bay < bays; bay++) {
    const x = xMin + (bay + .5) * pitch
    const pattern = bay % 4
    if (pattern === 0) {
      // The asymmetric stack has a small cloth tie on top of each soft shoulder.
      for (const [dx, dz, y, w, h, tone] of [
        [-.29, .045, .19, .27, .2, "#9b8b6b"],
        [.14, -.03, .16, .28, .17, "#8d8167"],
        [-.13, -.025, .43, .24, .17, "#afa181"],
      ] as const) {
        addStock("sack", x + dx, y, stockZ + dz, w, h, .23, tone)
        addStock("box", x + dx + .035, y + h * .93, stockZ + dz, .085, .065, .089, "#76684f")
      }
    } else if (pattern === 1) {
      // Wide, compressed cloth bales and contrasting straps read as bundles.
      for (const [dx, y, w, h, d, tone] of [
        [0, .15, .76, .31, .47, "#748879"],
        [.067, .43, .61, .25, .39, "#899785"],
      ] as const) {
        addStock("box", x + dx, y, stockZ, w, h, d, tone)
        addStock("box", x + dx, y + h * .42, stockZ, w - .06, .11, d - .06, tone)
        for (const side of [-1, 1]) {
          addStock("box", x + dx + side * w * .29, y + .016, stockZ, .06, h + .085, d + .025, "#50493c")
        }
      }
    } else if (pattern === 2) {
      // A low stack of unmarked slatted bins with a quieter silhouette than the active cargo.
      for (const [dx, y, dz, w, h, d, tone] of [
        [-.23, .21, 0, .7, .43, .53, "#667777"],
        [-.2, .56, -.03, .56, .3, .44, "#5f6f70"],
        [.41, .15, .035, .44, .32, .4, "#778480"],
      ] as const) {
        addStock("box", x + dx, y, stockZ + dz, w, h, d, tone)
        addStock("box", x + dx, y + h * .24, stockZ + dz, w + .025, .064, d + .023, "#89958c")
      }
    }
    // Leave every fourth bay empty to separate the clusters.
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
      quaternion.setFromEuler(new Euler(entry.rx ?? 0, entry.ry ?? 0, entry.rz ?? 0))
      matrix.compose(position.set(entry.x, entry.y, entry.z), quaternion, scale.set(entry.w, entry.h, entry.d))
      mesh.setMatrixAt(index, matrix)
      mesh.setColorAt(index, new Color(entry.color))
    })
    mesh.frustumCulled = false
    group.add(mesh)
  }
  return group
}
