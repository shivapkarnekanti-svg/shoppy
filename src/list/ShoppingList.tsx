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
  setQuantity,
} from '../data/actions'
import type { Actor } from '../data/actions'
import { findDuplicates, findOpenSame } from '../data/duplicates'
import { groupEntries, inStoreOrder, summarize, type WithId } from '../data/group'
import { addQuantities, formatQty } from '../data/quantity'
import { suggestItems, type Suggestion } from '../data/suggest'
import { useFamilyData } from '../data/useFamilyData'
import { LIMITS, type Entry, type Item, type Role } from '../data/types'
import { InstallPrompt } from '../pwa/InstallPrompt'
import {
  canon,
  learn,
  match,
  normalize,
  parseAdd,
  route,
  splitQuantity,
  stripCommand,
} from '../routing'
import { Icon } from '../ui/icons'
import { reducedMotion, withTransition } from '../ui/motion'
import { UndoToast, type ToastMsg } from '../ui/UndoToast'
import { useFocusLater } from '../useFocusLater'
import { AccountMenu } from './AccountMenu'
import { ClearListDialog } from './ClearListDialog'
import { Preview, Suggestions } from './AddAssist'
import { useVoice } from './useVoice'
import { OfflineNotice, SyncState, useOffline } from './ConnectionBanner'
import { GroupSection } from './EntryRow'
import type { EntryFields } from './ItemSheet'
import { PromptPanel, type Draft, type Prompt, type RowRoute } from './Prompts'
import './list.css'

const ItemsScreen = lazy(() => import('../items/ItemsScreen'))
const SettingsScreen = lazy(() => import('../settings/SettingsScreen'))
const ShoppingMode = lazy(() => import('../shopping/ShoppingMode'))
const ItemSheet = lazy(() => import('./ItemSheet'))

const UNDO_MS = 8000
const FLASH_MS = 1000

interface Props {
  uid: string
  familyId: string
  displayName: string
  role: Role
}

type View =
  { kind: 'list' } | { kind: 'items' } | { kind: 'settings' } | { kind: 'shop'; storeId: string }
const LIST: View = { kind: 'list' }

/** The view saved in the browser history entry, so reload and the back button land in the right place. */
const savedView = (state: unknown): View => (state as { view?: View } | null)?.view ?? LIST

type Routing = ReadonlyMap<string, RowRoute>
const withRoute = (m: Routing, id: string, r: RowRoute): Routing => new Map(m).set(id, r)
const withoutRoute = (m: Routing, id: string): Routing => {
  if (!m.has(id)) return m
  const next = new Map(m)
  next.delete(id)
  return next
}

export function ShoppingList({ uid, familyId, displayName, role }: Props) {
  const { stores, entries, items, loaded, error, fromCache, pending } = useFamilyData(familyId)
  const offline = useOffline(fromCache)
  const actor = useMemo<Actor>(
    () => ({ db: database(), uid, name: displayName, familyId }),
    [uid, familyId, displayName],
  )
  const [text, setText] = useState('')
  /** A store picked on the preview chip: undefined = decide by the item, null = "Any store". */
  const [pick, setPick] = useState<string | null | undefined>(undefined)
  const [picking, setPicking] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  /** The "Added to X · Move to …" panel. It never blocks typing. */
  const [prompt, setPrompt] = useState<Prompt | null>(null)
  /** Entries added without a store that still ask where they go. This device only. */
  const [routing, setRouting] = useState<Routing>(() => new Map())
  const [view, setView] = useState<View>(() => savedView(history.state))
  /** The entry whose item sheet is open. */
  const [sheetId, setSheetId] = useState<string | null>(null)
  const [lastSheet, setLastSheet] = useState<WithId<Entry> | undefined>(undefined)
  const [confirmClear, setConfirmClear] = useState(false)
  /** An element to focus once it exists again (a moved row remounts under its new store). */
  const restore = useRef<{ id: string; until: number } | null>(null)
  /** Where focus goes once the item sheet has finished closing (null = back on the row). */
  const afterClose = useRef<string | null>(null)
  /** A moved row to scroll into view once it shows up under its new store. */
  const scrollTo = useRef<{ id: string; key: string; until: number } | null>(null)
  const [toastMsg, setToastMsg] = useState<ToastMsg | null>(null)
  const toastId = useRef(0)
  const [flash, setFlash] = useState<{ id: string; n: number } | null>(null)
  const flashTimer = useRef<number | undefined>(undefined)
  const merging = useRef(new Set<string>())
  const focusId = useFocusLater(entries)

  // Ask the browser not to evict the offline cache. Safe to call repeatedly; ignored if unsupported.
  useEffect(() => {
    void navigator.storage?.persist?.()
  }, [])
  useEffect(() => () => window.clearTimeout(flashTimer.current), [])
  // Fetch the item sheet once the list is up, so it also opens when the phone is offline.
  useEffect(() => {
    if (loaded) void import('./ItemSheet')
  }, [loaded])
  // Back button: go to the view that was saved with the history entry. Going into or out of
  // shopping mode crossfades (View Transition).
  const viewRef = useRef(view)
  useEffect(() => {
    viewRef.current = view
  })
  useEffect(() => {
    const onPop = (e: PopStateEvent) => {
      const next = savedView(e.state)
      if (next.kind === 'shop' || viewRef.current.kind === 'shop')
        withTransition(() => setView(next))
      else setView(next)
    }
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

  // Row handlers read the latest state from here, so they can keep one identity (memoized rows).
  const live = useRef({ routing, actor, activeIds })
  useEffect(() => {
    live.current = { routing, actor, activeIds }
  })

  const go = useCallback((next: View, from?: HTMLElement | null) => {
    history.pushState({ view: next }, '')
    if (next.kind === 'shop') {
      // The tapped card and the shopping header share a name, so the browser glides between them.
      from?.style.setProperty('view-transition-name', 'shop-store')
      window.setTimeout(() => from?.style.removeProperty('view-transition-name'), 600)
      withTransition(() => setView(next))
    } else setView(next)
  }, [])
  const goBack = useCallback(() => {
    if ((history.state as { view?: View } | null)?.view) history.back()
    else withTransition(() => setView(LIST))
  }, [])

  const showToast = useCallback((message: string, action?: ToastMsg['action']) => {
    toastId.current += 1
    setToastMsg({ id: toastId.current, text: message, action })
  }, [])
  const dismissToast = useCallback(() => setToastMsg(null), [])

  /** Flash a row (a merged quantity). */
  const flashRow = (id: string) => {
    setFlash((f) => ({ id, n: (f?.n ?? 0) + 1 }))
    window.clearTimeout(flashTimer.current)
    flashTimer.current = window.setTimeout(() => setFlash(null), FLASH_MS)
  }
  const scrollBehavior = () => (reducedMotion() ? 'auto' : 'smooth')

  // A moved row is a new element under its new store: scroll to it once it is there.
  useEffect(() => {
    const s = scrollTo.current
    if (!s) return
    if (Date.now() > s.until) {
      scrollTo.current = null
      return
    }
    const el = document.getElementById(`row-${s.id}`)
    if (el?.closest('section.group')?.getAttribute('aria-labelledby') === `g-${s.key}`) {
      scrollTo.current = null
      el.scrollIntoView({ block: 'nearest', behavior: reducedMotion() ? 'auto' : 'smooth' })
    }
  }, [groups])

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
  const voice = useVoice((heard) => {
    const clean = stripCommand(heard).replace(/[.!?]+$/, '')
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

  /** The same item is already open on the list: add to its quantity instead of a second row. */
  function mergeInto(existing: WithId<Entry>, quantity: string) {
    const previous = existing.quantity
    const next = addQuantities(previous, quantity)
    if (next === null) {
      showToast('Already on the list')
      return
    }
    setQuantity(actor, existing.id, next)
    flashRow(existing.id)
    document
      .getElementById(`row-${existing.id}`)
      ?.scrollIntoView({ block: 'nearest', behavior: scrollBehavior() })
    showToast(`Already on the list · now ${formatQty(next) || next}`, {
      label: 'Undo',
      run: () => setQuantity(actor, existing.id, previous),
    })
  }

  /** Never waits and never locks the input: an item with no store lands in "No store" and asks there. */
  function submit(e: FormEvent) {
    e.preventDefault()
    if (!typed) return
    const { rest, quantity } = parts
    const draft: Draft = {
      text: (rest || typed).slice(0, LIMITS.displayText),
      name: canon(rest || typed),
      quantity: quantity.slice(0, LIMITS.quantity),
      storeId: chosenStore,
    }
    setText('')
    setPick(undefined)
    setPicking(false)
    setPrompt(null)
    inputRef.current?.focus()

    const same = findOpenSame(entries, draft.text)
    if (same) {
      mergeInto(same, draft.quantity)
      return
    }
    if (chosenStore === null) {
      // "Any store" was picked on the preview.
      fileAt(draft, found?.kind === 'exact' ? found.item : null, null)
    } else if (found?.kind === 'exact') fileKnown(draft, found.item)
    else if (found?.kind === 'suggestion') {
      const id = addEntry(actor, draft.text, chosenStore ?? null, { quantity: draft.quantity })
      setRouting((m) => withRoute(m, id, { kind: 'suggest', draft, item: found.item }))
    } else if (chosenStore) fileAt(draft, null, chosenStore)
    else {
      const id = addEntry(actor, draft.text, null, { quantity: draft.quantity })
      setRouting((m) => withRoute(m, id, { kind: 'ask', draft }))
    }
  }

  /** A known item: file it at its store at once, or add it to "No store" and ask there. */
  function fileKnown(d: Draft, item: WithId<Item>) {
    const where =
      d.storeId && activeIds.has(d.storeId)
        ? { kind: 'store' as const, storeId: d.storeId, others: [] as string[] }
        : route(item, activeIds)
    if (where.kind === 'ask') {
      const id = addEntry(actor, d.text, null, { itemId: item.id, quantity: d.quantity })
      setRouting((m) => withRoute(m, id, { kind: 'ask', draft: d, item }))
      return
    }
    const entryId = addEntry(actor, d.text, where.storeId, {
      itemId: item.id,
      quantity: d.quantity,
    })
    if (where.others.length > 0)
      setPrompt({
        kind: 'switch',
        label: d.text,
        storeId: where.storeId,
        others: where.others,
        entryId,
      })
  }

  /** File the entry at a store (or "Any store") and remember the store, unless "Any store". */
  function fileAt(d: Draft, item: WithId<Item> | null, storeId: string | null) {
    let itemId = item?.id ?? null
    if (storeId) itemId = rememberItem(actor, itemId, learn(item, d.name, storeId))
    addEntry(actor, d.text, storeId, { itemId, quantity: d.quantity })
  }

  // Routing handlers: one tap on a chip under a row. They never wait on a write.
  const onRoute = useCallback((id: string, storeId: string | null) => {
    const { routing: now, actor: a } = live.current
    const r = now.get(id)
    if (r?.kind !== 'ask') return
    moveEntry(a, id, storeId)
    if (storeId)
      rememberItem(
        a,
        r.item?.id ?? null,
        learn(r.item ?? null, r.draft.name, storeId, { primary: Boolean(r.item) }),
      )
    setRouting((m) => withoutRoute(m, id))
  }, [])
  const onAccept = useCallback((id: string) => {
    const { routing: now, actor: a, activeIds: ids } = live.current
    const r = now.get(id)
    if (r?.kind !== 'suggest') return
    const { draft, item } = r
    let storeId: string | null = null
    if (typeof draft.storeId === 'string' && ids.has(draft.storeId)) storeId = draft.storeId
    else {
      const where = route(item, ids)
      if (where.kind === 'store') storeId = where.storeId
    }
    // The list shows the corrected name, not the typo.
    editEntry(a, id, {
      displayText: item.canonicalName,
      quantity: draft.quantity,
      note: '',
      storeId,
    })
    if (storeId) {
      rememberItem(a, item.id, learn(item, draft.name, storeId, { alias: true }))
      setRouting((m) => withoutRoute(m, id))
    } else {
      const fixed = { ...draft, text: item.canonicalName, name: canon(item.canonicalName) }
      setRouting((m) => withRoute(m, id, { kind: 'ask', draft: fixed, item }))
    }
  }, [])
  const onReject = useCallback((id: string) => {
    const { routing: now, actor: a } = live.current
    const r = now.get(id)
    if (r?.kind !== 'suggest') return
    const { draft } = r
    if (typeof draft.storeId === 'string') {
      // It already sits at the store that was typed: learn it as a new item.
      rememberItem(a, null, learn(null, draft.name, draft.storeId))
      setRouting((m) => withoutRoute(m, id))
    } else setRouting((m) => withRoute(m, id, { kind: 'ask', draft }))
  }, [])
  const onDismiss = useCallback((id: string) => setRouting((m) => withoutRoute(m, id)), [])

  function matchExact(name: string): WithId<Item> | null {
    const hit = match(normalize(name).name, items)
    return hit.kind === 'exact' ? hit.item : null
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
  // The sheet stays up while it slides out after a delete, so it keeps showing the last entry.
  const sheetEntry = sheetId ? entries.find((e) => e.id === sheetId) : undefined
  if (sheetEntry && sheetEntry !== lastSheet) setLastSheet(sheetEntry)
  const shownEntry = sheetId
    ? (sheetEntry ?? (lastSheet?.id === sheetId ? lastSheet : undefined))
    : undefined

  /** Moving a row teaches the item its new store, without asking. The sheet closes itself. */
  const moveTo = (entry: WithId<Entry>, storeId: string | null) => {
    const previous = entry.storeId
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
    scrollTo.current = { id: entry.id, key: storeId ?? 'none', until: Date.now() + 3000 }
    showToast(`Moved to ${(storeId && storeById.get(storeId)?.name) || 'Any store'}`, {
      label: 'Undo',
      run: () => moveEntry(actor, entry.id, previous),
    })
  }
  const remove = (entry: WithId<Entry>) => {
    setDeleted(actor, entry.id, true)
    afterClose.current = 'add-item'
    showToast(`Deleted “${entry.displayText}”`, {
      label: 'Undo',
      run: () => {
        setDeleted(actor, entry.id, false)
        focusId(`chk-${entry.id}`)
      },
    })
  }
  /** Soft-deletes every entry on the list, for the whole family. The dialog closes itself. */
  const clearList = () => {
    const ids = entries.map((e) => e.id)
    if (ids.length === 0) return
    clearEntries(actor, ids)
  }
  const check = useCallback(
    (id: string, checked: boolean) => setChecked(actor, id, checked),
    [actor],
  )
  const openSheet = useCallback((id: string) => setSheetId(id), [])
  const rowActions = { onCheck: check, onOpen: openSheet, onRoute, onAccept, onReject, onDismiss }

  /** The store the item usually goes to, when that store is active. */
  const usualStoreId = (entry: WithId<Entry>) => {
    const guess =
      (entry.itemId ? itemById.get(entry.itemId) : undefined) ?? matchExact(entry.displayText)
    return guess?.primaryStoreId && activeIds.has(guess.primaryStoreId)
      ? guess.primaryStoreId
      : null
  }
  const shopStore = view.kind === 'shop' ? storeById.get(view.storeId) : undefined
  const toast = (
    <UndoToast
      toast={toastMsg}
      onDone={dismissToast}
      ms={UNDO_MS}
      className={view.kind === 'list' ? 'above-bar' : undefined}
    />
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
            onFinished={(done) =>
              showToast(
                `${done.storeName} trip done · ${done.cleared} cleared${done.moved > 0 ? ` · ${done.moved} moved` : ''}`,
              )
            }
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
        {view.kind !== 'list' && (
          <button type="button" className="icon-btn" aria-label="Back" onClick={goBack}>
            <Icon name="back" />
          </button>
        )}
        <h1>Shoppy</h1>
        <SyncState pending={syncing} offline={offline} />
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
                      onClick={(e) => go({ kind: 'shop', storeId: store.id }, e.currentTarget)}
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
            <p className="empty fade-in">Nothing on the list. Add your first item below.</p>
          )}

          {groups.map((g) => (
            <GroupSection
              key={g.key}
              group={g}
              uid={uid}
              routing={routing}
              stores={cards}
              flash={flash}
              {...rowActions}
            />
          ))}

          <div className="addwrap">
            {toast}
            <div className="addbar">
              {prompt && (
                <PromptPanel
                  prompt={prompt}
                  storeById={storeById}
                  onSwitch={(entryId, storeId) => {
                    moveEntry(actor, entryId, storeId)
                    setPrompt(null)
                  }}
                  onDone={() => setPrompt(null)}
                />
              )}
              {typed && (
                <div className="assist-group assist-in">
                  {suggestions.length > 0 && (
                    <Suggestions
                      suggestions={suggestions}
                      storeName={storeLabel}
                      onPick={pickSuggestion}
                    />
                  )}
                  <Preview
                    quantity={parts.quantity}
                    name={parts.rest || typed}
                    store={previewStore ?? null}
                    fallback={chosenStore === null ? 'Any store' : 'Ask me'}
                    unmatched={parsed.unmatched}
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
                </div>
              )}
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
                  onChange={(e) => setText(e.target.value)}
                />
                {voice.supported && (
                  <button
                    className={`round mic${voice.listening ? ' on' : ''}`}
                    type="button"
                    aria-label="Speak an item"
                    aria-pressed={voice.listening}
                    onClick={voice.toggle}
                  >
                    <Icon name="mic" />
                  </button>
                )}
                <button className="primary round" type="submit" aria-label="Add">
                  <Icon name="plus" />
                </button>
              </form>
            </div>
          </div>
        </main>
      )}
      {view.kind === 'list' && shownEntry && (
        <Suspense fallback={null}>
          <ItemSheet
            entry={shownEntry}
            stores={cards}
            usualStoreId={usualStoreId(shownEntry)}
            onClose={() => {
              closeSheet(afterClose.current ?? `row-${shownEntry.id}`)
              afterClose.current = null
            }}
            onMove={(storeId) => moveTo(shownEntry, storeId)}
            onSave={(fields: EntryFields) =>
              editEntry(actor, shownEntry.id, { ...fields, storeId: shownEntry.storeId })
            }
            onDelete={() => remove(shownEntry)}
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
