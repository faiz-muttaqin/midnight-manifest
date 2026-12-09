import assert from "node:assert/strict"
import { createServer } from "node:http"
import { Server, matchMaker } from "@colyseus/core"
import { Client } from "@colyseus/sdk"
import { WebSocketTransport } from "@colyseus/ws-transport"
import { MarketRoom } from "../src/server/market-room"
import { BotController, type DeliberationSample } from "../src/server/bot-controller"
import { INTRO_MS, TICK_MS } from "../src/shared/world"
import { VERSION } from "../src/shared/protocol"

// Research harness: exercises the live room rules with a simulated clock.
// The human seat stays idle. Internal room access is intentional and must be
// rechecked if MarketRoom changes. Never connect this harness to production.
class SimRoom extends MarketRoom {
  time = 10000
  selected = 0
  protected now() { return this.time }
  protected chooseSmuggler() { return this.selected }
}

const http = createServer()
const server = new Server({ greet: false, gracefullyShutdown: false, transport: new WebSocketTransport({ server: http }) })
server.define("simulation", SimRoom)
await server.listen(0, "127.0.0.1")
const address = http.address()
assert(address && typeof address !== "string")
const client = new Client("http://127.0.0.1:" + address.port)
const sdk = await client.create("simulation", { name: "Sim Player", version: VERSION })
sdk.onMessage("view", () => {})
const room = matchMaker.getLocalRoomById(sdk.roomId) as SimRoom & Record<string, any>
const host = room.clients[0] as any
assert(host)
const originalSend = host.send.bind(host)
const originalSendBytes = host.sendBytes.bind(host)
host.send = () => {}
host.sendBytes = () => {}

// D1 parity: FNV-1a digest of every bot intent with its timestamp, in order, per round.
function fold(state: number, text: string) {
  for (let index = 0; index < text.length; index++) state = Math.imul(state ^ text.charCodeAt(index), 16777619) >>> 0
  return state
}
let trace = 2166136261

// Count refused actions (bots get the same validation as humans).
let rejected = 0
const refuse = room.refuse.bind(room)
room.refuse = (...args: any[]) => { rejected++; return refuse(...args) }

try {
  const results: any[] = []
  const deliberation: (DeliberationSample & { layout: string; seed: number })[] = []
  for (const layout of ["compact", "canals"]) {
    for (const difficulty of ["easy", "normal", "hard"]) {
      for (const role of ["human-smuggler", "bot-smuggler"]) {
        for (let seed = 1; seed <= 5; seed++) {
          room.configureFlow(host, "classic") // a new room is a Port shift; this evaluation measures the Standard baseline
          room.configureLayout(host, layout)
          room.configureBotDifficulty(host, difficulty)
          room.selected = role === "human-smuggler" ? 0 : 1
          for (const player of room.players.values()) {
            if (player.bot) {
              player.bot = new BotController(seed * 1000 + player.slot)
              const bot = player.bot
              const decide = bot.decide.bind(bot)
              bot.decide = (observation: Parameters<typeof decide>[0]) => {
                const intent = decide(observation)
                trace = fold(trace, player.slot + "|" + observation.now + "|" + intent.mask + "|" + JSON.stringify(intent.action ?? null))
                return intent
              }
              player.bot.onDeliberation = (sample: DeliberationSample) => deliberation.push({ ...sample, layout, seed })
            }
          }
          room.toggleReady(host)
          room.startRound(host)
          assert.equal(room.phase, "intro")
          room.setSimulationInterval()
          room.time += INTRO_MS
          room.tick()
          assert.equal(room.phase, "shift")
          const start = room.time
          rejected = 0
          trace = 2166136261
          let firstDelivery: number | null = null
          let firstEvidence: number | null = null
          for (let index = 0; index < 7201 && room.phase !== "results"; index++) {
            room.time += TICK_MS
            room.tick()
            if (firstDelivery === null && room.cargo.some((crate: any) => crate.loaded)) {
              firstDelivery = (room.time - start) / 1000
            }
            if (firstEvidence === null && room.evidence.length) firstEvidence = (room.time - start) / 1000
          }
          assert.equal(room.phase, "results")
          results.push({
            layout, difficulty, role, seed, winner: room.result.winner,
            seconds: (room.time - start) / 1000, firstDelivery, firstEvidence,
            delivered: room.cargo.filter((crate: any) => crate.loaded).length,
            sabotage: 2 - [...room.players.values()].find((player: any) => player.role === "smuggler").charges,
            rejected, trace: trace.toString(16),
          })
          room.rematch(host)
          assert.equal(room.phase, "lobby")
        }
      }
    }
  }
  console.log(JSON.stringify({ results, deliberation }, null, 2))
} finally {
  host.send = originalSend
  host.sendBytes = originalSendBytes
  await sdk.leave()
  await server.gracefullyShutdown(false)
}
