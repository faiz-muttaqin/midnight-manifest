import { randomBytes, randomInt, randomUUID } from "node:crypto"
import { Room, ServerError, type Client } from "@colyseus/core"
import {
  NAMES, VERSION, decodeInput, encodeSnapshot, newer,
  type Evidence, type Phase, type Role, type RoomView,
} from "../shared/protocol"
import {
  AUDIT_MS, CLOSURE_MS, CRATES, MAX_PLAYERS, PIERS, PIERS_LIST, ROUND_MS, SPAWNS, STAMPS,
  TICK_MS, WEIGHHOUSE, pierLabel, step, within, type Pier, type Point, type Seal,
} from "../shared/world"
import {
  BUILD_ID_PATTERN, actionLabel, createTelemetry, type ActionLabel, type RejectionReason,
  type Telemetry, type TelemetryEvent, type TelemetryFields,
} from "./telemetry"

type Player = {
  slot: number
  name: string
  online: boolean
  departed: boolean
  ready: boolean
  role: Role | null
  position: Point
  carry: number | null
  charges: number
  found: Evidence | null
  vote: Pier | null
  sequence: number
  seenInput: boolean
  mask: number
  movedAt: number
  actedAt: number
  carryUntil: number
  pickupHold: { crate: number; until: number } | null
  deliveries: number
  sharedFindings: number
}

type Reply = (text: string) => void

type Cargo = {
  id: number
  position: Point
  expectedSeal: Seal
  seal: Seal
  kg: number
  loaded: boolean
  carrier: number | null
  alteredAt: Pier | null
  checked: boolean
}

const codeCharacters = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"
const reservedCodes = new Set<string>()
const configuredMinimum = Number(process.env.MIN_PLAYERS ?? 4)
const minimumPlayers = Number.isInteger(configuredMinimum) &&
  configuredMinimum >= 2 && configuredMinimum <= MAX_PLAYERS ? configuredMinimum : 4
const configuredLimit = Number(process.env.MAX_ROOMS ?? 24)
export const roomLimit = Number.isInteger(configuredLimit) && configuredLimit > 0 ? configuredLimit : 24
const configuredBuild = (process.env.BUILD_ID ?? "").trim()
export const BUILD_ID = BUILD_ID_PATTERN.test(configuredBuild) ? configuredBuild : "dev"

// Process-wide sink. Disabled unless TELEMETRY_DIR is set. Tests replace it with setTelemetry().
let telemetry: Telemetry = createTelemetry({ dir: process.env.TELEMETRY_DIR, build: BUILD_ID })

export function setTelemetry(sink: Telemetry) {
  const previous = telemetry
  telemetry = sink
  return previous
}

export function currentTelemetry() {
  return telemetry
}

export function activeRoomCount() {
  return reservedCodes.size
}

function makeCode() {
  let code: string
  do {
    code = Array.from({ length: 6 }, () => codeCharacters[randomInt(codeCharacters.length)]).join("")
  } while (reservedCodes.has(code))
  reservedCodes.add(code)
  return code
}

function prepareCargo(): Cargo[] {
  return CRATES.map(({ position, seal, kg }, id) => ({
    id, position, expectedSeal: seal, seal, kg, loaded: false, carrier: null,
    alteredAt: null, checked: false,
  }))
}

export class MarketRoom extends Room {
  maxClients = MAX_PLAYERS
  maxMessagesPerSecond = 45
  patchRate = null

  private phase: Phase = "lobby"
  private players = new Map<string, Player>()
  private host: number | null = null
  private cargo = prepareCargo()
  private evidence: Evidence[] = []
  private roundEnd = 0
  private auditEnd = 0
  private auditBegan = 0
  private auditUsed = false
  private auditReport: string | null = null
  private closure: { pier: Pier; until: number } | null = null
  private result: RoomView["result"] = null
  private tickNumber = 0
  private sealLog: Record<Pier, Set<number>> = { west: new Set(), east: new Set() }
  private roomTag = randomBytes(6).toString("hex")
  private roundId: string | null = null
  private roundStartedAt = 0
  private shuttingDown = false

  protected now() {
    return performance.now()
  }

  protected chooseSmuggler(playerCount: number) {
    return randomInt(playerCount)
  }

  onCreate(options: { version?: number }) {
    if (options.version !== VERSION) throw new ServerError(4216, "Reload to get the current game version.")
    if (reservedCodes.size >= roomLimit) throw new ServerError(4216, "All rooms are occupied. Try again shortly.")
    this.roomId = makeCode()
    this.setPrivate()
    this.onMessage("sync", (client) => this.sendView(client))
    this.onMessage("ready", (client) => this.toggleReady(client))
    this.onMessage("start", (client) => this.startRound(client))
    this.onMessage("again", (client) => this.rematch(client))
    this.onMessage("interact", (client, action: unknown) => {
      const player = this.players.get(client.sessionId)
      if (player) this.interact(player, action, (text) => this.notice(client, text))
    })
    this.onMessage("share", (client) => {
      const player = this.players.get(client.sessionId)
      if (player) this.shareEvidence(player)
    })
    this.onMessage("audit", (client) => {
      const player = this.players.get(client.sessionId)
      if (player) this.startAudit((text) => this.notice(client, text))
    })
    this.onMessage("vote", (client, pier: unknown) => {
      const player = this.players.get(client.sessionId)
      if (player && this.vote(player, pier) && this.phase === "audit") this.sendView(client)
    })
    this.onMessageBytes("input", (client, bytes: Uint8Array) => this.input(client, bytes))
    this.track("room_create")
  }

  onDispose() {
    reservedCodes.delete(this.roomId)
  }

  // Called by Colyseus during graceful shutdown, before clients are disconnected.
  onBeforeShutdown() {
    this.shuttingDown = true
    super.onBeforeShutdown()
  }

  onJoin(client: Client, options: { name?: string; version?: number }) {
    if (options.version !== VERSION) throw new ServerError(4216, "Reload to get the current game version.")
    if (this.phase !== "lobby") throw new ServerError(4216, "This shift is already underway.")
    const players = [...this.players.values()]
    const slot = SPAWNS.findIndex((_, index) => players.every((player) => player.slot !== index))
    if (slot < 0) throw new ServerError(4216, "This room is full.")
    const requestedName = NAMES.find((name) => name === options.name) ?? NAMES[slot]
    const name = players.some((player) => player.name === requestedName)
      ? NAMES.find((candidate) => players.every((player) => player.name !== candidate)) ?? requestedName
      : requestedName

    this.players.set(client.sessionId, {
      slot, name, online: true, departed: false, ready: false, role: null, position: SPAWNS[slot],
      carry: null, charges: 0, found: null, vote: null, sequence: 0, seenInput: false,
      mask: 0, movedAt: 0, actedAt: -Infinity, carryUntil: 0, pickupHold: null,
      deliveries: 0, sharedFindings: 0,
    })
    this.track("room_join", { players: this.players.size })
    this.host ??= slot
    this.publish()
  }

  onDrop(client: Client) {
    this.markOffline(client)
    // During shutdown the seat is not held, so Colyseus runs onLeave straight away and shutdown can finish.
    if (this.shuttingDown) return
    this.track("reconnect_start")
    this.allowReconnection(client, 30).catch(() => this.track("reconnect_expired"))
  }

  onReconnect(client: Client) {
    const player = this.players.get(client.sessionId)
    if (!player) return
    player.online = true
    player.mask = 0
    this.host ??= player.slot
    this.track("reconnect_success")
    this.publish()
  }

  onLeave(client: Client) {
    const player = this.markOffline(client)
    if (!player) return
    if (this.phase === "lobby" || this.phase === "results") {
      this.players.delete(client.sessionId)
    } else {
      player.departed = true
      if (player.carry !== null) this.track("crate_return", { crate: player.carry, cause: "departed" })
      this.releaseCargo(player, true)
    }
    this.publish()
  }

  private markOffline(client: Client) {
    const player = this.players.get(client.sessionId)
    if (!player) return null
    player.online = false
    player.mask = 0
    if (this.host === player.slot) {
      this.host = [...this.players.values()].find((candidate) => candidate.online)?.slot ?? null
    }
    this.publish()
    return player
  }

  private publish() {
    for (const client of this.clients) this.sendView(client)
  }

  private sendView(client: Client) {
    const me = this.players.get(client.sessionId)
    if (me) client.send("view", this.viewFor(me))
  }

  protected viewFor(me: Player): RoomView {
    const now = this.now()
    const held = me.carry === null ? null : this.cargo[me.carry]
    return {
      code: this.roomId,
      phase: this.phase,
      clockMs: Math.max(0, this.roundEnd - now),
      auditMs: Math.max(0, this.auditEnd - now),
      closedPier: this.closure?.pier ?? null,
      remainingClosureMs: Math.max(0, (this.closure?.until ?? 0) - now),
      auditUsed: this.auditUsed,
      auditReport: this.auditReport,
      host: this.host,
      minimumPlayers,
      delivered: this.cargo.filter((crate) => crate.loaded).length,
      evidence: this.evidence,
      players: [...this.players.values()].map(({ slot, name, ready, online }) => ({ slot, name, ready, online })),
      crates: this.cargo.map(({ id, position, carrier, expectedSeal, kg, loaded }) =>
        ({ id, position, carrier, expectedSeal, kg, loaded })),
      me: {
        slot: me.slot, role: me.role, carry: me.carry, carrySeal: held?.seal ?? null,
        verified: held?.checked ?? false, sabotageLeft: me.charges, found: me.found, voted: me.vote !== null,
        deliveries: me.deliveries, sharedFindings: me.sharedFindings,
      },
      result: this.result,
    }
  }

  private notice(client: Client, text: string) {
    client.send("notice", text)
  }

  // Sends the same notice as before. Telemetry records only the stable reason code.
  private refuse(reply: Reply, action: ActionLabel, reason: RejectionReason, text: string) {
    this.track("interaction_rejected", { action, reason })
    reply(text)
  }

  // Telemetry is observational. A failing sink must never affect gameplay.
  private track<E extends TelemetryEvent>(name: E, fields?: TelemetryFields[E]) {
    try {
      telemetry.event(name, fields, {
        room: this.roomTag,
        round: this.roundId,
        t: this.roundId === null ? null : Math.round(this.now() - this.roundStartedAt),
      })
    } catch {
      // Swallowed by design. The sink counts its own failures.
    }
  }

  private toggleReady(client: Client) {
    const player = this.players.get(client.sessionId)
    if (!player || this.phase !== "lobby") return
    player.ready = !player.ready
    this.publish()
  }

  private startRound(client: Client) {
    const me = this.players.get(client.sessionId)
    if (this.phase !== "lobby" || me?.slot !== this.host) return
    const roster = [...this.players.values()]
    if (roster.length < minimumPlayers || !roster.every((player) => player.ready && player.online)) {
      this.refuse((text) => this.notice(client, text), "start", "not_all_ready", "Everyone must be ready and connected to start.")
      return
    }
    this.lock()
    const smuggler = roster[this.chooseSmuggler(roster.length)]
    this.cargo = prepareCargo()
    this.result = null
    this.evidence = []
    this.closure = null
    this.auditEnd = 0
    this.auditReport = null
    this.auditUsed = false
    this.sealLog = { west: new Set(), east: new Set() }
    this.roundEnd = this.now() + ROUND_MS
    this.roundId = randomUUID()
    this.roundStartedAt = this.now()
    this.phase = "shift"
    for (const player of roster) {
      player.role = player === smuggler ? "smuggler" : "crew"
      player.position = SPAWNS[player.slot]
      player.charges = player === smuggler ? 2 : 0
      player.carry = null
      player.found = null
      player.vote = null
      player.mask = 0
      player.seenInput = false
      player.sequence = 0
      player.carryUntil = 0
      player.pickupHold = null
      player.deliveries = 0
      player.sharedFindings = 0
    }
    this.track("round_start", { players: roster.length, minimumPlayers, at: new Date().toISOString() })
    this.publish()
    this.setSimulationInterval(() => this.tick(), TICK_MS)
  }

  private tick() {
    const now = this.now()
    if (now >= this.roundEnd) {
      this.finishRound("smuggler")
      return
    }
    if (this.closure && now >= this.closure.until) {
      this.closure = null
      this.publish()
    }
    if (this.phase === "audit" && now >= this.auditEnd) this.resolveAudit()

    for (const player of this.players.values()) {
      if (this.phase === "shift" && player.carry !== null && now >= player.carryUntil) {
        player.pickupHold = { crate: player.carry, until: now + 12_000 }
        this.track("crate_return", { crate: player.carry, cause: "timeout" })
        this.releaseCargo(player, true)
        const client = this.clients.find((candidate) => this.players.get(candidate.sessionId) === player)
        if (client) this.notice(client, "The crate returned to the Warehouse after the carry time expired.")
        this.publish()
      }
      if (player.online && this.phase === "shift" && now - player.movedAt <= 350) {
        player.position = step(player.position, player.mask, TICK_MS)
      }
    }
    this.tickNumber = (this.tickNumber + 1) & 0xffff
    if (this.tickNumber % 2 !== 0) return

    const positions = [...this.players.values()].filter((player) => player.online)
    for (const client of this.clients) {
      const player = this.players.get(client.sessionId)
      if (player) client.sendBytes("movement", encodeSnapshot(this.tickNumber, player.sequence, positions))
    }
  }

  private input(client: Client, bytes: Uint8Array) {
    const input = decodeInput(bytes)
    const player = this.players.get(client.sessionId)
    if (!input || !player || this.phase !== "shift") return
    if (player.seenInput && !newer(input.sequence, player.sequence)) return
    player.seenInput = true
    player.sequence = input.sequence
    player.mask = input.mask
    player.movedAt = this.now()
  }

  private interact(player: Player, action: unknown, reply: Reply) {
    if (this.phase !== "shift" || this.now() >= this.roundEnd) return
    if (this.now() - player.actedAt < 180) return
    player.actedAt = this.now()
    const crate = player.carry === null ? null : this.cargo[player.carry]
    const label = actionLabel(action)
    if (action === "take" && !crate) {
      const target = this.cargo.find((item) =>
        !item.loaded && item.carrier === null && within(player.position, item.position) &&
        !(player.pickupHold?.crate === item.id && player.pickupHold.until > this.now()))
      if (!target) return this.refuse(reply, label, "not_near_crate", "Move closer to an available crate.")
      target.carrier = player.slot
      player.carry = target.id
      this.track("crate_pickup", { crate: target.id })
      player.carryUntil = this.now() + 24_000
      reply("Take the crate to the Weighhouse.")
      return this.publish()
    }

    if (!crate) return this.refuse(reply, label, "no_crate", "Pick up a crate first.")
    if (action === "drop") {
      this.releaseCargo(player, false)
      return this.publish()
    }
    if (action === "weigh" && within(player.position, WEIGHHOUSE)) {
      return this.weigh(player, crate, reply)
    }
    if (action === "stamp" || action === "load") {
      const stations = action === "stamp" ? STAMPS : PIERS
      const pier = PIERS_LIST.find((candidate) => within(player.position, stations[candidate]))
      if (pier) {
        if (action === "stamp") return this.stamp(player, crate, pier, reply)
        return this.load(player, crate, pier, reply)
      }
    }
    this.refuse(reply, label, "wrong_station", "Move closer to the right station.")
  }

  private weigh(player: Player, crate: Cargo, reply: Reply) {
    if (crate.alteredAt && player.found?.crate !== crate.id) {
      this.track("crate_inspect", { crate: crate.id, outcome: "mismatch" })
      this.recordFinding(player, crate, crate.alteredAt)
      reply("Seal mismatch. Share the evidence or inspect again to replace the seal.")
    } else {
      this.track("crate_inspect", { crate: crate.id, outcome: "verified" })
      crate.seal = crate.expectedSeal
      crate.alteredAt = null
      crate.checked = true
      reply("Crate verified. Take it to an open pier.")
    }
    this.publish()
  }

  // Records evidence once per crate. Repeat visits keep the same finding.
  private recordFinding(player: Player, crate: Cargo, pier: Pier) {
    const isNew = player.found?.crate !== crate.id
    player.found = { crate: crate.id, pier, reporter: player.name }
    if (isNew) this.track("evidence_found", { crate: crate.id })
  }

  private stamp(player: Player, crate: Cargo, pier: Pier, reply: Reply) {
    if (player.role !== "smuggler") return this.refuse(reply, "stamp", "wrong_role", "This seal cannot be changed.")
    if (player.charges <= 0) return this.refuse(reply, "stamp", "no_charges", "This seal cannot be changed.")
    if (crate.alteredAt) return this.refuse(reply, "stamp", "seal_locked", "This seal cannot be changed.")
    const alternate = CRATES.find((item) => item.seal !== crate.expectedSeal)
    if (!alternate) return
    crate.seal = alternate.seal
    crate.alteredAt = pier
    this.sealLog[pier].add(crate.id)
    this.track("sabotage", { pier })
    crate.checked = false
    player.charges--
    reply("Seal changed.")
    this.publish()
  }

  private load(player: Player, crate: Cargo, pier: Pier, reply: Reply) {
    if (this.closure?.pier === pier) {
      return this.refuse(reply, "load", "pier_closed", pierLabel(pier) + " is temporarily closed.")
    }
    if (!crate.checked || crate.seal !== crate.expectedSeal) {
      if (crate.alteredAt) this.recordFinding(player, crate, crate.alteredAt)
      this.refuse(reply, "load", "needs_verification", "This crate needs verification at the Weighhouse.")
      return this.publish()
    }
    crate.loaded = true
    crate.carrier = null
    player.carry = null
    player.deliveries++
    this.track("crate_load", { crate: crate.id, pier })
    if (this.cargo.every((item) => item.loaded)) return this.finishRound("crew")
    reply("Crate loaded.")
    this.publish()
  }

  private releaseCargo(player: Player, backToWarehouse: boolean) {
    if (player.carry === null) return
    const crate = this.cargo[player.carry]
    crate.position = backToWarehouse ? CRATES[crate.id].position : player.position
    crate.carrier = null
    player.carry = null
  }

  private shareEvidence(player: Player) {
    const found = player.found
    if (this.phase !== "shift" || !found || this.evidence.some((item) =>
      item.crate === found.crate && item.pier === found.pier)) return
    this.evidence.push(found)
    this.track("evidence_shared", { crate: found.crate })
    player.sharedFindings++
    this.publish()
  }

  private startAudit(reply: Reply) {
    if (this.phase !== "shift" || this.auditUsed || !this.evidence.length) return
    if (this.roundEnd - this.now() <= AUDIT_MS) {
      return this.refuse(reply, "audit", "no_time_for_audit", "There is not enough time left for an audit.")
    }
    this.auditUsed = true
    this.phase = "audit"
    this.auditBegan = this.now()
    this.auditEnd = this.auditBegan + AUDIT_MS
    for (const player of this.players.values()) player.mask = 0
    this.track("audit_called")
    this.publish()
  }

  private vote(player: Player, pier: unknown) {
    if (this.phase !== "audit" || player.vote || this.now() >= this.auditEnd) return false
    if (pier !== "west" && pier !== "east") return false
    player.vote = pier
    this.track("audit_vote")
    if ([...this.players.values()].every((candidate) => !candidate.online || candidate.vote)) {
      this.resolveAudit()
    }
    return true
  }

  private resolveAudit() {
    const now = this.now()
    for (const player of this.players.values()) {
      if (player.carry !== null) player.carryUntil += now - this.auditBegan
    }
    const votes = [...this.players.values()].map((player) => player.vote)
    const west = votes.filter((pier) => pier === "west").length
    const east = votes.filter((pier) => pier === "east").length
    let outcome: "closed" | "tie" | "none" = "none"
    let logHit = false
    if (west === east) {
      outcome = west === 0 ? "none" : "tie"
      this.auditReport = west === 0 ? "No votes were cast. Both piers remain open." : "The vote tied. Both piers remain open."
    } else {
      const pier = west > east ? "west" : "east"
      this.closure = { pier, until: now + CLOSURE_MS }
      const found = [...this.sealLog[pier]]
      outcome = "closed"
      logHit = found.length > 0
      this.auditReport = found.length
        ? pierLabel(pier) + " log confirms seal changes on " + found.map((id) => "crate " + (id + 1)).join(", ") + "."
        : pierLabel(pier) + " log shows no seal changes."
    }
    this.track("audit_resolved", { outcome, logHit })
    this.auditEnd = 0
    this.phase = "shift"
    this.publish()
  }

  private finishRound(winner: Role) {
    const smuggler = [...this.players.values()].find((player) => player.role === "smuggler")
    const wasActive = this.phase === "shift" || this.phase === "audit"
    this.phase = "results"
    this.result = {
      winner,
      smuggler: smuggler?.name ?? "Unknown",
      reason: winner === "crew"
        ? "The crew loaded three verified crates before the ship left."
        : "The ship left before the crew could load all three verified crates.",
    }
    if (wasActive) {
      this.track("round_end", {
        winner,
        delivered: this.cargo.filter((crate) => crate.loaded).length,
        durationMs: Math.round(this.now() - this.roundStartedAt),
      })
    }
    this.setSimulationInterval()
    this.publish()
  }

  private rematch(client: Client) {
    if (this.phase !== "results" || this.players.get(client.sessionId)?.slot !== this.host) return
    this.track("rematch")
    for (const [id, player] of this.players) {
      if (player.departed) this.players.delete(id)
      player.ready = false
      player.role = null
      player.carry = null
      player.found = null
      player.vote = null
    }
    this.phase = "lobby"
    this.cargo = prepareCargo()
    this.evidence = []
    this.auditUsed = false
    this.auditReport = null
    this.closure = null
    this.result = null
    this.roundEnd = 0
    this.auditEnd = 0
    this.unlock()
    this.roundId = null
    this.publish()
  }
}
