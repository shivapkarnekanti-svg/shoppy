import { memo, useEffect, useRef, useState, type FormEvent } from 'react'
import { countRender } from '../dev/counters'
import type { WithId } from '../data/group'
import { LIMITS, type Entry, type Item, type Store } from '../data/types'
import { timeAgo } from '../time'
import { StoreChips } from './Prompts'

export type RowUi =
  | { id: string; step: 'pick' }
  | {
      id: string
      step: 'always'
      storeId: string
      storeName: string
      item: WithId<Item> | null
      name: string
    }

export interface EntryFields {
  displayText: string
  quantity: string
  note: string
  storeId: string | null
}

interface Props {
  entry: WithId<Entry>
  /** The entry's store, if it still exists. */
  store: WithId<Store> | undefined
  /** Active stores, for the move chips and the edit form. */
  stores: WithId<Store>[]
  /** The row's own pick/always panel, or null. Other rows' panels never reach this row. */
  ui: RowUi | null
  editing: boolean
  onCheck: (id: string, checked: boolean) => void
  onOpenEdit: (id: string) => void
  onSave: (id: string, fields: EntryFields) => void
  onCancelEdit: () => void
  onDelete: (entry: WithId<Entry>) => void
  onToggleBadge: (id: string) => void
  onPickStore: (entry: WithId<Entry>, storeId: string | null) => void
  onAlways: (ui: Extract<RowUi, { step: 'always' }>) => void
  onDismiss: () => void
}

/**
 * One list row. Memoized: every prop is the same object when nothing about this row changed, so
 * checking one item re-renders only that item's row.
 */
export const EntryRow = memo(function EntryRow(p: Props) {
  countRender(`row:${p.entry.id}`)
  const { entry, store, ui } = p
  if (p.editing) {
    return (
      <li className="row editing">
        <EditForm
          entry={entry}
          stores={p.stores}
          onSave={(fields) => p.onSave(entry.id, fields)}
          onCancel={p.onCancelEdit}
          onDelete={() => p.onDelete(entry)}
        />
      </li>
    )
  }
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
      <button type="button" className="body" onClick={() => p.onOpenEdit(entry.id)}>
        <span className="name">
          {entry.displayText}
          {entry.quantity && <span className="qty"> × {entry.quantity}</span>}
        </span>
        {entry.note && <span className="meta">{entry.note}</span>}
        <span className="meta">
          Added by {entry.addedByName} · {timeAgo(entry.createdAt)}
        </span>
      </button>
      <button
        type="button"
        className={`badge c-${store?.color ?? 'gray'}`}
        aria-label={`Store: ${store?.name ?? 'Any store'}. Change store for ${entry.displayText}`}
        aria-expanded={ui !== null}
        onClick={() => p.onToggleBadge(entry.id)}
      >
        {store?.name ?? 'Any store'}
      </button>
      {ui?.step === 'pick' && (
        <div className="rowtools">
          <StoreChips
            label={`Move ${entry.displayText} to`}
            stores={p.stores}
            onPick={(id) => p.onPickStore(entry, id)}
          />
        </div>
      )}
      {ui?.step === 'always' && (
        <div className="rowtools" role="status">
          <span>
            Always buy {ui.name} at {ui.storeName}?
          </span>
          <button type="button" className="primary" onClick={() => p.onAlways(ui)}>
            Yes
          </button>
          <button type="button" className="secondary" onClick={p.onDismiss}>
            Just this time
          </button>
        </div>
      )}
    </li>
  )
})

interface EditProps {
  entry: WithId<Entry>
  stores: WithId<Store>[]
  onSave: (f: EntryFields) => void
  onCancel: () => void
  onDelete: () => void
}

function EditForm({ entry, stores, onSave, onCancel, onDelete }: EditProps) {
  const [name, setName] = useState(entry.displayText)
  const [quantity, setQuantity] = useState(entry.quantity)
  const [note, setNote] = useState(entry.note)
  const [store, setStore] = useState(entry.storeId ?? '')
  const first = useRef<HTMLInputElement>(null)
  useEffect(() => first.current?.focus(), [])

  function submit(e: FormEvent) {
    e.preventDefault()
    const displayText = name.trim().slice(0, LIMITS.displayText)
    if (!displayText) return
    onSave({ displayText, quantity: quantity.trim(), note: note.trim(), storeId: store || null })
  }

  return (
    <form className="edit" onSubmit={submit} aria-label={`Edit ${entry.displayText}`}>
      <label className="field">
        <span>Name</span>
        <input
          ref={first}
          value={name}
          maxLength={LIMITS.displayText}
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <label className="field">
        <span>Quantity</span>
        <input
          value={quantity}
          maxLength={LIMITS.quantity}
          onChange={(e) => setQuantity(e.target.value)}
        />
      </label>
      <label className="field">
        <span>Note</span>
        <input value={note} maxLength={LIMITS.note} onChange={(e) => setNote(e.target.value)} />
      </label>
      <label className="field">
        <span>Store</span>
        <select value={store} onChange={(e) => setStore(e.target.value)}>
          <option value="">Any store</option>
          {stores.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </label>
      <div className="actions">
        <button className="primary" type="submit">
          Save
        </button>
        <button type="button" className="secondary" onClick={onCancel}>
          Cancel
        </button>
        <button type="button" className="danger" onClick={onDelete}>
          Delete
        </button>
      </div>
    </form>
  )
}
