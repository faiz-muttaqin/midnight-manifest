import assert from "node:assert/strict"
import { test } from "node:test"
import { percentile, trianglesFor } from "./dev-stats"

test("triangles per draw call by primitive mode", () => {
  assert.equal(trianglesFor(0x0004, 36), 12) // TRIANGLES
  assert.equal(trianglesFor(0x0004, 36, 8), 96) // instanced
  assert.equal(trianglesFor(0x0005, 10), 8) // TRIANGLE_STRIP
  assert.equal(trianglesFor(0x0006, 2), 0) // TRIANGLE_FAN too short
  assert.equal(trianglesFor(0x0001, 100), 0) // LINES
  assert.equal(trianglesFor(0x0004, 36, 0), 12) // zero instances counts as one
})

test("nearest-rank percentiles", () => {
  const values = Array.from({ length: 100 }, (_, index) => index + 1)
  assert.equal(percentile(values, .5), 50)
  assert.equal(percentile(values, .95), 95)
  assert.equal(percentile(values, .99), 99)
  assert.equal(percentile([16.66, 16.71, 33.3], .5), 16.7)
  assert.equal(percentile([], .5), null)
})

test("importing in Node installs nothing", () => {
  assert.equal((globalThis as { __mmStats?: unknown }).__mmStats, undefined)
})
