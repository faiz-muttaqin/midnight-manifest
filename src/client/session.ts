import { type Room } from "@colyseus/sdk"
import {
  ROOM_TYPE, VERSION, decodeSnapshot, encodeInput, newer, type Movement, type RoomView, type Snapshot,
} from "../shared/protocol"
import { TICK_MS, getLayout, step, type Point } from "../shared/world"

export async function openRoom(name: string, code?: string) {
  const { Client } = await import("@colyseus/sdk")
  const endpoint = import.meta.env.VITE_GAME_URL ??
    (import.meta.env.DEV ? location.protocol + "//" + location.hostname + ":2567" : location.origin)
  const client = new Client(endpoint)
  const options = { name, version: VERSION }
  return code ? client.joinById(code, options) : client.create(ROOM_TYPE, options)
}

export class MovementSession {
  private lastView: RoomView | null = null
  private sequence = 0
  private pending: { sequence: number; mask: number }[] = []
  private local: Point | null = null
  private correction: Point = { x: 0, z: 0 }
  private remote: Movement[] = []
  private mask = 0
  private online = true
  private interval: number

  constructor(private room: Room) {
    this.interval = window.setInterval(() => this.sendCurrent(), TICK_MS)
  }

  updateView(view: RoomView) {
    // A new round starts with the shared intro (or straight in the shift for an older snapshot).
    if (this.lastView?.phase === "lobby" && (view.phase === "intro" || view.phase === "shift")) {
      const { spawns } = getLayout(view.layout)
      this.local = spawns[view.me.slot]
      this.pending = []
      this.remote = view.players.filter((player) => player.online && player.slot !== view.me.slot)
        .map((player) => ({ slot: player.slot, position: spawns[player.slot] }))
    }
    if (view.phase !== "shift") this.stopInput()
    this.lastView = view
  }

  private stopInput() {
    this.mask = 0
    this.pending = []
    this.correction = { x: 0, z: 0 }
  }

  setOnline(online: boolean) {
    this.online = online
    this.stopInput()
    if (online) this.local = null
  }

  receive(bytes: Uint8Array) {
    const snapshot = decodeSnapshot(bytes)
    if (snapshot) this.reconcile(snapshot)
  }

  private reconcile(snapshot: Snapshot) {
    if (!this.lastView) return
    const ownSlot = this.lastView.me.slot
    this.remote = snapshot.players.filter((player) => player.slot !== ownSlot)
    const confirmed = snapshot.players.find((player) => player.slot === ownSlot)?.position
    if (!confirmed) return

    this.pending = this.pending.filter((input) => newer(input.sequence, snapshot.ack))
    const layout = getLayout(this.lastView.layout)
    const target = this.pending.reduce((position, input) => step(position, input.mask, TICK_MS, layout), confirmed)
    if (!this.local || Math.hypot(target.x - this.local.x, target.z - this.local.z) > 1.15) {
      this.local = target
      this.correction = { x: 0, z: 0 }
    } else {
      this.correction = { x: target.x - this.local.x, z: target.z - this.local.z }
    }
  }

  private sendCurrent() {
    if (!this.online || this.lastView?.phase !== "shift") return
    this.sequence = (this.sequence + 1) & 0xffff
    this.pending.push({ sequence: this.sequence, mask: this.mask })
    if (this.pending.length > 12) this.pending.shift()
    this.room.sendBytes("input", encodeInput(this.sequence, this.mask))
  }

  advance(mask: number, elapsed: number) {
    if (!this.lastView) return []
    const active = this.online && this.lastView.phase === "shift"
    this.mask = active ? mask : 0
    if (this.local && active) {
      const position = step(this.local, this.mask, elapsed, getLayout(this.lastView.layout))
      const blend = Math.min(1, elapsed / 105)
      this.local = { x: position.x + this.correction.x * blend, z: position.z + this.correction.z * blend }
      this.correction.x *= 1 - blend
      this.correction.z *= 1 - blend
    }
    return this.local
      ? [...this.remote, { slot: this.lastView.me.slot, position: this.local }]
      : this.remote
  }

  dispose() {
    this.stopInput()
    window.clearInterval(this.interval)
  }
}
