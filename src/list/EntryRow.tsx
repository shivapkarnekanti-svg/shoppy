import { memo, type CSSProperties } from 'react'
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
  return (
    <li
      className={`row-wrap${leaving ? ' leaving' : ''}`}
      {...(p.press && !leaving ? p.press(entry.id) : undefined)}
    >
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
        {rows.map((r) => (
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
            {...actions}
          />
        ))}
      </ul>
    </section>
  )
}
