import { memo } from 'react'
import { countRender } from '../dev/counters'
import type { WithId } from '../data/group'
import type { Entry } from '../data/types'
import { timeAgo, within } from '../time'

interface Props {
  entry: WithId<Entry>
  /** The signed-in user, to tell their own items from the ones other members added. */
  uid: string
  onCheck: (id: string, checked: boolean) => void
  /** Open the item sheet for this row. */
  onOpen: (id: string) => void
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
  const newcomer = entry.addedBy !== p.uid && within(entry.createdAt, HOUR_MS)
  return (
    <li className={`row${entry.checked ? ' done' : ''}`}>
      <input
        id={`chk-${entry.id}`}
        type="checkbox"
        className="check"
        aria-label={entry.displayText}
        checked={entry.checked}
        onChange={(e) => p.onCheck(entry.id, e.target.checked)}
      />
      <button
        type="button"
        id={`row-${entry.id}`}
        className="body"
        aria-haspopup="dialog"
        onClick={() => p.onOpen(entry.id)}
      >
        <span className="name">{entry.displayText}</span>
        {entry.quantity && <span className="qty">{entry.quantity}</span>}
        {entry.note && <span className="meta note">{entry.note}</span>}
        {newcomer && (
          <span className="meta added">
            <span className="avatar-sm" aria-hidden="true">
              {initial(entry.addedByName)}
            </span>
            added {timeAgo(entry.createdAt)}
          </span>
        )}
      </button>
    </li>
  )
})
