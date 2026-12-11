import { routeTo } from "./route"
import {
  AmbientLight, BoxGeometry, CircleGeometry, Color, ConeGeometry, CylinderGeometry, DirectionalLight, Group,
  InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, OrthographicCamera, PerspectiveCamera,
  PlaneGeometry, RingGeometry, Scene, SphereGeometry, TorusGeometry, Vector3, WebGLRenderer,
} from "three"
import { type CrateView, type Movement } from "../shared/protocol"
import {
  PIERS_LIST, STATIONS, getLayout, stationPoint, within, type MarketLayout, type Pier, type Point, type StationId,
} from "../shared/world"
import { buildCharacter, characterGeometries, poseCharacter, type CharacterRig } from "./character"
import { buildWarehouse } from "./scenery/warehouse"
import { buildWeighhouse } from "./scenery/weighhouse"
import { dockWorkPoints } from "../shared/harbor-work"
import type { DockCue, TaskTarget, WorkProgress } from "./task-guide"
import { seatColor } from "./ui/player-color"

export const playerColor = seatColor

export type Frame = {
  players: Movement[]
  crates: CrateView[]
  ownSlot: number
  sorting?: boolean
  warehousePickup?: boolean
  warehouseStock?: number
  dockCues?: [DockCue, DockCue]
  taskTarget?: TaskTarget | null
  workProgress?: WorkProgress | null
  uncheckedCarry?: boolean
  closedPier?: Pier | null
  /** The tide window (P6): rising water marks the pier that is about to close, and stays while it is shut. */
  tide?: { pier: Pier; stage: "warning" | "closed" } | null
  /** Jammed stations (E2). Each gets a cross marker and a "jammed" station label. */
  jammed?: readonly StationId[]
  /** Display names by slot, drawn as name tags above avatars. */
  names?: Record<number, string>
}

/** True when the player asked for reduced motion in settings or the OS. */
export function prefersReducedMotion() {
  const setting = document.documentElement.dataset.motion
  if (setting === "reduce") return true
  if (setting === "full") return false
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false
}

const material = (color: string) => new MeshLambertMaterial({ color })
const box = new BoxGeometry(1, 1, 1)
const cylinder = new CylinderGeometry(1, 1, 1, 8)
const sphere = new SphereGeometry(1, 10, 6)
const cone = new ConeGeometry(1, 1, 8)

function part(parent: Group | Scene, geometry: BoxGeometry | CylinderGeometry | SphereGeometry | ConeGeometry,
              color: string, position: [number, number, number], scale: [number, number, number]) {
  const mesh = new Mesh(geometry, material(color))
  mesh.position.set(...position)
  mesh.scale.set(...scale)
  parent.add(mesh)
  return mesh
}

function buildDock(scene: Scene, layout: MarketLayout) {
  const width = layout.bounds.maxX - layout.bounds.minX + 1.2
  const depth = layout.bounds.maxZ - layout.bounds.minZ + .8
  const plankCount = Math.ceil(depth * 2)
  const plankDepth = depth / plankCount
  const water = new Mesh(new PlaneGeometry(150, 150), new MeshBasicMaterial({ color: "#13474d" }))
  water.rotation.x = -Math.PI / 2
  water.position.y = -.62
  scene.add(water)
  part(scene, box, "#533f37", [0, -.29, 0], [width, .5, depth])
  const planks = new InstancedMesh(box, material("#fff"), plankCount)
  for (let index = 0; index < planks.count; index++) {
    const transform = new Matrix4().makeScale(width - .1, .12, plankDepth - .025)
    transform.setPosition(0, -.08, (index - (plankCount - 1) / 2) * plankDepth)
    planks.setMatrixAt(index, transform)
    planks.setColorAt(index, new Color(["#b27951", "#a9714e", "#ac7350", "#ba8258"][index % 4]))
  }
  scene.add(planks)

  const posts = new InstancedMesh(cylinder, material("#73553c"), 20)
  for (let index = 0; index < posts.count; index++) {
    const alongFront = index < 16
    const x = alongFront ? ((index % 8) / 7 - .5) * (width - 1.3) : (index < 18 ? -1 : 1) * (width / 2 - .25)
    const z = alongFront ? (index < 8 ? -1 : 1) * (depth / 2 - .15) : (index % 2 === 0 ? -2.2 : 2.2)
    const transform = new Matrix4().makeScale(.1, 1.25, .1)
    transform.setPosition(x, .12, z)
    posts.setMatrixAt(index, transform)
  }
  scene.add(posts)

  const ripples = new InstancedMesh(box, material("#29747a"), 22)
  for (let index = 0; index < ripples.count; index++) {
    const x = (index % 11 - 5) * (width / 7)
    const z = (index < 11 ? -1 : 1) * (depth / 2 + 1 + (index % 3) * .7)
    const transform = new Matrix4().makeScale(1.1 + (index % 3) * .3, .012, .07)
    transform.setPosition(x, -.59, z)
    ripples.setMatrixAt(index, transform)
  }
  scene.add(ripples)

  for (const [index, { x, z, w, d, kind }] of layout.obstacles.entries()) {
    if (kind === "canal") {
      part(scene, box, "#12646b", [x, .013, z], [w, .026, d])
      for (const edge of [-1, 1]) {
        part(scene, box, "#553b31", [x + edge * (w / 2 - .06), .075, z], [.13, .15, d])
        part(scene, box, "#553b31", [x, .075, z + edge * (d / 2 - .06)], [w, .15, .13])
      }
      for (const offset of [-1.4, -.4, .6, 1.6]) {
        part(scene, box, "#40858b", [x + offset * .45, .032, z + offset], [1.15, .012, .05])
      }
    } else {
      part(scene, box, "#805238", [x, .36, z], [w, .72, d])
      const color = kind === "stall" ? ["#628782", "#b98158", "#956e93"][index % 3] : "#c08851"
      part(scene, box, color, [x, .73, z], [w + .04, .1, d + .05])
    }
  }
  return ripples
}

function lantern(scene: Scene, x: number, z: number) {
  part(scene, cylinder, "#744e3a", [x, .75, z], [.065, 1.5, .065])
  const lamp = new Mesh(new BoxGeometry(.28, .28, .28), new MeshBasicMaterial({ color: "#ffd58b" }))
  lamp.position.set(x, 1.45, z)
  lamp.rotation.y = Math.PI / 4
  scene.add(lamp)
  // A soft pool of warm light on the planks; cheaper than a real-time light.
  const glow = new Mesh(new CircleGeometry(.95, 20), new MeshBasicMaterial({
    color: "#ffcf7a", transparent: true, opacity: .13, depthWrite: false,
  }))
  glow.rotation.x = -Math.PI / 2
  glow.position.set(x, -.015, z)
  scene.add(glow)
}

function buildStations(scene: Scene, { crates, piers, stamps, weighhouse }: MarketLayout) {
  for (const [index, pier] of (["west", "east"] as const).entries()) {
    const { x, z } = piers[pier]
    const stamp = stamps[pier]
    const color = index === 0 ? "#41847d" : "#506aaf"
    part(scene, box, color, [x, .03, z], [2.25, .08, 1.32])
    part(scene, box, "#563c35", [x, -.12, z + 3.01], [3.1, .68, 2.2])
    part(scene, box, "#a8734b", [x, .29, z + 3.01], [2.74, .22, 1.82])
    part(scene, box, color, [x, 1.22, z + 3.44], [2.11, .23, 1.2])
    for (const side of [-.82, .82]) {
      part(scene, cylinder, "#81573d", [x + side, .78, z + 3.44], [.065, .87, .065])
    }
    part(scene, box, "#a56059", [stamp.x, .2, stamp.z], [.64, .41, .64])
    part(scene, cylinder, "#ffc389", [stamp.x, .48, stamp.z], [.18, .12, .18])
    lantern(scene, x + 1.2, z - .18)
  }

  const { x, z } = weighhouse
  const scale = new Group()
  scale.name = "scenery-weighhouse-current"
  part(scale, box, "#336d6a", [x, .05, z], [2.04, .1, 1.3])
  part(scale, box, "#c39759", [x, .35, z - .37], [1.25, .68, .52])
  part(scale, cylinder, "#ffde9c", [x, .84, z - .37], [.25, .12, .25]).rotation.x = Math.PI / 2
  scene.add(scale)
  lantern(scene, x - 1, z - .4)
  const first = crates[0].position
  const last = crates[crates.length - 1].position
  lantern(scene, first.x - 1, first.z - 1.05)
  lantern(scene, last.x + 1, last.z - 1.05)
  return scale
}

type Box = { left: number; right: number; top: number; bottom: number }

/** True when a label of this size, anchored at (left, top), would cover a box already placed. */
function overlaps(taken: Box[], left: number, top: number, entry: { width: number; height: number }) {
  const half = entry.width / 2
  return taken.some((other) => left - half < other.right && left + half > other.left &&
    top - entry.height * 1.15 < other.bottom && top - entry.height * .15 > other.top)
}

type Avatar = {
  figure: Group; rig: CharacterRig; tag: HTMLSpanElement; tagWidth: number; phase: number
  last: Point
  /** Current yaw of the body. It eases towards `facing`, which is kept while the player is stopped. */
  yaw: number
  facing: number
  carrying: boolean
}

/** Time constant of the turn easing. A half turn takes roughly a quarter of a second. */
const TURN_MS = 70
/** A one-frame jump this long is a respawn or reconnect, not walking: place the avatar without turning it. */
const TELEPORT_DISTANCE = 2
/** Slowest speed, in map units per millisecond, that counts as walking and so may turn the avatar. */
const WALK_SPEED = .00015
const TAU = Math.PI * 2

/** Moves `from` towards `to` along the shorter arc. `amount` is 0 to 1; both angles are in radians. */
function turnToward(from: number, to: number, amount: number) {
  const delta = ((to - from + Math.PI) % TAU + TAU) % TAU - Math.PI
  const next = from + delta * amount
  return next > Math.PI ? next - TAU : next < -Math.PI ? next + TAU : next
}

function buildAvatar(scene: Scene, slot: number) {
  const figure = new Group()
  const shadow = new Mesh(new SphereGeometry(1, 12, 6), new MeshBasicMaterial({ color: "#583b32" }))
  shadow.position.y = .025
  shadow.scale.set(.32, .025, .25)
  figure.add(shadow)
  const rig = buildCharacter(slot)
  figure.add(rig.body)
  scene.add(figure)
  return { figure, rig }
}

function buildCrate(scene: Scene, index: number) {
  const crate = new Group()
  // The seal mark on the lid follows the seal shape, which repeats every three crates.
  const shape = index % 3
  const accent = ["#ffd07c", "#f0a7aa", "#aaddda"][shape]
  part(crate, box, "#c29163", [0, .29, 0], [.55, .54, .48])
  part(crate, box, "#815536", [0, .32, .25], [.56, .095, .045])
  part(crate, shape === 2 ? cylinder : shape === 1 ? cone : box, accent,
    [0, .572, 0], shape === 0 ? [.21, .025, .21] : [.136, .021, .136])
  // Manifest orders (G0): a flat arrow on the lid pointing to the ordered pier, shown by shape and side, not colour.
  for (const side of [-1, 1]) {
    const arrow = part(crate, cone, "#fff3d8", [side * .3, .62, 0], [.13, .2, .13])
    arrow.rotation.z = -side * Math.PI / 2
    arrow.name = side < 0 ? "dest-west" : "dest-east"
    arrow.visible = false
  }
  scene.add(crate)
  return crate
}

const LOAD_MS = 340
const BOAT_OFFSET_Z = 3.01
/**
 * Visible ground width, in map units, by screen shape (E1B). Every screen follows the local player
 * inside the dock, so avatars, crates and seals keep a readable size instead of the whole dock
 * shrinking to fit. The Canal market is 28 units wide; a map narrower than the view is just centred.
 */
type LabelEntry = { label: HTMLSpanElement; position: Point; edge: boolean; side: string; width: number; height: number }
const VIEW_WIDTH = { portrait: 13, landscape: 17, desktop: 19 }
const SHORT_SCREEN = 520
/** Dead zone: the camera waits until the player is this far from the centre. Width is a share of the view. */
const DEAD_ZONE_X = .07
const DEAD_ZONE_Z = 1
/** Time constant of the follow easing. Reduced motion jumps straight to the target. */
const FOLLOW_MS = 200
/** Ground left visible past the dock edges, so the water and boats never get cut off. */
const EDGE = { x: .8, backZ: 2, frontZ: 2.6 }
/** The standard camera looks down at about 41 degrees, so ground depth shrinks on screen by this factor. */
const CAMERA_HEIGHT = 17
const CAMERA_BACK = 19.7
const GROUND_SCALE = CAMERA_HEIGHT / Math.hypot(CAMERA_HEIGHT, CAMERA_BACK)
/**
 * Mild perspective (optional setting, data-camera="perspective"). The distance is chosen so the ground
 * at the screen centre is as wide as with the standard camera, which keeps avatars the same size there.
 */
const PERSPECTIVE = { fov: 38, pitch: 46 * Math.PI / 180 }

export class MarketScene {
  private scene = new Scene()
  private renderer: WebGLRenderer
  private ortho = new OrthographicCamera()
  private persp = new PerspectiveCamera(PERSPECTIVE.fov)
  private camera: OrthographicCamera | PerspectiveCamera = this.ortho
  private perspective = false
  private avatars = new Map<number, Avatar>()
  private crates: Group[]
  private marker = new Mesh(new TorusGeometry(.43, .031, 6, 24), new MeshBasicMaterial({ color: "#ffe267" }))
  private focus = new Mesh(new RingGeometry(.62, .74, 32), new MeshBasicMaterial({
    color: "#f5efdc", transparent: true, opacity: .75, depthWrite: false,
  }))
  private ripples: InstancedMesh
  private labels: LabelEntry[] = []
  /** Boxes of the labels placed this pass, reused so camera moves do not allocate arrays. */
  private taken: Box[] = []
  private closed: Record<Pier, Group>
  private tideMarks: Record<Pier, Group>
  /** One material shared by both tide sheets: only one pier is ever marked at a time. */
  private tideSheet = new MeshBasicMaterial({ color: "#7fd0f0", transparent: true, opacity: .26, depthWrite: false })
  private jamMarks: Record<StationId, Group>
  private jamLabels = {} as Record<StationId, { entry: LabelEntry; text: string }>
  private jamShown = new Set<StationId>()
  private size = { width: 1, height: 1 }
  private resize: ResizeObserver
  private clock = 0
  private projected = new Vector3()
  private loading = new Map<number, { from: Point; to: Point; started: number }>()
  private trail = document.createElementNS("http://www.w3.org/2000/svg", "svg")
  private line = document.createElementNS("http://www.w3.org/2000/svg", "polyline")
  private route?: { from: Point; to: Point; path: Point[] }
  private taskArrow: HTMLSpanElement
  private workRing: HTMLSpanElement
  private unchecked: HTMLSpanElement
  private dockMarkers: { label: HTMLSpanElement; timer: HTMLSpanElement; name: HTMLSpanElement; point: Point }[]
  private pickups = new Map<number, number>()
  private rendered = false
  private pickupRing = new Mesh(new RingGeometry(.42, .52, 24), new MeshBasicMaterial({ color: "#ffe49a", transparent: true, opacity: .8, depthWrite: false }))
  private pickupAt = -Infinity
  private viewWidth = VIEW_WIDTH.desktop
  /** Half of the visible ground width and of the visible height, both measured at the screen centre. */
  private halfWidth = 1
  private halfHeight = 1
  /** How much ground depth shrinks on screen: sine of the camera pitch. */
  private groundScale = GROUND_SCALE
  private cameraX = 0
  /** Ground depth at the screen centre. */
  private centerZ = .3
  /** Centre on the player at once instead of easing: first frame, resize, respawn and reconnect. */
  private snap = true
  private insets = { top: 0, bottom: 0 }
  private wasLoaded: boolean[]
  /** Scenery preview (ART-A01). Built the first time the setting asks for it, so the default scene is unchanged. */
  private sortingLabel: LabelEntry
  private currentScale: Group
  private scenery: Group | null = null
  private previewScale: Group | null = null

  constructor(private container: HTMLElement, private layout = getLayout("compact")) {
    const { crates, piers, stamps, warehouse, weighhouse } = layout
    this.wasLoaded = []
    this.renderer = new WebGLRenderer({ antialias: true, powerPreference: "low-power" })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5))
    this.renderer.domElement.setAttribute("aria-hidden", "true")
    container.prepend(this.renderer.domElement)
    this.scene.background = new Color("#13474d")
    this.scene.add(new AmbientLight("#bcd9f0", 1.56))
    const sun = new DirectionalLight("#ffe1a4", 2.05)
    sun.position.set(-5, 12, -6)
    this.scene.add(sun)
    for (const camera of [this.ortho, this.persp]) {
      camera.near = .1
      camera.far = 90
    }
    this.ripples = buildDock(this.scene, layout)
    this.currentScale = buildStations(this.scene, layout)
    // Crates are built on first sight, so a shift can carry any number of them.
    this.crates = []
    this.marker.rotation.x = -Math.PI / 2
    this.scene.add(this.marker)
    this.focus.rotation.x = -Math.PI / 2
    this.focus.visible = false
    this.scene.add(this.focus)
    this.pickupRing.rotation.x = -Math.PI / 2
    this.pickupRing.position.set(warehouse.x, .04, warehouse.z)
    this.pickupRing.visible = false
    this.scene.add(this.pickupRing)
    this.closed = { west: this.makeBarrier(piers.west), east: this.makeBarrier(piers.east) }
    this.tideMarks = { west: this.makeTideMark(piers.west), east: this.makeTideMark(piers.east) }
    this.jamMarks = Object.fromEntries(STATIONS.map((station) => [station, this.makeJamMark(stationPoint(layout, station))])) as Record<StationId, Group>
    this.trail.classList.add("task-trail")
    this.trail.setAttribute("aria-hidden", "true")
    this.trail.append(this.line)
    this.container.append(this.trail)
    this.addLabel("Warehouse", { x: warehouse.x, z: warehouse.z + 1.8 })
    if (layout.id === "canals") {
      this.addLabel("Canal Walk", { x: 0, z: 2.75 }, "map-label minor")
      this.addLabel("North Crossing", { x: 0, z: -4.55 }, "map-label minor")
    }
    // Labels sit just in front of each station so they never cover a player standing on it.
    this.jamLabels.weighhouse = { entry: this.addLabel("Weighhouse", { x: weighhouse.x, z: weighhouse.z + .95 }), text: "Weighhouse" }
    this.jamLabels.west_pier = { entry: this.addLabel("West Pier", { x: piers.west.x, z: piers.west.z + 1.05 }), text: "West Pier" }
    this.jamLabels.east_pier = { entry: this.addLabel("East Pier", { x: piers.east.x, z: piers.east.z + 1.05 }), text: "East Pier" }
    this.sortingLabel = this.addLabel("Stamp table", { x: stamps.west.x, z: stamps.west.z + .7 }, "map-label minor")
    this.addLabel("Stamp table", { x: stamps.east.x, z: stamps.east.z + .7 }, "map-label minor")
    this.taskArrow = this.makeWorldCue("task-arrow")
    this.workRing = this.makeWorldCue("station-progress")
    this.unchecked = this.makeWorldCue("unchecked-marker", "!")
    const points = dockWorkPoints(layout)
    this.dockMarkers = [points.unload, points.fishing].map((point) => {
      const label = this.makeWorldCue("dock-activity")
      const timer = document.createElement("span")
      timer.className = "dock-timer"
      const name = document.createElement("span")
      label.append(timer, name)
      return { label, timer, name, point }
    })
    this.resize = new ResizeObserver(() => this.resizeCanvas())
    this.resize.observe(container)
    this.resizeCanvas()
  }

  private makeBarrier(pier: Point) {
    const barrier = new Group()
    part(barrier, box, "#ff786e", [pier.x, .4, pier.z], [1.88, .15, .13])
    part(barrier, box, "#784447", [pier.x - .7, .22, pier.z], [.1, .45, .15])
    part(barrier, box, "#784447", [pier.x + .7, .22, pier.z], [.1, .45, .15])
    this.scene.add(barrier)
    return barrier
  }

  /** Water over the pier approach: a pale flat sheet with wave stripes, so the warning reads by shape as well as colour. */
  private makeTideMark(pier: Point) {
    const mark = new Group()
    const sheet = new Mesh(new PlaneGeometry(2.3, 1.7), this.tideSheet)
    sheet.rotation.x = -Math.PI / 2
    sheet.position.set(pier.x, .035, pier.z)
    mark.add(sheet)
    for (const offset of [-.45, 0, .45]) part(mark, box, "#e6f6ff", [pier.x, .045, pier.z + offset], [1.7, .012, .06])
    mark.visible = false
    this.scene.add(mark)
    return mark
  }

  /** A cross on a post in front of a jammed station. A shape, not a colour, so it reads without colour vision. */
  private makeJamMark(station: Point) {
    const mark = new Group()
    part(mark, box, "#5a3a1a", [station.x, .45, station.z + .85], [.1, .9, .1])
    for (const angle of [Math.PI / 4, -Math.PI / 4]) {
      const bar = part(mark, box, "#ffb454", [station.x, 1.05, station.z + .85], [.95, .16, .1])
      bar.rotation.z = angle
    }
    mark.visible = false
    this.scene.add(mark)
    return mark
  }

  private addLabel(text: string, position: Point, className = "map-label") {
    const label = document.createElement("span")
    label.className = className
    label.textContent = text
    label.setAttribute("aria-hidden", "true")
    this.container.append(label)
    // Station labels stay on screen: when a station is out of view, its label waits at the edge with an arrow.
    const entry = { label, position, edge: className === "map-label", side: "", width: 0, height: 0 }
    this.labels.push(entry)
    return entry
  }

  /** Shows or hides the cross and the "jammed" label text. Only touches the DOM when a station's state changes. */
  private showJams(jammed: readonly StationId[]) {
    for (const station of STATIONS) {
      const on = jammed.includes(station)
      this.jamMarks[station].visible = on
      if (on === this.jamShown.has(station)) continue
      if (on) this.jamShown.add(station)
      else this.jamShown.delete(station)
      const { entry, text } = this.jamLabels[station]
      entry.label.textContent = on ? text + " · jammed" : text
      entry.label.classList.toggle("jammed", on)
      // The label changes width, so it is measured again on the next pass.
      entry.width = 0
    }
  }

  /** Screen space covered by the HUD, in CSS pixels from the top and bottom of the map. */
  setInsets(top: number, bottom: number) {
    const next = { top: Math.round(top), bottom: Math.round(bottom) }
    if (next.top === this.insets.top && next.bottom === this.insets.bottom) return
    this.insets = next
    this.resizeCanvas()
  }

  private screen(x: number, y: number, z: number) {
    const point = this.projected.set(x, y, z).project(this.camera)
    return { left: (point.x + 1) / 2 * this.size.width, top: (1 - point.y) / 2 * this.size.height }
  }

  private makeWorldCue(className: string, text = "") {
    const cue = document.createElement("span")
    cue.className = "world-cue " + className
    cue.textContent = text
    cue.hidden = true
    cue.setAttribute("aria-hidden", "true")
    this.container.append(cue)
    return cue
  }

  private placeCue(element: HTMLElement, left: number, top: number) {
    element.style.transform = `translate(${left.toFixed(1)}px, ${top.toFixed(1)}px) translate(-50%, -50%)`
  }

  private updateTaskCues(frame: Frame, own: Point | null) {
    const { taskTarget: target, workProgress: work } = frame
    const topEdge = this.insets.top + 22
    const bottomEdge = Math.max(topEdge, this.size.height - this.insets.bottom - 22)
    const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
    const guiding = own && target && !within(own, target.point)
    this.taskArrow.hidden = !guiding
    if (!guiding && this.route) {
      this.route = undefined
      this.line.removeAttribute("points")
    }
    this.workRing.hidden = !work
    this.unchecked.hidden = !own || !frame.uncheckedCarry || !!work
    if (guiding) {
      if (!this.route || !within(own, this.route.from, .12) || !within(target.point, this.route.to, .01)) {
        this.route = { from: own, to: target.point, path: routeTo(own, target.point, this.layout) }
      }
      const path = this.route.path
      // Start beyond the gold ring to leave the controlled character clear.
      const first = path[0] ?? target.point
      const dx = first.x - own.x, dz = first.z - own.z
      const skip = Math.min(1, (dz < 0 ? 1.25 : .62) / Math.hypot(dx, dz))
      const points = [{ x: own.x + dx * skip, z: own.z + dz * skip }, ...path].map(p => {
        const { left, top } = this.screen(p.x, .065, p.z)
        return Math.round(left) + "," + Math.round(top)
      }).join(" ")
      if (this.line.getAttribute("points") !== points) this.line.setAttribute("points", points)
      const { left, top } = this.screen(first.x, path.length > 1 ? .4 : 1.2, first.z)
      const x = clamp(left, 22, this.size.width - 22)
      const y = clamp(top, topEdge, bottomEdge)
      this.placeCue(this.taskArrow, x, y)
      const angle = x === left && y === top ? 180 : Math.atan2(top - y, left - x) * 180 / Math.PI + 90
      this.taskArrow.style.setProperty("--arrow-angle", `${angle}deg`)
      this.taskArrow.dataset.blocked = String(Boolean(target.blocked))
    }
    if (work) {
      const { left, top } = this.screen(work.point.x, 1.45, work.point.z)
      this.placeCue(this.workRing, clamp(left, 22, this.size.width - 22), clamp(top, topEdge, bottomEdge))
      const fraction = clamp(1 - (work.end - performance.now()) / work.duration, 0, .995)
      this.workRing.style.setProperty("--work-progress", `${(100 * fraction).toFixed(1)}%`)
    }
    for (const [index, marker] of this.dockMarkers.entries()) {
      const cue = frame.dockCues?.[index]
      if (!cue) {
        marker.label.hidden = true
        continue
      }
      const { left, top } = this.screen(marker.point.x, .95, marker.point.z)
      marker.label.hidden = left < 45 || left > this.size.width - 45 || top < topEdge || top > bottomEdge
      if (marker.label.hidden) continue
      // Keep station badges above the player's head and away from the active route arrow.
      const nearby = own && within(own, marker.point)
      if (nearby || target && within(target.point, marker.point, .1)) {
        this.placeCue(marker.label, left, Math.max(topEdge, top - 42))
      } else this.placeCue(marker.label, left, top)
      if (marker.name.textContent !== cue.label) marker.name.textContent = cue.label
      marker.label.dataset.ready = String(cue.ready)
      if (cue.end !== undefined && cue.duration) {
        const remaining = Math.max(0, cue.end - performance.now())
        const fraction = clamp(1 - remaining / cue.duration, 0, .995)
        marker.timer.style.setProperty("--work-progress", `${(fraction * 100).toFixed(1)}%`)
        const text = String(Math.max(1, Math.ceil(remaining / 1000)))
        if (marker.timer.textContent !== text) marker.timer.textContent = text
      } else if (marker.timer.textContent !== "!") marker.timer.textContent = "!"
    }
    if (own && !this.unchecked.hidden) {
      const { left, top } = this.screen(own.x, .76, own.z)
      this.placeCue(this.unchecked, clamp(left + 23, 12, this.size.width - 12), clamp(top, topEdge, bottomEdge))
    }
  }

  private resizeCanvas() {
    const width = Math.max(1, this.container.clientWidth)
    const height = Math.max(1, this.container.clientHeight)
    this.size = { width, height }
    const aspect = width / height
    this.perspective = document.documentElement.dataset.camera === "perspective"
    this.camera = this.perspective ? this.persp : this.ortho
    this.groundScale = this.perspective ? Math.sin(PERSPECTIVE.pitch) : GROUND_SCALE
    // The view width depends on the screen shape; the height follows from the aspect ratio.
    this.viewWidth = aspect < .9 ? VIEW_WIDTH.portrait : height < SHORT_SCREEN ? VIEW_WIDTH.landscape : VIEW_WIDTH.desktop
    this.halfWidth = this.viewWidth / 2
    this.halfHeight = this.halfWidth / aspect
    this.ortho.left = -this.halfWidth
    this.ortho.right = this.halfWidth
    this.ortho.top = this.halfHeight
    this.ortho.bottom = -this.halfHeight
    this.persp.aspect = aspect
    this.snap = true
    this.placeCamera()
    this.renderer.setSize(width, height, false)
    this.placeLabels()
  }

  private placeCamera() {
    if (this.perspective) {
      const distance = this.halfHeight / Math.tan(PERSPECTIVE.fov * Math.PI / 360)
      this.camera.position.set(this.cameraX, distance * Math.sin(PERSPECTIVE.pitch),
        this.centerZ + distance * Math.cos(PERSPECTIVE.pitch))
    } else {
      this.camera.position.set(this.cameraX, CAMERA_HEIGHT, this.centerZ + CAMERA_BACK)
    }
    this.camera.lookAt(this.cameraX, 0, this.centerZ)
    this.camera.updateProjectionMatrix()
    this.camera.updateMatrixWorld()
  }

  /**
   * Places the station and map labels. Station labels have priority: when one is off screen it waits at
   * the edge of the clear band (below the HUD top bar) and stacks below another label it would cover.
   * Minor labels (Stamp table, Canal Walk, North Crossing) are hidden when they would sit under the
   * HUD, leave the screen or cover another label.
   */
  private placeLabels() {
    const { width, height } = this.size
    const taken = this.taken
    taken.length = 0
    const clearTop = this.insets.top
    for (const pass of [true, false]) {
      for (const entry of this.labels) {
        if (entry.edge !== pass) continue
        const { label, position } = entry
        if (!entry.width) {
          label.style.display = ""
          entry.width = label.offsetWidth + (entry.edge ? 16 : 0)
          entry.height = label.offsetHeight
        }
        let { left, top } = this.screen(position.x, .35, position.z)
        let side = ""
        const half = entry.width / 2 + 4
        if (entry.edge) {
          const highest = clearTop + entry.height * 1.15 + 4
          const lowest = height - this.insets.bottom - 4
          if (left < half) [side, left] = ["left", half]
          else if (left > width - half) [side, left] = ["right", width - half]
          if (top < highest) [side, top] = [side || "up", highest]
          else if (top > lowest && lowest > highest) [side, top] = [side || "down", lowest]
          // Several labels can wait at the same edge: stack them instead of printing over each other.
          const direction = top >= lowest ? -1 : 1
          while (side && top >= highest && top <= lowest && overlaps(taken, left, top, entry)) {
            top += direction * (entry.height + 3)
          }
        }
        // Label box, with the CSS anchor at the bottom centre (translate -50%, -115%).
        const box = { left: left - half + 4, right: left + half - 4, top: top - entry.height * 1.15, bottom: top - entry.height * .15 }
        const show = entry.edge ? top <= height - this.insets.bottom && box.top >= clearTop : (box.left >= 0 && box.right <= width && box.top >= clearTop && box.bottom <= height &&
          !taken.some((other) => box.left < other.right + 2 && box.right > other.left - 2 &&
            box.top < other.bottom + 2 && box.bottom > other.top - 2))
        const display = show ? "" : "none"
        if (label.style.display !== display) label.style.display = display
        if (!show) continue
        taken.push(box)
        if (side !== entry.side) {
          entry.side = side
          if (side) label.dataset.edge = side
          else delete label.dataset.edge
        }
        label.style.left = left + "px"
        label.style.top = top + "px"
      }
    }
  }

  /**
   * Bounded follow: the camera keeps its orientation, waits while the player stays inside a small dead
   * zone, then eases after them, clamped so the view never leaves the dock. If the view is larger
   * than the dock on an axis, that axis is centred instead.
   */
  private follow(own: Point | null, elapsedMs: number, still: boolean) {
    if (!own) return
    const { minX, maxX, minZ, maxZ } = this.layout.bounds
    const perPixel = 2 * this.halfHeight / this.size.height / this.groundScale
    const halfGround = this.halfHeight / this.groundScale
    const { top, bottom } = this.insets
    const limit = (low: number, high: number, value: number) =>
      low > high ? (low + high) / 2 : Math.max(low, Math.min(high, value))
    // Keep the player in the band between the HUD bars: shift the target by half the difference.
    const ownZ = own.z + (bottom - top) / 2 * perPixel
    let wantedX = this.cameraX
    let wantedZ = this.centerZ
    if (this.snap) {
      wantedX = own.x
      wantedZ = ownZ
    } else {
      const deadX = this.viewWidth * DEAD_ZONE_X
      if (own.x - wantedX > deadX) wantedX = own.x - deadX
      else if (wantedX - own.x > deadX) wantedX = own.x + deadX
      if (ownZ - wantedZ > DEAD_ZONE_Z) wantedZ = ownZ - DEAD_ZONE_Z
      else if (wantedZ - ownZ > DEAD_ZONE_Z) wantedZ = ownZ + DEAD_ZONE_Z
    }
    const goalX = limit(minX - EDGE.x + this.halfWidth, maxX + EDGE.x - this.halfWidth, wantedX)
    const goalZ = limit(minZ - EDGE.backZ + halfGround - top * perPixel,
      maxZ + EDGE.frontZ - halfGround + bottom * perPixel, wantedZ)
    const ease = still || this.snap ? 1 : 1 - Math.exp(-elapsedMs / FOLLOW_MS)
    this.snap = false
    const nextX = this.cameraX + (goalX - this.cameraX) * ease
    const nextZ = this.centerZ + (goalZ - this.centerZ) * ease
    if (Math.abs(nextX - this.cameraX) < .001 && Math.abs(nextZ - this.centerZ) < .001) return
    this.cameraX = nextX
    this.centerZ = nextZ
    this.placeCamera()
    this.placeLabels()
  }

  private avatar(slot: number, position: Point) {
    let avatar = this.avatars.get(slot)
    if (avatar) return avatar
    const { figure, rig } = buildAvatar(this.scene, slot)
    figure.position.set(position.x, 0, position.z)
    const tag = document.createElement("span")
    tag.className = "name-tag"
    tag.dir = "auto"
    tag.setAttribute("aria-hidden", "true")
    tag.style.setProperty("--player", playerColor(slot))
    this.container.append(tag)
    avatar = { figure, rig, tag, tagWidth: 0, phase: 0, last: { ...position }, yaw: 0, facing: 0, carrying: false }
    this.avatars.set(slot, avatar)
    return avatar
  }

  /** The station or crate the local player can use right now, so the ring matches the action button. */
  private focusTarget(own: Point, crates: CrateView[], ownSlot: number): Point | null {
    const carrying = crates.some((crate) => crate.carrier === ownSlot)
    if (!carrying) {
      return crates.find((crate) => crate.carrier === null && !crate.loaded && within(own, crate.position))
        ?.position ?? null
    }
    const { weighhouse, piers } = this.layout
    if (within(own, weighhouse)) return weighhouse
    return PIERS_LIST.map((pier) => piers[pier]).find((pier) => within(own, pier)) ?? null
  }

  /** Moves a name tag up in steps of one tag height until it covers no other tag, nor a label when asked to avoid them. */
  private stackTag(top: number, left: number, right: number, placed: { left: number; right: number; top: number }[],
                   avoidLabels: boolean, step = -19) {
    let next = top
    while (placed.some((tag) => left < tag.right + 3 && right > tag.left - 3 && Math.abs(next - tag.top) < 19) ||
      (avoidLabels && this.taken.some((box) => left < box.right + 3 && right > box.left - 3 &&
        next - 19 < box.bottom && next > box.top))) next += step
    return next
  }

  /** Shows the preview storehouse when data-scenery="preview"; builds it once, on first use. */
  private updateScenery() {
    const preview = document.documentElement.dataset.scenery === "preview"
    if (preview && !this.scenery) {
      this.scenery = buildWarehouse(this.layout)
      this.scene.add(this.scenery)
      this.previewScale = buildWeighhouse(this.layout.weighhouse)
      this.scene.add(this.previewScale)
    }
    if (this.scenery && this.scenery.visible !== preview) this.scenery.visible = preview
    if (this.previewScale) this.previewScale.visible = preview
    this.currentScale.visible = !preview
  }

  render(frame: Frame, elapsedMs: number) {
    const sortingText = frame.sorting ? "Sorting / Stamp" : "Stamp table"
    if (this.sortingLabel.label.textContent !== sortingText) {
      this.sortingLabel.label.textContent = sortingText
      this.sortingLabel.width = 0
    }
    const still = prefersReducedMotion()
    this.updateScenery()
    if ((document.documentElement.dataset.camera === "perspective") !== this.perspective) this.resizeCanvas()
    this.clock += elapsedMs
    for (const avatar of this.avatars.values()) {
      avatar.figure.visible = false
      avatar.tag.hidden = true
      avatar.carrying = false
    }
    for (const crate of frame.crates) {
      if (crate.carrier !== null) {
        const carrier = this.avatars.get(crate.carrier)
        if (carrier) carrier.carrying = true
      }
    }
    const shownBefore = this.crates.map((crate) => crate.visible)
    for (const crate of this.crates) if (crate) crate.visible = false
    this.marker.visible = false
    this.focus.visible = false
    const smoothing = Math.min(1, elapsedMs / 85)
    let own: Point | null = null

    for (const { slot, position } of frame.players) {
      const avatar = this.avatar(slot, position)
      const { figure, rig } = avatar
      figure.visible = true
      const jump = Math.hypot(position.x - figure.position.x, position.z - figure.position.z)
      const teleported = jump > TELEPORT_DISTANCE
      if (teleported && slot === frame.ownSlot) this.snap = true
      const amount = teleported || slot === frame.ownSlot ? 1 : smoothing
      figure.position.x += (position.x - figure.position.x) * amount
      figure.position.z += (position.z - figure.position.z) * amount

      // Face the direction of travel and keep that facing when stopped. The yaw eases along the
      // shorter arc; reduced motion, a respawn or a reconnect set it directly instead of spinning.
      const dx = figure.position.x - avatar.last.x
      const dz = figure.position.z - avatar.last.z
      const distance = Math.hypot(dx, dz)
      const moving = !teleported && elapsedMs > 0 && distance > elapsedMs * WALK_SPEED
      if (moving) avatar.facing = Math.atan2(dx, dz)
      if (avatar.yaw !== avatar.facing) {
        avatar.yaw = still ? avatar.facing : turnToward(avatar.yaw, avatar.facing, 1 - Math.exp(-elapsedMs / TURN_MS))
        if (Math.abs(avatar.yaw - avatar.facing) < .002) avatar.yaw = avatar.facing
        rig.body.rotation.y = avatar.yaw
      }
      avatar.phase = moving && !still ? avatar.phase + elapsedMs * .018 : 0
      poseCharacter(rig, avatar.phase, moving, avatar.carrying, still, this.clock)
      avatar.last.x = figure.position.x
      avatar.last.z = figure.position.z

      if (slot === frame.ownSlot) {
        own = { x: figure.position.x, z: figure.position.z }
        this.marker.visible = true
        this.marker.position.set(figure.position.x, .048, figure.position.z)
      }
    }

    this.follow(own, elapsedMs, still)
    this.updateTaskCues(frame, own)

    // Name tags for other players only: the gold ring already marks the local player,
    // and a tag above your own head would cover the crate you are walking towards.
    const placed: { left: number; right: number; top: number }[] = []
    for (const { slot } of frame.players) {
      const avatar = this.avatars.get(slot)
      const name = frame.names?.[slot]
      if (!avatar || !name || slot === frame.ownSlot) continue
      const { left: anchorLeft, top } = this.screen(avatar.figure.position.x, 1.2, avatar.figure.position.z)
      // Off screen or under the HUD top bar: no tag. Near a side edge: keep the tag inside the screen.
      if (anchorLeft < 0 || anchorLeft > this.size.width || top < this.insets.top || top > this.size.height + 20) continue
      avatar.tag.hidden = false
      if (avatar.tag.textContent !== name) {
        avatar.tag.textContent = name
        avatar.tagWidth = avatar.tag.offsetWidth
      }
      const margin = avatar.tagWidth / 2 + 3
      const left = this.size.width > margin * 2 ? Math.max(margin, Math.min(this.size.width - margin, anchorLeft)) : anchorLeft
      const labelLeft = left - avatar.tagWidth / 2
      const labelRight = left + avatar.tagWidth / 2
      // Step up past other name tags and past the map and station labels already on screen. If that
      // would push the tag under the HUD, try under the feet, then accept covering a label rather than losing the name.
      let labelTop = this.stackTag(top, labelLeft, labelRight, placed, true)
      if (labelTop - 19 < this.insets.top) {
        // No room above: put the tag under the feet instead.
        const feet = this.screen(avatar.figure.position.x, 0, avatar.figure.position.z).top + 20
        const below = this.stackTag(feet, labelLeft, labelRight, placed, true, 19)
        labelTop = below < this.size.height - 4 ? below : this.stackTag(top, labelLeft, labelRight, placed, false)
      }
      if (labelTop - 19 < this.insets.top) {
        avatar.tag.hidden = true
        continue
      }
      placed.push({ left: labelLeft, right: labelRight, top: labelTop })
      avatar.tag.style.transform = "translate(" + left.toFixed(1) + "px," + labelTop.toFixed(1) + "px) translate(-50%,-100%)"
    }

    for (const data of frame.crates) {
      const crate = this.crates[data.id] ??= buildCrate(this.scene, data.id)
      const avatar = data.carrier === null ? null : this.avatars.get(data.carrier)
      const carrier = avatar?.figure.visible ? avatar.figure : null

      // The server transfers stock directly to the carrier; a brief pop and ripple acknowledge it.
      if (frame.warehousePickup && this.rendered && carrier && !shownBefore[data.id] && !still) {
        this.pickups.set(data.id, this.clock)
        this.pickupAt = this.clock
      }
      // Animate a newly loaded crate onto its boat instead of making it vanish.
      if (data.loaded && !this.wasLoaded[data.id] && shownBefore[data.id] && !still) {
        const from = { x: crate.position.x, z: crate.position.z }
        const pier = PIERS_LIST.map((key) => this.layout.piers[key])
          .sort((a, b) => Math.hypot(a.x - from.x, a.z - from.z) - Math.hypot(b.x - from.x, b.z - from.z))[0]
        this.loading.set(data.id, { from, to: { x: pier.x, z: pier.z + BOAT_OFFSET_Z }, started: this.clock })
      }
      this.wasLoaded[data.id] = data.loaded

      const tween = this.loading.get(data.id)
      if (data.loaded && tween) {
        const t = Math.min(1, (this.clock - tween.started) / LOAD_MS)
        if (t >= 1) {
          this.loading.delete(data.id)
          continue
        }
        const ease = 1 - (1 - t) ** 3
        crate.visible = true
        crate.position.set(tween.from.x + (tween.to.x - tween.from.x) * ease, .5 + Math.sin(t * Math.PI) * .7,
          tween.from.z + (tween.to.z - tween.from.z) * ease)
        continue
      }

      crate.visible = !data.loaded && (data.carrier === null || carrier !== null)
      const west = crate.getObjectByName("dest-west")
      const east = crate.getObjectByName("dest-east")
      if (west) west.visible = data.destination === "west"
      if (east) east.visible = data.destination === "east"
      if (!crate.visible) continue
      if (carrier && avatar) {
        // Held in both hands in front of the chest, turned with the carrier.
        const facing = avatar.rig.body.rotation.y
        crate.position.set(carrier.position.x + Math.sin(facing) * .3, .26 + avatar.rig.body.position.y,
          carrier.position.z + Math.cos(facing) * .3)
        crate.rotation.y = facing
        const pickup = this.pickups.get(data.id)
        const progress = pickup === undefined || still ? 1 : Math.min(1, (this.clock - pickup) / 260)
        crate.scale.setScalar(.78 * (1 - (1 - progress) ** 3))
        if (progress >= 1) this.pickups.delete(data.id)
      } else {
        crate.position.set(data.position.x, 0, data.position.z)
        crate.rotation.y = 0
        crate.scale.setScalar(1)
      }
    }

    if (own) {
      const target = this.focusTarget(own, frame.crates, frame.ownSlot) ??
        (frame.warehousePickup && (frame.warehouseStock ?? 0) > 0 &&
          !frame.crates.some((crate) => crate.carrier === frame.ownSlot) && within(own, this.layout.warehouse)
          ? this.layout.warehouse : null)
      if (target) {
        this.focus.visible = true
        this.focus.position.set(target.x, .03, target.z)
        const pulse = still ? 1 : 1 + Math.sin(this.clock * .006) * .06
        this.focus.scale.setScalar(pulse)
      }
    }

    const pickupProgress = (this.clock - this.pickupAt) / 600
    this.pickupRing.visible = !still && pickupProgress >= 0 && pickupProgress < 1
    if (this.pickupRing.visible) {
      this.pickupRing.scale.setScalar(1 + pickupProgress)
      this.pickupRing.material.opacity = .8 * (1 - pickupProgress)
    }
    this.rendered = true
    if (!still) this.ripples.position.x = Math.sin(this.clock * .0004) * .35
    this.closed.west.visible = frame.closedPier === "west"
    this.closed.east.visible = frame.closedPier === "east"
    for (const pier of PIERS_LIST) {
      const mark = this.tideMarks[pier]
      mark.visible = frame.tide?.pier === pier
      // The sheet is fainter while the water is only rising, and fuller once the pier is closed.
      if (mark.visible) this.tideSheet.opacity = frame.tide?.stage === "closed" ? .42 : .22
    }
    this.showJams(frame.jammed ?? [])
    this.renderer.render(this.scene, this.camera)
  }

  dispose() {
    this.resize.disconnect()
    this.scene.traverse((object) => {
      if (object instanceof Mesh) {
        if (![box, cylinder, sphere, cone, ...characterGeometries].includes(object.geometry)) object.geometry.dispose()
        object.material.dispose()
      }
    })
    this.renderer.dispose()
    this.renderer.domElement.remove()
    this.trail.remove()
    this.taskArrow.remove()
    this.workRing.remove()
    this.unchecked.remove()
    for (const { label } of this.dockMarkers) label.remove()
    for (const { label } of this.labels) label.remove()
    for (const { tag } of this.avatars.values()) tag.remove()
  }
}
