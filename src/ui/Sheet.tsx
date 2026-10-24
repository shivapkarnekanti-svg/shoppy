import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from 'react'
import { reducedMotion } from './motion'

export interface SheetApi {
  close: () => void
}

const FOCUSABLE = 'button:not([disabled]), input:not([disabled]), select:not([disabled]), a[href]'

/** Pull down this far (px), or flick down faster than FLICK (px/ms), and the sheet closes. */
const DISMISS_PX = 110
const FLICK = 0.6
/** Movement before a press counts as a pull, so taps and scrolls stay untouched. */
const SLOP = 8

/**
 * Lets the panel be pulled down to close, from anywhere on it when it is scrolled to the top.
 * Touch uses native listeners (touchmove must be non-passive to stop the page from scrolling);
 * the mouse uses pointer events. The panel follows the finger with an inline transform and, on
 * release, either closes through `close()` or springs back.
 */
function useSwipeDown(panel: RefObject<HTMLDivElement | null>, close: () => void) {
  const closeRef = useRef(close)
  useEffect(() => {
    closeRef.current = close
  })
  const swallow = useRef(false)

  useEffect(() => {
    const el = panel.current
    if (!el) return
    const scrim = el.parentElement
    let g: { y: number; t: number; dy: number; live: boolean } | null = null

    const begin = (y: number, target: EventTarget | null) => {
      const field = target instanceof Element && target.closest('input, textarea, select')
      g = field ? null : { y, t: performance.now(), dy: 0, live: false }
    }
    /** Returns true once the pull is ours, so the caller can stop the page scrolling. */
    const move = (y: number): boolean => {
      if (!g) return false
      const dy = y - g.y
      if (!g.live) {
        if (Math.abs(dy) < SLOP) return false
        if (dy < 0 || el.scrollTop > 0) {
          g = null
          return false
        }
        g.live = true
        el.style.animation = 'none'
        el.style.transition = 'none'
        el.style.userSelect = 'none'
      }
      g.dy = Math.max(0, dy)
      el.style.transform = `translateY(${g.dy}px)`
      scrim?.style.setProperty('--pull', String(Math.min(1, g.dy / el.offsetHeight)))
      return true
    }
    const end = () => {
      const cur = g
      g = null
      if (!cur?.live) return
      el.style.userSelect = ''
      swallow.current = true
      window.setTimeout(() => (swallow.current = false), 80)
      const speed = cur.dy / Math.max(1, performance.now() - cur.t)
      if (cur.dy > DISMISS_PX || (speed > FLICK && cur.dy > 30)) {
        el.style.animation = ''
        el.style.transition = ''
        closeRef.current()
        return
      }
      el.style.transition = reducedMotion()
        ? 'none'
        : 'transform var(--dur-base) var(--ease-standard)'
      el.style.transform = ''
      scrim?.style.removeProperty('--pull')
    }

    const onTouchStart = (e: TouchEvent) => begin(e.touches[0]?.clientY ?? 0, e.target)
    const onTouchMove = (e: TouchEvent) => {
      if (move(e.touches[0]?.clientY ?? 0) && e.cancelable) e.preventDefault()
    }
    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return
      begin(e.clientY, e.target)
      const onMove = (ev: PointerEvent) => move(ev.clientY)
      const onUp = () => {
        window.removeEventListener('pointermove', onMove)
        window.removeEventListener('pointerup', onUp)
        end()
      }
      window.addEventListener('pointermove', onMove)
      window.addEventListener('pointerup', onUp)
    }
    el.addEventListener('touchstart', onTouchStart, { passive: true })
    el.addEventListener('touchmove', onTouchMove, { passive: false })
    el.addEventListener('touchend', end)
    el.addEventListener('touchcancel', end)
    el.addEventListener('pointerdown', onPointerDown)
    return () => {
      el.removeEventListener('touchstart', onTouchStart)
      el.removeEventListener('touchmove', onTouchMove)
      el.removeEventListener('touchend', end)
      el.removeEventListener('touchcancel', end)
      el.removeEventListener('pointerdown', onPointerDown)
    }
  }, [panel])

  return swallow
}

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
  const swallowClick = useSwipeDown(panel, close)

  // An open sheet owns one history entry, so the phone's Back button closes just the sheet.
  const id = useId()
  const mounted = useRef(false)
  const popped = useRef(false)
  useEffect(() => {
    mounted.current = true
    const state = history.state as { sheet?: string } | null
    // StrictMode runs this twice with the same id: the second run finds the entry already there.
    if (state?.sheet !== id) history.pushState({ ...state, sheet: id }, '')
    const onPop = () => {
      if ((history.state as { sheet?: string } | null)?.sheet !== id) {
        popped.current = true
        setClosing(true)
      }
    }
    window.addEventListener('popstate', onPop)
    return () => {
      window.removeEventListener('popstate', onPop)
      mounted.current = false
      // Closed some other way: drop our entry, unless this is only a StrictMode re-run, the
      // sheet was already popped by Back, or a screen change pushed another entry on top.
      window.setTimeout(() => {
        const top = history.state as { sheet?: string } | null
        if (!mounted.current && !popped.current && top?.sheet === id) history.back()
      }, 0)
    }
  }, [id])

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
        onClickCapture={(e) => {
          // The click that ends a pull is not a tap on whatever the finger was over.
          if (swallowClick.current) {
            e.stopPropagation()
            e.preventDefault()
          }
        }}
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
