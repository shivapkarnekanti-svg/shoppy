import { memo, useMemo } from 'react'
import { setChecked, setDeleted, setManyDeleted, type Actor } from '../data/actions'
import type { WithId } from '../data/group'
import type { Entry, Store } from '../data/types'
import { countRender } from '../dev/counters'
import { SyncState } from '../list/ConnectionBanner'
import { useFocusLater } from '../useFocusLater'
import { useStable } from '../useStable'
import { useWakeLock } from './useWakeLock'

interface Props {
  actor: Actor
  store: WithId<Store>
  entries: WithId<Entry>[]
  onBack: () => void
  /** Shows the 5-second Undo message (it lives in the parent so it survives leaving this screen). */
  showUndo: (text: string, run: () => void) => void
  syncing: boolean
  offline?: boolean
}

const created = (e: Entry) => e.createdAt?.toMillis() ?? Number.MAX_SAFE_INTEGER
const checkedAt = (e: Entry) => e.checkedAt?.toMillis() ?? 0

/** Full-screen list of one store's items, with big tap targets, for use in the aisle. */
export default function ShoppingMode({
  actor,
  store,
  entries,
  onBack,
  showUndo,
  syncing,
  offline,
}: Props) {
  useWakeLock()
  const { toBuy, inCart } = useMemo(() => {
    const mine = entries.filter((e) => e.storeId === store.id)
    return {
      toBuy: mine.filter((e) => !e.checked).sort((a, b) => created(a) - created(b)),
      inCart: mine.filter((e) => e.checked).sort((a, b) => checkedAt(b) - checkedAt(a)),
    }
  }, [entries, store.id])
  const focusId = useFocusLater(toBuy)

  /** After a row leaves the list, keep keyboard focus nearby instead of dropping it on the page. */
  function focusNeighbour(id: string) {
    const i = toBuy.findIndex((e) => e.id === id)
    const next = toBuy[i + 1] ?? toBuy[i - 1]
    focusId(next ? `chk-${next.id}` : 'shop-heading')
  }

  const toggle = useStable((entry: WithId<Entry>) => {
    const checked = !entry.checked
    setChecked(actor, entry.id, checked)
    if (!checked) return
    focusNeighbour(entry.id)
    showUndo(`Checked “${entry.displayText}”`, () => {
      setChecked(actor, entry.id, false)
      focusId(`chk-${entry.id}`)
    })
  })
  const remove = useStable((entry: WithId<Entry>) => {
    setDeleted(actor, entry.id, true)
    focusNeighbour(entry.id)
    showUndo(`Deleted “${entry.displayText}”`, () => {
      setDeleted(actor, entry.id, false)
      focusId(`chk-${entry.id}`)
    })
  })

  function done() {
    const ids = inCart.map((e) => e.id)
    if (ids.length === 0) return
    setManyDeleted(actor, ids, true)
    showUndo(`Cleared ${ids.length} ${ids.length === 1 ? 'item' : 'items'}`, () =>
      setManyDeleted(actor, ids, false),
    )
    onBack()
  }

  return (
    <main className="shop">
      <header className="shophead">
        <button type="button" className="link" onClick={onBack}>
          ← List
        </button>
        <h1 className={`c-${store.color}`}>{`${store.emoji} ${store.name}`.trim()}</h1>
        <SyncState pending={syncing} offline={offline} />
      </header>

      <h2 id="shop-heading" tabIndex={-1}>
        To buy <span className="count">{toBuy.length}</span>
      </h2>
      {toBuy.length === 0 ? (
        <p className="empty">
          {inCart.length > 0
            ? 'Everything is in the cart.'
            : `Nothing to buy at ${store.name} right now.`}
        </p>
      ) : (
        <ul aria-labelledby="shop-heading">
          {toBuy.map((entry) => (
            <ShopRow key={entry.id} entry={entry} onToggle={toggle} onRemove={remove} />
          ))}
        </ul>
      )}

      {inCart.length > 0 && (
        <details className="cart">
          <summary>In cart ({inCart.length})</summary>
          <ul>
            {inCart.map((entry) => (
              <ShopRow key={entry.id} entry={entry} onToggle={toggle} onRemove={remove} />
            ))}
          </ul>
        </details>
      )}

      <button type="button" className="primary big" disabled={inCart.length === 0} onClick={done}>
        Done shopping
      </button>
    </main>
  )
}

interface RowProps {
  entry: WithId<Entry>
  onToggle: (entry: WithId<Entry>) => void
  onRemove: (entry: WithId<Entry>) => void
}

const ShopRow = memo(function ShopRow({ entry, onToggle, onRemove }: RowProps) {
  countRender(`shop:${entry.id}`)
  const id = `chk-${entry.id}`
  return (
    <li className={`shoprow${entry.checked ? ' done' : ''}`}>
      <input
        id={id}
        type="checkbox"
        className="check"
        aria-label={entry.displayText}
        checked={entry.checked}
        onChange={() => onToggle(entry)}
      />
      <label htmlFor={id} className="shopname">
        <span className="name">{entry.displayText}</span>
        {(entry.quantity || entry.note) && (
          <span className="meta">{[entry.quantity, entry.note].filter(Boolean).join(' · ')}</span>
        )}
      </label>
      {!entry.checked && (
        <button
          type="button"
          className="link"
          aria-label={`Delete ${entry.displayText}`}
          onClick={() => onRemove(entry)}
        >
          Delete
        </button>
      )}
    </li>
  )
})
