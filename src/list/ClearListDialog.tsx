import { useEffect, useId, useRef, type KeyboardEvent } from 'react'

interface Props {
  /** How many items will be removed. */
  count: number
  onConfirm: () => void
  onClose: () => void
}

/** "Clear the whole list?" modal. Cancel has focus first; Escape closes; Tab stays inside. */
export function ClearListDialog({ count, onConfirm, onClose }: Props) {
  const titleId = useId()
  const box = useRef<HTMLDivElement>(null)
  const cancel = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    cancel.current?.focus()
    return () => opener?.focus()
  }, [])

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      e.stopPropagation()
      onClose()
      return
    }
    if (e.key !== 'Tab' || !box.current) return
    const buttons = [...box.current.querySelectorAll<HTMLElement>('button')]
    const first = buttons[0]
    const last = buttons[buttons.length - 1]
    if (!first || !last) return
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault()
      first.focus()
    }
  }

  return (
    <div className="confirm-scrim" onClick={onClose}>
      <div
        ref={box}
        className="confirm-box"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onKeyDown={onKeyDown}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id={titleId}>Clear the whole list?</h2>
        <p>
          This removes all {count} {count === 1 ? 'item' : 'items'} from every store, for everyone
          in the family. You can undo it for 5 seconds.
        </p>
        <div className="confirm-actions">
          <button type="button" ref={cancel} onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="danger" onClick={onConfirm}>
            Clear list
          </button>
        </div>
      </div>
    </div>
  )
}
