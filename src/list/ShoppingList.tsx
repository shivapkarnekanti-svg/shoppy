import { lazy, Suspense, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { signOut } from 'firebase/auth'
import { services } from '../firebase'
import {
  addEntry,
  editEntry,
  moveEntry,
  rememberItem,
  seedStarterStores,
  setChecked,
  setDeleted,
} from '../data/actions'
import type { Actor } from '../data/actions'
import { groupEntries, type WithId } from '../data/group'
import { useFamilyData } from '../data/useFamilyData'
import { LIMITS, type Entry, type Item, type Store } from '../data/types'
import { canon, learn, match, normalize, route, splitQuantity } from '../routing'
import { timeAgo } from '../time'
import { PromptPanel, StoreChips, type AskPrompt, type Draft, type Prompt } from './Prompts'

const ItemsScreen = lazy(() => import('../items/ItemsScreen'))

const UNDO_MS = 5000

interface Props {
  uid: string
  displayName: string
}

export function ShoppingList({ uid, displayName }: Props) {
  const { stores, entries, items, loaded, error } = useFamilyData()
  const actor = useMemo<Actor>(
    () => ({ db: services().db, uid, name: displayName }),
    [uid, displayName],
  )
  const [text, setText] = useState('')
  const [prompt, setPrompt] = useState<Prompt | null>(null)
  const [view, setView] = useState<'list' | 'items'>('list')
  const [rowUi, setRowUi] = useState<RowUi | null>(null)
  const [editing, setEditing] = useState<string | null>(null)
  const [undo, setUndo] = useState<{ id: string; label: string } | null>(null)
  const timer = useRef<number | undefined>(undefined)

  // Ask the browser not to evict the offline cache. Safe to call repeatedly; ignored if unsupported.
  useEffect(() => {
    void navigator.storage?.persist?.()
  }, [])
  useEffect(() => () => window.clearTimeout(timer.current), [])

  const active = useMemo(() => stores.filter((s) => !s.archived), [stores])
  const activeIds = useMemo(() => new Set(active.map((s) => s.id)), [active])
  const storeById = useMemo(() => new Map(stores.map((s) => [s.id, s])), [stores])
  const itemById = useMemo(() => new Map(items.map((i) => [i.id, i])), [items])
  const groups = useMemo(() => groupEntries(entries, stores), [entries, stores])

  function submit(e: FormEvent) {
    e.preventDefault()
    const typed = text.trim()
    if (!typed || prompt) return
    const { rest, quantity } = splitQuantity(typed)
    const found = match(normalize(typed).name, items)
    const draft = {
      text: (rest || typed).slice(0, LIMITS.displayText),
      name: canon(rest || typed),
      quantity: quantity.slice(0, LIMITS.quantity),
    }
    setText('')
    if (found.kind === 'exact') fileKnown({ ...draft, item: found.item, alias: false })
    else if (found.kind === 'suggestion') setPrompt({ kind: 'suggest', ...draft, item: found.item })
    else setPrompt({ kind: 'ask', ...draft, item: null, alias: false })
  }

  /** A known item: file it at its store at once, or ask when it has none. */
  function fileKnown(d: Draft & { item: WithId<Item>; alias: boolean }) {
    const where = route(d.item, activeIds)
    if (where.kind === 'ask') {
      setPrompt({ ...d, kind: 'ask' })
      return
    }
    const entryId = addEntry(actor, d.text, where.storeId, {
      itemId: d.item.id,
      quantity: d.quantity,
    })
    if (d.alias)
      rememberItem(actor, d.item.id, learn(d.item, d.name, where.storeId, { alias: true }))
    setPrompt(null)
    if (where.others.length > 0)
      setPrompt({
        kind: 'switch',
        label: d.text,
        storeId: where.storeId,
        others: where.others,
        entryId,
      })
  }

  /** One tap on a store chip: file the entry, remember the store (unless "Any store"). */
  function choose(p: AskPrompt, storeId: string | null) {
    let itemId = p.item?.id ?? null
    if (storeId)
      itemId = rememberItem(actor, itemId, learn(p.item, p.name, storeId, { alias: p.alias }))
    addEntry(actor, p.text, storeId, { itemId, quantity: p.quantity })
    setPrompt(null)
  }

  function pickStore(entry: WithId<Entry>, storeId: string | null) {
    moveEntry(actor, entry.id, storeId)
    const found = entry.itemId ? itemById.get(entry.itemId) : undefined
    const guess = found ?? matchExact(entry.displayText)
    const current = guess ? route(guess, activeIds) : null
    if (!storeId || (current?.kind === 'store' && current.storeId === storeId)) {
      setRowUi(null)
      return
    }
    setRowUi({
      id: entry.id,
      step: 'always',
      storeId,
      item: guess,
      name: guess?.canonicalName ?? normalize(entry.displayText).name,
    })
  }

  function matchExact(typed: string): WithId<Item> | null {
    const found = match(normalize(typed).name, items)
    return found.kind === 'exact' ? found.item : null
  }

  function always(r: Extract<RowUi, { step: 'always' }>) {
    rememberItem(actor, r.item?.id ?? null, learn(r.item, r.name, r.storeId, { primary: true }))
    setRowUi(null)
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
        <button
          type="button"
          className="link"
          onClick={() => setView(view === 'list' ? 'items' : 'list')}
        >
          {view === 'list' ? 'Items & stores' : 'Back to list'}
        </button>
        <button type="button" className="link" onClick={() => void signOut(services().auth)}>
          Sign out
        </button>
      </header>
      {view === 'items' ? (
        <Suspense fallback={<p className="empty">Loading…</p>}>
          <ItemsScreen actor={actor} items={items} stores={stores} entries={entries} />
        </Suspense>
      ) : (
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
                disabled={prompt?.kind === 'ask' || prompt?.kind === 'suggest'}
                onChange={(e) => setText(e.target.value)}
              />
            </label>
            <button
              className="primary"
              type="submit"
              disabled={prompt?.kind === 'ask' || prompt?.kind === 'suggest'}
            >
              Add
            </button>
          </form>

          {prompt && (
            <PromptPanel
              prompt={prompt}
              stores={active}
              storeById={storeById}
              onChoose={choose}
              onAccept={(p) => fileKnown({ ...p, alias: true })}
              onReject={(p) => setPrompt({ ...p, kind: 'ask', item: null, alias: false })}
              onSwitch={(entryId, storeId) => {
                moveEntry(actor, entryId, storeId)
                setPrompt(null)
              }}
              onCancel={(back) => {
                if (back) setText(back)
                setPrompt(null)
              }}
            />
          )}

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
                      <button
                        type="button"
                        className={`badge c-${storeById.get(entry.storeId ?? '')?.color ?? 'gray'}`}
                        aria-label={`Store: ${storeById.get(entry.storeId ?? '')?.name ?? 'Any store'}. Change store for ${entry.displayText}`}
                        aria-expanded={rowUi?.id === entry.id}
                        onClick={() =>
                          setRowUi(rowUi?.id === entry.id ? null : { id: entry.id, step: 'pick' })
                        }
                      >
                        {storeById.get(entry.storeId ?? '')?.name ?? 'Any store'}
                      </button>
                      {rowUi?.id === entry.id && rowUi.step === 'pick' && (
                        <div className="rowtools">
                          <StoreChips
                            label={`Move ${entry.displayText} to`}
                            stores={active}
                            onPick={(id) => pickStore(entry, id)}
                          />
                        </div>
                      )}
                      {rowUi?.id === entry.id && rowUi.step === 'always' && (
                        <div className="rowtools" role="status">
                          <span>
                            Always buy {rowUi.name} at {storeById.get(rowUi.storeId)?.name}?
                          </span>
                          <button type="button" className="primary" onClick={() => always(rowUi)}>
                            Yes
                          </button>
                          <button
                            type="button"
                            className="secondary"
                            onClick={() => setRowUi(null)}
                          >
                            Just this time
                          </button>
                        </div>
                      )}
                    </li>
                  ),
                )}
              </ul>
            </section>
          ))}
        </main>
      )}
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

type RowUi =
  | { id: string; step: 'pick' }
  | { id: string; step: 'always'; storeId: string; item: WithId<Item> | null; name: string }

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
