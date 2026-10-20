import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { reducedMotion } from './motion'

export interface SheetApi {
  close: () => void
}

const FOCUSABLE = 'button:not([disabled]), input:not([disabled]), select:not([disabled]), a[href]'

/**
 * Modal bottom sheet. `close()` plays the exit animation and then calls `onClose`.
 * Do the write first, then `close()`. Never put a write in `onClose`.
 */
export function Sheet({
  labelledBy,
  onClose,
  role = 'dialog',
  initialFocus,
  className,
  children,
}: {
  labelledBy: string
  onClose: () => void
  role?: 'dialog' | 'alertdialog'
  initialFocus?: string
  className?: string
  children: (api: SheetApi) => ReactNode
}) {
  const panel = useRef<HTMLDivElement>(null)
  const [closing, setClosing] = useState(false)
  const done = useRef(false)
  const closeRef = useRef(onClose)
  useEffect(() => {
    closeRef.current = onClose
  })

  const [ended, setEnded] = useState(false)
  const close = useCallback(() => setClosing(true), [])

  // After close(): call onClose when the exit animation ends (300 ms fallback), or at once with reduced motion.
  useEffect(() => {
    if (!closing || done.current) return
    const finish = () => {
      if (done.current) return
      done.current = true
      closeRef.current()
    }
    if (ended || reducedMotion()) {
      finish()
      return
    }
    const timer = window.setTimeout(finish, 300)
    return () => window.clearTimeout(timer)
  }, [closing, ended])

  // Focus on open, give focus back on close.
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    const el = panel.current
    const target =
      (initialFocus ? el?.querySelector<HTMLElement>(initialFocus) : null) ??
      el?.querySelector<HTMLElement>(FOCUSABLE) ??
      el
    target?.focus()
    return () => {
      if (opener?.isConnected) opener.focus()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only on open
  }, [])

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      e.stopPropagation()
      close()
      return
    }
    if (e.key !== 'Tab' || !panel.current) return
    const items = [...panel.current.querySelectorAll<HTMLElement>(FOCUSABLE)]
    const first = items[0]
    const last = items[items.length - 1]
    if (!first || !last) return
    const active = document.activeElement
    if (e.shiftKey && (active === first || active === panel.current)) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && active === last) {
      e.preventDefault()
      first.focus()
    }
  }

  return (
    <div className={closing ? 'ui-scrim closing' : 'ui-scrim'} onClick={close}>
      <div
        ref={panel}
        className={['ui-sheet', className, closing ? 'closing' : ''].filter(Boolean).join(' ')}
        role={role}
        aria-modal="true"
        aria-labelledby={labelledBy}
        tabIndex={-1}
        onKeyDown={onKeyDown}
        onClick={(e) => e.stopPropagation()}
        onAnimationEnd={(e) => {
          if (closing && e.target === e.currentTarget) setEnded(true)
        }}
      >
        <span className="ui-grab" aria-hidden="true" />
        {children({ close })}
      </div>
    </div>
  )
}
