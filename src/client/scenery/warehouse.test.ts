// Run with: npx tsx --test src/client/scenery/warehouse.test.ts
// (npm test only globs src/server, so this file is not part of that run.)
import assert from "node:assert/strict"
import test from "node:test"
import { Box3, type InstancedMesh, Matrix4 } from "three"
import { MARKET_LAYOUTS } from "../../shared/world"
import { STOCK_CLEARANCE, buildWarehouse, planWarehouse } from "./warehouse"

for (const layout of MARKET_LAYOUTS) {
  test(layout.id + ": the storehouse stays behind the dock and outside the playable bounds", () => {
    const plan = planWarehouse(layout)
    // The dock's back edge is the bounds plus a .4 margin (buildDock in scene.ts).
    const dockEdge = (layout.bounds.maxZ - layout.bounds.minZ + .8) / 2
    assert.equal(plan.frontZ, -dockEdge)
    // Check the baked mesh transforms, including the angled braces and rotated lantern caps.
    const group = buildWarehouse(layout)
    const bounds = new Box3()
    const matrix = new Matrix4()
    assert.equal(group.children.length, 4)
    for (const mesh of group.children as InstancedMesh[]) {
      try {
        mesh.geometry.computeBoundingBox()
        for (let index = 0; index < mesh.count; index++) {
          mesh.getMatrixAt(index, matrix)
          bounds.copy(mesh.geometry.boundingBox!).applyMatrix4(matrix)
          assert.ok(bounds.max.z <= plan.frontZ + .08, "piece extends past the dock edge tolerance")
          assert.ok(bounds.max.z < layout.bounds.minZ - .3, "piece must stay clear of the player's body")
          assert.ok(bounds.max.y <= 2.12, "piece exceeds the existing roof height envelope")
          assert.ok(bounds.min.z >= plan.frontZ - 1.51, "piece exceeds the existing depth envelope")
        }
      } finally {
        mesh.geometry.dispose()
        if (!Array.isArray(mesh.material)) mesh.material.dispose()
        mesh.dispose()
      }
    }
  })

  test(layout.id + ": every legal cargo slot sits in front of a bay, and stock keeps clear of the slots", () => {
    const plan = planWarehouse(layout)
    for (const slot of layout.cargoSlots) {
      assert.ok(slot.x > plan.xMin && slot.x < plan.xMax, "slot at x " + slot.x + " has no bay")
      for (const item of plan.stock) {
        const dx = Math.max(0, Math.abs(slot.x - item.x) - item.hx)
        const dz = Math.max(0, Math.abs(slot.z - item.z) - item.hz)
        assert.ok(Math.hypot(dx, dz) >= STOCK_CLEARANCE, "stock at " + item.x + "," + item.z + " is too close to slot " + slot.x + "," + slot.z)
      }
    }
  })

  test(layout.id + ": decorative stock carries no seal or arrow shape and no active-crate tan", () => {
    const plan = planWarehouse(layout)
    // Active crates are tan (#c29163) boxes with a seal shape and arrows. The stock uses no cone, no ring and none of that tan.
    assert.ok(plan.pieces.every((entry) => ["box", "post", "sack", "lamp"].includes(entry.kind)))
    assert.ok(plan.pieces.every((entry) => entry.color.toLowerCase() !== "#c29163"))
  })

  test(layout.id + ": the plan is deterministic", () => {
    assert.deepEqual(planWarehouse(layout), planWarehouse(layout))
  })
}
