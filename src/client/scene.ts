import {
  AmbientLight, BoxGeometry, Color, ConeGeometry, CylinderGeometry, DirectionalLight, Group,
  InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, OrthographicCamera, PlaneGeometry,
  Scene, SphereGeometry, TorusGeometry, Vector3, WebGLRenderer,
} from "three"
import { type CrateView, type Movement } from "../shared/protocol"
import { CRATES, OBSTACLES, PIERS, STAMPS, WEIGHHOUSE, type Pier, type Point } from "../shared/world"

const colors = ["#53d4aa", "#f3b36e", "#7eaef6", "#e685a5", "#ebd46d", "#a991e4", "#f38a76", "#92cbd5"]
export const playerColor = (slot: number) => colors[slot % colors.length]

export type Frame = {
  players: Movement[]
  crates: CrateView[]
  ownSlot: number
  closedPier?: Pier | null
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

function buildDock(scene: Scene) {
  const water = new Mesh(new PlaneGeometry(150, 150), new MeshBasicMaterial({ color: "#13474d" }))
  water.rotation.x = -Math.PI / 2
  water.position.y = -.62
  scene.add(water)
  part(scene, box, "#533f37", [0, -.29, 0], [20, .5, 12])
  const planks = new InstancedMesh(box, material("#fff"), 24)
  for (let index = 0; index < planks.count; index++) {
    const transform = new Matrix4().makeScale(19.9, .12, .47)
    transform.setPosition(0, -.08, (index - 11.5) * .5)
    planks.setMatrixAt(index, transform)
    planks.setColorAt(index, new Color(["#b27951", "#a9714e", "#ac7350", "#ba8258"][index % 4]))
  }
  scene.add(planks)

  const posts = new InstancedMesh(cylinder, material("#73553c"), 20)
  for (let index = 0; index < posts.count; index++) {
    const alongFront = index < 16
    const x = alongFront ? ((index % 8) - 3.5) * 2.65 : index < 18 ? -9.75 : 9.75
    const z = alongFront ? index < 8 ? -5.85 : 5.85 : (index % 2 === 0 ? -2.2 : 2.2)
    const transform = new Matrix4().makeScale(.1, 1.25, .1)
    transform.setPosition(x, .12, z)
    posts.setMatrixAt(index, transform)
  }
  scene.add(posts)

  const ripples = new InstancedMesh(box, material("#29747a"), 22)
  for (let index = 0; index < ripples.count; index++) {
    const x = (index % 11 - 5) * 2.8
    const z = index < 11 ? -7 - (index % 3) * .7 : 7 + (index % 3) * .7
    const transform = new Matrix4().makeScale(1.1 + (index % 3) * .3, .012, .07)
    transform.setPosition(x, -.59, z)
    ripples.setMatrixAt(index, transform)
  }
  scene.add(ripples)

  for (const obstacle of OBSTACLES) {
    part(scene, box, "#805238", [obstacle.x, .36, obstacle.z], [obstacle.w, .72, obstacle.d])
    part(scene, box, "#c08851", [obstacle.x, .73, obstacle.z], [obstacle.w + .04, .1, obstacle.d + .05])
  }
}

function lantern(scene: Scene, x: number, z: number) {
  part(scene, cylinder, "#744e3a", [x, .75, z], [.065, 1.5, .065])
  const lamp = new Mesh(new BoxGeometry(.28, .28, .28), new MeshBasicMaterial({ color: "#ffd58b" }))
  lamp.position.set(x, 1.45, z)
  lamp.rotation.y = Math.PI / 4
  scene.add(lamp)
}

function buildStations(scene: Scene) {
  for (const [index, pier] of (["west", "east"] as const).entries()) {
    const { x, z } = PIERS[pier]
    const stamp = STAMPS[pier]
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

  const x = WEIGHHOUSE.x
  const z = WEIGHHOUSE.z
  part(scene, box, "#336d6a", [x, .05, z], [2.04, .1, 1.3])
  part(scene, box, "#c39759", [x, .35, z - .37], [1.25, .68, .52])
  part(scene, cylinder, "#ffde9c", [x, .84, z - .37], [.25, .12, .25]).rotation.x = Math.PI / 2
  lantern(scene, x - 1, z - .4)
  lantern(scene, -3.9, -4.35)
  lantern(scene, 3.9, -4.35)
}

function buildAvatar(scene: Scene, slot: number) {
  const figure = new Group()
  const shadow = new Mesh(new SphereGeometry(1, 12, 6), new MeshBasicMaterial({ color: "#583b32" }))
  shadow.position.y = .025
  shadow.scale.set(.35, .025, .27)
  figure.add(shadow)
  const color = playerColor(slot)
  part(figure, cylinder, color, [0, .42, 0], [.235, .53, .195])
  part(figure, sphere, "#eac298", [0, .79, .015], [.19, .19, .17])
  part(figure, cone, "#eece80", [0, .98, 0], [.315, .22, .275])
  part(figure, box, "#efe5c3", [0, .53, .194], [.29, .1, .035])
  scene.add(figure)
  return figure
}

function buildCrate(scene: Scene, index: number) {
  const crate = new Group()
  const accent = ["#ffd07c", "#f0a7aa", "#aaddda"][index]
  part(crate, box, "#c29163", [0, .29, 0], [.55, .54, .48])
  part(crate, box, "#815536", [0, .32, .25], [.56, .095, .045])
  part(crate, index === 2 ? cylinder : index === 1 ? cone : box, accent,
    [0, .572, 0], index === 0 ? [.21, .025, .21] : [.136, .021, .136])
  scene.add(crate)
  return crate
}

export class MarketScene {
  private scene = new Scene()
  private renderer: WebGLRenderer
  private camera = new OrthographicCamera()
  private avatars = new Map<number, Group>()
  private crates: Group[]
  private marker = new Mesh(new TorusGeometry(.43, .031, 6, 24), new MeshBasicMaterial({ color: "#fbe28e" }))
  private labels: { label: HTMLSpanElement; position: Point }[] = []
  private closed: Record<Pier, Group>
  private size = { width: 1, height: 1 }
  private resize: ResizeObserver

  constructor(private container: HTMLElement) {
    this.renderer = new WebGLRenderer({ antialias: true, powerPreference: "low-power" })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5))
    this.renderer.domElement.setAttribute("aria-hidden", "true")
    container.prepend(this.renderer.domElement)
    this.scene.background = new Color("#13474d")
    this.scene.add(new AmbientLight("#bcd9f0", 1.56))
    const sun = new DirectionalLight("#ffe1a4", 2.05)
    sun.position.set(-5, 12, -6)
    this.scene.add(sun)
    this.camera.position.set(0, 17, 20)
    this.camera.lookAt(0, 0, .3)
    this.camera.near = .1
    this.camera.far = 90
    buildDock(this.scene)
    buildStations(this.scene)
    this.crates = CRATES.map((_, index) => buildCrate(this.scene, index))
    this.marker.rotation.x = -Math.PI / 2
    this.scene.add(this.marker)
    this.closed = { west: this.makeBarrier(PIERS.west), east: this.makeBarrier(PIERS.east) }
    this.addLabel("Warehouse", { x: 0, z: -4.6 })
    this.addLabel("Weighhouse", WEIGHHOUSE)
    this.addLabel("West Pier", PIERS.west)
    this.addLabel("East Pier", PIERS.east)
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

  private addLabel(text: string, position: Point) {
    const label = document.createElement("span")
    label.className = "map-label"
    label.textContent = text
    label.setAttribute("aria-hidden", "true")
    this.container.append(label)
    this.labels.push({ label, position })
  }

  private resizeCanvas() {
    const width = Math.max(1, this.container.clientWidth)
    const height = Math.max(1, this.container.clientHeight)
    this.size = { width, height }
    const aspect = width / height
    const halfHeight = Math.max(7.65, 12.35 / aspect)
    this.camera.left = -halfHeight * aspect
    this.camera.right = halfHeight * aspect
    this.camera.top = halfHeight
    this.camera.bottom = -halfHeight
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(width, height, false)
    for (const { label, position } of this.labels) {
      const point = new Vector3(position.x, .35, position.z).project(this.camera)
      label.style.left = (point.x + 1) / 2 * this.size.width + "px"
      label.style.top = (1 - point.y) / 2 * this.size.height + "px"
    }
  }

  render(frame: Frame, elapsedMs: number) {
    for (const avatar of this.avatars.values()) avatar.visible = false
    for (const crate of this.crates) crate.visible = false
    this.marker.visible = false
    const smoothing = Math.min(1, elapsedMs / 85)
    for (const { slot, position } of frame.players) {
      let avatar = this.avatars.get(slot)
      if (!avatar) {
        avatar = buildAvatar(this.scene, slot)
        avatar.position.set(position.x, 0, position.z)
        this.avatars.set(slot, avatar)
      }
      avatar.visible = true
      const amount = slot === frame.ownSlot ? 1 : smoothing
      avatar.position.x += (position.x - avatar.position.x) * amount
      avatar.position.z += (position.z - avatar.position.z) * amount
      if (slot === frame.ownSlot) {
        this.marker.visible = true
        this.marker.position.set(avatar.position.x, .048, avatar.position.z)
      }
    }

    for (const data of frame.crates) {
      const crate = this.crates[data.id]
      const carrier = data.carrier === null ? null : this.avatars.get(data.carrier)
      crate.visible = !data.loaded && (data.carrier === null || carrier?.visible === true)
      if (crate.visible) {
        crate.position.set(carrier?.position.x ?? data.position.x, carrier ? .47 : 0,
          (carrier?.position.z ?? data.position.z) + (carrier ? .36 : 0))
      }
    }
    this.closed.west.visible = frame.closedPier === "west"
    this.closed.east.visible = frame.closedPier === "east"
    this.renderer.render(this.scene, this.camera)
  }

  dispose() {
    this.resize.disconnect()
    this.scene.traverse((object) => {
      if (object instanceof Mesh) {
        if (![box, cylinder, sphere, cone].includes(object.geometry)) object.geometry.dispose()
        object.material.dispose()
      }
    })
    this.renderer.dispose()
    this.renderer.domElement.remove()
    for (const { label } of this.labels) label.remove()
  }
}
