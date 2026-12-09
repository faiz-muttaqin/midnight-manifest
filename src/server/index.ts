import { existsSync } from "node:fs"
import { monitorEventLoopDelay } from "node:perf_hooks"
import { fileURLToPath } from "node:url"
import express from "express"
import { Server } from "@colyseus/core"
import { WebSocketTransport } from "@colyseus/ws-transport"
import { ROOM_TYPE } from "../shared/protocol"
import { BUILD_ID, MarketRoom, activeRoomCount, currentTelemetry, roomLimit } from "./market-room"

const dist = fileURLToPath(new URL("../../dist/", import.meta.url))
const port = Number(process.env.PORT ?? 2567)
const host = process.env.HOST ?? "127.0.0.1"
const SHUTDOWN_TIMEOUT_MS = 10_000
// Opt-in for load tests (METRICS=1). Off by default, so the process records nothing extra.
// 1 ms resolution: an idle loop reads about 1 ms, so the figures show lag rather than the sampling interval.
const metricsLoop = process.env.METRICS === "1" ? monitorEventLoopDelay({ resolution: 1 }) : null
metricsLoop?.enable()
const NANOSECONDS_PER_MS = 1e6
const BYTES_PER_MB = 1024 * 1024

const server = new Server({
  greet: false,
  // Signals are handled below so telemetry is flushed before exit. Colyseus's own handlers would exit first.
  gracefullyShutdown: false,
  transport: new WebSocketTransport({ maxPayload: 4_096, perMessageDeflate: false }),
  express: (app) => {
    app.disable("x-powered-by")
    // Registered before Colyseus binds its matchmaking routes, so every HTTP response carries these headers.
    app.use((_request, response, next) => {
      response.setHeader("X-Content-Type-Options", "nosniff")
      response.setHeader("Referrer-Policy", "strict-origin-when-cross-origin")
      response.setHeader("X-Frame-Options", "DENY")
      next()
    })
    app.get("/health", (_request, response) => {
      response.setHeader("Cache-Control", "no-store")
      response.json({
        status: "ok",
        build: BUILD_ID,
        uptimeS: Math.round(process.uptime()),
        rooms: activeRoomCount(),
        maxRooms: roomLimit,
      })
    })
    if (metricsLoop) {
      app.get("/metrics", (request, response) => {
        // Loopback only, and only without proxy headers, so a reverse proxy in front cannot expose it.
        const remote = request.socket.remoteAddress ?? ""
        const local = remote === "127.0.0.1" || remote === "::1" || remote === "::ffff:127.0.0.1"
        const proxied = ["forwarded", "x-forwarded-for", "x-real-ip"].some((name) => request.headers[name] !== undefined)
        if (!local || proxied) {
          response.status(404).end()
          return
        }
        const memory = process.memoryUsage()
        const ms = (value: number) => Math.round((value / NANOSECONDS_PER_MS) * 1000) / 1000
        response.setHeader("Cache-Control", "no-store")
        response.json({
          uptimeS: Math.round(process.uptime()),
          rooms: activeRoomCount(),
          eventLoopDelayMs: {
            p50: ms(metricsLoop.percentile(50)),
            p95: ms(metricsLoop.percentile(95)),
            p99: ms(metricsLoop.percentile(99)),
            max: ms(metricsLoop.max),
            mean: ms(metricsLoop.mean),
            samples: metricsLoop.count,
          },
          memoryMb: {
            heapUsed: Math.round((memory.heapUsed / BYTES_PER_MB) * 10) / 10,
            heapTotal: Math.round((memory.heapTotal / BYTES_PER_MB) * 10) / 10,
            rss: Math.round((memory.rss / BYTES_PER_MB) * 10) / 10,
          },
        })
        // The harness reads with ?reset=1 at the start of each measured window.
        if (request.query.reset === "1") metricsLoop.reset()
      })
    }
    if (existsSync(dist)) {
      app.use("/assets", express.static(dist + "assets", { immutable: true, maxAge: "1y" }))
      app.use(express.static(dist, { maxAge: 0 }))
    }
  },
})

let stopping = false

// Colyseus locks rooms, disconnects clients and closes the transport, so no new sessions start.
// Telemetry is flushed afterwards to keep the events written during those disconnects.
async function stop(exitCode: number, reason: string) {
  if (stopping) return
  stopping = true
  console.log("Stopping Midnight Manifest (" + reason + ").")
  const forced = setTimeout(() => {
    console.error("Forced exit: shutdown did not finish within " + SHUTDOWN_TIMEOUT_MS + " ms.")
    process.exit(1)
  }, SHUTDOWN_TIMEOUT_MS)
  await server.gracefullyShutdown(false)
  await currentTelemetry().close()
  clearTimeout(forced)
  process.exit(exitCode)
}

// The signal set matches the one Colyseus handled by default, so behaviour is unchanged apart from the flush.
process.once("SIGINT", () => void stop(0, "SIGINT"))
process.once("SIGTERM", () => void stop(0, "SIGTERM"))
process.once("SIGUSR2", () => void stop(0, "SIGUSR2"))
process.on("uncaughtException", (error) => {
  console.error(error)
  void stop(1, "uncaught exception")
})

server.define(ROOM_TYPE, MarketRoom)
await server.listen(port, host)
const telemetryState = currentTelemetry().enabled ? "enabled" : "disabled"
console.log(
  "Midnight Manifest listening on http://" + host + ":" + port +
  " (build " + BUILD_ID + ", telemetry " + telemetryState + ")",
)
