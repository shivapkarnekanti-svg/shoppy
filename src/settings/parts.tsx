import type { ReactNode } from 'react'
import { Icon } from '../ui/icons'

/** A captioned card of rows, like the grouped lists in phone settings. */
export function SettingsGroup({
  id,
  title,
  children,
}: {
  id: string
  title: string
  children: ReactNode
}) {
  return (
    <section aria-labelledby={id} className="st-group">
      <h3 id={id} className="st-caption">
        {title}
      </h3>
      <div className="st-card">{children}</div>
    </section>
  )
}

/** One tappable row: a label, an optional value or count, and a chevron. */
export function SettingsRow({
  label,
  value,
  dot,
  onClick,
}: {
  label: string
  value?: ReactNode
  /** Something new behind this row. */
  dot?: boolean
  onClick: () => void
}) {
  return (
    <button type="button" className="st-row" onClick={onClick}>
      <span className="st-row-label">
        {label}
        {dot && <span className="st-dot" aria-label="new" />}
      </span>
      <span className="st-row-end">
        {value !== undefined && <span>{value}</span>}
        <Icon name="chevron-right" size={20} />
      </span>
    </button>
  )
}
