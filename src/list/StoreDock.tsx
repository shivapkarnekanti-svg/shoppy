import type { CSSProperties } from 'react'

interface DockStore {
  id: string
  name: string
  color: string
}

interface Props {
  stores: DockStore[]
  /** The store under the pointer: a store id, 'none', or null. */
  overId: string | null | undefined
}

/**
 * Shown only while an item is dragged: every active store plus "Any store" as drop pills, so a
 * far-away or filtered-out store can still be reached. Drops go through the same hook as groups.
 */
export function StoreDock({ stores, overId }: Props) {
  const pill = (id: string, name: string, color: string) => (
    <span
      key={id}
      role="listitem"
      className="dockpill"
      data-drop-target={id}
      data-over={overId === id ? '' : undefined}
      style={{ '--drop-color': color } as CSSProperties}
    >
      {name}
    </span>
  )
  return (
    <div className="storedock" role="list" aria-label="Move to a store">
      {stores.map((s) => pill(s.id, s.name, `var(--c-${s.color})`))}
      {pill('none', 'Any store', 'var(--muted)')}
    </div>
  )
}
