import { memo, useMemo, useState } from 'react'
import { setChecked, setDeleted, writeTrip, type Actor } from '../data/actions'
import { inStoreOrder, type WithId } from '../data/group'
import type { Entry, Store } from '../data/types'
import { countRender } from '../dev/counters'
import { timeAgo } from '../time'
import { useFocusLater } from '../useFocusLater'
import { useStable } from '../useStable'
import { FinishSheet } from './FinishSheet'
import { planTrip, tripSummary, type Leftover } from './finishTrip'
import './shopping.css'
import { canKeepScreenOn, useWakeLock } from './useWakeLock'

interface Props {
  actor: Actor
  store: WithId<Store>
  entries: WithId<Entry>[]
  /** Active stores, for "Move to other store" when finishing the trip. */
  stores: WithId<Store>[]
  onBack: () => void
  /** Shows the 5-second Undo message (it lives in the parent so it survives leaving this screen). */
  showUndo: (text: string, run: () => void) => void
  syncing: boolean
  offline?: boolean
}

const created = (e: Entry) => e.createdAt?.toMillis() ?? Number.MAX_SAFE_INTEGER
const checkedAt = (e: Entry) => e.checkedAt?.toMillis() ?? 0

/** Someone else's item counts as "just added" for this long (generous, to forgive clock skew). */
const NEW_MS = 15 * 60_000
const SCREEN_KEY = 'shoppy.screenOn'

function readScreenOn(): boolean {
  try {
    return localStorage.getItem(SCREEN_KEY) !== 'off'
  } catch {
    return true
  }
}

/** Full-screen list of one store's items, with big tap targets, for use in the aisle. */
export default function ShoppingMode({
  actor,
  store,
  entries,
  stores,
  onBack,
  showUndo,
  syncing,
  offline,
}: Props) {
  const [screenOn, setScreenOn] = useState(readScreenOn)
  useWakeLock(screenOn)
  const [finishing, setFinishing] = useState(false)
  const { toBuy, inCart } = useMemo(() => {
    const mine = entries.filter((e) => e.storeId === store.id)
    return {
      toBuy: mine.filter((e) => !e.checked).sort((a, b) => created(a) - created(b)),
      inCart: mine.filter((e) => e.checked).sort((a, b) => checkedAt(b) - checkedAt(a)),
    }
  }, [entries, store.id])
  const otherStores = useMemo(
    () => inStoreOrder(stores.filter((s) => s.id !== store.id && !s.archived)),
    [stores, store.id],
  )
  const focusId = useFocusLater(toBuy)
  const banner = useJoinedBanner(entries, store.id, actor.uid)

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

  function finish(choices: Record<string, Leftover>, moveTo: string | null) {
    // Planned from the lists as they are now, not as they were when the sheet opened.
    const plan = planTrip(inCart, toBuy, choices, moveTo)
    if (plan.cleared === 0) return
    writeTrip(actor, plan, false)
    showUndo(tripSummary(plan), () => writeTrip(actor, plan, true))
    onBack()
  }

  function toggleScreen() {
    const next = !screenOn
    setScreenOn(next)
    try {
      localStorage.setItem(SCREEN_KEY, next ? 'on' : 'off')
    } catch {
      // The choice just lasts until this screen closes.
    }
  }

  const total = toBuy.length + inCart.length
  return (
    <>
      <main className="shop trip" inert={finishing}>
        <header className="shophead trip-head">
          <button type="button" className="trip-back" aria-label="Back to list" onClick={onBack}>
            <span aria-hidden="true">←</span>
          </button>
          <h1 className={`c-${store.color}`}>{`${store.emoji} ${store.name}`.trim()}</h1>
          {canKeepScreenOn() ? (
            <button
              type="button"
              className="trip-screen"
              aria-pressed={screenOn}
              aria-label="Screen on"
              onClick={toggleScreen}
            >
              <span aria-hidden="true">☀</span> {screenOn ? 'On' : 'Off'}
            </button>
          ) : (
            <span />
          )}
        </header>

        <div className="trip-progress">
          <p>
            {inCart.length} of {total} in cart
          </p>
          <TripStatus pending={syncing} offline={offline} />
          <div
            className="trip-bar-track"
            role="progressbar"
            aria-label="Items in cart"
            aria-valuemin={0}
            aria-valuemax={total}
            aria-valuenow={inCart.length}
          >
            <div
              className="trip-bar-fill"
              style={{ width: total === 0 ? '0%' : `${(inCart.length / total) * 100}%` }}
            />
          </div>
        </div>

        {banner && <JoinedBanner entry={banner} storeName={store.name} />}

        <h2 id="shop-heading" tabIndex={-1} className="trip-sr">
          To buy <span className="count">{toBuy.length}</span>
        </h2>
        {toBuy.length === 0 ? (
          <p className="empty">
            {inCart.length > 0
              ? 'Everything is in the cart.'
              : `Nothing to buy at ${store.name} right now.`}
          </p>
        ) : (
          <ul aria-labelledby="shop-heading" className="trip-list">
            {toBuy.map((entry) => (
              <ShopRow key={entry.id} entry={entry} onToggle={toggle} onRemove={remove} />
            ))}
          </ul>
        )}

        {inCart.length > 0 && (
          <section className="cart" aria-labelledby="cart-heading">
            <h2 id="cart-heading" className="trip-cart-head">
              In cart · {inCart.length}
            </h2>
            <ul className="trip-list">
              {inCart.map((entry) => (
                <ShopRow key={entry.id} entry={entry} onToggle={toggle} onRemove={remove} />
              ))}
            </ul>
          </section>
        )}

        <div className="trip-done">
          <button
            type="button"
            className="primary big"
            disabled={inCart.length === 0}
            onClick={() => setFinishing(true)}
          >
            Done shopping
          </button>
        </div>
      </main>
      {finishing && (
        <FinishSheet
          storeName={store.name}
          inCart={inCart.length}
          unbought={toBuy}
          otherStores={otherStores}
          onFinish={finish}
          onClose={() => setFinishing(false)}
        />
      )}
    </>
  )
}

/** "✓ Saved offline" / "Saving…" / "Synced": whether the checks are safe on this phone or the server. */
function TripStatus({ pending, offline }: { pending: boolean; offline?: boolean }) {
  const [mark, label] = offline
    ? ['✓', 'Saved offline']
    : pending
      ? ['↻', 'Saving…']
      : ['✓', 'Synced']
  return (
    <span className="trip-status" role="status">
      <span aria-hidden="true">{mark}</span> {label}
    </span>
  )
}

/**
 * The newest item another member added to this store since the screen opened (no extra reads: it
 * comes from the entries listener that is already running). Items that were already there when the
 * screen opened do not count, and neither do old ones that arrive late after a reload.
 */
function useJoinedBanner(entries: WithId<Entry>[], storeId: string, uid: string) {
  const [seen] = useState(() => new Set(entries.map((e) => e.id)))
  const [dismissed, setDismissed] = useState<string | null>(null)
  const [mountedAt] = useState(() => Date.now())
  const fresh = entries
    .filter(
      (e) =>
        e.storeId === storeId &&
        !e.checked &&
        e.addedBy !== uid &&
        !seen.has(e.id) &&
        e.id !== dismissed &&
        created(e) > mountedAt - NEW_MS,
    )
    .sort((a, b) => created(b) - created(a))[0]
  return fresh ? { ...fresh, dismiss: () => setDismissed(fresh.id) } : null
}

function JoinedBanner({
  entry,
  storeName,
}: {
  entry: WithId<Entry> & { dismiss: () => void }
  storeName: string
}) {
  const who = entry.addedByName || 'Someone'
  return (
    <div className="trip-banner" role="status">
      <span className="avatar-sm" aria-hidden="true">
        {who.slice(0, 1).toUpperCase()}
      </span>
      <p>
        {who} added {entry.displayText} to {storeName} · {timeAgo(entry.createdAt)}
      </p>
      <button type="button" className="link" aria-label="Dismiss" onClick={entry.dismiss}>
        <span aria-hidden="true">×</span>
      </button>
    </div>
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
          className="link trip-delete"
          aria-label={`Delete ${entry.displayText}`}
          onClick={() => onRemove(entry)}
        >
          <span aria-hidden="true">×</span>
        </button>
      )}
    </li>
  )
})
