import { timeAgo } from '../time'
import type { Suggestion } from '../data/suggest'
import type { WithId } from '../data/group'
import type { Store } from '../data/types'
import { StoreChips } from './Prompts'

interface SuggestionsProps {
  suggestions: Suggestion[]
  storeName: (item: Suggestion['item']) => string
  onPick: (s: Suggestion) => void
}

/** Item names that fit what is being typed: "Milk · Costco · bought 6d ago". */
export function Suggestions({ suggestions, storeName, onPick }: SuggestionsProps) {
  return (
    <section className="assist" aria-label="Suggestions">
      <h2 className="label">Suggestions</h2>
      <ul>
        {suggestions.map((s) => {
          const where = storeName(s.item)
          return (
            <li key={s.item.id}>
              <button type="button" className="sugg" onClick={() => onPick(s)}>
                <span className="sname">
                  {s.typo ? (
                    <>
                      Did you mean <b>{s.item.canonicalName}</b>?
                    </>
                  ) : (
                    s.item.canonicalName
                  )}
                </span>
                <span className="meta">
                  {[where, s.boughtAt && `bought ${timeAgo(s.boughtAt)}`]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

interface PreviewProps {
  quantity: string
  name: string
  store: WithId<Store> | null
  /** Shown instead of a store name when none is known yet. */
  fallback: string
  /** An "@token" that fits no store, shown as a warning on the Store chip. */
  unmatched: string | null
  stores: WithId<Store>[]
  picking: boolean
  onQuantity: () => void
  onName: () => void
  onStore: () => void
  onPickStore: (storeId: string | null) => void
}

/** "Will add as · tap to change": the quantity, item and store the typed text will become. */
export function Preview(p: PreviewProps) {
  return (
    <section className="assist" aria-label="Will add as">
      <h2 className="label">Will add as · tap to change</h2>
      <div className="chips">
        <button type="button" className="pchip" onClick={p.onQuantity}>
          <span className="meta">Qty</span> <b>{p.quantity || '–'}</b>
        </button>
        <button type="button" className="pchip" onClick={p.onName}>
          <span className="meta">Item</span> <b>{p.name}</b>
        </button>
        <button
          type="button"
          className={`pchip store${p.store && !p.unmatched ? ` c-${p.store.color}` : ''}`}
          aria-expanded={p.picking}
          onClick={p.onStore}
        >
          <span className="meta">Store</span>{' '}
          {p.unmatched ? (
            <b className="warn">No store “@{p.unmatched}”</b>
          ) : (
            <b>{p.store ? p.store.name : p.fallback}</b>
          )}
        </button>
      </div>
      {p.unmatched && (
        <p className="meta warn" role="status">
          Not a store. It won&apos;t be added to the name.
        </p>
      )}
      {p.picking && <StoreChips label="Choose a store" stores={p.stores} onPick={p.onPickStore} />}
    </section>
  )
}
