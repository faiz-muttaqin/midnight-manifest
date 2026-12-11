import type { RoomView } from "./protocol"

type Settings = Pick<RoomView, "flow" | "arrival" | "jobs" | "scale" | "orders" | "investigation" | "sabotage" | "harbour"> &
  { harborWork: boolean }

const port = {
  flow: "port", arrival: "start", jobs: "standard", scale: "checks", orders: "manifest",
  investigation: "M2", sabotage: "seals", harbour: "none", harborWork: false,
} as const

export const presets = {
  working: { ...port, arrival: "warehouse", jobs: "sorting", harbour: "tide", harborWork: true },
  port,
  classic: { ...port, flow: "classic", scale: "single", orders: "any", investigation: "M0" },
} as const satisfies Record<string, Settings>
export type Preset = keyof typeof presets
export const presetIds = Object.keys(presets) as Preset[]

export function matchesPreset(settings: Settings, id: Preset) {
  return (Object.keys(port) as (keyof Settings)[]).every(key => settings[key] === presets[id][key])
}
