import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react'
import { signOut } from 'firebase/auth'
import { database } from '../database'
import { services } from '../firebase'
import {
  addEntry,
  editEntry,
  mergeDuplicates,
  moveEntry,
  rememberItem,
  seedStarterStores,
  setChecked,
  setDeleted,
} from '../data/actions'
import type { Actor } from '../data/actions'
import { findDuplicates } from '../data/duplicates'
import { groupEntries, inStoreOrder, summarize, type WithId } from '../data/group'
import { useFamilyData } from '../data/useFamilyData'
import { LIMITS, type Entry, type Item, type Role } from '../data/types'
import { InstallPrompt } from '../pwa/InstallPrompt'
import { canon, learn, match, normalize, route, splitQuantity } from '../routing'
import { useFocusLater } from '../useFocusLater'
import { useStable } from '../useStable'
import { AccountMenu } from './AccountMenu'
import { OfflineNotice, SyncState, useOffline } from './ConnectionBanner'
import { EntryRow, type EntryFields, type RowUi } from './EntryRow'
import { PromptPanel, type AskPrompt, type Draft, type Prompt } from './Prompts'

const ItemsScreen = lazy(() => import('../items/ItemsScreen'))
const SettingsScreen = lazy(() => import('../settings/SettingsScreen'))
const ShoppingMode = lazy(() => import('../shopping/ShoppingMode'))

const UNDO_MS = 5000

interface Props {
  uid: string
  displayName: string
  role: Role
}

type View =
  { kind: 'list' } | { kind: 'items' } | { kind: 'settings' } | { kind: 'shop'; storeId: string }
const LIST: View = { kind: 'list' }

/** The view saved in the browser history entry, so reload and the back button land in the right place. */
const savedView = (state: unknown): View => (state as { view?: View } | null)?.view ?? LIST

export function ShoppingList({ uid, displayName, role }: Props) {
  const { stores, entries, items, loaded, error, fromCache, pending } = useFamilyData()
  const offline = useOffline(fromCache)
  const actor = useMemo<Actor>(
    () => ({ db: database(), uid, name: displayName }),
    [uid, displayName],
  )
  const [text, setText] = useState('')
  const [prompt, setPrompt] = useState<Prompt | null>(null)
  const [view, setView] = useState<View>(() => savedView(history.state))
  const [rowUi, setRowUi] = useState<RowUi | null>(null)
  const [editing, setEditing] = useState<string | null>(null)
  const [undo, setUndo] = useState<{ text: string; run: () => void } | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const merging = useRef(new Set<string>())
  const focusId = useFocusLater(entries)

  // Ask the browser not to evict the offline cache. Safe to call repeatedly; ignored if unsupported.
  useEffect(() => {
    void navigator.storage?.persist?.()
  }, [])
  useEffect(() => () => window.clearTimeout(timer.current), [])
  // Back button: go to the view that was saved with the history entry.
  useEffect(() => {
    const onPop = (e: PopStateEvent) => setView(savedView(e.state))
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  // Two people adding the same item (one of them offline) leave two rows. Once everything is
  // confirmed by the server, one device merges them in a transaction. It never runs on add/check.
  useEffect(() => {
    if (!loaded || fromCache || pending || !navigator.onLine) return
    for (const group of findDuplicates(entries)) {
      const key = [group.keep, ...group.drop].join()
      if (merging.current.has(key)) continue
      merging.current.add(key)
      mergeDuplicates(actor, group)
        .catch((e: unknown) => console.warn('Could not merge duplicate entries', e))
        .finally(() => merging.current.delete(key))
    }
  }, [entries, loaded, fromCache, pending, actor])

  const active = useMemo(() => stores.filter((s) => !s.archived), [stores])
  const activeIds = useMemo(() => new Set(active.map((s) => s.id)), [active])
  const storeById = useMemo(() => new Map(stores.map((s) => [s.id, s])), [stores])
  const itemById = useMemo(() => new Map(items.map((i) => [i.id, i])), [items])
  const groups = useMemo(() => groupEntries(entries, stores), [entries, stores])
  const totals = useMemo(() => summarize(groups), [groups])
  const cards = useMemo(() => inStoreOrder(active), [active])
  const groupByKey = useMemo(() => new Map(groups.map((g) => [g.key, g])), [groups])

  const go = useCallback((next: View) => {
    history.pushState({ view: next }, '')
    setView(next)
  }, [])
  const goBack = useCallback(() => {
    if ((history.state as { view?: View } | null)?.view) history.back()
    else setView(LIST)
  }, [])

  const showUndo = useCallback((message: string, run: () => void) => {
    setUndo({ text: message, run })
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setUndo(null), UNDO_MS)
  }, [])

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

  function matchExact(typed: string): WithId<Item> | null {
    const found = match(normalize(typed).name, items)
    return found.kind === 'exact' ? found.item : null
  }

  // Row handlers keep a fixed identity (see useStable) so memoized rows only re-render for their own data.
  /** After the store of an entry was changed in the edit form: offer to remember it for the item. */
  const offerAlways = (entry: WithId<Entry>, storeId: string | null) => {
    if (!storeId || storeId === entry.storeId) return
    const found = entry.itemId ? itemById.get(entry.itemId) : undefined
    const guess = found ?? matchExact(entry.displayText)
    const current = guess ? route(guess, activeIds) : null
    if (current?.kind === 'store' && current.storeId === storeId) return
    setRowUi({
      id: entry.id,
      storeId,
      storeName: storeById.get(storeId)?.name ?? '',
      item: guess,
      name: guess?.canonicalName ?? normalize(entry.displayText).name,
    })
  }
  const always = useStable((r: RowUi) => {
    rememberItem(actor, r.item?.id ?? null, learn(r.item, r.name, r.storeId, { primary: true }))
    setRowUi(null)
  })
  const remove = useStable((entry: WithId<Entry>) => {
    setDeleted(actor, entry.id, true)
    setEditing(null)
    showUndo(`Deleted “${entry.displayText}”`, () => {
      setDeleted(actor, entry.id, false)
      focusId(`chk-${entry.id}`)
    })
    focusId('add-item')
  })
  const check = useCallback(
    (id: string, checked: boolean) => setChecked(actor, id, checked),
    [actor],
  )
  const save = useStable((id: string, fields: EntryFields) => {
    editEntry(actor, id, fields)
    setEditing(null)
    const entry = entries.find((e) => e.id === id)
    if (entry) offerAlways(entry, fields.storeId)
  })
  const openEdit = useCallback((id: string) => setEditing(id), [])
  const cancelEdit = useCallback(() => setEditing(null), [])
  const dismissUi = useCallback(() => setRowUi(null), [])

  const shopStore = view.kind === 'shop' ? storeById.get(view.storeId) : undefined
  const toast = undo && (
    <div className={`toast${view.kind === 'list' ? ' above-bar' : ''}`} role="status">
      <span>{undo.text}</span>
      <button
        type="button"
        onClick={() => {
          window.clearTimeout(timer.current)
          undo.run()
          setUndo(null)
        }}
      >
        Undo
      </button>
    </div>
  )
  const syncing = pending && !offline

  if (shopStore) {
    return (
      <>
        <OfflineNotice offline={offline} />
        <Suspense fallback={<p className="empty">Loading…</p>}>
          <ShoppingMode
            actor={actor}
            store={shopStore}
            entries={entries}
            onBack={goBack}
            showUndo={showUndo}
            syncing={syncing}
            offline={offline}
          />
        </Suspense>
        {toast}
      </>
    )
  }

  return (
    <>
      <header className="top">
        <h1>Shoppy</h1>
        <SyncState pending={syncing} offline={offline} />
        {view.kind !== 'list' && (
          <button type="button" className="link" onClick={goBack}>
            Back
          </button>
        )}
        <AccountMenu
          name={displayName}
          onSettings={() => view.kind !== 'settings' && go({ kind: 'settings' })}
          onSignOut={() => void signOut(services().auth)}
        />
      </header>
      <OfflineNotice offline={offline} />
      <InstallPrompt />
      {view.kind === 'settings' ? (
        <Suspense fallback={<p className="empty">Loading…</p>}>
          <SettingsScreen
            actor={actor}
            role={role}
            stores={stores}
            onOpenItems={() => go({ kind: 'items' })}
          />
        </Suspense>
      ) : view.kind === 'items' ? (
        <Suspense fallback={<p className="empty">Loading…</p>}>
          <ItemsScreen actor={actor} items={items} stores={stores} entries={entries} />
        </Suspense>
      ) : (
        <main className="list">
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
          {loaded && cards.length > 0 && (
            <>
              <p className="summary">
                {totals.items === 0
                  ? 'Nothing to buy'
                  : `${totals.items} ${totals.items === 1 ? 'item' : 'items'} · ${totals.stores} ${totals.stores === 1 ? 'store' : 'stores'}`}
              </p>
              <div className="storecards">
                {cards.map((store) => {
                  const g = groupByKey.get(store.id)
                  const open = g?.open ?? 0
                  const meta = g
                    ? open > 0
                      ? `${open} to buy · Shop`
                      : 'All in cart · Shop'
                    : 'Nothing yet'
                  const face = (
                    <>
                      <span className={`tile c-${store.color}`} aria-hidden="true">
                        {store.emoji || store.name.charAt(0).toUpperCase()}
                      </span>
                      <span className="sname">
                        {g && <span className="sr">Shop at </span>}
                        {store.name}
                      </span>
                      <span className="smeta">{meta}</span>
                    </>
                  )
                  return g ? (
                    <button
                      key={store.id}
                      type="button"
                      className="storecard"
                      onClick={() => go({ kind: 'shop', storeId: store.id })}
                    >
                      {face}
                    </button>
                  ) : (
                    <div key={store.id} className="storecard empty">
                      {face}
                    </div>
                  )
                })}
              </div>
            </>
          )}
          {loaded && entries.length === 0 && stores.length > 0 && (
            <p className="empty">Nothing on the list. Add your first item below.</p>
          )}

          {groups.map((g) => (
            <section key={g.key} className="group" aria-labelledby={`g-${g.key}`}>
              <h2 id={`g-${g.key}`} className={`c-${g.store?.color ?? 'gray'}`}>
                <span className="gicon" aria-hidden="true">
                  {g.store?.emoji || (g.store ? '' : '•')}
                  {g.store && !g.store.emoji && <span className="dot" />}
                </span>
                {g.store ? g.store.name : 'No store'}
                <span className="count">{g.open}</span>
              </h2>
              <ul>
                {g.entries.map((entry) => (
                  <EntryRow
                    key={entry.id}
                    entry={entry}
                    uid={uid}
                    stores={active}
                    ui={rowUi?.id === entry.id ? rowUi : null}
                    editing={editing === entry.id}
                    onCheck={check}
                    onOpenEdit={openEdit}
                    onSave={save}
                    onCancelEdit={cancelEdit}
                    onDelete={remove}
                    onAlways={always}
                    onDismiss={dismissUi}
                  />
                ))}
              </ul>
            </section>
          ))}

          <div className="addbar">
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
            <form className="add" onSubmit={submit}>
              <input
                id="add-item"
                aria-label="Add an item"
                placeholder="Add item, e.g. 2 atta @indian"
                value={text}
                maxLength={LIMITS.displayText}
                autoComplete="off"
                autoCapitalize="none"
                enterKeyHint="done"
                disabled={prompt?.kind === 'ask' || prompt?.kind === 'suggest'}
                onChange={(e) => setText(e.target.value)}
              />
              <button
                className="primary round"
                type="submit"
                aria-label="Add"
                disabled={prompt?.kind === 'ask' || prompt?.kind === 'suggest'}
              >
                <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
                  <path
                    d="M12 5v14M5 12h14"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  />
                </svg>
              </button>
            </form>
          </div>
        </main>
      )}
      {toast}
    </>
  )
}
