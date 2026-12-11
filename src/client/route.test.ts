import assert from "node:assert/strict"
import test from "node:test"
import { MARKET_LAYOUTS, walkable, within } from "../shared/world"
import { dockWorkPoints } from "../shared/harbor-work"
import { routeTo } from "./route"

for (const layout of MARKET_LAYOUTS) {
  test(layout.id + " paths avoid stalls and water for every spawn and station pair", () => {
    const stations = [layout.warehouse, layout.weighhouse, ...Object.values(layout.piers),
      ...Object.values(layout.stamps), ...Object.values(dockWorkPoints(layout)), ...layout.cargoSlots]
    for (const from of [...stations, ...layout.spawns]) for (const to of stations) {
      const route = routeTo(from, to, layout)
      if (within(from, to)) {
        assert.deepEqual(route, [])
        continue
      }
      assert.deepEqual(route.at(-1), to)
      let a = from
      for (const b of route) {
        for (let n = 0; n <= 100; n++) {
          assert.ok(walkable(a.x + (b.x - a.x) * n / 100, a.z + (b.z - a.z) * n / 100, layout),
            JSON.stringify({ a, b, n }))
        }
        a = b
      }
    }
  })
}
