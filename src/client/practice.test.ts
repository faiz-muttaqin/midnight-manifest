import assert from "node:assert/strict"
import test from "node:test"
import { FULL_CHECK_MS, SLOW_LOAD_MS, getLayout } from "../shared/world"
import { FISH_WAIT_MS, UNLOAD_MS } from "../shared/harbor-work"
import { Practice } from "./practice"

for (const pier of ["east", "west"] as const) {
  test("Practice runs a complete " + pier + " dispatch, retries and unattended catch", () => {
    const run = new Practice()
    const arrive = () => { run.position = run.station!.point; run.act(pier) }
    run.act()
    assert.equal(run.lesson, "collect", "no remote pickup")
    arrive()
    assert.equal(run.crate().destination, pier)
    assert.equal(run.crate().carrier, 0)
    arrive()
    run.tick(0, FULL_CHECK_MS - 1)
    run.act()
    assert.equal(run.workMs, 1, "repeated input does not restart a check")
    run.position = getLayout("compact").warehouse
    run.tick(0, 10)
    assert.equal(run.workMs, 0)
    assert.equal(run.crate().check, "none", "walk away cancels the check")
    arrive()
    run.tick(0, FULL_CHECK_MS)
    assert.equal(run.crate().check, "full")
    const other = pier === "west" ? "east" : "west"
    run.position = getLayout("compact").piers[other]
    run.act()
    assert.equal(run.workMs, 0)
    arrive()
    run.tick(0, SLOW_LOAD_MS)
    assert.equal(run.crate().loaded, true)
    arrive()
    assert.equal(run.biteMs, FISH_WAIT_MS)
    arrive()
    run.sort(other)
    assert.ok(run.sorting && run.feedback)
    run.tick(0, 1000)
    assert.equal(run.biteMs, FISH_WAIT_MS - 1000)
    run.sort(pier)
    assert.equal(run.lesson, "unload")
    arrive()
    run.tick(0, UNLOAD_MS)
    arrive()
    assert.equal(run.lesson, "reel", "cannot reel before a bite")
    run.tick(0, FISH_WAIT_MS)
    run.act()
    assert.equal(run.lesson, "done")
    assert.equal(run.station, null)
  })
}
