import {
  BoxGeometry, CapsuleGeometry, ConeGeometry, CylinderGeometry, Group, Mesh, MeshLambertMaterial,
  SphereGeometry, TorusGeometry, type BufferGeometry,
} from "three"
import { playerLook, type Headwear, type PlayerLook } from "./ui/player-color"

/**
 * Procedural low-poly market worker. Same silhouette and animations for Crew and
 * Smuggler, so the model never reveals a role. Seats differ by colour and headwear,
 * matching the SVG portraits in ui/avatar.tsx.
 */

// Shared geometry: every avatar reuses these, so eight players add meshes, not buffers.
const geometry = {
  leg: new CapsuleGeometry(.07, .16, 3, 8),
  arm: new CapsuleGeometry(.052, .2, 3, 8),
  torso: new CylinderGeometry(.165, .21, .36, 12),
  belt: new TorusGeometry(.195, .024, 6, 18),
  head: new SphereGeometry(.17, 16, 12),
  eye: new SphereGeometry(.024, 6, 4),
  hand: new SphereGeometry(.05, 8, 6),
  dome: new SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2),
  ball: new SphereGeometry(1, 10, 8),
  cone: new ConeGeometry(1, 1, 16),
  disc: new CylinderGeometry(1, 1, 1, 20),
  ring: new TorusGeometry(1, .14, 6, 20),
  box: new BoxGeometry(1, 1, 1),
}
export const characterGeometries: BufferGeometry[] = Object.values(geometry)

const materials = new Map<string, MeshLambertMaterial>()
function paint(color: string) {
  let material = materials.get(color)
  if (!material) {
    material = new MeshLambertMaterial({ color })
    materials.set(color, material)
  }
  return material
}

const TROUSERS = "#3b3340"
const EYES = "#1b1512"
const BUCKLE = "#ffd58b"

/** Scales a #rrggbb colour. Used once per seat when the rig is built, never per frame. */
function shade(color: string, factor: number) {
  const channel = (offset: number) => Math.round(Math.min(255, parseInt(color.slice(offset, offset + 2), 16) * factor))
    .toString(16).padStart(2, "0")
  return "#" + channel(1) + channel(3) + channel(5)
}

function add(parent: Group, shape: BufferGeometry, color: string,
             position: [number, number, number], scale: [number, number, number] = [1, 1, 1]) {
  const mesh = new Mesh(shape, paint(color))
  mesh.position.set(...position)
  mesh.scale.set(...scale)
  parent.add(mesh)
  return mesh
}

export type CharacterRig = {
  /** Turns to face the walking direction and bobs. */
  body: Group
  torso: Mesh
  legs: [Group, Group]
  arms: [Group, Group]
}

function limb(parent: Group, x: number, y: number) {
  const pivot = new Group()
  pivot.position.set(x, y, 0)
  parent.add(pivot)
  return pivot
}

export function buildCharacter(slot: number): CharacterRig {
  const look = playerLook(slot)
  const body = new Group()

  // Flat wedge on the ground ahead of the feet. A shape cue that survives small sizes, where the
  // face is a few pixels wide. Same for every seat and role; purely cosmetic, no collider or reach.
  const wedge = add(body, geometry.cone, "#ffe7b0", [0, .045, .38], [.12, .24, .012])
  wedge.rotation.x = Math.PI / 2

  const legs = [-1, 1].map((side) => {
    const hip = limb(body, side * .085, .29)
    add(hip, geometry.leg, TROUSERS, [0, -.14, 0])
    // Long toe, short heel: the foot points the way the character faces.
    add(hip, geometry.box, "#2a2430", [0, -.275, .06], [.125, .05, .23])
    return hip
  }) as [Group, Group]

  // Wider than deep: the shoulders read from the front and the chest narrows from the side.
  const torso = add(body, geometry.torso, look.body, [0, .46, 0], [1.14, 1, .8])
  const belt = add(body, geometry.belt, look.accent, [0, .33, 0], [1.14, 1, .8])
  belt.rotation.x = Math.PI / 2
  add(body, geometry.box, BUCKLE, [0, .33, .172], [.07, .06, .03])
  const sash = add(body, geometry.box, look.accent, [0, .48, .15], [.055, .38, .02])
  sash.rotation.z = .62
  sash.rotation.x = -.12
  // Cloth pack on the back, same for every seat and role: it is the clearest rear cue.
  add(body, geometry.box, look.accent, [0, .47, -.19], [.25, .27, .11])
  add(body, geometry.box, shade(look.accent, .78), [0, .6, -.2], [.27, .07, .13])

  const arms = [-1, 1].map((side) => {
    const shoulder = limb(body, side * .215, .6)
    add(shoulder, geometry.arm, look.body, [0, -.13, 0])
    add(shoulder, geometry.hand, look.skin, [0, -.29, 0])
    return shoulder
  }) as [Group, Group]

  add(body, geometry.head, look.skin, [0, .8, 0])
  add(body, geometry.ball, look.skin, [-.168, .79, 0], [.03, .045, .036])
  add(body, geometry.ball, look.skin, [.168, .79, 0], [.03, .045, .036])
  add(body, geometry.ball, shade(look.skin, .9), [0, .788, .176], [.04, .036, .046])
  add(body, geometry.eye, EYES, [-.062, .822, .148], [1.3, 1.5, 1.3])
  add(body, geometry.eye, EYES, [.062, .822, .148], [1.3, 1.5, 1.3])
  // Hair (or scarf) wraps the back and sides of the head, so the face shows only from the front.
  add(body, geometry.head, look.headwear === "headscarf" ? look.hat : look.hair, [0, .81, -.028], [1.05, 1.01, 1.05])
  buildHeadwear(body, look)

  return { body, torso, legs, arms }
}

function buildHeadwear(head: Group, look: PlayerLook) {
  const hair = () => add(head, geometry.dome, look.hair, [0, .815, -.01], [.176, .15, .176])
  const builders: Record<Headwear, () => void> = {
    conical: () => {
      hair()
      add(head, geometry.cone, look.hat, [0, 1.0, 0], [.37, .2, .37])
      add(head, geometry.ring, "#b8974f", [0, .915, 0], [.3, .3, .3]).rotation.x = Math.PI / 2
    },
    headscarf: () => {
      add(head, geometry.dome, look.hat, [0, .8, -.01], [.188, .19, .192])
      add(head, geometry.ball, look.hat, [0, .84, -.18], [.06, .055, .05])
      add(head, geometry.box, look.hat, [.03, .74, -.19], [.05, .12, .02]).rotation.z = .25
    },
    cap: () => {
      hair()
      add(head, geometry.dome, look.hat, [0, .86, 0], [.18, .12, .18])
      add(head, geometry.box, "#22324f", [0, .865, .17], [.2, .022, .16])
      add(head, geometry.ball, "#ffd58b", [0, .985, 0], [.022, .022, .022])
    },
    bun: () => {
      add(head, geometry.dome, look.hair, [0, .815, -.01], [.18, .16, .18])
      add(head, geometry.ball, look.hair, [0, 1.0, -.03], [.075, .07, .075])
      add(head, geometry.ring, "#ffd58b", [0, .955, -.03], [.06, .06, .06]).rotation.x = Math.PI / 2
    },
    bucket: () => {
      hair()
      add(head, geometry.disc, look.hat, [0, .9, 0], [.27, .02, .27])
      add(head, geometry.disc, look.hat, [0, .95, 0], [.16, .12, .16])
      add(head, geometry.disc, "#2f4a2c", [0, .925, 0], [.163, .03, .163])
    },
    headband: () => {
      add(head, geometry.dome, look.hair, [0, .815, -.01], [.18, .16, .18])
      add(head, geometry.ring, look.hat, [0, .87, 0], [.172, .172, .172]).rotation.x = Math.PI / 2
    },
    beanie: () => {
      add(head, geometry.dome, look.hat, [0, .84, 0], [.182, .17, .182])
      add(head, geometry.disc, look.hat, [0, .845, 0], [.186, .055, .186])
      add(head, geometry.ball, "#fff3d8", [0, 1.02, 0], [.045, .045, .045])
    },
    sunhat: () => {
      hair()
      add(head, geometry.disc, look.hat, [0, .905, 0], [.33, .018, .33])
      add(head, geometry.disc, look.hat, [0, .95, 0], [.14, .1, .14])
      add(head, geometry.disc, "#a33d62", [0, .925, 0], [.143, .03, .143])
    },
  }
  builders[look.headwear]()
}

/**
 * Pose for one frame. `phase` advances while walking. Reduced motion keeps every pose
 * still except the carry pose, which carries information (the player holds a crate).
 */
export function poseCharacter(rig: CharacterRig, phase: number, moving: boolean, carrying: boolean,
                              still: boolean, clock: number) {
  const swing = moving && !still ? Math.sin(phase) : 0
  rig.legs[0].rotation.x = swing * .6
  rig.legs[1].rotation.x = -swing * .6
  if (carrying) {
    rig.arms[0].rotation.x = -1.2
    rig.arms[1].rotation.x = -1.2
    rig.arms[0].rotation.z = -.12
    rig.arms[1].rotation.z = .12
  } else {
    rig.arms[0].rotation.x = -swing * .5
    rig.arms[1].rotation.x = swing * .5
    rig.arms[0].rotation.z = -.06
    rig.arms[1].rotation.z = .06
  }
  rig.body.position.y = moving && !still ? Math.abs(Math.sin(phase)) * .035 : 0
  rig.torso.scale.y = still || moving ? 1 : 1 + Math.sin(clock * .003) * .012
}
