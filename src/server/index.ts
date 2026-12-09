import { existsSync } from "node:fs"
import { fileURLToPath } from "node:url"
import express from "express"
import { Server } from "@colyseus/core"
import { WebSocketTransport } from "@colyseus/ws-transport"
import { ROOM_TYPE } from "../shared/protocol"
import { MarketRoom } from "./market-room"

const dist = fileURLToPath(new URL("../../dist/", import.meta.url))
const port = Number(process.env.PORT ?? 2567)
const host = process.env.HOST ?? "127.0.0.1"
const server = new Server({
  greet: false,
  transport: new WebSocketTransport({ maxPayload: 4_096, perMessageDeflate: false }),
  express: (app) => {
    app.disable("x-powered-by")
    app.get("/health", (_request, response) => response.json({ status: "ok" }))
    if (existsSync(dist)) {
      app.use("/assets", express.static(dist + "assets", { immutable: true, maxAge: "1y" }))
      app.use(express.static(dist, { maxAge: 0 }))
    }
  },
})
server.define(ROOM_TYPE, MarketRoom)
await server.listen(port, host)
console.log("Midnight Manifest listening on http://" + host + ":" + port)
