import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { Icon } from '../ui/icons'
import { PressTracker } from './useLongPressDrag'
import './addButton.css'

/** Sliding left by more than this many px while holding cancels the recording. */
export const CANCEL_SLIDE_PX = 72

const clock = (ms: number) => {
  const s = Math.floor(ms / 1000)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

interface Props {
  /** The box has text in it. */
  hasText: boolean
  voiceSupported: boolean
  listening: boolean
  disabled?: boolean
  /** Tap on the mic: listen until the speaker pauses (or stop again). */
  onToggle: () => void
  /** The hold completed: start listening. */
  onHoldStart: () => void
  /** The finger came up after a hold: `cancelled` when it slid left (or the press was interrupted). */
  onHoldEnd: (cancelled: boolean) => void
}

/**
 * One WhatsApp-style button. Box empty and voice available: a round mic (tap = listen, hold = record,
 * release adds, slide left cancels). Otherwise the same button submits the form as "Add".
 */
export function AddButton({
  hasText,
  voiceSupported,
  listening,
  disabled,
  onToggle,
  onHoldStart,
  onHoldEnd,
}: Props) {
  const micMode = voiceSupported && !hasText
  const [holding, setHolding] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const startX = useRef(0)
  const startedAt = useRef(0)
  const skipClick = useRef(false)
  const cb = useRef({ onHoldStart, onHoldEnd })
  useEffect(() => {
    cb.current = { onHoldStart, onHoldEnd }
  })
  const tracker = useRef<PressTracker | null>(null)
  useEffect(() => {
    const t = new PressTracker(() => {
      startedAt.current = Date.now()
      setElapsed(0)
      setCancelling(false)
      setHolding(true)
      cb.current.onHoldStart()
    })
    tracker.current = t
    return () => {
      t.cancel()
      tracker.current = null
    }
  }, [])

  useEffect(() => {
    if (!holding) return
    const id = window.setInterval(() => setElapsed(Date.now() - startedAt.current), 250)
    return () => window.clearInterval(id)
  }, [holding])

  const finish = (cancelled: boolean) => {
    const t = tracker.current
    if (!t) return
    const held = t.up()
    if (!held) return
    skipClick.current = true
    setHolding(false)
    setCancelling(false)
    cb.current.onHoldEnd(cancelled)
  }

  const down = (e: PointerEvent<HTMLButtonElement>) => {
    if (!micMode || disabled) return
    startX.current = e.clientX
    skipClick.current = false
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      // Not every environment can capture the pointer; the hold still works.
    }
    tracker.current?.down(e.clientX, e.clientY)
  }
  const move = (e: PointerEvent<HTMLButtonElement>) => {
    const t = tracker.current
    if (!t) return
    if (!t.held) {
      // A tiny wobble keeps the hold pending; a real move is a scroll and ends it.
      t.move(e.clientX, e.clientY)
      return
    }
    setCancelling(startX.current - e.clientX > CANCEL_SLIDE_PX)
  }
  const up = (e: PointerEvent<HTMLButtonElement>) => {
    finish(startX.current - e.clientX > CANCEL_SLIDE_PX)
  }

  const cls = micMode
    ? `round mic add-btn mic-mode${listening ? ' on' : ''}`
    : 'round primary add-btn send-mode'

  return (
    <>
      {holding && (
        <div
          className={`rec-strip${cancelling ? ' cancelling' : ''}`}
          role="status"
          aria-live="polite"
        >
          <span className="rec-dot" aria-hidden="true">
            ●
          </span>
          <span className="rec-time">{clock(elapsed)}</span>
          <span className="rec-hint">{cancelling ? 'Release to cancel' : '‹ slide to cancel'}</span>
        </div>
      )}
      <button
        className={cls}
        type={micMode ? 'button' : 'submit'}
        aria-label={micMode ? 'Speak an item' : 'Add'}
        aria-pressed={micMode ? listening : undefined}
        disabled={disabled}
        onClick={
          micMode
            ? () => {
                if (skipClick.current) {
                  skipClick.current = false
                  return
                }
                onToggle()
              }
            : undefined
        }
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={() => finish(true)}
        onContextMenu={(e) => e.preventDefault()}
      >
        <span className="add-icon" key={micMode ? 'mic' : 'send'}>
          <Icon name={micMode ? 'mic' : 'send'} />
        </span>
      </button>
    </>
  )
}
