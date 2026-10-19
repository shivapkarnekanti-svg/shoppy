import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { signOut } from 'firebase/auth'
import { services } from '../firebase'
import { addEntry, editEntry, seedStarterStores, setChecked, setDeleted } from '../data/actions'
import type { Actor } from '../data/actions'
import { groupEntries, type WithId } from '../data/group'
import { useFamilyData } from '../data/useFamilyData'
import { LIMITS, type Entry, type Store } from '../data/types'
import { timeAgo } from '../time'

const UNDO_MS = 5000

interface Props {
  uid: string
  displayName: string
}

export function ShoppingList({ uid, displayName }: Props) {
  const { stores, entries, loaded, error } = useFamilyData()
  const actor = useMemo<Actor>(
    () => ({ db: services().db, uid, name: displayName }),
    [uid, displayName],
  )
  const [text, setText] = useState('')
  const [storeId, setStoreId] = useState('')
  const [editing, setEditing] = useState<string | null>(null)
  const [undo, setUndo] = useState<{ id: string; label: string } | null>(null)
  const timer = useRef<number | undefined>(undefined)

  // Ask the browser not to evict the offline cache. Safe to call repeatedly; ignored if unsupported.
  useEffect(() => {
    void navigator.storage?.persist?.()
  }, [])
  useEffect(() => () => window.clearTimeout(timer.current), [])

  const active = useMemo(() => stores.filter((s) => !s.archived), [stores])
  const groups = useMemo(() => groupEntries(entries, stores), [entries, stores])

  function submit(e: FormEvent) {
    e.preventDefault()
    const value = text.trim().slice(0, LIMITS.displayText)
    if (!value) return
    addEntry(actor, value, storeId || null)
    setText('')
  }

  function remove(entry: WithId<Entry>) {
    setDeleted(actor, entry.id, true)
    setEditing(null)
    setUndo({ id: entry.id, label: entry.displayText })
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setUndo(null), UNDO_MS)
  }

  function undoDelete() {
    if (!undo) return
    setDeleted(actor, undo.id, false)
    window.clearTimeout(timer.current)
    setUndo(null)
  }

  return (
    <>
      <header className="top">
        <h1>Shoppy</h1>
        <span className="who">{displayName}</span>
        <button type="button" className="link" onClick={() => void signOut(services().auth)}>
          Sign out
        </button>
      </header>
      <main className="list">
        <form className="add" onSubmit={submit}>
          <label className="field">
            <span>Add an item</span>
            <input
              value={text}
              maxLength={LIMITS.displayText}
              autoComplete="off"
              autoCapitalize="none"
              enterKeyHint="done"
              onChange={(e) => setText(e.target.value)}
            />
          </label>
          <label className="field">
            <span>Store</span>
            <select value={storeId} onChange={(e) => setStoreId(e.target.value)}>
              <option value="">Any store</option>
              {active.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <button className="primary" type="submit">
            Add
          </button>
        </form>

        {error && (
          <p className="error" role="alert">
            Could not load the list. Check your connection.
          </p>
        )}
        {loaded && stores.length === 0 && (
          <section className="setup" aria-labelledby="setup-h">
            <h2 id="setup-h">Stores</h2>
            <p>No stores yet. Start with Costco, Trader Joe&apos;s and the Indian store.</p>
            <button type="button" className="secondary" onClick={() => seedStarterStores(actor)}>
              Set up starter stores
            </button>
          </section>
        )}
        {loaded && entries.length === 0 && stores.length > 0 && (
          <p className="empty">Nothing on the list. Add your first item above.</p>
        )}

        {groups.map((g) => (
          <section key={g.key} className="group" aria-labelledby={`g-${g.key}`}>
            <h2 id={`g-${g.key}`}>
              <span className={`dot c-${g.store?.color ?? 'gray'}`} aria-hidden="true" />
              {g.store ? `${g.store.emoji} ${g.store.name}`.trim() : 'No store'}
              <span className="count">{g.open}</span>
            </h2>
            <ul>
              {g.entries.map((entry) =>
                editing === entry.id ? (
                  <li key={entry.id} className="row editing">
                    <EditForm
                      entry={entry}
                      stores={active}
                      onSave={(fields) => {
                        editEntry(actor, entry.id, fields)
                        setEditing(null)
                      }}
                      onCancel={() => setEditing(null)}
                      onDelete={() => remove(entry)}
                    />
                  </li>
                ) : (
                  <li key={entry.id} className={`row${entry.checked ? ' done' : ''}`}>
                    <input
                      type="checkbox"
                      className="check"
                      aria-label={entry.displayText}
                      checked={entry.checked}
                      onChange={(e) => setChecked(actor, entry.id, e.target.checked)}
                    />
                    <button type="button" className="body" onClick={() => setEditing(entry.id)}>
                      <span className="name">
                        {entry.displayText}
                        {entry.quantity && <span className="qty"> × {entry.quantity}</span>}
                      </span>
                      {entry.note && <span className="meta">{entry.note}</span>}
                      <span className="meta">
                        Added by {entry.addedByName} · {timeAgo(entry.createdAt)}
                      </span>
                    </button>
                  </li>
                ),
              )}
            </ul>
          </section>
        ))}
      </main>
      {undo && (
        <div className="toast" role="status">
          <span>Deleted “{undo.label}”</span>
          <button type="button" onClick={undoDelete}>
            Undo
          </button>
        </div>
      )}
    </>
  )
}

interface EditProps {
  entry: WithId<Entry>
  stores: WithId<Store>[]
  onSave: (f: {
    displayText: string
    quantity: string
    note: string
    storeId: string | null
  }) => void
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
