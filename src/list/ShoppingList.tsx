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
  clearEntries,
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
import { dueAgain, suggestItems, type Due, type Suggestion } from '../data/suggest'
import { useFamilyData } from '../data/useFamilyData'
import { LIMITS, type Entry, type Item, type Role } from '../data/types'
import { InstallPrompt } from '../pwa/InstallPrompt'
import { canon, learn, match, normalize, parseAdd, route, splitQuantity } from '../routing'
import { useFocusLater } from '../useFocusLater'
import { AccountMenu } from './AccountMenu'
import { ClearListDialog } from './ClearListDialog'
import { DueAgain, Preview, Suggestions } from './AddAssist'
import { useVoice } from './useVoice'
import { OfflineNotice, SyncState, useOffline } from './ConnectionBanner'
import { EntryRow } from './EntryRow'
import type { EntryFields } from './ItemSheet'
import { PromptPanel, type AskPrompt, type Draft, type Prompt } from './Prompts'

const ItemsScreen = lazy(() => import('../items/ItemsScreen'))
const SettingsScreen = lazy(() => import('../settings/SettingsScreen'))
const ShoppingMode = lazy(() => import('../shopping/ShoppingMode'))
const ItemSheet = lazy(() => import('./ItemSheet'))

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
  /** A store picked on the preview chip: undefined = decide by the item, null = "Any store". */
  const [pick, setPick] = useState<string | null | undefined>(undefined)
  const [picking, setPicking] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const [prompt, setPrompt] = useState<Prompt | null>(null)
  const [view, setView] = useState<View>(() => savedView(history.state))
  /** The entry whose item sheet is open. */
  const [sheetId, setSheetId] = useState<string | null>(null)
  const [confirmClear, setConfirmClear] = useState(false)
  /** An element to focus once it exists again (a moved row remounts under its new store). */
  const restore = useRef<{ id: string; until: number } | null>(null)
  const [undo, setUndo] = useState<{ text: string; run: () => void } | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const merging = useRef(new Set<string>())
  const focusId = useFocusLater(entries)

  // Ask the browser not to evict the offline cache. Safe to call repeatedly; ignored if unsupported.
  useEffect(() => {
    void navigator.storage?.persist?.()
  }, [])
  useEffect(() => () => window.clearTimeout(timer.current), [])
  // Fetch the item sheet once the list is up, so it also opens when the phone is offline.
  useEffect(() => {
    if (loaded) void import('./ItemSheet')
  }, [loaded])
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

  // What the typed text will become: "2 atta @indian" is quantity "2", item "atta", Indian store.
  const parsed = useMemo(() => parseAdd(text, active), [text, active])
  const typed = parsed.text.trim()
  const parts = useMemo(() => splitQuantity(typed), [typed])
  const found = useMemo(() => (typed ? match(normalize(typed).name, items) : null), [typed, items])
  const chosenStore = parsed.storeId ?? pick
  const defaultStore = (() => {
    if (found?.kind !== 'exact') return null
    const where = route(found.item, activeIds)
    return where.kind === 'store' ? where.storeId : null
  })()
  const previewStore = storeById.get((chosenStore === undefined ? defaultStore : chosenStore) ?? '')
  const suggestions = useMemo(
    () => (parts.rest ? suggestItems(parts.rest, items, entries) : []),
    [parts.rest, items, entries],
  )
  const due = useMemo(() => dueAgain(entries), [entries])
  const voice = useVoice((heard) => {
    const clean = heard.replace(/[.!?]+$/, '')
    setText((t) => (t.trim() ? `${t.trim()} ${clean}` : clean).slice(0, LIMITS.displayText))
    inputRef.current?.focus()
  })

  const storeLabel = (item: Suggestion['item']) => {
    const where = route(item, activeIds)
    return where.kind === 'store' ? (storeById.get(where.storeId)?.name ?? '') : ''
  }
  /** Focus the input and select a range once React has put the text in it. */
  const select = (start: number, end: number) =>
    requestAnimationFrame(() => {
      inputRef.current?.focus()
      inputRef.current?.setSelectionRange(start, end)
    })
  const editQuantity = () => {
    const at = parts.rest ? text.indexOf(parts.rest) : -1
    if (parts.quantity && at > 0) return select(Math.max(0, text.search(/\S/)), at - 1)
    setText(`1 ${text.trimStart()}`)
    select(0, 1)
  }
  const editName = () => {
    const at = parts.rest ? text.indexOf(parts.rest) : -1
    if (at >= 0) select(at, at + parts.rest.length)
  }
  const pickSuggestion = (s: Suggestion) => {
    const tail = parsed.storeId ? (/\s@\S*$/.exec(text.trimEnd())?.[0] ?? '') : ''
    setText(`${parts.quantity ? `${parts.quantity} ` : ''}${s.item.canonicalName}${tail}`)
    inputRef.current?.focus()
  }
  const addDue = (d: Due) =>
    addEntry(actor, d.text, d.storeId && activeIds.has(d.storeId) ? d.storeId : null, {
      itemId: d.itemId,
    })

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!typed || prompt) return
    const { rest, quantity } = parts
    const draft = {
      text: (rest || typed).slice(0, LIMITS.displayText),
      name: canon(rest || typed),
      quantity: quantity.slice(0, LIMITS.quantity),
      storeId: chosenStore,
    }
    setText('')
    setPick(undefined)
    setPicking(false)
    if (chosenStore === null) {
      // "Any store" was picked on the preview.
      choose(
        { ...draft, kind: 'ask', item: found?.kind === 'exact' ? found.item : null, alias: false },
        null,
      )
    } else if (found?.kind === 'exact') fileKnown({ ...draft, item: found.item, alias: false })
    else if (found?.kind === 'suggestion')
      setPrompt({ kind: 'suggest', ...draft, item: found.item })
    else if (chosenStore) choose({ ...draft, kind: 'ask', item: null, alias: false }, chosenStore)
    else setPrompt({ kind: 'ask', ...draft, item: null, alias: false })
    inputRef.current?.focus()
  }

  /** A known item: file it at its store at once, or ask when it has none. */
  function fileKnown(d: Draft & { item: WithId<Item>; alias: boolean }) {
    const where =
      d.storeId && activeIds.has(d.storeId)
        ? { kind: 'store' as const, storeId: d.storeId, others: [] as string[] }
        : route(d.item, activeIds)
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

  // Row handlers keep a fixed identity so memoized rows only re-render for their own data.
  const closeSheet = useCallback((focus: string | null) => {
    setSheetId(null)
    restore.current = focus ? { id: focus, until: Date.now() + 1500 } : null
  }, [])
  // After the sheet closes, put focus back on the row. A moved row is a new element once the
  // change arrives, so keep trying for a moment, but never take focus from something the user chose.
  useEffect(() => {
    const r = restore.current
    if (!r || sheetId) return
    if (Date.now() > r.until) {
      restore.current = null
      return
    }
    const el = document.getElementById(r.id)
    const now = document.activeElement
    if (el && el !== now && (!now || now === document.body || !now.isConnected)) el.focus()
  }, [sheetId, entries])
  const sheetEntry = sheetId ? entries.find((e) => e.id === sheetId) : undefined
  /** Moving a row teaches the item its new store, without asking. */
  const moveTo = (entry: WithId<Entry>, storeId: string | null) => {
    moveEntry(actor, entry.id, storeId)
    if (storeId) {
      const guess =
        (entry.itemId ? itemById.get(entry.itemId) : undefined) ?? matchExact(entry.displayText)
      const current = guess ? route(guess, activeIds) : null
      if (!(current?.kind === 'store' && current.storeId === storeId))
        rememberItem(
          actor,
          guess?.id ?? null,
          learn(guess, guess?.canonicalName ?? normalize(entry.displayText).name, storeId, {
            primary: true,
          }),
        )
    }
    closeSheet(`row-${entry.id}`)
  }
  const remove = (entry: WithId<Entry>) => {
    setDeleted(actor, entry.id, true)
    closeSheet(null)
    showUndo(`Deleted “${entry.displayText}”`, () => {
      setDeleted(actor, entry.id, false)
      focusId(`chk-${entry.id}`)
    })
    focusId('add-item')
  }
  /** Soft-deletes every entry on the list for the whole family; Undo brings them all back. */
  const clearList = () => {
    const ids = entries.map((e) => e.id)
    setConfirmClear(false)
    if (ids.length === 0) return
    clearEntries(actor, ids, false)
    showUndo(`Cleared ${ids.length} ${ids.length === 1 ? 'item' : 'items'}`, () =>
      clearEntries(actor, ids, true),
    )
  }
  const check = useCallback(
    (id: string, checked: boolean) => setChecked(actor, id, checked),
    [actor],
  )
  const openSheet = useCallback((id: string) => setSheetId(id), [])

  /** The store the item usually goes to, when that store is active. */
  const usualStoreId = (entry: WithId<Entry>) => {
    const guess =
      (entry.itemId ? itemById.get(entry.itemId) : undefined) ?? matchExact(entry.displayText)
    return guess?.primaryStoreId && activeIds.has(guess.primaryStoreId)
      ? guess.primaryStoreId
      : null
  }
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
            stores={active}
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
          onClearList={
            view.kind === 'list' && entries.length > 0 ? () => setConfirmClear(true) : undefined
          }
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
            itemCount={items.length}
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
              <div className="storecards" role="group" aria-label="Store cards" tabIndex={0}>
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
                    onCheck={check}
                    onOpen={openSheet}
                  />
                ))}
              </ul>
            </section>
          ))}

          <div className="addwrap">
            {toast}
            <div className="addbar">
              {prompt && (
                <PromptPanel
                  prompt={prompt}
                  stores={active}
                  storeById={storeById}
                  onChoose={choose}
                  onAccept={(p) => fileKnown({ ...p, alias: true })}
                  onReject={(p) => {
                    const ask: AskPrompt = { ...p, kind: 'ask', item: null, alias: false }
                    if (p.storeId) choose(ask, p.storeId)
                    else if (p.storeId === null) choose(ask, null)
                    else setPrompt(ask)
                  }}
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
              {!prompt && suggestions.length > 0 && (
                <Suggestions
                  suggestions={suggestions}
                  storeName={storeLabel}
                  onPick={pickSuggestion}
                />
              )}
              {!prompt && typed && (
                <Preview
                  quantity={parts.quantity}
                  name={parts.rest || typed}
                  store={previewStore ?? null}
                  fallback={chosenStore === null ? 'Any store' : 'Ask me'}
                  stores={active}
                  picking={picking}
                  onQuantity={editQuantity}
                  onName={editName}
                  onStore={() => setPicking((p) => !p)}
                  onPickStore={(id) => {
                    setPick(id)
                    setPicking(false)
                    inputRef.current?.focus()
                  }}
                />
              )}
              {!prompt && !text && due.length > 0 && <DueAgain due={due} onAdd={addDue} />}
              <form className="add" onSubmit={submit}>
                <input
                  id="add-item"
                  ref={inputRef}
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
                {voice.supported && (
                  <button
                    className={`round mic${voice.listening ? ' on' : ''}`}
                    type="button"
                    aria-label="Speak an item"
                    aria-pressed={voice.listening}
                    disabled={prompt?.kind === 'ask' || prompt?.kind === 'suggest'}
                    onClick={voice.toggle}
                  >
                    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
                      <path
                        d="M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3Zm5-3a5 5 0 0 1-10 0M12 17v4"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                      />
                    </svg>
                  </button>
                )}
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
          </div>
        </main>
      )}
      {view.kind === 'list' && sheetEntry && (
        <Suspense fallback={null}>
          <ItemSheet
            entry={sheetEntry}
            stores={cards}
            usualStoreId={usualStoreId(sheetEntry)}
            onClose={() => closeSheet(`row-${sheetEntry.id}`)}
            onMove={(storeId) => moveTo(sheetEntry, storeId)}
            onSave={(fields: EntryFields) => {
              editEntry(actor, sheetEntry.id, { ...fields, storeId: sheetEntry.storeId })
              closeSheet(`row-${sheetEntry.id}`)
            }}
            onDelete={() => remove(sheetEntry)}
          />
        </Suspense>
      )}
      {confirmClear && (
        <ClearListDialog
          count={entries.length}
          onConfirm={clearList}
          onClose={() => setConfirmClear(false)}
        />
      )}
      {view.kind !== 'list' && toast}
    </>
  )
}
