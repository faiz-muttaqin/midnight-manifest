import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react"
import { MOVE, type MarketLayout, type Point } from "../shared/world"
import { type Frame, MarketScene } from "./scene"
import { useTouchControls } from "./settings"
import { STICK_RADIUS, StickTracker } from "./ui/stick"

const keyMask: Record<string, number> = {
  ArrowUp: MOVE.up, KeyW: MOVE.up,
  ArrowDown: MOVE.down, KeyS: MOVE.down,
  ArrowLeft: MOVE.left, KeyA: MOVE.left,
  ArrowRight: MOVE.right, KeyD: MOVE.right,
}

const controls = [
  ["Up", "↑", MOVE.up],
  ["Left", "←", MOVE.left],
  ["Down", "↓", MOVE.down],
  ["Right", "→", MOVE.right],
] as const

type Props = {
  layout?: MarketLayout
  advance: (mask: number, elapsed: number) => Frame
  onPosition: (position: Point) => void
  active: boolean
  interact: () => void
  /** HUD drawn over the map. Its wrapper lets pointer events through. */
  overlay?: ReactNode
  /** Objective and held crate, in the tray. */
  info?: ReactNode
  /** Primary buttons, on the right of the tray. */
  side?: ReactNode
}

const clampTo = (value: number, low: number, high: number) => Math.min(Math.max(value, low), Math.max(low, high))

/**
 * Best-effort pointer capture. It can throw when the pointer has already ended (a very
 * quick tap on Android) or in some embedded browsers; movement still works without it.
 */
function capture(element: Element, pointerId: number) {
  try {
    element.setPointerCapture(pointerId)
  } catch {
    // Without capture the element still receives moves while the finger stays on it.
  }
}

export function WorldBoard(props: Props) {
  const { layout } = props
  const container = useRef<HTMLDivElement>(null)
  const keys = useRef(new Set<string>())
  /** Active touch pointers by id: D-pad buttons and the joystick each hold one entry. */
  const touches = useRef(new Map<number, number>())
  const stick = useRef({ id: null as number | null, x: 0, y: 0, tracker: new StickTracker() })
  const knob = useRef<HTMLDivElement>(null)
  const current = useRef(props)
  const [pressed, setPressed] = useState(0)
  const [problem, setProblem] = useState(false)
  const [origin, setOrigin] = useState<{ x: number; y: number } | null>(null)
  const touch = useTouchControls()
  current.current = props

  function touchMask() {
    return [...touches.current.values()].reduce((mask, value) => mask | value, 0)
  }

  function touchDown(event: PointerEvent<HTMLButtonElement>, direction: number) {
    if (!current.current.active) return
    event.preventDefault()
    capture(event.currentTarget, event.pointerId)
    touches.current.set(event.pointerId, direction)
    setPressed(touchMask())
  }

  function touchUp(event: PointerEvent<HTMLButtonElement>) {
    touches.current.delete(event.pointerId)
    setPressed(touchMask())
  }

  function releaseStick(pointerId?: number) {
    const state = stick.current
    if (state.id === null || (pointerId !== undefined && pointerId !== state.id)) return
    touches.current.delete(state.id)
    state.id = null
    state.tracker.reset()
    setOrigin(null)
  }

  function stickDown(event: PointerEvent<HTMLDivElement>) {
    const state = stick.current
    if (!current.current.active || state.id !== null) return
    if (event.pointerType === "mouse" && event.button !== 0) return
    event.preventDefault()
    const zone = event.currentTarget
    const rect = zone.getBoundingClientRect()
    const x = clampTo(event.clientX - rect.left, STICK_RADIUS, rect.width - STICK_RADIUS)
    const y = clampTo(event.clientY - rect.top, STICK_RADIUS, rect.height - STICK_RADIUS)
    capture(zone, event.pointerId)
    state.id = event.pointerId
    state.x = rect.left + x
    state.y = rect.top + y
    state.tracker.reset()
    touches.current.set(event.pointerId, 0)
    setOrigin({ x, y })
  }

  function stickMove(event: PointerEvent<HTMLDivElement>) {
    const state = stick.current
    if (event.pointerId !== state.id) return
    const dx = event.clientX - state.x
    const dy = event.clientY - state.y
    touches.current.set(state.id, state.tracker.mask(dx, dy))
    const distance = Math.hypot(dx, dy)
    const scale = distance > STICK_RADIUS ? STICK_RADIUS / distance : 1
    if (knob.current) knob.current.style.transform = "translate(" + dx * scale + "px," + dy * scale + "px)"
  }

  function stickUp(event: PointerEvent<HTMLDivElement>) {
    releaseStick(event.pointerId)
  }

  useEffect(() => {
    let renderer: MarketScene | undefined
    try {
      if (container.current) renderer = new MarketScene(container.current, layout)
    } catch {
      setProblem(true)
    }

    let previous = performance.now()
    let lastPosition = 0
    let frame = 0
    const animate = (now: number) => {
      const { advance, onPosition, active } = current.current
      const mask = !active || document.hidden ? 0 : touchMask() |
        [...keys.current].reduce((value, key) => value | keyMask[key], 0)
      const ms = Math.min(50, now - previous)
      const world = advance(mask, ms)
      renderer?.render(world, ms)
      const local = world.players.find((player) => player.slot === world.ownSlot)
      if (local && now - lastPosition >= 90) {
        onPosition(local.position)
        lastPosition = now
      }
      previous = now
      frame = requestAnimationFrame(animate)
    }
    frame = requestAnimationFrame(animate)

    // Tell the scene how much of the map the HUD covers, so it can keep the player and the
    // stations they walk to clear of the top bar and of the action buttons over the map.
    const shift = container.current?.closest(".shift")
    const measure = () => {
      const world = container.current?.getBoundingClientRect()
      if (!world || !shift) return
      const top = shift.querySelector(".hud-top")?.getBoundingClientRect()
      const side = shift.querySelector(".tray-side")?.getBoundingClientRect()
      const overlaid = side && side.height > 0 && side.top < world.bottom - 1
      renderer?.setInsets(top ? Math.max(0, top.bottom - world.top) : 0,
        overlaid ? Math.max(0, world.bottom - side.top) : 0)
    }
    const insets = new ResizeObserver(measure)
    if (shift) {
      insets.observe(shift)
      for (const element of shift.querySelectorAll(".hud-top, .shift-tray")) insets.observe(element)
    }
    measure()

    const clear = () => {
      keys.current.clear()
      touches.current.clear()
      releaseStick()
      setPressed(0)
      current.current.advance(0, 0)
    }
    const keyDown = (event: KeyboardEvent) => {
      if (!current.current.active || event.altKey || event.ctrlKey || event.metaKey) return
      if (event.target instanceof HTMLElement && event.target.matches("input,select,textarea,[contenteditable],[role=combobox]")) return
      if (event.code in keyMask) {
        keys.current.add(event.code)
        event.preventDefault()
      }
      if (event.code === "KeyE" && !event.repeat) current.current.interact()
    }
    const keyUp = (event: KeyboardEvent) => keys.current.delete(event.code)
    window.addEventListener("keydown", keyDown)
    window.addEventListener("keyup", keyUp)
    window.addEventListener("blur", clear)
    document.addEventListener("visibilitychange", clear)
    return () => {
      window.removeEventListener("keydown", keyDown)
      window.removeEventListener("keyup", keyUp)
      window.removeEventListener("blur", clear)
      document.removeEventListener("visibilitychange", clear)
      cancelAnimationFrame(frame)
      insets.disconnect()
      renderer?.dispose()
    }
  }, [layout])

  useEffect(() => {
    if (props.active) return
    keys.current.clear()
    touches.current.clear()
    releaseStick()
    setPressed(0)
  }, [props.active])

  return (
    <div className="shift" data-touch={touch.visible} onContextMenu={(event) => event.preventDefault()}>
      <div className="shift-world">
        <div className="market" ref={container} aria-label="Lantern Market game map">
          {problem && <p className="canvas-error" role="alert">The 3D map needs WebGL 2. Try a browser with hardware acceleration enabled.</p>}
        </div>
        {props.overlay}
      </div>
      <div className="shift-tray">
        <div className="tray-info">
          {props.info}
          {touch.keyboard && <small className="keys-hint">WASD or arrow keys to move · E to interact</small>}
        </div>
        {touch.visible && (
          <div className="move-zone">
            {touch.mode === "joystick" ? (
              <div className="stick-zone" aria-hidden="true" onPointerDown={stickDown} onPointerMove={stickMove}
                onPointerUp={stickUp} onPointerCancel={stickUp} onLostPointerCapture={stickUp}>
                {origin ? (
                  <div className="stick-base" style={{ left: origin.x, top: origin.y }}>
                    <div className="stick-knob" ref={knob} />
                  </div>
                ) : <span className="stick-hint">Drag to move</span>}
              </div>
            ) : (
              <div className="direction-pad" role="group" aria-label="Movement controls">
                {controls.map(([name, icon, mask]) => (
                  <button key={name} className={"direction direction-" + name.toLowerCase()}
                    type="button" aria-label={"Move " + name.toLowerCase()} disabled={!props.active || problem}
                    data-pressed={Boolean(pressed & mask)} onPointerDown={(event) => touchDown(event, mask)}
                    onLostPointerCapture={touchUp} onPointerUp={touchUp} onPointerCancel={touchUp}>
                    {icon}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
        <div className="tray-side">{props.side}</div>
      </div>
    </div>
  )
}
