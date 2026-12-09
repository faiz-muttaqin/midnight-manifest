import assert from "node:assert/strict"
import test from "node:test"
import { planWeighhouse } from "./weighhouse"

test("balance pieces stay inside the existing station footprint", () => {
  const plan = planWeighhouse()
  for (const piece of plan.timber) {
    assert.ok(Math.abs(piece.x) + piece.w / 2 <= 1.02 + 1e-9)
    assert.ok(Math.abs(piece.z) + piece.d / 2 <= .65 + 1e-9)
  }
  for (const piece of plan.metal) {
    assert.ok(Math.abs(piece.x) + piece.w <= 1.02)
    assert.ok(Math.abs(piece.z) + piece.d <= .65)
  }
  assert.deepEqual(planWeighhouse(), plan)
})
