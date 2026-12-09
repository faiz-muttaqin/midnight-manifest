import { existsSync } from "node:fs"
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
