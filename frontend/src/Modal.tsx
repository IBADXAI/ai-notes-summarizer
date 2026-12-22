import { useEffect, useRef, type KeyboardEventHandler, type ReactNode } from 'react'
import { X } from 'lucide-react'

export default function Modal({
  title,
  close,
  children,
  size = 'wide',
  locked,
  onKeyDown,
}: {
  title: string
  close: () => void
  children: ReactNode
  size?: 'wide' | 'small' | 'study'
  locked?: boolean
  onKeyDown?: KeyboardEventHandler<HTMLDialogElement>
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    const previous = document.activeElement
    dialog.showModal()
    dialog.querySelector<HTMLElement>('[data-start-focus]')?.focus({ preventScroll: true })
    return () => {
      dialog.close()
      if (previous instanceof HTMLElement && previous.isConnected)
        previous.focus({ preventScroll: true })
    }
  }, [])
  return (
    <dialog
      ref={ref}
      className={'modal ' + size}
      aria-label={title}
      onKeyDown={onKeyDown}
      onCancel={(event) => {
        event.preventDefault()
        event.stopPropagation()
        if (!locked) close()
      }}
    >
      <header>
        <h2>{title}</h2>
        <button
          type="button"
          disabled={locked}
          onClick={close}
          className="icon-button"
          aria-label="Close"
        >
          <X />
        </button>
      </header>
      <div className="modal-body">{children}</div>
    </dialog>
  )
}
