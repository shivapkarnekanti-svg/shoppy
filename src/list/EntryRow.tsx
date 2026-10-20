import { memo, useEffect, useRef, useState, type FormEvent } from 'react'
import { countRender } from '../dev/counters'
import type { WithId } from '../data/group'
import { LIMITS, type Entry, type Item, type Store } from '../data/types'
import { timeAgo, within } from '../time'

/** The "Always buy X at Y?" question shown under a row after its store was changed. */
export interface RowUi {
  id: string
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
  /** The signed-in user, to tell their own items from the ones other members added. */
  uid: string
  /** Active stores, for the edit form. */
  stores: WithId<Store>[]
  /** The row's own "always" question, or null. Other rows' questions never reach this row. */
  ui: RowUi | null
  editing: boolean
  onCheck: (id: string, checked: boolean) => void
  onOpenEdit: (id: string) => void
  onSave: (id: string, fields: EntryFields) => void
  onCancelEdit: () => void
  onDelete: (entry: WithId<Entry>) => void
  onAlways: (ui: RowUi) => void
  onDismiss: () => void
}

const HOUR_MS = 3_600_000
const initial = (name: string) => name.trim().charAt(0).toUpperCase() || '?'

/**
 * One list row. Memoized: every prop is the same object when nothing about this row changed, so
 * checking one item re-renders only that item's row.
 */
export const EntryRow = memo(function EntryRow(p: Props) {
  countRender(`row:${p.entry.id}`)
  const { entry, ui } = p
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
      <button type="button" className="body" onClick={() => p.onOpenEdit(entry.id)}>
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
      {ui && (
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
