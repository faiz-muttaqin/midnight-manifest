import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react"
import { MOVE, type Point } from "../shared/world"
import { type Frame, MarketScene } from "./scene"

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
  advance: (mask: number, elapsed: number) => Frame
  onPosition: (position: Point) => void
  active: boolean
  interact: () => void
  actionLabel: string | null
  children?: ReactNode
}

export function WorldBoard(props: Props) {
  const container = useRef<HTMLDivElement>(null)
  const keys = useRef(new Set<string>())
  const touches = useRef(new Map<number, number>())
  const current = useRef(props)
  const [pressed, setPressed] = useState(0)
  const [problem, setProblem] = useState(false)
  current.current = props

  function touchMask() {
    return [...touches.current.values()].reduce((mask, value) => mask | value, 0)
  }

  function touchDown(event: PointerEvent<HTMLButtonElement>, direction: number) {
    if (!current.current.active) return
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    touches.current.set(event.pointerId, direction)
    setPressed(touchMask())
  }

  function touchUp(event: PointerEvent<HTMLButtonElement>) {
    touches.current.delete(event.pointerId)
    setPressed(touchMask())
  }

  useEffect(() => {
    let renderer: MarketScene | undefined
    try {
      if (container.current) renderer = new MarketScene(container.current)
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

    const clear = () => {
      keys.current.clear()
      touches.current.clear()
      setPressed(0)
      current.current.advance(0, 0)
    }
    const keyDown = (event: KeyboardEvent) => {
      if (!current.current.active || event.altKey || event.ctrlKey || event.metaKey) return
      if (event.target instanceof HTMLElement && event.target.matches("input,select,textarea,[contenteditable]")) return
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
      renderer?.dispose()
    }
  }, [])

  useEffect(() => {
    if (props.active) return
    keys.current.clear()
    touches.current.clear()
    setPressed(0)
  }, [props.active])

  return (
    <div className="board-wrap">
      <div className="market" ref={container} aria-label="Lantern Market game map">
        {problem && <p className="canvas-error" role="alert">The 3D map needs WebGL 2. Try a browser with hardware acceleration enabled.</p>}
        {props.children}
      </div>
      <div className="board-controls">
        <div className="direction-pad" aria-label="Movement controls">
          {controls.map(([name, icon, mask]) => (
            <button key={name} className={"direction direction-" + name.toLowerCase()}
              type="button" aria-label={"Move " + name.toLowerCase()} disabled={!props.active || problem}
              data-pressed={Boolean(pressed & mask)} onPointerDown={(event) => touchDown(event, mask)}
              onLostPointerCapture={touchUp} onPointerUp={touchUp} onPointerCancel={touchUp}>
              {icon}
            </button>
          ))}
        </div>
        <button className="primary interact" type="button" onClick={props.interact}
          disabled={!props.active || !props.actionLabel || problem}>
          {props.actionLabel ?? "Move to a station"} <kbd>E</kbd>
        </button>
      </div>
    </div>
  )
}
