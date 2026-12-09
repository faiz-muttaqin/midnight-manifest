import { randomInt } from "node:crypto"
import { Room, ServerError, type Client } from "@colyseus/core"
import {
  NAMES, VERSION, decodeInput, encodeSnapshot, newer,
  type Evidence, type Phase, type Role, type RoomView,
} from "../shared/protocol"
import {
  AUDIT_MS, CLOSURE_MS, CRATES, MAX_PLAYERS, PIERS, PIERS_LIST, ROUND_MS, SPAWNS, STAMPS,
  TICK_MS, WEIGHHOUSE, pierLabel, step, within, type Pier, type Point, type Seal,
} from "../shared/world"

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
const roomLimit = Number.isInteger(configuredLimit) && configuredLimit > 0 ? configuredLimit : 24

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

  onCreate(options: { version?: number }) {
    if (options.version !== VERSION) throw new ServerError(4216, "Reload to get the current game version.")
    if (reservedCodes.size >= roomLimit) throw new ServerError(4216, "All rooms are occupied. Try again shortly.")
    this.roomId = makeCode()
    this.setPrivate()
    this.onMessage("sync", (client) => this.sendView(client))
    this.onMessage("ready", (client) => this.toggleReady(client))
    this.onMessage("start", (client) => this.startRound(client))
    this.onMessage("again", (client) => this.rematch(client))
    this.onMessage("interact", (client, interaction: unknown) => this.interact(client, interaction))
    this.onMessage("share", (client) => this.shareEvidence(client))
    this.onMessage("audit", (client) => this.startAudit(client))
    this.onMessage("vote", (client, pier: unknown) => this.vote(client, pier))
    this.onMessageBytes("input", (client, bytes: Uint8Array) => this.input(client, bytes))
  }

  onDispose() {
    reservedCodes.delete(this.roomId)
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
    this.host ??= slot
    this.publish()
  }

  onDrop(client: Client) {
    this.markOffline(client)
    this.allowReconnection(client, 30).catch(() => {})
  }

  onReconnect(client: Client) {
    const player = this.players.get(client.sessionId)
    if (!player) return
    player.online = true
    player.mask = 0
    this.host ??= player.slot
    this.publish()
  }

  onLeave(client: Client) {
    const player = this.markOffline(client)
    if (!player) return
    if (this.phase === "lobby" || this.phase === "results") {
      this.players.delete(client.sessionId)
    } else {
      player.departed = true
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
    if (!me) return
    const now = performance.now()
    const held = me.carry === null ? null : this.cargo[me.carry]
    const view: RoomView = {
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
    client.send("view", view)
  }

  private notice(client: Client, text: string) {
    client.send("notice", text)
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
      this.notice(client, "Everyone must be ready and connected to start.")
      return
    }
    this.lock()
    const smuggler = roster[randomInt(roster.length)]
    this.cargo = prepareCargo()
    this.result = null
    this.evidence = []
    this.closure = null
    this.auditEnd = 0
    this.auditReport = null
    this.auditUsed = false
    this.sealLog = { west: new Set(), east: new Set() }
    this.roundEnd = performance.now() + ROUND_MS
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
    this.publish()
    this.setSimulationInterval(() => this.tick(), TICK_MS)
  }

  private tick() {
    const now = performance.now()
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
    player.movedAt = performance.now()
  }

  private interact(client: Client, action: unknown) {
    const player = this.players.get(client.sessionId)
    if (!player || this.phase !== "shift" || performance.now() >= this.roundEnd) return
    if (performance.now() - player.actedAt < 180) return
    player.actedAt = performance.now()
    const crate = player.carry === null ? null : this.cargo[player.carry]
    if (action === "take" && !crate) {
      const target = this.cargo.find((item) =>
        !item.loaded && item.carrier === null && within(player.position, item.position) &&
        !(player.pickupHold?.crate === item.id && player.pickupHold.until > performance.now()))
      if (!target) return this.notice(client, "Move closer to an available crate.")
      target.carrier = player.slot
      player.carry = target.id
      player.carryUntil = performance.now() + 24_000
      this.notice(client, "Take the crate to the Weighhouse.")
      return this.publish()
    }

    if (!crate) return this.notice(client, "Pick up a crate first.")
    if (action === "drop") {
      this.releaseCargo(player, false)
      return this.publish()
    }
    if (action === "weigh" && within(player.position, WEIGHHOUSE)) {
      return this.weigh(client, player, crate)
    }
    if (action === "stamp" || action === "load") {
      const stations = action === "stamp" ? STAMPS : PIERS
      const pier = PIERS_LIST.find((candidate) => within(player.position, stations[candidate]))
      if (pier) {
        if (action === "stamp") return this.stamp(client, player, crate, pier)
        return this.load(client, player, crate, pier)
      }
    }
    this.notice(client, "Move closer to the right station.")
  }

  private weigh(client: Client, player: Player, crate: Cargo) {
    if (crate.alteredAt && player.found?.crate !== crate.id) {
      player.found = { crate: crate.id, pier: crate.alteredAt, reporter: player.name }
      this.notice(client, "Seal mismatch. Share the evidence or inspect again to replace the seal.")
    } else {
      crate.seal = crate.expectedSeal
      crate.alteredAt = null
      crate.checked = true
      this.notice(client, "Crate verified. Take it to an open pier.")
    }
    this.publish()
  }

  private stamp(client: Client, player: Player, crate: Cargo, pier: Pier) {
    if (player.role !== "smuggler" || player.charges <= 0 || crate.alteredAt) {
      return this.notice(client, "This seal cannot be changed.")
    }
    const alternate = CRATES.find((item) => item.seal !== crate.expectedSeal)
    if (!alternate) return
    crate.seal = alternate.seal
    crate.alteredAt = pier
    this.sealLog[pier].add(crate.id)
    crate.checked = false
    player.charges--
    this.notice(client, "Seal changed.")
    this.publish()
  }

  private load(client: Client, player: Player, crate: Cargo, pier: Pier) {
    if (this.closure?.pier === pier) return this.notice(client, pierLabel(pier) + " is temporarily closed.")
    if (!crate.checked || crate.seal !== crate.expectedSeal) {
      if (crate.alteredAt) player.found = { crate: crate.id, pier: crate.alteredAt, reporter: player.name }
      this.notice(client, "This crate needs verification at the Weighhouse.")
      return this.publish()
    }
    crate.loaded = true
    crate.carrier = null
    player.carry = null
    player.deliveries++
    if (this.cargo.every((item) => item.loaded)) return this.finishRound("crew")
    this.notice(client, "Crate loaded.")
    this.publish()
  }

  private releaseCargo(player: Player, backToWarehouse: boolean) {
    if (player.carry === null) return
    const crate = this.cargo[player.carry]
    crate.position = backToWarehouse ? CRATES[crate.id].position : player.position
    crate.carrier = null
    player.carry = null
  }

  private shareEvidence(client: Client) {
    const found = this.players.get(client.sessionId)?.found
    if (this.phase !== "shift" || !found || this.evidence.some((item) =>
      item.crate === found.crate && item.pier === found.pier)) return
    this.evidence.push(found)
    const player = this.players.get(client.sessionId)
    if (player) player.sharedFindings++
    this.publish()
  }

  private startAudit(client: Client) {
    if (this.phase !== "shift" || this.auditUsed || !this.evidence.length) return
    if (this.roundEnd - performance.now() <= AUDIT_MS) {
      return this.notice(client, "There is not enough time left for an audit.")
    }
    this.auditUsed = true
    this.phase = "audit"
    this.auditBegan = performance.now()
    this.auditEnd = this.auditBegan + AUDIT_MS
    for (const player of this.players.values()) player.mask = 0
    this.publish()
  }

  private vote(client: Client, pier: unknown) {
    const player = this.players.get(client.sessionId)
    if (this.phase !== "audit" || !player || player.vote || performance.now() >= this.auditEnd) return
    if (pier !== "west" && pier !== "east") return
    player.vote = pier
    this.sendView(client)
    if ([...this.players.values()].every((candidate) => !candidate.online || candidate.vote)) {
      this.resolveAudit()
    }
  }

  private resolveAudit() {
    const now = performance.now()
    for (const player of this.players.values()) {
      if (player.carry !== null) player.carryUntil += now - this.auditBegan
    }
    const votes = [...this.players.values()].map((player) => player.vote)
    const west = votes.filter((pier) => pier === "west").length
    const east = votes.filter((pier) => pier === "east").length
    if (west === east) {
      this.auditReport = west === 0 ? "No votes were cast. Both piers remain open." : "The vote tied. Both piers remain open."
    } else {
      const pier = west > east ? "west" : "east"
      this.closure = { pier, until: now + CLOSURE_MS }
      const found = [...this.sealLog[pier]]
      this.auditReport = found.length
        ? pierLabel(pier) + " log confirms seal changes on " + found.map((id) => "crate " + (id + 1)).join(", ") + "."
        : pierLabel(pier) + " log shows no seal changes."
    }
    this.auditEnd = 0
    this.phase = "shift"
    this.publish()
  }

  private finishRound(winner: Role) {
    const smuggler = [...this.players.values()].find((player) => player.role === "smuggler")
    this.phase = "results"
    this.result = {
      winner,
      smuggler: smuggler?.name ?? "Unknown",
      reason: winner === "crew"
        ? "The crew loaded three verified crates before the ship left."
        : "The ship left before the crew could load all three verified crates.",
    }
    this.setSimulationInterval()
    this.publish()
  }

  private rematch(client: Client) {
    if (this.phase !== "results" || this.players.get(client.sessionId)?.slot !== this.host) return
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
    this.publish()
  }
}
