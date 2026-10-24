import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from 'react'
import { reducedMotion } from '../ui/motion'
import { markWelcomeSeen } from './welcomeFlag'
import './welcome.css'

interface Step {
  title: string
  text: string
  /** CSS selector of the control to point at. No match (or none) shows a centered card. */
  target?: string
}

const STEPS: readonly Step[] = [
  {
    title: 'Welcome to Shoppy',
    text: 'A quick tour of the five things you will use most. It takes about a minute.',
  },
  {
    title: 'Add items fast',
    text: 'Type here, like "2 milk @costco", or tap the mic. Paste a whole list to add many at once.',
    target: '.addbar',
  },
  {
    title: 'Your stores',
    text: 'Each item goes under its store, and Shoppy remembers your choice. Tap a store card to shop it with big rows made for the aisle.',
    target: '.storecards',
  },
  {
    title: 'Work the list',
    text: 'Tap an item to tick it, tap again to put it back. Swipe left to delete, hold and drag to reorder, tap ⋮ to move or edit.',
    target: '.row-wrap',
  },
  {
    title: 'Family, stores and backup',
    text: 'Open the menu for Settings: invite your family with a code, add or hide stores, and download a backup. You can see this tour again there.',
    target: '.avatar',
  },
]

interface Pos {
  width: number
  left: number
  top?: number
  bottom?: number
  /** The bubble sits below its target (tail on top) or above it (tail underneath). */
  below: boolean
  /** Where the tail's tip is, measured from the bubble's left edge. */
  tail: number
}

interface Box {
  top: number
  left: number
  width: number
  height: number
}

const GUTTER = 16
/** Keeps the tail clear of the bubble's rounded corners. */
const TAIL_EDGE = 32
/** Gap between the target and the bubble, room for the tail. */
const TAIL_GAP = 18
const PAD = 6

/** Walks the person through the real controls, one at a time. Closing it remembers that on this device. */
export default function Welcome({ onClose }: { onClose: () => void }) {
  const [i, setI] = useState(0)
  const [measured, setMeasured] = useState<{ step: number; box: Box } | null>(null)
  const box = measured?.step === i ? measured.box : null
  const card = useRef<HTMLDivElement>(null)
  const next = useRef<HTMLButtonElement>(null)
  const step = STEPS[i] ?? STEPS[0]!
  const last = i === STEPS.length - 1

  const finish = useCallback(() => {
    markWelcomeSeen()
    onClose()
  }, [onClose])

  // Find the target and keep the spotlight on it while the page scrolls or resizes.
  useLayoutEffect(() => {
    const el = step.target ? document.querySelector<HTMLElement>(step.target) : null
    if (!el) return
    el.scrollIntoView({ block: 'center', behavior: reducedMotion() ? 'auto' : 'smooth' })
    const measure = () => {
      const r = el.getBoundingClientRect()
      setMeasured({
        step: i,
        box: {
          top: r.top - PAD,
          left: r.left - PAD,
          width: r.width + 2 * PAD,
          height: r.height + 2 * PAD,
        },
      })
    }
    measure()
    window.addEventListener('resize', measure)
    window.addEventListener('scroll', measure, true)
    return () => {
      window.removeEventListener('resize', measure)
      window.removeEventListener('scroll', measure, true)
    }
  }, [step, i])

  // The card sits under the target when it is in the top half of the screen, above it otherwise.
  const width = Math.min(window.innerWidth - 2 * GUTTER, 360)
  const below = box ? box.top + box.height / 2 < window.innerHeight / 2 : false
  const left = box ? Math.min(Math.max(GUTTER, box.left), window.innerWidth - width - GUTTER) : 0
  const pos: Pos | null = box && {
    width,
    left,
    below,
    tail: Math.min(Math.max(box.left + box.width / 2 - left, TAIL_EDGE), width - TAIL_EDGE),
    ...(below
      ? { top: box.top + box.height + TAIL_GAP }
      : { bottom: window.innerHeight - box.top + TAIL_GAP }),
  }

  useEffect(() => next.current?.focus(), [i])

  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopPropagation()
      finish()
    } else if (e.key === 'Tab') {
      // Only the card's own buttons are reachable while the tour is open.
      const buttons = card.current?.querySelectorAll<HTMLButtonElement>('button')
      if (!buttons?.length) return
      const first = buttons[0]!
      const lastBtn = buttons[buttons.length - 1]!
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        lastBtn.focus()
      } else if (!e.shiftKey && document.activeElement === lastBtn) {
        e.preventDefault()
        first.focus()
      }
    }
  }

  return (
    <div className="tour" onKeyDown={onKey}>
      {box ? (
        <div
          className="tour-spot"
          style={{ top: box.top, left: box.left, width: box.width, height: box.height }}
          aria-hidden="true"
        />
      ) : (
        <div className="tour-scrim" aria-hidden="true" />
      )}
      <div
        ref={card}
        className={`tour-card${pos ? (pos.below ? ' tail-up' : ' tail-down') : ' tour-center'}`}
        key={i}
        style={
          pos
            ? ({
                top: pos.top,
                bottom: pos.bottom,
                left: pos.left,
                width: pos.width,
                '--tail': `${pos.tail}px`,
              } as CSSProperties)
            : undefined
        }
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-h"
      >
        <p className="tour-count">
          <span className="sr-only">
            Step {i + 1} of {STEPS.length}
          </span>
          <span className="tour-dots" aria-hidden="true">
            {STEPS.map((s, n) => (
              <span key={s.title} className={n <= i ? 'on' : undefined} />
            ))}
          </span>
        </p>
        <h2 id="tour-h">{step.title}</h2>
        <p aria-live="polite">{step.text}</p>
        <div className="tour-actions">
          {last ? (
            <span />
          ) : (
            <button type="button" className="link" onClick={finish}>
              Skip
            </button>
          )}
          <span className="tour-nav">
            {i > 0 && (
              <button type="button" className="secondary" onClick={() => setI(i - 1)}>
                Back
              </button>
            )}
            <button
              ref={next}
              type="button"
              className="primary"
              onClick={last ? finish : () => setI(i + 1)}
            >
              {last ? 'Got it' : i === 0 ? 'Start' : 'Next'}
            </button>
          </span>
        </div>
      </div>
    </div>
  )
}
