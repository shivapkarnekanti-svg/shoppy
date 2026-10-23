import { memo, useEffect, useMemo, useState, type CSSProperties } from 'react'
import { setChecked, setStoreOrders, writeTrip, type Actor } from '../data/actions'
import { entryOrder, inStoreOrder, orderedActiveStores, type WithId } from '../data/group'
import { movedStoreOrders } from '../list/useLongPressDrag'
import { formatQty } from '../data/quantity'
import type { Entry, Store } from '../data/types'
import { countRender } from '../dev/counters'
import { timeAgo } from '../time'
import { Check } from '../ui/Check'
import { Icon } from '../ui/icons'
import { tapHaptic, usePresence } from '../ui/motion'
import { useStable } from '../useStable'
import { FinishSheet } from './FinishSheet'
import { planTrip, type Leftover } from './finishTrip'
import './shopping.css'
import { canKeepScreenOn, useWakeLock } from './useWakeLock'

// React's types do not know the Safari `switch` attribute yet.
declare module 'react' {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- must match React's own declaration
  interface InputHTMLAttributes<T> {
    switch?: ''
  }
}

/** What the home list shows after a trip ends (a toast, no Undo). */
interface TripDone {
  storeName: string
  cleared: number
  moved: number
  removed: number
}

interface Props {
  actor: Actor
  store: WithId<Store>
  entries: WithId<Entry>[]
  /** Active stores, for "Move to other store" when finishing the trip. */
  stores: WithId<Store>[]
  onBack: () => void
  /** Called after the trip is written, just before going back to the list. */
  onFinished?: (done: TripDone) => void
  syncing: boolean
  offline?: boolean
  /** Ids of items with a repeat setting: the ones bought get stamped when the trip ends. */
  repeating?: ReadonlySet<string>
}

const created = (e: Entry) => e.createdAt?.toMillis() ?? Number.MAX_SAFE_INTEGER

/** Someone else's item counts as "just added" for this long (generous, to forgive clock skew). */
const NEW_MS = 15 * 60_000
/** Items added by others within this long of the newest one share one banner. */
const BATCH_MS = 2_000
/** "Saving…" only shows once a write has been pending this long. */
const SAVING_MS = 400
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
  onFinished,
  syncing,
  offline,
  repeating,
}: Props) {
  const [screenOn, setScreenOn] = useState(readScreenOn)
  useWakeLock(screenOn)
  const [finishing, setFinishing] = useState(false)
  // One list in a fixed order: ticking an item never moves it, so a mis-tap is fixed by tapping again.
  // "Any store" items show at every store, below its own; they are one entry, so ticking one ticks it
  // everywhere. They are never leftovers (`toBuy`), but ticked ones are cleared with the trip.
  const { rows, anyRows, toBuy, inCart } = useMemo(() => {
    const mine = entries
      .filter((e) => e.storeId === store.id)
      .sort((a, b) => entryOrder(a) - entryOrder(b))
    const any = entries.filter((e) => !e.storeId).sort((a, b) => entryOrder(a) - entryOrder(b))
    return {
      rows: mine,
      anyRows: any,
      toBuy: mine.filter((e) => !e.checked),
      inCart: [...mine, ...any].filter((e) => e.checked),
    }
  }, [entries, store.id])
  const otherStores = useMemo(
    () => inStoreOrder(stores.filter((s) => s.id !== store.id && !s.archived)),
    [stores, store.id],
  )
  const banner = useJoinedBanner(entries, store.id, actor.uid)
  const present = usePresence(rows, (e) => e.id)
  const presentAny = usePresence(anyRows, (e) => e.id)
  const anyOpen = anyRows.filter((e) => !e.checked).length

  const toggle = useStable((entry: WithId<Entry>) => {
    setChecked(actor, entry.id, !entry.checked)
  })

  function finish(choices: Record<string, Leftover>, moveTargets: Record<string, string>) {
    // Planned from the lists as they are now, not as they were when the sheet opened.
    const plan = planTrip(inCart, toBuy, choices, moveTargets, repeating)
    if (plan.deleteIds.length > 0 || plan.moves.length > 0) {
      writeTrip(actor, plan)
      tapHaptic([10, 60, 10])
      onFinished?.({
        storeName: store.name,
        cleared: plan.cleared,
        moved: plan.moves.length,
        removed: plan.deleteIds.length - plan.cleared,
      })
    }
    // A store that has been shopped goes to the back of the card row, so the next one is first.
    const active = orderedActiveStores(stores)
    setStoreOrders(actor, movedStoreOrders(active, store.id, active.length - 1).changes)
    onBack()
  }

  function toggleScreen() {
    const next = !screenOn
    setScreenOn(next)
    tapHaptic(10)
    try {
      localStorage.setItem(SCREEN_KEY, next ? 'on' : 'off')
    } catch {
      // The choice just lasts until this screen closes.
    }
  }

  const total = toBuy.length + inCart.length + anyOpen
  const full = total > 0 && inCart.length === total
  const progress = { '--p': total === 0 ? 0 : inCart.length / total } as CSSProperties
  const storeVar = `var(--c-${store.color})`
  return (
    <>
      <main className="shop trip" inert={finishing}>
        <header
          className="shophead trip-head"
          style={{ viewTransitionName: 'shop-store' } as CSSProperties}
        >
          <button type="button" className="icon-btn" aria-label="Back to list" onClick={onBack}>
            <Icon name="back" />
          </button>
          <h1 className={`c-${store.color}`}>{`${store.emoji} ${store.name}`.trim()}</h1>
          {canKeepScreenOn() ? (
            <label className="trip-screen">
              <input
                type="checkbox"
                switch=""
                role="switch"
                checked={screenOn}
                onChange={toggleScreen}
              />
              <span>Keep screen on</span>
            </label>
          ) : (
            <span />
          )}
        </header>

        <div className="trip-progress">
          <p aria-live="polite" data-testid="trip-progress-text">
            {full ? 'Everything is in the cart' : `${inCart.length} of ${total} in cart`}
          </p>
          <TripStatus pending={syncing} offline={offline} />
          <div
            className={full ? 'trip-bar-track pulse' : 'trip-bar-track'}
            role="progressbar"
            aria-label="Items in cart"
            aria-valuemin={0}
            aria-valuemax={total}
            aria-valuenow={inCart.length}
          >
            <div className="trip-bar-fill" style={progress} />
          </div>
        </div>

        {banner.length > 0 && (
          <JoinedBanner batch={banner} storeName={store.name} onDismiss={banner.dismiss} />
        )}

        <h2 id="shop-heading" tabIndex={-1} className="trip-sr">
          To buy <span className="count">{toBuy.length}</span>
        </h2>
        {rows.length === 0 ? (
          anyRows.length === 0 && (
            <p className="empty">{`Nothing to buy at ${store.name} right now.`}</p>
          )
        ) : (
          <>
            <ul aria-labelledby="shop-heading" className="trip-list">
              {present.map((p) => (
                <ShopRow
                  key={p.key}
                  entry={p.item}
                  phase={p.phase}
                  storeVar={storeVar}
                  onToggle={toggle}
                />
              ))}
            </ul>
          </>
        )}

        {anyRows.length > 0 && (
          <section aria-labelledby="any-heading" className="trip-any">
            <h2 id="any-heading">
              <Icon name="globe" size={18} /> Any store · <span className="count">{anyOpen}</span>
            </h2>
            <ul className="trip-list">
              {presentAny.map((p) => (
                <ShopRow
                  key={p.key}
                  entry={p.item}
                  phase={p.phase}
                  storeVar={storeVar}
                  onToggle={toggle}
                />
              ))}
            </ul>
          </section>
        )}

        <div className="trip-done">
          <button
            type="button"
            className={full ? 'primary big grow' : 'primary big'}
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

/** "Saved offline" / "Saving…" / "Synced": whether the checks are safe on this phone or the server. */
function TripStatus({ pending, offline }: { pending: boolean; offline?: boolean }) {
  // "Saving…" only after the write has been pending for a moment, so quick saves never flicker.
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    if (!pending) return
    const timer = window.setTimeout(() => setSlow(true), SAVING_MS)
    return () => {
      window.clearTimeout(timer)
      setSlow(false)
    }
  }, [pending])
  const [icon, label] = offline
    ? (['check', 'Saved offline'] as const)
    : pending && slow
      ? (['sync', 'Saving…'] as const)
      : (['check', 'Synced'] as const)
  return (
    <span className="trip-status" role="status">
      <Icon name={icon} size={16} /> {label}
    </span>
  )
}

type Joined = WithId<Entry>[] & { dismiss: () => void }

/**
 * Items other members added to this store since the screen opened (no extra reads: they come from
 * the entries listener that is already running). Items that were already there when the screen
 * opened do not count, and neither do old ones that arrive late after a reload. Adds that land
 * within 2 s of the newest one are returned together, so they show as one banner.
 */
function useJoinedBanner(entries: WithId<Entry>[], storeId: string, uid: string): Joined {
  const [seen] = useState(() => new Set(entries.map((e) => e.id)))
  const [dismissed, setDismissed] = useState<ReadonlySet<string>>(new Set())
  const [mountedAt] = useState(() => Date.now())
  const fresh = entries
    .filter(
      (e) =>
        e.storeId === storeId &&
        !e.checked &&
        e.addedBy !== uid &&
        !seen.has(e.id) &&
        !dismissed.has(e.id) &&
        created(e) > mountedAt - NEW_MS,
    )
    .sort((a, b) => created(b) - created(a))
  const newest = fresh[0]
  const batch = newest ? fresh.filter((e) => created(newest) - created(e) <= BATCH_MS) : []
  return Object.assign(batch, {
    dismiss: () => setDismissed(new Set([...dismissed, ...batch.map((e) => e.id)])),
  })
}

function bannerText(batch: WithId<Entry>[], storeName: string): string {
  const first = batch[0]
  if (!first) return ''
  const nameOf = (e: Entry) => e.addedByName || 'Someone'
  if (batch.length === 1) {
    return `${nameOf(first)} added ${first.displayText} to ${storeName} · ${timeAgo(first.createdAt)}`
  }
  const names = [...new Set(batch.map(nameOf))]
  const who =
    names.length === 1
      ? names[0]
      : names.length === 2
        ? `${names[0]} and ${names[1]}`
        : `${names[0]} and ${names.length - 1} others`
  return `${who} added ${batch.length} items`
}

function JoinedBanner({
  batch,
  storeName,
  onDismiss,
}: {
  batch: WithId<Entry>[]
  storeName: string
  onDismiss: () => void
}) {
  const who = batch[0]?.addedByName || 'Someone'
  return (
    <div className="trip-banner row-enter" role="status">
      <span className="avatar-sm" aria-hidden="true">
        {who.slice(0, 1).toUpperCase()}
      </span>
      <p>{bannerText(batch, storeName)}</p>
      <button type="button" className="link" aria-label="Dismiss" onClick={onDismiss}>
        <Icon name="close" size={20} />
      </button>
    </div>
  )
}

interface RowProps {
  entry: WithId<Entry>
  phase: 'idle' | 'enter' | 'exit'
  storeVar: string
  onToggle: (entry: WithId<Entry>) => void
}

const ShopRow = memo(function ShopRow({ entry, phase, storeVar, onToggle }: RowProps) {
  countRender(`shop:${entry.id}`)
  const id = `chk-${entry.id}`
  const qty = formatQty(entry.quantity)
  const leaving = phase === 'exit'
  const flash = phase === 'enter' ? ' row-enter' : ''
  const describedBy = [qty && `sq-${entry.id}`, entry.note && `sn-${entry.id}`]
    .filter(Boolean)
    .join(' ')
  return (
    <li className={leaving ? 'row-wrap leaving' : 'row-wrap'} inert={leaving}>
      <div className="row-inner">
        <div
          className={`shoprow ripple${entry.checked ? ' done' : ''}${flash}`}
          style={{ '--store': storeVar } as CSSProperties}
        >
          <Check
            id={id}
            label={entry.displayText}
            checked={entry.checked}
            size="lg"
            describedBy={describedBy || undefined}
            onChange={() => onToggle(entry)}
          />
          <label htmlFor={id} className="shopname">
            <span className="shoptext">
              <span className="name row-name">{entry.displayText}</span>
              {entry.note && (
                <span id={`sn-${entry.id}`} className="meta">
                  {entry.note}
                </span>
              )}
            </span>
            {qty && (
              <span id={`sq-${entry.id}`} className="qty meta">
                {qty}
              </span>
            )}
          </label>
        </div>
      </div>
    </li>
  )
})
