import { useEffect, useRef } from 'react'

/**
 * Returns `focusId(id)`: focuses the element with that id now, or as soon as it appears after
 * `changed` changes (for example a row that comes back after Undo).
 */
export function useFocusLater(changed: unknown): (id: string) => void {
  const wanted = useRef<string | null>(null)
  useEffect(() => {
    if (!wanted.current) return
    const el = document.getElementById(wanted.current)
    if (el) {
      el.focus()
      wanted.current = null
    }
  }, [changed])
  return (id) => {
    const el = document.getElementById(id)
    if (el) el.focus()
    else wanted.current = id
  }
}
