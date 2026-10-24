import { useCallback, useEffect, useRef, useState, type PointerEvent, type RefObject } from 'react'

/** Hold time before a press becomes a drag. */
export const LONG_PRESS_MS = 400
/** Movement (px) before the hold completes that turns the press into a scroll. */
export const MOVE_THRESHOLD = 8
/** Distance (px) from the scroll area edge where auto-scroll starts. */
export const EDGE_PX = 48
/** Fastest auto-scroll, px per animation frame. */
export const MAX_SCROLL_STEP = 14

/**
 * Timer and movement logic for one press, kept free of React and the DOM so it is easy to test.
 * `down` starts the timer; `move` cancels it if the pointer strays more than MOVE_THRESHOLD px;
 * `up` / `cancel` stop it. `onHold` fires once, only if the hold completes without cancelling.
 */
export class PressTracker {
  private timer: ReturnType<typeof setTimeout> | null = null
  private x = 0
  private y = 0
  held = false

  constructor(private readonly onHold: () => void) {}

  get pending(): boolean {
    return this.timer !== null
  }

  down(x: number, y: number): void {
    this.cancel()
    this.held = false
    this.x = x
    this.y = y
    this.timer = setTimeout(() => {
      this.timer = null
      this.held = true
      this.onHold()
    }, LONG_PRESS_MS)
  }

  /** Returns true if this move cancelled a pending press (it is a scroll, not a drag). */
  move(x: number, y: number): boolean {
    if (this.timer === null) return false
    if (Math.hypot(x - this.x, y - this.y) > MOVE_THRESHOLD) {
      this.cancel()
      return true
    }
    return false
  }

  cancel(): void {
    if (this.timer !== null) clearTimeout(this.timer)
    this.timer = null
  }

  /** Ends the press. Returns whether the hold had completed. */
  up(): boolean {
    const held = this.held
    this.cancel()
    this.held = false
    return held
  }
}

/**
 * Auto-scroll step for a pointer at `pos` inside an area spanning `start`..`end` (same axis).
 * Negative scrolls towards the start, positive towards the end, 0 when away from the edges.
 * The step grows linearly as the pointer gets closer to (or past) the edge.
 */
export function autoScrollStep(pos: number, start: number, end: number): number {
  if (pos < start + EDGE_PX) {
    const depth = Math.min(1, (start + EDGE_PX - pos) / EDGE_PX)
    return -Math.max(1, Math.round(depth * MAX_SCROLL_STEP))
  }
  if (pos > end - EDGE_PX) {
    const depth = Math.min(1, (pos - (end - EDGE_PX)) / EDGE_PX)
    return Math.max(1, Math.round(depth * MAX_SCROLL_STEP))
  }
  return 0
}

/**
 * New `sortOrder` values after moving the active store `id` to position `toIndex` (0-based, within
 * the active stores in card order). Only active stores are passed in the result's permutation:
 * the active stores keep the same set of sortOrder values, handed out in the new sequence, so
 * archived stores are never touched and cannot collide. Returns only the stores whose value
 * changes, plus the old values for Undo. `active` must already be in card order
 * (`orderedActiveStores`).
 */
export function movedStoreOrders(
  active: { id: string; sortOrder: number }[],
  id: string,
  toIndex: number,
): { changes: { id: string; sortOrder: number }[]; undo: { id: string; sortOrder: number }[] } {
  const from = active.findIndex((s) => s.id === id)
  if (from < 0) return { changes: [], undo: [] }
  const to = Math.max(0, Math.min(active.length - 1, toIndex))
  const sequence = [...active]
  const [item] = sequence.splice(from, 1)
  sequence.splice(to, 0, item!)
  const values = active.map((s) => s.sortOrder).sort((a, b) => a - b)
  // Tied values (e.g. 1, 1) cannot express an order: fall back to 0..n-1 for the active stores.
  const distinct = new Set(values).size === values.length
  const slots = distinct ? values : active.map((_, i) => i)
  const changes: { id: string; sortOrder: number }[] = []
  const undo: { id: string; sortOrder: number }[] = []
  sequence.forEach((s, i) => {
    const next = slots[i]!
    if (next !== s.sortOrder) {
      changes.push({ id: s.id, sortOrder: next })
      undo.push({ id: s.id, sortOrder: s.sortOrder })
    }
  })
  return { changes, undo }
}

export type DragKind = 'item' | 'store'
export type DropSide = 'before' | 'after'

/** Which half of a row (top `top`, height `height`) the pointer height `y` is in. */
export function dropSide(y: number, top: number, height: number): DropSide {
  return y < top + height / 2 ? 'before' : 'after'
}

/**
 * Index in `ordered` (the target store's rows, without the moved one) where a row dropped
 * `side` of `targetId` lands. Pass the result to `movedEntryKey` as `toIndex`.
 */
export function dropIndex(ordered: { id: string }[], targetId: string, side: DropSide): number {
  const i = ordered.findIndex((e) => e.id === targetId)
  return i < 0 ? ordered.length : side === 'before' ? i : i + 1
}

/** What the DragLayer and the Home container need while a drag is active (null when idle). */
export interface DragState {
  kind: DragKind
  /** Id of the dragged thing (entry id or store id). */
  sourceId: string
  /** Id of the valid target under the pointer, or null. */
  overId: string | null
  /** Over a row: drop before or after it (the half under the pointer). Null otherwise. */
  side: DropSide | null
  /** The pressed element; DragLayer clones it for the floating copy. */
  el: HTMLElement
  /** Where inside the element the finger grabbed it. */
  grabX: number
  grabY: number
}

export interface LongPressDragOptions {
  kind: DragKind
  /** False while a sheet or dialog is open, or another drag exists: presses are ignored. */
  enabled: boolean
  /**
   * Element that gets `data-dragging="item"|"store"` while a drag is active (the Home container).
   * Set directly on the DOM so no row re-renders.
   */
  containerRef: RefObject<HTMLElement | null>
  /** The scrolling element for auto-scroll: the list (axis "y") or the store row (axis "x"). */
  scrollRef: RefObject<HTMLElement | null>
  axis: 'y' | 'x'
  /**
   * Is `targetId` (from the nearest `[data-drop-target]` under the pointer) a valid drop for
   * `sourceId`? Return false for the item's own store (dropping there is a no-op) and for
   * anything the dragged thing cannot go on.
   */
  isValidTarget: (sourceId: string, targetId: string) => boolean
  /** Called once on a drop over a valid target. Do not await writes in here. */
  onDrop: (sourceId: string, targetId: string, side: DropSide | null) => void
  /** Called when a drag ends without a drop (Escape, outside any target, pointer cancelled). */
  onCancel?: (sourceId: string) => void
  /** Called when the hold completes, after the haptic tick. */
  onStart?: (sourceId: string) => void
}

export interface LongPressDrag {
  /** The active drag, or null. Changes on start, on a new target, and on end only. */
  drag: DragState | null
  /** Live pointer position (client px), updated on every move without re-rendering. */
  pointer: RefObject<{ x: number; y: number }>
  /**
   * Spread onto a row or card: `<li {...bind(entry.id)}>`. Adds the pointer handlers,
   * `onContextMenu` suppression, and a click guard so a drag never also counts as a tap.
   * Pair with `data-drag-source` styling from drag.css (set automatically on the pressed element).
   */
  bind: (sourceId: string) => {
    onPointerDown: (e: PointerEvent<HTMLElement>) => void
    onContextMenu: (e: { preventDefault: () => void }) => void
    onClickCapture: (e: { stopPropagation: () => void; preventDefault: () => void }) => void
    'data-press': ''
  }
}

/**
 * Long press then drag, with pointer events and pointer capture. Press 400 ms without moving
 * more than 8 px to lift; moving further first means the user is scrolling and nothing starts.
 * Escape, dropping on no valid target, or a cancelled pointer ends the drag and calls `onCancel`.
 * Dropping on a valid target calls `onDrop` once. A drag swallows the click that follows it.
 * Only one drag exists per hook instance; the owner should pass `enabled: false` to the other
 * hook while this one is active (`drag !== null`).
 */
export function useLongPressDrag(opts: LongPressDragOptions): LongPressDrag {
  const [drag, setDrag] = useState<DragState | null>(null)
  const pointer = useRef({ x: 0, y: 0 })
  const optsRef = useRef(opts)
  useEffect(() => {
    optsRef.current = opts
  })
  const active = useRef<{ cleanup: () => void } | null>(null)
  const swallowClick = useRef(false)

  useEffect(() => () => active.current?.cleanup(), [])

  const start = useCallback((sourceId: string, e: PointerEvent<HTMLElement>) => {
    const el = e.currentTarget
    const pointerId = e.pointerId
    pointer.current = { x: e.clientX, y: e.clientY }
    let state: DragState | null = null
    let raf = 0

    const stop = (reason: 'drop' | 'cancel') => {
      const o = optsRef.current
      const target = state?.overId ?? null
      const side = state?.side ?? null
      cancelAnimationFrame(raf)
      cleanup()
      mark(null, null)
      if (state) {
        o.containerRef.current?.removeAttribute('data-dragging')
        el.removeAttribute('data-drag-source')
        swallowClick.current = true
        setTimeout(() => (swallowClick.current = false), 80)
        setDrag(null)
        if (reason === 'drop' && target) o.onDrop(sourceId, target, side)
        else o.onCancel?.(sourceId)
      }
    }

    let marked: HTMLElement | null = null
    const mark = (el: HTMLElement | null, side: DropSide | null) => {
      if (marked && marked !== el) marked.removeAttribute('data-drop-side')
      marked = el
      if (el && side) el.setAttribute('data-drop-side', side)
      else el?.removeAttribute('data-drop-side')
    }

    const hit = (x: number, y: number) => {
      const t = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-drop-target]')
      const id = t?.dataset.dropTarget
      if (!t || !id || !optsRef.current.isValidTarget(sourceId, id)) {
        return { id: null, side: null as DropSide | null, el: null }
      }
      // Over a row, the half of it under the pointer says whether the drop lands before or after.
      if (!id.startsWith('e:')) return { id, side: null as DropSide | null, el: t }
      const r = t.getBoundingClientRect()
      return { id, side: dropSide(y, r.top, r.height), el: t }
    }

    const tracker = new PressTracker(() => {
      const o = optsRef.current
      if (!o.enabled) return cleanup()
      const rect = el.getBoundingClientRect()
      try {
        el.setPointerCapture(pointerId)
      } catch {
        /* capture can fail if the pointer is already gone; window listeners still work */
      }
      navigator.vibrate?.(15)
      el.setAttribute('data-drag-source', '')
      o.containerRef.current?.setAttribute('data-dragging', o.kind)
      const first = hit(pointer.current.x, pointer.current.y)
      mark(first.el, first.side)
      state = {
        kind: o.kind,
        sourceId,
        overId: first.id,
        side: first.side,
        el,
        grabX: pointer.current.x - rect.left,
        grabY: pointer.current.y - rect.top,
      }
      setDrag(state)
      o.onStart?.(sourceId)
      const tick = () => {
        const sc = optsRef.current.scrollRef.current
        if (sc) {
          const r = sc.getBoundingClientRect()
          const horizontal = optsRef.current.axis === 'x'
          const step = horizontal
            ? autoScrollStep(pointer.current.x, r.left, r.right)
            : autoScrollStep(pointer.current.y, r.top, r.bottom)
          if (step) {
            if (horizontal) sc.scrollLeft += step
            else sc.scrollTop += step
            update()
          }
        }
        raf = requestAnimationFrame(tick)
      }
      raf = requestAnimationFrame(tick)
    })

    const update = () => {
      if (!state) return
      const { id: overId, side, el: over } = hit(pointer.current.x, pointer.current.y)
      mark(over, side)
      if (overId !== state.overId || side !== state.side) {
        state = { ...state, overId, side }
        setDrag(state)
      }
    }

    const onMove = (ev: globalThis.PointerEvent) => {
      if (ev.pointerId !== pointerId) return
      pointer.current = { x: ev.clientX, y: ev.clientY }
      if (!state) {
        if (tracker.move(ev.clientX, ev.clientY)) cleanup()
        return
      }
      ev.preventDefault()
      update()
    }
    const onUp = (ev: globalThis.PointerEvent) => {
      if (ev.pointerId !== pointerId) return
      if (state) ev.preventDefault()
      stop('drop')
      cleanup()
    }
    const onCancelEv = (ev: globalThis.PointerEvent) => {
      if (ev.pointerId === pointerId) stop('cancel')
    }
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape' && state) {
        ev.preventDefault()
        stop('cancel')
      }
    }
    // Once lifted, the page must not scroll: touch-action cannot change mid-gesture.
    const onTouchMove = (ev: TouchEvent) => {
      if (state) ev.preventDefault()
    }

    function cleanup() {
      tracker.cancel()
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onCancelEv)
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('touchmove', onTouchMove)
      try {
        el.releasePointerCapture(pointerId)
      } catch {
        /* already released */
      }
      if (active.current?.cleanup === cleanup) active.current = null
    }

    window.addEventListener('pointermove', onMove, { passive: false })
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onCancelEv)
    window.addEventListener('keydown', onKey)
    window.addEventListener('touchmove', onTouchMove, { passive: false })
    active.current = { cleanup }
    tracker.down(e.clientX, e.clientY)
  }, [])

  const bind = useCallback(
    (sourceId: string) => ({
      onPointerDown: (e: PointerEvent<HTMLElement>) => {
        if (!optsRef.current.enabled || active.current) return
        if (e.pointerType === 'mouse' && e.button !== 0) return
        if (!e.isPrimary) return
        start(sourceId, e)
      },
      onContextMenu: (e: { preventDefault: () => void }) => e.preventDefault(),
      onClickCapture: (e: { stopPropagation: () => void; preventDefault: () => void }) => {
        if (swallowClick.current) {
          e.stopPropagation()
          e.preventDefault()
        }
      },
      'data-press': '' as const,
    }),
    [start],
  )

  return { drag, pointer, bind }
}
