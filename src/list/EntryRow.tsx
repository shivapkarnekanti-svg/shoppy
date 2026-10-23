import { memo, useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { countRender } from '../dev/counters'
import { formatQty } from '../data/quantity'
import type { Group, WithId } from '../data/group'
import type { Entry, Store } from '../data/types'
import { timeAgo, within } from '../time'
import { Check } from '../ui/Check'
import { Icon } from '../ui/icons'
import { usePresence, type Presence } from '../ui/motion'
import { RowRouter, type RowRoute } from './Prompts'
import type { LongPressDrag } from './useLongPressDrag'

/** `bind` from useLongPressDrag (a stable function), spread on the row's `li`. */
export type PressBind = LongPressDrag['bind']

/** What a row needs to hand back to the list. Every function keeps its identity between renders. */
export interface RowActions {
  onCheck: (id: string, checked: boolean) => void
  /** Open the item sheet for this row. */
  onOpen: (id: string) => void
  onRoute: (entryId: string, storeId: string | null) => void
  onAccept: (entryId: string) => void
  onReject: (entryId: string) => void
  onDismiss: (entryId: string) => void
  /** Swipe left (or press Delete on the row) to delete; the list shows an Undo strip. */
  onDelete: (id: string) => void
}

interface Props extends RowActions {
  entry: WithId<Entry>
  /** The signed-in user, to tell their own items from the ones other members added. */
  uid: string
  phase: Presence<unknown>['phase']
  /** The store's color token, for the flash when the row appears. */
  color: string
  /** Changes each time the row should flash (a merged quantity, a move). 0 = never. */
  flash: number
  route?: RowRoute
  /** Active stores in Settings order, for the "Where do you buy" chips. */
  stores: WithId<Store>[]
  /** Long press to move the item (see useLongPressDrag). */
  press?: PressBind
  /** While an item is dragged, this row is a place to drop it (reorder, or move to its store). */
  dropTarget?: boolean
  /** The dragged item is over this row. */
  over?: boolean
  /** Added by someone else since this device last looked: shows a dot. */
  fresh?: boolean
}

const HOUR_MS = 3_600_000
const initial = (name: string) => name.trim().charAt(0).toUpperCase() || '?'

/**
 * One list row. Memoized: every prop is the same object when nothing about this row changed, so
 * checking one item re-renders only that item's row.
 */
export const EntryRow = memo(function EntryRow(p: Props) {
  countRender(`row:${p.entry.id}`)
  const { entry } = p
  const leaving = p.phase === 'exit'
  const newcomer = entry.addedBy !== p.uid && within(entry.createdAt, HOUR_MS)
  const style = { '--store': p.color } as CSSProperties
  const swipe = useSwipeDelete(p.onDelete, entry.id)
  const press = p.press && !leaving ? p.press(entry.id) : undefined
  // The round check keeps its short name; these spans are read after it.
  const pre = leaving ? 'gone-' : ''
  const describedBy = [
    p.fresh && `${pre}rf-${entry.id}`,
    newcomer && `${pre}ra-${entry.id}`,
    entry.quantity && `${pre}rq-${entry.id}`,
    entry.note && `${pre}rn-${entry.id}`,
  ]
    .filter(Boolean)
    .join(' ')
  return (
    <li
      className={`row-wrap${leaving ? ' leaving' : ''}`}
      data-drop-target={p.dropTarget && !leaving ? `e:${entry.id}` : undefined}
      data-over={p.over ? '' : undefined}
      style={p.dropTarget ? ({ '--drop-color': p.color } as CSSProperties) : undefined}
      {...press}
      onPointerDown={(e) => {
        if (!leaving) swipe.down(e)
        press?.onPointerDown(e)
      }}
      onClickCapture={(e) => {
        if (swipe.swallow()) {
          e.stopPropagation()
          e.preventDefault()
        } else press?.onClickCapture(e)
      }}
    >
      <span className="swipe-bg" aria-hidden="true">
        <svg className="swipe-icon" viewBox="0 0 24 24" width="24" height="24" fill="currentColor">
          <path d="M6 19a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V7H6v12ZM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4Z" />
        </svg>
      </span>
      <div
        className={`row-inner row${entry.checked ? ' done' : ''}${p.phase === 'enter' ? ' row-enter' : ''}`}
        style={style}
        inert={leaving}
      >
        {p.flash > 0 && <span key={p.flash} className="row-flash flash-fill" aria-hidden="true" />}
        <Check
          id={leaving ? `gone-chk-${entry.id}` : `chk-${entry.id}`}
          label={entry.displayText}
          describedBy={describedBy || undefined}
          checked={entry.checked}
          onChange={(checked) => p.onCheck(entry.id, checked)}
        />
        {/* Same as shop mode: touching the row ticks it. Details live behind the dots. */}
        <label
          htmlFor={leaving ? `gone-chk-${entry.id}` : `chk-${entry.id}`}
          className="body ripple"
        >
          <span className="name row-name">{entry.displayText}</span>
          {p.fresh && (
            <>
              <span className="newdot" aria-hidden="true" />
              <span id={`${pre}rf-${entry.id}`} className="sr">
                new
              </span>
            </>
          )}
          {newcomer && (
            <span id={`${pre}ra-${entry.id}`} className="meta added">
              <span className="avatar-sm" aria-hidden="true">
                {initial(entry.addedByName)}
              </span>
              added {timeAgo(entry.createdAt)}
            </span>
          )}
          {entry.quantity && (
            <span id={`${pre}rq-${entry.id}`} className="qty">
              {formatQty(entry.quantity)}
            </span>
          )}
          {entry.note && (
            <span id={`${pre}rn-${entry.id}`} className="meta note">
              {entry.note}
            </span>
          )}
        </label>
        <button
          type="button"
          id={leaving ? undefined : `row-${entry.id}`}
          className="more icon-btn"
          aria-label={`${entry.displayText} details`}
          aria-haspopup="dialog"
          onClick={() => p.onOpen(entry.id)}
          onKeyDown={(e) => {
            if (e.key === 'Delete') p.onDelete(entry.id)
          }}
        >
          <Icon name="more" />
        </button>
        {p.route && !leaving && (
          <RowRouter
            entryId={entry.id}
            route={p.route}
            stores={p.stores}
            onRoute={p.onRoute}
            onAccept={p.onAccept}
            onReject={p.onReject}
            onDismiss={p.onDismiss}
          />
        )}
      </div>
    </li>
  )
})

/** Fraction of the row's width a swipe must cover to delete. */
const SWIPE_FRACTION = 0.3
/**
 * ...but never more than this many px: a swipe that starts on the text or checkbox (left side of the
 * row) runs out of screen long before 30% of the width.
 */
const SWIPE_MAX_DISTANCE = 56
/** Movement (px) before a gesture is called a swipe or a scroll. */
const SWIPE_LOCK = 8
/** A flick faster than this (px/ms) deletes once it has moved SWIPE_FLICK_MIN px. */
const SWIPE_FLICK_SPEED = 0.5
const SWIPE_FLICK_MIN = 40
/** Slide-out and spring-back duration; matches drag.css. */
const SWIPE_ANIM_MS = 160

const threshold = (width: number) => Math.min(width * SWIPE_FRACTION, SWIPE_MAX_DISTANCE)

/**
 * Swipe left to delete, on the `li` (pointer events, so touch and mouse behave the same). The row
 * follows the finger over a red "Delete" area; letting go past ~30% of the width, or with a quick
 * flick, slides it out and deletes; earlier it springs back. A mostly vertical move is a scroll and
 * is ignored, and so is a row being dragged.
 */
function useSwipeDelete(onDelete: (id: string) => void, id: string) {
  const st = useRef<{
    x: number
    y: number
    id: number
    locked: boolean
    li: HTMLElement
    el: HTMLElement | null
    /** Smoothed horizontal velocity (px/ms, negative = left) and the sample it came from. */
    v: number
    lx: number
    lt: number
  } | null>(null)
  const swiped = useRef(false)
  const off = useRef<(() => void) | null>(null)
  /** Stops listening; the gesture is over (or was never a swipe). */
  const detach = () => {
    off.current?.()
    off.current = null
  }
  useEffect(() => detach, [])
  const reset = () => {
    const s = st.current
    st.current = null
    detach()
    if (!s) return
    const { li, el } = s
    if (el) el.style.transform = ''
    li.removeAttribute('data-ready')
    if (s.locked) {
      // Spring back with the red area still behind the row until it is home.
      li.setAttribute('data-swiping', 'back')
      setTimeout(() => li.removeAttribute('data-swiping'), SWIPE_ANIM_MS + 40)
    } else li.removeAttribute('data-swiping')
  }
  const end = (s: NonNullable<typeof st.current>, x: number, t: number) => {
    if (!s.locked) return reset()
    swiped.current = true
    setTimeout(() => (swiped.current = false), 80)
    const dist = s.x - x
    const width = s.el?.offsetWidth ?? 0
    const flicked = t - s.lt < 100 && s.v < -SWIPE_FLICK_SPEED && dist > SWIPE_FLICK_MIN
    if (dist <= threshold(width) && !flicked) return reset()
    // Slide the rest of the way out; the list then shows the Undo strip.
    const { li, el } = s
    st.current = null
    detach()
    li.setAttribute('data-swiping', 'out')
    if (el) el.style.transform = `translateX(-${width}px)`
    onDelete(id)
    // If the row is somehow still here (the delete did not happen), bring it back.
    setTimeout(() => {
      if (!li.isConnected || li.classList.contains('leaving')) return
      if (el) el.style.transform = ''
      li.removeAttribute('data-swiping')
      li.removeAttribute('data-ready')
    }, 600)
  }
  const move = (e: globalThis.PointerEvent) => {
    const s = st.current
    if (!s || e.pointerId !== s.id || s.li.hasAttribute('data-drag-source')) return
    const dx = e.clientX - s.x
    const dy = e.clientY - s.y
    if (!s.locked) {
      // Mostly vertical, or rightward: not ours.
      if (
        (Math.abs(dy) > SWIPE_LOCK && Math.abs(dy) > Math.abs(dx)) ||
        (dx > SWIPE_LOCK && dx > Math.abs(dy))
      ) {
        st.current = null
        detach()
        return
      }
      if (dx < -SWIPE_LOCK && -dx >= Math.abs(dy)) {
        s.locked = true
        s.li.setAttribute('data-swiping', '')
      } else return
    }
    const dt = e.timeStamp - s.lt
    if (dt > 0) {
      s.v = 0.6 * s.v + 0.4 * ((e.clientX - s.lx) / dt)
      s.lx = e.clientX
      s.lt = e.timeStamp
    }
    if (s.el) s.el.style.transform = `translateX(${Math.min(0, dx)}px)`
    // Tell the user the swipe is far enough: the red area deepens.
    const limit = threshold(s.el?.offsetWidth ?? 0)
    s.li.style.setProperty('--swipe-p', String(Math.min(1, Math.max(0, -dx / limit))))
    const ready = -dx > limit
    if (ready !== s.li.hasAttribute('data-ready')) {
      s.li.toggleAttribute('data-ready', ready)
      navigator.vibrate?.(10)
    }
  }
  return {
    /**
     * The gesture is followed on `window`, not through pointer capture: the long-press hook
     * releases capture as soon as the finger moves, which used to leave a swiped row stuck.
     */
    down: (e: PointerEvent<HTMLElement>) => {
      if (!e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return
      detach()
      st.current = {
        x: e.clientX,
        y: e.clientY,
        id: e.pointerId,
        locked: false,
        li: e.currentTarget,
        el: e.currentTarget.querySelector<HTMLElement>('.row-inner'),
        v: 0,
        lx: e.clientX,
        lt: e.timeStamp,
      }
      const up = (ev: globalThis.PointerEvent) => {
        const s = st.current
        if (s && ev.pointerId === s.id) end(s, ev.clientX, ev.timeStamp)
      }
      // The browser can cancel a touch (a system back gesture, a scroll takeover) mid-swipe: judge
      // it by where the finger last was instead of throwing the swipe away.
      const cancel = (ev: globalThis.PointerEvent) => {
        const s = st.current
        if (s && ev.pointerId === s.id) end(s, s.lx, s.lt)
      }
      window.addEventListener('pointermove', move)
      window.addEventListener('pointerup', up)
      window.addEventListener('pointercancel', cancel)
      off.current = () => {
        window.removeEventListener('pointermove', move)
        window.removeEventListener('pointerup', up)
        window.removeEventListener('pointercancel', cancel)
      }
    },
    /** True for the click that follows a swipe, so it does not also open the item. */
    swallow: () => swiped.current,
  }
}

/** A just-deleted row, shown in its place as "Deleted X · Undo" for a few seconds. */
export interface DeletedStrip {
  id: string
  text: string
  groupKey: string
  /** The row it followed in its store (null = it was first). */
  afterId: string | null
}

interface GroupProps extends RowActions {
  group: Group
  uid: string
  routing: ReadonlyMap<string, RowRoute>
  stores: WithId<Store>[]
  flash: { id: string; n: number } | null
  press?: PressBind
  /** This section is a drop target while an item is dragged (the id is its group key). */
  droppable?: boolean
  /** The dragged item is over this section. */
  over?: boolean
  /** Id of the drop target under the pointer (a store key or `e:<entryId>`). */
  overId?: string | null
  strips?: DeletedStrip[]
  onUndo: (id: string) => void
  /** Ids of rows others added since this device last looked. */
  fresh?: ReadonlySet<string>
  /** Send this store's list (the button is hidden when missing). */
  onSend?: (group: Group) => void
  /** The home list is filtered to this store. */
  filtered?: boolean
  /** Filter the home list to a store (null = show all). Store sections only. */
  onFilter?: (storeId: string | null) => void
}

/** The send button, in a store header. */
export function SendButton({ name, onClick }: { name: string; onClick: () => void }) {
  return (
    <button
      type="button"
      className="icon-btn send"
      aria-label={`Send ${name} list`}
      onClick={onClick}
    >
      <svg
        className="icon"
        width="22"
        height="22"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        focusable="false"
      >
        <path d="M12 15V3M8 7l4-4 4 4M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />
      </svg>
    </button>
  )
}

/** One store's heading and rows. Rows that appear or leave animate (see `usePresence`). */
export function GroupSection({
  group: g,
  uid,
  routing,
  stores,
  flash,
  press,
  droppable,
  over,
  overId,
  strips = [],
  onUndo,
  fresh,
  onSend,
  filtered = false,
  onFilter,
  ...actions
}: GroupProps) {
  const rows = usePresence(g.entries, (e) => e.id)
  const color = g.store ? `var(--c-${g.store.color})` : 'var(--accent)'
  const title = (
    <>
      <span className="gicon" aria-hidden="true">
        {g.store ? g.store.emoji : <Icon name="globe" size={18} />}
        {g.store && !g.store.emoji && <span className="dot" />}
      </span>
      {g.store ? g.store.name : 'Any store'}
      <span className="count">{g.open}</span>
    </>
  )
  // The header keeps a View Transition name across the change, so it glides into its new place.
  const filter = (from: HTMLElement, storeId: string | null) => {
    const head = from.closest<HTMLElement>('.ghead')
    head?.style.setProperty('view-transition-name', 'filter-group')
    window.setTimeout(() => head?.style.removeProperty('view-transition-name'), 600)
    // Show all goes away with the filter: leave focus on the store name.
    if (!storeId) head?.querySelector<HTMLElement>('.gfilter')?.focus()
    onFilter?.(storeId)
  }
  return (
    <section
      className="group"
      aria-labelledby={`g-${g.key}`}
      data-drop-target={droppable ? g.key : undefined}
      data-over={over ? '' : undefined}
      style={droppable ? ({ '--drop-color': color } as CSSProperties) : undefined}
    >
      <div className="ghead" data-filtered={filtered && onFilter ? '' : undefined}>
        <h2 id={`g-${g.key}`} className={`c-${g.store?.color ?? 'gray'}`}>
          {g.store && onFilter ? (
            <button
              type="button"
              className="gfilter"
              aria-describedby={`gf-${g.key}`}
              aria-pressed={filtered}
              onClick={(e) => filter(e.currentTarget, filtered ? null : g.key)}
            >
              {title}
              {!filtered && <Icon name="filter" size={16} className="gfilter-icon" />}
            </button>
          ) : (
            title
          )}
        </h2>
        {g.store && onFilter && (
          <span id={`gf-${g.key}`} hidden>
            Show only this store
          </span>
        )}
        {filtered && onFilter && (
          <button type="button" className="showall" onClick={(e) => filter(e.currentTarget, null)}>
            Show all
            <Icon name="close" size={16} />
          </button>
        )}
        {onSend && g.open > 0 && (
          <SendButton name={g.store ? g.store.name : 'Any store'} onClick={() => onSend(g)} />
        )}
      </div>
      {g.entries.length === 0 && droppable && <p className="drop-placeholder">Drop here</p>}
      <ul>
        {strips.filter((st) => st.afterId === null).map((st) => strip(st, onUndo))}
        {rows.flatMap((r, i) => [
          <EntryRow
            key={r.key}
            entry={r.item}
            uid={uid}
            phase={r.phase}
            color={color}
            flash={flash?.id === r.key ? flash.n : 0}
            route={routing.get(r.key)}
            stores={stores}
            press={press}
            dropTarget={droppable}
            over={overId === `e:${r.key}`}
            fresh={fresh?.has(r.key)}
            {...actions}
          />,
          ...(i === 0 ? [<GestureHint key="swipe-hint" />] : []),
          ...strips.filter((st) => st.afterId === r.key).map((st) => strip(st, onUndo)),
        ])}
        {strips
          .filter((st) => st.afterId !== null && !rows.some((r) => r.key === st.afterId))
          .map((st) => strip(st, onUndo))}
      </ul>
    </section>
  )
}

function strip(st: DeletedStrip, onUndo: (id: string) => void) {
  return (
    <li key={`undo-${st.id}`} className="undo-strip" role="status">
      <span className="undo-text">Deleted “{st.text}”</span>
      <button type="button" className="undo-btn" onClick={() => onUndo(st.id)}>
        Undo
      </button>
    </li>
  )
}

const HINT_KEY = 'shoppy.swipeHintSeen'

/**
 * A quiet line under the very first row, once per device: how to delete and reorder. Only the first
 * one in the page stays, and the flag is set as soon as it shows; storage may be unavailable, and
 * then the app just works without it.
 */
function GestureHint() {
  const ref = useRef<HTMLLIElement>(null)
  const [show, setShow] = useState(() => {
    try {
      return localStorage.getItem(HINT_KEY) !== '1'
    } catch {
      return true
    }
  })
  useEffect(() => {
    if (!show) return
    if (document.querySelector('.swipe-hint') !== ref.current) return setShow(false)
    try {
      localStorage.setItem(HINT_KEY, '1')
    } catch {
      // Shown again next time; nothing else depends on it.
    }
  }, [show])
  if (!show) return null
  return (
    <li ref={ref} className="swipe-hint meta" style={{ padding: '2px 12px 6px' }}>
      Swipe left to delete · hold to drag
    </li>
  )
}
