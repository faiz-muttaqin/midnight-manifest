import { Children, isValidElement, useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react"

type Option = { value: string; label: ReactNode; disabled: boolean }
type Props = {
  id?: string
  value: string | number
  disabled?: boolean
  "aria-label"?: string
  "aria-describedby"?: string
  children: ReactNode
  onChange: (value: string) => void
}

/** A compact in-app listbox with the same keyboard and label behavior as the lobby fields. */
export function InAppSelect({ id, value, disabled, children, onChange, ...aria }: Props) {
  const generatedId = useId()
  const listId = generatedId + "-list"
  const root = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const options: Option[] = Children.toArray(children).flatMap((child) => {
    if (!isValidElement<{ value: string | number; children: ReactNode; disabled?: boolean }>(child)) return []
    return [{ value: String(child.props.value), label: child.props.children, disabled: !!child.props.disabled }]
  })
  const selected = options.findIndex((option) => option.value === String(value))

  useEffect(() => {
    if (!open) return
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false)
    }
    document.addEventListener("pointerdown", outside)
    return () => document.removeEventListener("pointerdown", outside)
  }, [open])

  useEffect(() => {
    if (disabled) setOpen(false)
  }, [disabled])

  useEffect(() => {
    if (open) document.getElementById(listId + "-" + active)?.scrollIntoView({ block: "nearest" })
  }, [open, active, listId])

  function show() {
    if (disabled || !options.length) return
    setActive(Math.max(0, selected))
    setOpen(true)
  }

  function choose(index: number) {
    const option = options[index]
    if (!option || option.disabled) return
    setOpen(false)
    if (option.value !== String(value)) onChange(option.value)
  }

  function keyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === "Escape") {
      if (open) { event.preventDefault(); event.stopPropagation(); setOpen(false) }
      return
    }
    if (event.key === "Tab") { setOpen(false); return }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault()
      if (!open) { show(); return }
      const direction = event.key === "ArrowDown" ? 1 : -1
      let next = active
      for (let count = 0; count < options.length; count++) {
        next = (next + direction + options.length) % options.length
        if (!options[next].disabled) { setActive(next); break }
      }
      return
    }
    if (open && (event.key === "Home" || event.key === "End")) {
      event.preventDefault()
      const indexes = options.map((_, index) => index)
      if (event.key === "End") indexes.reverse()
      const next = indexes.find((index) => !options[index].disabled)
      if (next !== undefined) setActive(next)
      return
    }
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault()
      if (open) choose(active)
      else show()
    }
  }

  return (
    <div className="in-app-select" ref={root}>
      <button id={id} type="button" className="select-trigger" role="combobox" disabled={disabled}
        aria-expanded={open} aria-haspopup="listbox" aria-controls={open ? listId : undefined}
        aria-activedescendant={open ? listId + "-" + active : undefined}
        aria-label={aria["aria-label"]} aria-describedby={aria["aria-describedby"]}
        onClick={() => open ? setOpen(false) : show()} onKeyDown={keyDown}>
        <span>{options[selected]?.label ?? "Choose an option"}</span>
        <span className="select-chevron" aria-hidden="true">{open ? "⌃" : "⌄"}</span>
      </button>
      {open && (
        <div className="select-options" id={listId} role="listbox" aria-label={aria["aria-label"]} aria-labelledby={aria["aria-label"] ? undefined : id}>
          {options.map((option, index) => (
            <div key={option.value} id={listId + "-" + index} className="select-option" role="option"
              aria-selected={index === selected} aria-disabled={option.disabled || undefined}
              data-active={index === active || undefined}
              onMouseMove={() => setActive(index)}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => choose(index)}>
              <span>{option.label}</span><span className="select-check" aria-hidden="true">{index === selected ? "✓" : ""}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
