import { useEffect, useRef, type ComponentProps } from "react"

type Props = Omit<ComponentProps<"dialog">, "onClose" | "onCancel"> & {
  /** Id of the element that names the dialog. */
  labelledBy: string
  onClose: () => void
  /** When false, Escape and backdrop clicks do nothing. */
  dismissible?: boolean
}

/**
 * Native modal dialog. The browser traps focus and makes the page behind it inert.
 * It opens on mount, closes on unmount, moves focus to [data-autofocus] and puts
 * focus back where it was when it closes.
 */
export function Modal({ labelledBy, onClose, dismissible = true, children, ...rest }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const node = dialog.current
    if (!node) return
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    if (!node.open) node.showModal()
    node.querySelector<HTMLElement>("[data-autofocus]")?.focus()
    return () => {
      if (node.open) node.close()
      if (opener?.isConnected) opener.focus()
    }
  }, [])

  return (
    <dialog ref={dialog} aria-labelledby={labelledBy} {...rest}
      onCancel={(event) => {
        event.preventDefault()
        if (dismissible) onClose()
      }}
      onClick={(event) => {
        if (dismissible && event.target === event.currentTarget) onClose()
      }}>
      {children}
    </dialog>
  )
}
