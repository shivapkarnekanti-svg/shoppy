import { useEffect, useRef, type RefObject } from 'react'
import type { DragState } from './useLongPressDrag'
import './drag.css'

interface Props {
  /** `drag` from useLongPressDrag; null renders only the (empty) live region. */
  drag: DragState | null
  /** `pointer` from useLongPressDrag. */
  pointer: RefObject<{ x: number; y: number }>
  /**
   * Text for the live region and the label next to the pointer, from the caller, for example
   * "Picked up palak. Over Costco." Empty string for nothing. Set a final message such as
   * "Moved palak to Costco." after a drop by passing it here once `drag` is null.
   */
  announcement: string
  /**
   * Short label shown next to the pointer while over a valid target ("Move to Costco"), or null.
   * Rendered as plain text, never HTML.
   */
  label: string | null
}

/**
 * Floating copy of the dragged row or card that follows the pointer (transform only, no layout
 * change), the "Move to ..." label, and the `aria-live="assertive"` region. Render once, inside
 * the Home container. The clone is a DOM clone of the pressed element with ids removed; it is
 * hidden from assistive tech and ignores pointer events.
 */
export function DragLayer({ drag, pointer, announcement, label }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const tag = useRef<HTMLDivElement>(null)
  const el = drag?.el
  const grabX = drag?.grabX ?? 0
  const grabY = drag?.grabY ?? 0

  useEffect(() => {
    const host = box.current
    if (!el || !host) return
    const rect = el.getBoundingClientRect()
    const clone = el.cloneNode(true) as HTMLElement
    clone.removeAttribute('id')
    clone.removeAttribute('data-drag-source')
    clone.removeAttribute('data-drop-target')
    clone.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'))
    clone
      .querySelectorAll('[data-drop-target]')
      .forEach((n) => n.removeAttribute('data-drop-target'))
    clone.querySelectorAll('button, a, input, select, textarea').forEach((n) => {
      n.setAttribute('tabindex', '-1')
    })
    host.replaceChildren(clone)
    host.style.width = `${rect.width}px`
    host.style.height = `${rect.height}px`
    host.hidden = false
    let raf = 0
    const place = () => {
      const { x, y } = pointer.current
      host.style.transform = `translate(${x - grabX}px, ${y - grabY}px)`
      if (tag.current) tag.current.style.transform = `translate(${x + 16}px, ${y - 44}px)`
      raf = requestAnimationFrame(place)
    }
    place()
    return () => {
      cancelAnimationFrame(raf)
      host.hidden = true
      host.replaceChildren()
    }
  }, [el, grabX, grabY, pointer])

  return (
    <>
      <div ref={box} className="drag-clone" hidden aria-hidden="true" />
      <div ref={tag} className="drag-label" hidden={!drag || !label} aria-hidden="true">
        {label}
      </div>
      <div className="drag-live" aria-live="assertive" aria-atomic="true" role="status">
        {announcement}
      </div>
    </>
  )
}
