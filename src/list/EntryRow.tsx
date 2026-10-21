import { memo, useRef, type CSSProperties, type PointerEvent } from 'react'
import { countRender } from '../dev/counters'
import { formatQty } from '../data/quantity'
import type { Group, WithId } from '../data/group'
import type { Entry, Store } from '../data/types'
import { timeAgo, within } from '../time'
import { Check } from '../ui/Check'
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
      onPointerMove={swipe.move}
      onPointerUp={swipe.up}
      onPointerCancel={swipe.cancel}
      onClickCapture={(e) => {
        if (swipe.swallow()) {
          e.stopPropagation()
          e.preventDefault()
        } else press?.onClickCapture(e)
      }}
    >
      <span className="swipe-bg" aria-hidden="true">
        Delete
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
          checked={entry.checked}
          onChange={(checked) => p.onCheck(entry.id, checked)}
        />
        <button
          type="button"
          id={leaving ? undefined : `row-${entry.id}`}
          className="body"
          aria-haspopup="dialog"
          onClick={() => p.onOpen(entry.id)}
          onKeyDown={(e) => {
            if (e.key === 'Delete') p.onDelete(entry.id)
          }}
        >
          <span className="name row-name">{entry.displayText}</span>
          {newcomer && (
            <span className="meta added">
              <span className="avatar-sm" aria-hidden="true">
                {initial(entry.addedByName)}
              </span>
              added {timeAgo(entry.createdAt)}
            </span>
          )}
          {entry.quantity && <span className="qty">{formatQty(entry.quantity)}</span>}
          {entry.note && <span className="meta note">{entry.note}</span>}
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
/** Movement (px) before a gesture is called a swipe or a scroll. */
const SWIPE_LOCK = 8
/** A flick faster than this (px/ms) deletes once it has moved SWIPE_FLICK_MIN px. */
const SWIPE_FLICK_SPEED = 0.5
const SWIPE_FLICK_MIN = 40
/** Slide-out and spring-back duration; matches drag.css. */
const SWIPE_ANIM_MS = 160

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
  const reset = () => {
    const s = st.current
    st.current = null
    if (!s) return
    const { li, el } = s
    if (el) el.style.transform = ''
    if (s.locked) {
      // Spring back with the red area still behind the row until it is home.
      li.setAttribute('data-swiping', 'back')
      setTimeout(() => li.removeAttribute('data-swiping'), SWIPE_ANIM_MS + 40)
    } else li.removeAttribute('data-swiping')
  }
  return {
    down: (e: PointerEvent<HTMLElement>) => {
      if (!e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return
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
    },
    move: (e: PointerEvent<HTMLElement>) => {
      const s = st.current
      if (!s || e.pointerId !== s.id || e.currentTarget.hasAttribute('data-drag-source')) return
      const dx = e.clientX - s.x
      const dy = e.clientY - s.y
      if (!s.locked) {
        // Mostly vertical, or rightward: not ours.
        if (
          (Math.abs(dy) > SWIPE_LOCK && Math.abs(dy) > Math.abs(dx)) ||
          (dx > SWIPE_LOCK && dx > Math.abs(dy))
        ) {
          st.current = null
          return
        }
        if (dx < -SWIPE_LOCK && -dx >= Math.abs(dy)) {
          s.locked = true
          try {
            e.currentTarget.setPointerCapture(e.pointerId)
          } catch {
            /* the pointer may be gone already */
          }
          e.currentTarget.setAttribute('data-swiping', '')
        } else return
      }
      const dt = e.timeStamp - s.lt
      if (dt > 0) {
        s.v = 0.6 * s.v + 0.4 * ((e.clientX - s.lx) / dt)
        s.lx = e.clientX
        s.lt = e.timeStamp
      }
      if (s.el) s.el.style.transform = `translateX(${Math.min(0, dx)}px)`
    },
    up: (e: PointerEvent<HTMLElement>) => {
      const s = st.current
      if (!s || e.pointerId !== s.id) return
      if (!s.locked) return reset()
      swiped.current = true
      setTimeout(() => (swiped.current = false), 80)
      const dist = s.x - e.clientX
      const width = s.el?.offsetWidth ?? 0
      const flicked = e.timeStamp - s.lt < 100 && s.v < -SWIPE_FLICK_SPEED && dist > SWIPE_FLICK_MIN
      if (dist <= width * SWIPE_FRACTION && !flicked) return reset()
      // Slide the rest of the way out; the list then shows the Undo strip.
      const { li, el } = s
      st.current = null
      li.setAttribute('data-swiping', 'out')
      if (el) el.style.transform = `translateX(-${width}px)`
      onDelete(id)
      // If the row is somehow still here (the delete did not happen), bring it back.
      setTimeout(() => {
        if (!li.isConnected || li.classList.contains('leaving')) return
        if (el) el.style.transform = ''
        li.removeAttribute('data-swiping')
      }, 600)
    },
    cancel: reset,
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
  ...actions
}: GroupProps) {
  const rows = usePresence(g.entries, (e) => e.id)
  const color = g.store ? `var(--c-${g.store.color})` : 'var(--accent)'
  return (
    <section
      className="group"
      aria-labelledby={`g-${g.key}`}
      data-drop-target={droppable ? g.key : undefined}
      data-over={over ? '' : undefined}
      style={droppable ? ({ '--drop-color': color } as CSSProperties) : undefined}
    >
      <h2 id={`g-${g.key}`} className={`c-${g.store?.color ?? 'gray'}`}>
        <span className="gicon" aria-hidden="true">
          {g.store?.emoji || (g.store ? '' : '•')}
          {g.store && !g.store.emoji && <span className="dot" />}
        </span>
        {g.store ? g.store.name : 'No store'}
        <span className="count">{g.open}</span>
      </h2>
      {g.entries.length === 0 && droppable && <p className="drop-placeholder">Drop here</p>}
      <ul>
        {strips.filter((st) => st.afterId === null).map((st) => strip(st, onUndo))}
        {rows.flatMap((r) => [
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
            {...actions}
          />,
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
