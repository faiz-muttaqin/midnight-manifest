import { BoxGeometry, Color, CylinderGeometry, Group, InstancedMesh, Matrix4, MeshLambertMaterial } from "three"
import type { Point } from "../../shared/world"

type Piece = { x: number; y: number; z: number; w: number; h: number; d: number; color: string }

/** A fictional timber balance. Its footprint fits inside the existing station mat. */
export function planWeighhouse(): { timber: Piece[]; metal: Piece[] } {
  return {
    timber: [
      { x: 0, y: .06, z: 0, w: 2.04, h: .12, d: 1.3, color: "#285b59" },
      { x: 0, y: .22, z: -.37, w: 1.35, h: .3, d: .52, color: "#785039" },
      { x: 0, y: .39, z: -.37, w: 1.4, h: .08, d: .56, color: "#b5804f" },
      { x: 0, y: .82, z: -.43, w: .16, h: .82, d: .16, color: "#9c693f" },
      { x: 0, y: 1.22, z: -.43, w: 1.25, h: .12, d: .14, color: "#bd8a51" },
      { x: -.52, y: .87, z: -.43, w: .035, h: .62, d: .035, color: "#e4b86e" },
      { x: .52, y: .87, z: -.43, w: .035, h: .62, d: .035, color: "#e4b86e" },
      { x: -.52, y: .54, z: -.43, w: .56, h: .06, d: .44, color: "#d6aa66" },
      { x: .52, y: .54, z: -.43, w: .56, h: .06, d: .44, color: "#d6aa66" },
      { x: 0, y: .23, z: -.08, w: 1.16, h: .07, d: .06, color: "#c2945f" },
    ],
    metal: [
      { x: 0, y: 1.22, z: -.335, w: .12, h: .06, d: .12, color: "#f2ce87" },
      { x: -.52, y: .58, z: -.43, w: .21, h: .04, d: .17, color: "#f2ce87" },
      { x: .52, y: .58, z: -.43, w: .21, h: .04, d: .17, color: "#f2ce87" },
    ],
  }
}

/** Two instanced meshes share the existing scene lighting and have no per-frame work. */
export function buildWeighhouse(position: Point) {
  const group = new Group()
  group.name = "scenery-weighhouse"
  group.position.set(position.x, 0, position.z)
  const plan = planWeighhouse()
  for (const [pieces, geometry] of [
    [plan.timber, new BoxGeometry(1, 1, 1)],
    [plan.metal, new CylinderGeometry(1, 1, 1, 12)],
  ] as const) {
    const mesh = new InstancedMesh(geometry, new MeshLambertMaterial({ color: "#ffffff" }), pieces.length)
    const matrix = new Matrix4()
    pieces.forEach((piece, index) => {
      matrix.makeScale(piece.w, piece.h, piece.d)
      matrix.setPosition(piece.x, piece.y, piece.z)
      mesh.setMatrixAt(index, matrix)
      mesh.setColorAt(index, new Color(piece.color))
    })
    group.add(mesh)
  }
  return group
}
