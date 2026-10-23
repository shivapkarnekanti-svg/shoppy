import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { Icon } from './icons'
import { reducedMotion } from './motion'

export interface ToastMsg {
  /** A new id is a new toast: it restarts the timer and the countdown bar. */
  id: number
  text: string
  action?: { label: string; run: () => void }
  /** Optional second button, shown before the main action. */
  extra?: { label: string; run: () => void }
}

const EXIT_MS = 150

/** Toast with a countdown bar. The timer pauses while it is hovered or has focus. */
export function UndoToast({
  toast,
  onDone,
  ms = 8000,
  className,
}: {
  toast: ToastMsg | null
  onDone: () => void
  ms?: number
  className?: string
}) {
  if (!toast) return null
  return <ToastBody key={toast.id} toast={toast} onDone={onDone} ms={ms} className={className} />
}

function ToastBody({
  toast,
  onDone,
  ms,
  className,
}: {
  toast: ToastMsg
  onDone: () => void
  ms: number
  className?: string
}) {
  const [paused, setPaused] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const remaining = useRef(ms)
  const exitTimer = useRef<number | undefined>(undefined)
  const doneRef = useRef(onDone)
  useEffect(() => {
    doneRef.current = onDone
  })

  const leave = useCallback(() => {
    if (exitTimer.current !== undefined) return
    setLeaving(true)
    exitTimer.current = window.setTimeout(() => doneRef.current(), reducedMotion() ? 0 : EXIT_MS)
  }, [])

  useEffect(() => () => window.clearTimeout(exitTimer.current), [])

  useEffect(() => {
    if (paused || leaving) return
    const startedAt = Date.now()
    const timer = window.setTimeout(leave, remaining.current)
    return () => {
      window.clearTimeout(timer)
      remaining.current = Math.max(0, remaining.current - (Date.now() - startedAt))
    }
  }, [paused, leaving, leave])

  const style = { '--undo-ms': `${ms}ms` } as CSSProperties
  return (
    <div
      className={['ui-toast', className, leaving ? 'leaving' : ''].filter(Boolean).join(' ')}
      role="status"
      style={style}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <span className="ui-toast-text">{toast.text}</span>
      {toast.extra && (
        <button
          type="button"
          className="ui-toast-action"
          onClick={() => {
            toast.extra?.run()
            leave()
          }}
        >
          {toast.extra.label}
        </button>
      )}
      {toast.action && (
        <button
          type="button"
          className="ui-toast-action"
          onClick={() => {
            toast.action?.run()
            leave()
          }}
        >
          {toast.action.label}
        </button>
      )}
      <button type="button" className="ui-toast-x" aria-label="Dismiss" onClick={leave}>
        <Icon name="close" size={20} />
      </button>
    </div>
  )
}
