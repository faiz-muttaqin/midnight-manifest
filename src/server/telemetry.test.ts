import assert from "node:assert/strict"
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { test } from "node:test"
import { TELEMETRY_BUFFER_LIMIT, createTelemetry, type EventScope } from "./telemetry"

const room = "0123456789ab"
const round = "2f1c3f7e-6a2b-4c8d-9e0f-1a2b3c4d5e6f"
const scope: EventScope = { room, round, t: 1500 }

// The runtime guard is what these tests exercise, so invalid input is passed through on purpose.
const invalid = (value: unknown) => value as never

async function withDirectory(run: (dir: string) => Promise<void>) {
  const dir = await mkdtemp(join(tmpdir(), "midnight-telemetry-"))
  try {
    await run(dir)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

async function readLines(dir: string) {
  const [file, ...rest] = await readdir(dir)
  assert.equal(rest.length, 0)
  assert.match(file, /^events-\d{4}-\d{2}-\d{2}\.jsonl$/)
  const text = await readFile(join(dir, file), "utf8")
  return text.trimEnd().split("\n").map((line) => JSON.parse(line) as Record<string, unknown>)
}

test("telemetry is a no-op when no directory is configured", async () => {
  for (const dir of [undefined, "", "   "]) {
    const sink = createTelemetry({ dir, build: "test" })
    assert.equal(sink.enabled, false)
    sink.event("room_create")
    sink.event("round_start", { players: 4, minimumPlayers: 4, at: "2026-12-09T08:00:00.000Z", introMs: 3000 }, scope)
    await sink.flush()
    await sink.close()
    assert.deepEqual(sink.stats(), { enabled: false, buffered: 0, written: 0, dropped: 0, failed: 0 })
  }
})

test("writes one JSON line per event with the documented envelope", () => withDirectory(async (dir) => {
  const sink = createTelemetry({ dir, build: "build-7" })
  assert.equal(sink.enabled, true)
  sink.event("room_create")
  sink.event("round_start", { players: 4, minimumPlayers: 4, at: "2026-12-09T08:00:00.000Z", introMs: 3000 }, { room, round, t: 0 })
  sink.event("crate_inspect", { crate: 1, outcome: "mismatch" }, scope)
  await sink.close()

  assert.deepEqual(await readLines(dir), [
    { e: "room_create", build: "build-7", room: null, round: null, t: null },
    {
      e: "round_start", build: "build-7", room, round, t: 0,
      players: 4, minimumPlayers: 4, at: "2026-12-09T08:00:00.000Z", introMs: 3000,
    },
    { e: "crate_inspect", build: "build-7", room, round, t: 1500, crate: 1, outcome: "mismatch" },
  ])
  assert.deepEqual(sink.stats(), { enabled: true, buffered: 0, written: 3, dropped: 0, failed: 0 })
}))

test("drops fields with the wrong type, out-of-range values or free text", () => withDirectory(async (dir) => {
  const sink = createTelemetry({ dir, build: "build-7" })
  sink.event("crate_inspect", { crate: "1", outcome: "Sam was here" } as never, scope)
  sink.event("crate_pickup", { crate: 1.5 }, scope)
  sink.event("crate_pickup", { crate: 9 }, scope)
  sink.event("round_end", { winner: "crew", delivered: Number.NaN, durationMs: 10 }, scope)
  sink.event("audit_resolved", { outcome: "closed", logHit: invalid("yes"), variant: invalid("M9") }, scope)
  sink.event("interaction_rejected", invalid({ action: "take", reason: "Move closer to an available crate." }), scope)
  sink.event("sabotage", invalid({ pier: "north" }), scope)
  sink.event("room_join", { players: 1 }, invalid({ room: "Sam Smith", round: "not-a-uuid", t: -5 }))
  await sink.close()

  const base = { build: "build-7", room, round, t: 1500 }
  const lines = await readLines(dir)
  assert.deepEqual(lines, [
    { e: "crate_inspect", ...base },
    { e: "crate_pickup", ...base },
    { e: "crate_pickup", ...base },
    { e: "round_end", ...base, winner: "crew", durationMs: 10 },
    { e: "audit_resolved", ...base, outcome: "closed" },
    { e: "interaction_rejected", ...base, action: "take" },
    { e: "sabotage", ...base },
    { e: "room_join", build: "build-7", room: null, round: null, t: null, players: 1 },
  ])
}))

test("never writes names, session IDs, addresses or unlisted keys", () => withDirectory(async (dir) => {
  const sink = createTelemetry({ dir, build: "build-7" })
  sink.event("room_join", invalid({
    players: 2, name: "Sam", sessionId: "s-8f2c", ip: "203.0.113.9", position: { x: 1, z: 2 },
  }), scope)
  await sink.close()

  const [line] = await readLines(dir)
  assert.deepEqual(Object.keys(line).sort(), ["build", "e", "players", "room", "round", "t"])
  const raw = JSON.stringify(line)
  for (const secret of ["Sam", "s-8f2c", "203.0.113.9"]) assert.equal(raw.includes(secret), false)
}))

test("caps the in-memory buffer and drops the oldest events first", () => withDirectory(async (dir) => {
  const sink = createTelemetry({ dir, build: "build-7" })
  const total = TELEMETRY_BUFFER_LIMIT + 5
  for (let index = 0; index < total; index++) sink.event("audit_called", undefined, { room, round, t: index })
  assert.deepEqual(
    { buffered: sink.stats().buffered, dropped: sink.stats().dropped },
    { buffered: TELEMETRY_BUFFER_LIMIT, dropped: 5 },
  )

  await sink.close()
  const lines = await readLines(dir)
  assert.equal(lines.length, TELEMETRY_BUFFER_LIMIT)
  assert.equal(lines[0].t, 5)
  assert.equal(lines.at(-1)?.t, total - 1)
  assert.equal(sink.stats().written, TELEMETRY_BUFFER_LIMIT)
}))

test("counts write failures without throwing", () => withDirectory(async (dir) => {
  const blocker = join(dir, "not-a-directory")
  await writeFile(blocker, "")
  const sink = createTelemetry({ dir: join(blocker, "events"), build: "build-7" })
  sink.event("rematch", undefined, scope)
  await assert.doesNotReject(sink.close())
  assert.deepEqual(sink.stats(), { enabled: true, buffered: 0, written: 0, dropped: 0, failed: 1 })
}))
