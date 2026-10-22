import { tapHaptic } from './motion'

/** Round animated checkbox. Still a native checkbox for assistive tech. */
export function Check({
  id,
  label,
  checked,
  describedBy,
  onChange,
  size = 'md',
}: {
  id: string
  label: string
  /** Ids of the spans (quantity, note, ...) read after the name. */
  describedBy?: string
  checked: boolean
  onChange: (checked: boolean) => void
  size?: 'md' | 'lg'
}) {
  return (
    <span className={size === 'lg' ? 'check-wrap lg' : 'check-wrap'}>
      <input
        type="checkbox"
        className="check"
        id={id}
        aria-label={label}
        aria-describedby={describedBy}
        checked={checked}
        onChange={(e) => {
          if (e.target.checked) tapHaptic(10)
          onChange(e.target.checked)
        }}
      />
      <svg className="check-mark" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M6 12.5l4 4 8-9" pathLength="20" />
      </svg>
    </span>
  )
}
