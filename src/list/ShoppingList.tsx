import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ClipboardEvent,
  type CSSProperties,
  type FormEvent,
} from 'react'
import { signOut } from 'firebase/auth'
import { database } from '../database'
import { services } from '../firebase'
import {
  addEntries,
  addEntry,
  clearEntries,
  editEntry,
  mergeDuplicates,
  moveEntry,
  moveEntryTo,
  rememberItem,
  seedStarterStores,
  setChecked,
  setDeleted,
  setEntryOrder,
  setQuantity,
  setRepeat,
  setStoreOrders,
} from '../data/actions'
import type { Actor } from '../data/actions'
import { addDueRepeats, dueRepeats } from '../data/repeat'
import { findDuplicates, findOpenSame } from '../data/duplicates'
import {
  entryOrder,
  groupEntries,
  keyAt,
  movedEntryKey,
  onlyGroup,
  orderedActiveStores,
  summarize,
  summaryLine,
  withDropPlaceholders,
  type Group,
  type WithId,
} from '../data/group'
import { addQuantities, formatQty } from '../data/quantity'
import { suggestItems, type Suggestion } from '../data/suggest'
import { saveSet } from '../data/sets'
import { useFamilyData } from '../data/useFamilyData'
import { LIMITS, type Entry, type Item, type RepeatDays, type Role } from '../data/types'
import { aiConsent, setAiConsent } from '../ai/consent'
import { needsAi } from '../ai/needsAi'
import { InstallPrompt } from '../pwa/InstallPrompt'
import {
  canon,
  learn,
  match,
  normalize,
  parseAdd,
  pickHeard,
  route,
  splitQuantity,
  spokenToAt,
  spokenToList,
  stripCommand,
} from '../routing'
import { guessStore } from '../routing/guess'
import { looksLikeList, markOnList, parseList, type ParsedRow } from '../routing/parseList'
import { Icon } from '../ui/icons'
import { reducedMotion, withTransition } from '../ui/motion'
import { UndoToast, type ToastMsg } from '../ui/UndoToast'
import { useFocusLater } from '../useFocusLater'
import { AccountMenu } from './AccountMenu'
import { ClearListDialog } from './ClearListDialog'
import { Preview, Suggestions } from './AddAssist'
import { useVoice } from './useVoice'
import { AddButton } from './AddButton'
import { OfflineNotice, SyncState, useOffline } from './ConnectionBanner'
import { DragLayer } from './DragLayer'
import { GroupSection, type DeletedStrip } from './EntryRow'
import type { EntryFields } from './ItemSheet'
import { PromptPanel, type Draft, type Prompt, type RowRoute } from './Prompts'
import { useNewSince } from './newSince'
import { sendText, shareText } from './shareText'
import { dropIndex, movedStoreOrders, useLongPressDrag, type DragKind } from './useLongPressDrag'
import './list.css'

const ItemsScreen = lazy(() => import('../items/ItemsScreen'))
import type { SettingsPage } from '../settings/SettingsScreen'
import { useNewMembers } from '../settings/newMembers'
import { welcomeSeen } from '../welcome/welcomeFlag'
const SettingsScreen = lazy(() => import('../settings/SettingsScreen'))
const ShoppingMode = lazy(() => import('../shopping/ShoppingMode'))
/** Header title on a Settings sub-screen (the screen itself is lazy, so this list lives here). */
const PAGE_TITLES: Record<SettingsPage, string> = {
  people: 'People',
  invite: 'Invite someone',
  stores: 'Stores',
  ai: 'Use with AI',
  backup: 'Backup & restore',
}
const FILED_KEY = 'shoppy.filedHintSeen'
const ItemSheet = lazy(() => import('./ItemSheet'))
const SetsSheet = lazy(() => import('../sets/SetsSheet'))
const ListPreview = lazy(() => import('./ListPreview'))
const ConsentSheet = lazy(() =>
  import('../ai/ConsentSheet').then((m) => ({ default: m.ConsentSheet })),
)
const Welcome = lazy(() => import('../welcome/Welcome'))
const StoreSetup = lazy(() => import('../onboarding/StoreSetup'))

const UNDO_MS = 8000
const FLASH_MS = 1000
/** Gap between store cards (px), used for the shift while a card is dragged. */
const CARD_GAP = 12
/** Same flex size the CSS gives `.storecard`; the slot around a card carries it instead. */
const CARD_SLOT = 'max(8.5rem, calc((100% - 24px) / 3))'

interface Props {
  uid: string
  familyId: string
  displayName: string
  role: Role
}

type View =
  | { kind: 'list' }
  | { kind: 'items' }
  | { kind: 'settings'; page?: SettingsPage }
  | { kind: 'shop'; storeId: string }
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

/**
 * The page itself scrolls, not a box. This stands in for a scroll container so the drag hook can
 * auto-scroll the window; the bottom edge is the top of the add bar, which covers the page there.
 */
const PAGE_SCROLL: { current: HTMLElement | null } = {
  current: {
    getBoundingClientRect: () => {
      const bar = document.querySelector('.addwrap')?.getBoundingClientRect().top
      return new DOMRect(0, 0, window.innerWidth, Math.min(window.innerHeight, bar ?? 1e9))
    },
    get scrollTop() {
      return window.scrollY
    },
    set scrollTop(v: number) {
      window.scrollTo(0, v)
    },
  } as unknown as HTMLElement,
}

/** The add-bar greeting runs once per app open. */
let greeted = false

export function ShoppingList({ uid, familyId, displayName, role }: Props) {
  const { stores, entries, items, loaded, error, fromCache, pending } = useFamilyData(familyId)
  const offline = useOffline(fromCache)
  const actor = useMemo<Actor>(
    () => ({ db: database(), uid, name: displayName, familyId }),
    [uid, familyId, displayName],
  )
  const { fresh, markSeen } = useNewMembers(actor, role)
  /** The welcome sheet: once per device, after the first stores exist; Settings can show it again. */
  const [welcomeDone, setWelcomeDone] = useState(welcomeSeen)
  const [welcomeAgain, setWelcomeAgain] = useState(false)
  const [text, setText] = useState('')
  /** The store the home list is filtered to (this screen only; gone on reload). */
  const [only, setOnly] = useState<string | null>(null)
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
  /** The AI helper is looking at the text in the box ("Checking…"). */
  const [checking, setChecking] = useState(false)
  /** The one-time "Let AI help?" question is open. */
  const [asking, setAsking] = useState(false)
  /** The box holds text that was spoken, so an unknown word may be a mishearing. */
  const spoken = useRef(false)
  const alive = useRef(true)
  const later = useRef({ addTyped, openPreview })
  const [setsOpen, setSetsOpen] = useState(false)
  const repeated = useRef(false)
  /** The pasted-list preview, while it is open. */
  const [preview, setPreview] = useState<{ rows: ParsedRow[]; overflow: number } | null>(null)
  /** A pasted list shows flattened in the one-line box; this keeps the real line breaks. */
  const pasted = useRef<{ flat: string; full: string } | null>(null)
  const homeRef = useRef<HTMLElement>(null)
  const cardsRef = useRef<HTMLDivElement>(null)
  /** Which kind of drag is running, so the other kind stays off. */
  const [busy, setBusy] = useState<DragKind | null>(null)
  /** What the screen reader hears after a drag ends. */
  const [dragNote, setDragNote] = useState('')
  /** An element to focus once it exists again (a moved row remounts under its new store). */
  const restore = useRef<{ id: string; until: number } | null>(null)
  /** Where focus goes once the item sheet has finished closing (null = back on the row). */
  const afterClose = useRef<string | null>(null)
  /** A moved row to scroll into view once it shows up under its new store. */
  const scrollTo = useRef<{ id: string; key: string; until: number } | null>(null)
  const [strips, setStrips] = useState<DeletedStrip[]>([])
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
  /** The store whose empty card was tapped: shows the small "Add items first" pill for 2.5 s. */
  const [emptyTip, setEmptyTip] = useState<string | null>(null)
  const emptyTipTimer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(emptyTipTimer.current), [])
  const tipEmpty = (id: string) => {
    window.clearTimeout(emptyTipTimer.current)
    setEmptyTip(id)
    emptyTipTimer.current = window.setTimeout(() => setEmptyTip(null), 2500)
  }
  useEffect(() => {
    if (!text) spoken.current = false
  }, [text])
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])
  // Once per app open, after the first loaded render: bring the add bar into view and pulse it.
  // No focus (the keyboard stays closed); skipped while the welcome tour shows.
  useEffect(() => {
    if (!loaded || greeted) return
    greeted = true
    if (!welcomeDone && stores.length > 0) return
    document.querySelector('.addwrap')?.scrollIntoView({ block: 'end', behavior: 'instant' })
    const input = inputRef.current
    if (!input || reducedMotion()) return
    input.classList.add('hello')
    window.setTimeout(() => input.classList.remove('hello'), 2100)
  }, [loaded]) // eslint-disable-line react-hooks/exhaustive-deps
  // Fetch the item sheet and the paste preview once the list is up, so it also opens when the phone is offline.
  useEffect(() => {
    if (!loaded) return
    void import('./ItemSheet')
    void import('./ListPreview')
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
      // Back from a sheet lands on the same screen: nothing to change.
      if (JSON.stringify(next) === JSON.stringify(viewRef.current)) return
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

  // One ordering for the card row, the sections and every picker: Settings order, active only.
  const cards = useMemo(() => orderedActiveStores(stores), [stores])
  const active = cards
  const activeIds = useMemo(() => new Set(active.map((s) => s.id)), [active])
  const storeById = useMemo(() => new Map(stores.map((s) => [s.id, s])), [stores])
  const itemById = useMemo(() => new Map(items.map((i) => [i.id, i])), [items])
  const groups = useMemo(() => groupEntries(entries, stores), [entries, stores])
  const totals = useMemo(() => summarize(groups), [groups])
  const groupByKey = useMemo(() => new Map(groups.map((g) => [g.key, g])), [groups])
  // Held while the store is active, even when it has no rows (then the list says so).
  const filter = only && activeIds.has(only) ? only : null
  const news = useNewSince(uid, entries)

  // Row handlers read the latest state from here, so they can keep one identity (memoized rows).
  const live = useRef({ routing, actor, activeIds, storeById })
  useEffect(() => {
    live.current = { routing, actor, activeIds, storeById }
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
    // An open sheet (the finish-trip sheet) has its own entry on top of the screen's: leave both.
    const top = history.state as { view?: View; sheet?: string } | null
    if (top?.view) history.go(top.sheet ? -2 : -1)
    else withTransition(() => setView(LIST))
  }, [])

  const showToast = useCallback(
    (message: string, action?: ToastMsg['action'], extra?: ToastMsg['extra']) => {
      toastId.current += 1
      setToastMsg({ id: toastId.current, text: message, action, extra })
    },
    [],
  )
  const dismissToast = useCallback(() => setToastMsg(null), [])
  // Once per session, when the server has confirmed the list: put due repeating items back.
  useEffect(() => {
    if (!loaded || fromCache || repeated.current) return
    repeated.current = true
    const due = dueRepeats(items, entries, new Date())
    if (due.length === 0) return
    addDueRepeats(actor, due)
    showToast(
      `Added ${due.length} repeating ${due.length === 1 ? 'item' : 'items'}: ${due.map((i) => i.canonicalName).join(', ')}`,
    )
  }, [loaded, fromCache, items, entries, actor, showToast])
  /** The first time an item is filed under a store, say that Shoppy remembers it (once per device). */
  const filedToast = useCallback(
    (storeId: string) => {
      const name = live.current.storeById.get(storeId)?.name
      if (!name) return
      try {
        if (localStorage.getItem(FILED_KEY) === '1') return
        localStorage.setItem(FILED_KEY, '1')
      } catch {
        // Without storage the hint would repeat, so skip it.
        return
      }
      showToast(`Filed under ${name} · Shoppy will remember`)
    },
    [showToast],
  )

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

  // Filtering folds the other stores away: keep the chosen card and its section on screen.
  const filterTo = (id: string | null) => withTransition(() => setOnly(id))
  useEffect(() => {
    if (!filter) return
    const behavior = reducedMotion() ? 'auto' : 'smooth'
    cardsRef.current
      ?.querySelector('.storecard.picked')
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior })
    document.getElementById(`g-${filter}`)?.scrollIntoView({ block: 'nearest', behavior })
  }, [filter])

  // What the typed text will become (spoken forms like "add honey at costco" work too): "2 atta @indian" is quantity "2", item "atta", Indian store.
  const parsed = useMemo(
    () => parseAdd(spokenToAt(stripCommand(text), active), active),
    [text, active],
  )
  const typed = parsed.text.trim()
  const listy = useMemo(() => looksLikeList(text), [text])
  const parts = useMemo(() => splitQuantity(typed), [typed])
  const found = useMemo(() => (typed ? match(normalize(typed).name, items) : null), [typed, items])
  const chosenStore = parsed.storeId ?? (pick !== undefined ? pick : (filter ?? undefined))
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
  /** Text now in the box, readable from the voice callback. */
  const textNow = useRef(text)
  /** Speech into an empty box is submitted by the effect below once `text` has updated. */
  const voiceSubmit = useRef(false)
  /** The add that follows a voice submit should say where it went. */
  const voiceAdded = useRef(false)
  const submitRef = useRef<(e: FormEvent) => void>(() => {})
  useEffect(() => {
    textNow.current = text
    if (!voiceSubmit.current || !text.trim()) return
    voiceSubmit.current = false
    voiceAdded.current = true
    submitRef.current({ preventDefault() {} } as FormEvent)
    // A preview or the AI helper took over: the later add is a normal one.
    voiceAdded.current = false
  })
  const voice = useVoice(
    showToast,
    (heard) => {
      const clean = spokenToList(stripCommand(heard).replace(/[.!?]+$/, ''), active)
      spoken.current = true
      voiceSubmit.current = textNow.current.trim() === ''
      setText((t) => (t.trim() ? `${t.trim()} ${clean}` : clean).slice(0, LIMITS.displayText))
      inputRef.current?.focus()
    },
    (guesses) => pickHeard(guesses, active),
  )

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

  /** Parse a list and open the "Add N items?" sheet. Nothing is written until the user confirms. */
  function openPreview(source: string) {
    const list = parseList(source, active)
    if (list.rows.length === 0) return
    // Filtered to a store: rows with no store of their own go there, not to the hidden "No store".
    const rows = filter ? list.rows.map((r) => ({ ...r, storeId: r.storeId ?? filter })) : list.rows
    const open = entries.filter((e) => !e.checked)
    setPreview({ rows: markOnList(rows, open), overflow: list.overflow })
  }
  function onPaste(e: ClipboardEvent<HTMLInputElement>) {
    const full = e.clipboardData.getData('text')
    if (!looksLikeList(full)) return
    e.preventDefault()
    const flat = full.trim().replace(/\s*[\r\n]+\s*/g, '; ')
    pasted.current = { flat, full }
    setText(flat)
    setPick(undefined)
    setPicking(false)
    openPreview(full)
  }
  function addPicked(picked: { text: string; quantity: string; storeId: string | null }[]) {
    addEntries(actor, picked)
    pasted.current = null
    setText('')
    setPreview(null)
    showToast(`Added ${picked.length} ${picked.length === 1 ? 'item' : 'items'}`)
    requestAnimationFrame(() => inputRef.current?.focus())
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

  /** The item is open at another store than the one chosen: move that row here, never a second row. */
  function moveAndMerge(existing: WithId<Entry>, storeId: string, quantity: string) {
    const store = storeById.get(storeId)?.name ?? 'that store'
    const previous = { storeId: existing.storeId ?? null, quantity: existing.quantity }
    const next = addQuantities(previous.quantity, quantity)
    const fields = { displayText: existing.displayText, note: existing.note }
    editEntry(actor, existing.id, { ...fields, quantity: next ?? previous.quantity, storeId })
    setRouting((m) => withoutRoute(m, existing.id))
    flashRow(existing.id)
    window.setTimeout(
      () =>
        document
          .getElementById(`row-${existing.id}`)
          ?.scrollIntoView({ block: 'nearest', behavior: scrollBehavior() }),
      150,
    )
    const now = next === null ? '' : ` · now ${formatQty(next) || next}`
    showToast(`Moved ${existing.displayText} to ${store}${now}`, {
      label: 'Undo',
      run: () => editEntry(actor, existing.id, { ...fields, ...previous }),
    })
  }

  /**
   * Add pressed. A list opens the preview; a request-like or misheard text goes to the AI helper
   * first (only when allowed); everything else is added at once.
   */
  function submit(e: FormEvent) {
    e.preventDefault()
    if (checking || asking) return
    // More than one item (line breaks, commas): show the preview instead of adding.
    const source = pasted.current?.flat === text ? pasted.current.full : text
    if (looksLikeList(source)) {
      openPreview(source)
      return
    }
    if (!typed) return
    const wanted = (parts.rest || typed).trim()
    const consent = aiConsent()
    if (
      !offline &&
      consent !== 'no' &&
      needsAi(wanted, { spoken: spoken.current, exact: found?.kind === 'exact' })
    ) {
      if (consent === null) setAsking(true)
      else void askHelper(wanted)
      return
    }
    addTyped()
  }

  /** The AI helper: on success the preview opens; on any failure the text is added as typed. */
  async function askHelper(wanted: string) {
    setChecking(true)
    let list = ''
    let failed = false
    try {
      const { askForList } = await import('../ai/helper')
      const r = await askForList(
        active.map((s) => s.name),
        wanted,
      )
      if (r.kind === 'list') list = r.list
      else failed = r.kind === 'failed'
    } catch {
      failed = true
    }
    if (!alive.current) return
    setChecking(false)
    if (list) {
      later.current.openPreview(list)
      return
    }
    if (failed) showToast('AI unavailable, added as typed')
    later.current.addTyped()
  }

  /** The answer to "Let AI help?" ('yes' carries on with the held text; dismissed = back to typing). */
  function consentAnswered(answer: 'yes' | 'no' | undefined) {
    setAsking(false)
    if (answer === undefined) return
    setAiConsent(answer)
    if (answer === 'yes') void askHelper((parts.rest || typed).trim())
    else addTyped()
  }

  useEffect(() => {
    submitRef.current = submit
  })

  type Filed = { id: string; storeId: string | null }

  /** Never waits and never locks the input: an item with no store lands in "No store" and asks there. */
  function addTyped() {
    if (!typed) return
    spoken.current = false
    const announce = voiceAdded.current
    voiceAdded.current = false
    /** After a voice add with a known store: say where it went, with Undo. */
    const offFilter = Boolean(filter && parsed.storeId && parsed.storeId !== filter)
    const told = (f: Filed | undefined) => {
      const name = f?.storeId ? storeById.get(f.storeId)?.name : undefined
      if ((!announce && !offFilter) || !f || !name) return
      const id = f.id
      showToast(
        offFilter ? `Added to ${name}` : `Added ${draft.text} to ${name}`,
        { label: 'Undo', run: () => setDeleted(actor, id, true) },
        { label: 'Change', run: () => setSheetId(id) },
      )
    }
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
      // A store was chosen (filter, @tag or chip) and the item is open elsewhere: bring it here.
      if (typeof chosenStore === 'string' && (same.storeId ?? null) !== chosenStore)
        moveAndMerge(same, chosenStore, draft.quantity)
      else mergeInto(same, draft.quantity)
      return
    }
    if (chosenStore === null) {
      // "Any store" was picked on the preview.
      told(fileAt(draft, found?.kind === 'exact' ? found.item : null, null))
    } else if (found?.kind === 'exact') told(fileKnown(draft, found.item))
    else if (found?.kind === 'suggestion') {
      const id = addEntry(actor, draft.text, chosenStore ?? null, { quantity: draft.quantity })
      setRouting((m) => withRoute(m, id, { kind: 'suggest', draft, item: found.item }))
      told({ id, storeId: chosenStore ?? null })
    } else if (chosenStore) told(fileAt(draft, null, chosenStore))
    else {
      const id = addEntry(actor, draft.text, null, { quantity: draft.quantity })
      const guess = guessStore(draft.name, items, active)
      setRouting((m) => withRoute(m, id, { kind: 'ask', draft, guess }))
    }
  }

  /** A known item: file it at its store at once, or add it to "No store" and ask there. */
  function fileKnown(d: Draft, item: WithId<Item>): Filed {
    const where =
      d.storeId && activeIds.has(d.storeId)
        ? { kind: 'store' as const, storeId: d.storeId, others: [] as string[] }
        : route(item, activeIds)
    if (where.kind === 'ask') {
      const id = addEntry(actor, d.text, null, { itemId: item.id, quantity: d.quantity })
      setRouting((m) => withRoute(m, id, { kind: 'ask', draft: d, item }))
      return { id, storeId: null }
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
    return { id: entryId, storeId: where.storeId }
  }

  /** File the entry at a store (or "Any store") and remember the store, unless "Any store". */
  function fileAt(d: Draft, item: WithId<Item> | null, storeId: string | null): Filed {
    let itemId = item?.id ?? null
    if (storeId) itemId = rememberItem(actor, itemId, learn(item, d.name, storeId))
    const id = addEntry(actor, d.text, storeId, { itemId, quantity: d.quantity })
    return { id, storeId }
  }

  useEffect(() => {
    later.current = { addTyped, openPreview }
  })

  // Routing handlers: one tap on a chip under a row. They never wait on a write.
  const onRoute = useCallback(
    (id: string, storeId: string | null) => {
      const { routing: now, actor: a } = live.current
      const r = now.get(id)
      if (r?.kind !== 'ask') return
      moveEntry(a, id, storeId)
      if (storeId) filedToast(storeId)
      if (storeId)
        rememberItem(
          a,
          r.item?.id ?? null,
          learn(r.item ?? null, r.draft.name, storeId, { primary: Boolean(r.item) }),
        )
      setRouting((m) => withoutRoute(m, id))
    },
    [filedToast],
  )
  const onAccept = useCallback(
    (id: string) => {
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
        filedToast(storeId)
        rememberItem(a, item.id, learn(item, draft.name, storeId, { alias: true }))
        setRouting((m) => withoutRoute(m, id))
      } else {
        const fixed = { ...draft, text: item.canonicalName, name: canon(item.canonicalName) }
        setRouting((m) => withRoute(m, id, { kind: 'ask', draft: fixed, item }))
      }
    },
    [filedToast],
  )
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
  const moveTo = (entry: WithId<Entry>, storeId: string | null, key?: number) => {
    const previous = entry.storeId
    const oldKey = entryOrder(entry)
    if (key === undefined) moveEntry(actor, entry.id, storeId)
    else moveEntryTo(actor, entry.id, storeId, key)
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
      run: () =>
        key === undefined
          ? moveEntry(actor, entry.id, previous)
          : moveEntryTo(actor, entry.id, previous, oldKey),
    })
  }
  /** Move up / down in the store: the same sortKey helper the long-press drag uses. */
  const entryShifts = (entry: WithId<Entry>) => {
    const rows = groups.find((g) => g.entries.some((e) => e.id === entry.id))?.entries ?? []
    const at = rows.findIndex((e) => e.id === entry.id)
    const shift = (to: number) => () => {
      const key = movedEntryKey(rows, entry.id, to)
      if (key !== null) setEntryOrder(actor, entry.id, key)
    }
    return {
      up: at > 0 ? shift(at - 1) : null,
      down: at >= 0 && at < rows.length - 1 ? shift(at + 1) : null,
    }
  }
  /** The Repeat choice, only for a row that has an item. */
  const repeatProps = (entry: WithId<Entry>) => {
    const id = entry.itemId
    return id
      ? {
          onRepeat: (days: RepeatDays | null) => setRepeat(actor, id, days),
          repeatDays: itemById.get(id)?.repeatDays ?? null,
        }
      : {}
  }
  const dropStrip = useCallback(
    (id: string) => setStrips((all) => all.filter((x) => x.id !== id)),
    [setStrips],
  )
  const remove = (entry: WithId<Entry>) => {
    const g = groups.find((x) => x.entries.some((e) => e.id === entry.id))
    const at = g ? g.entries.findIndex((e) => e.id === entry.id) : -1
    setDeleted(actor, entry.id, true)
    afterClose.current = 'add-item'
    if (g) {
      const strip: DeletedStrip = {
        id: entry.id,
        text: entry.displayText,
        groupKey: g.key,
        afterId: g.entries[at - 1]?.id ?? null,
      }
      setStrips((all) => [...all, strip])
      setTimeout(() => dropStrip(entry.id), UNDO_MS)
    }
  }
  const undoDelete = useCallback(
    (id: string) => {
      setDeleted(actor, id, false)
      dropStrip(id)
      focusId(`chk-${id}`)
    },
    [actor, dropStrip, focusId],
  )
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
  const removeRef = useRef<(id: string) => void>(() => {})
  useEffect(() => {
    removeRef.current = (id) => {
      const e = entries.find((x) => x.id === id)
      if (e) remove(e)
    }
  })
  const deleteRow = useCallback((id: string) => removeRef.current(id), [])
  const rowActions = {
    onCheck: check,
    onOpen: openSheet,
    onRoute,
    onAccept,
    onReject,
    onDismiss,
    onDelete: deleteRow,
  }

  /** The store the item usually goes to, when that store is active. */
  const usualStoreId = (entry: WithId<Entry>) => {
    const guess =
      (entry.itemId ? itemById.get(entry.itemId) : undefined) ?? matchExact(entry.displayText)
    return guess?.primaryStoreId && activeIds.has(guess.primaryStoreId)
      ? guess.primaryStoreId
      : null
  }
  // Long press to move an item to another store, or a store card to another place.
  // The hint names one of the family's own stores, so it never shows a store they do not have.
  const hintStore = cards[0]?.name.match(/[p{L}p{N}]+/u)?.[0]?.toLowerCase()
  const filterName = filter ? storeById.get(filter)?.name : undefined
  const addPlaceholder = filterName
    ? `Add to ${filterName}, e.g. 2 milk`
    : hintStore
      ? `Add item, e.g. 2 milk @${hintStore}`
      : 'Add item, e.g. 2 milk'
  const itemsOpen =
    view.kind === 'list' && !sheetId && !confirmClear && !preview && !asking && !setsOpen
  const entryById = new Map(entries.map((e) => [e.id, e]))
  const itemDrag = useLongPressDrag({
    kind: 'item',
    enabled: itemsOpen && busy !== 'store',
    containerRef: homeRef,
    scrollRef: PAGE_SCROLL,
    axis: 'y',
    isValidTarget: (sourceId, targetId) => {
      const e = entryById.get(sourceId)
      if (!e) return false
      if (targetId.startsWith('e:')) return targetId.slice(2) !== sourceId
      if (targetId === (e.storeId ?? 'none')) return false
      return targetId === 'none' || activeIds.has(targetId)
    },
    onStart: () => {
      setBusy('item')
      setDragNote('')
    },
    onDrop: (sourceId, targetId, side) => {
      setBusy(null)
      const e = entryById.get(sourceId)
      if (!e) return
      if (targetId.startsWith('e:')) {
        const t = entryById.get(targetId.slice(2))
        if (!t) return
        const place = side ?? 'after'
        const group = groups.find((g) => g.entries.some((x) => x.id === t.id))?.entries ?? []
        const rest = group.filter((x) => x.id !== e.id)
        const to = dropIndex(rest, t.id, place)
        if ((t.storeId ?? null) !== (e.storeId ?? null)) {
          const key = keyAt(rest, to)
          moveTo(e, t.storeId ?? null, key ?? undefined)
          setDragNote(
            `Moved ${e.displayText} to ${(t.storeId && storeById.get(t.storeId)?.name) || 'No store'}.`,
          )
          return
        }
        const key = movedEntryKey(group, e.id, to)
        if (key === null) return
        const old = entryOrder(e)
        setEntryOrder(actor, e.id, key)
        setDragNote(`Moved ${e.displayText} ${place} ${t.displayText}.`)
        showToast(`Moved ${e.displayText}`, {
          label: 'Undo',
          run: () => setEntryOrder(actor, e.id, old),
        })
        return
      }
      const to = targetId === 'none' ? null : targetId
      moveTo(e, to)
      setDragNote(`Moved ${e.displayText} to ${(to && storeById.get(to)?.name) || 'No store'}.`)
    },
    onCancel: (sourceId) => {
      setBusy(null)
      setDragNote(`${entryById.get(sourceId)?.displayText ?? 'Item'} not moved.`)
    },
  })
  const storeDrag = useLongPressDrag({
    kind: 'store',
    enabled: itemsOpen && busy !== 'item' && cards.length > 1,
    containerRef: homeRef,
    scrollRef: cardsRef,
    axis: 'x',
    isValidTarget: (sourceId, targetId) => sourceId !== targetId && activeIds.has(targetId),
    onStart: () => {
      setBusy('store')
      setDragNote('')
    },
    onDrop: (sourceId, targetId) => {
      setBusy(null)
      const to = cards.findIndex((c) => c.id === targetId)
      const { changes, undo } = movedStoreOrders(cards, sourceId, to)
      if (changes.length === 0) return
      setStoreOrders(actor, changes)
      const name = storeById.get(sourceId)?.name ?? 'Store'
      setDragNote(`Moved ${name} to position ${to + 1} of ${cards.length}.`)
      showToast(`Moved ${name}`, { label: 'Undo', run: () => setStoreOrders(actor, undo) })
    },
    onCancel: () => {
      setBusy(null)
      setDragNote('Store not moved.')
    },
  })
  const itemState = itemDrag.drag
  const storeState = storeDrag.drag
  const dragged = itemState ?? storeState
  const overIndex = storeState?.overId ? cards.findIndex((c) => c.id === storeState.overId) : -1
  const dragAnnouncement = (() => {
    if (itemState) {
      const name = entryById.get(itemState.sourceId)?.displayText ?? 'item'
      const overEntry = itemState.overId?.startsWith('e:')
        ? entryById.get(itemState.overId.slice(2))
        : undefined
      const over = overEntry
        ? overEntry.displayText
        : itemState.overId
          ? (storeById.get(itemState.overId)?.name ?? 'No store')
          : null
      return over ? `Picked up ${name}. Over ${over}.` : `Drag ${name} to where it should go`
    }
    if (storeState) {
      const name = storeById.get(storeState.sourceId)?.name ?? 'store'
      return overIndex >= 0
        ? `Picked up ${name}. Position ${overIndex + 1} of ${cards.length}.`
        : `Picked up ${name}. Drag to a new place.`
    }
    return dragNote
  })()
  const dragLabel = (() => {
    if (itemState?.overId?.startsWith('e:')) {
      const t = entryById.get(itemState.overId.slice(2))
      return t ? `Place ${itemState.side ?? 'after'} ${t.displayText}` : null
    }
    if (itemState?.overId) return `Move to ${storeById.get(itemState.overId)?.name ?? 'No store'}`
    if (storeState && overIndex >= 0) return `Move to position ${overIndex + 1}`
    return null
  })()
  /** While a card is dragged the cards between it and the target slide over to make a gap. */
  const cardShift = (i: number): string | undefined => {
    if (!storeState || overIndex < 0) return undefined
    const from = cards.findIndex((c) => c.id === storeState.sourceId)
    if (from < 0) return undefined
    const w = storeState.el.offsetWidth + CARD_GAP
    if (from < overIndex && i > from && i <= overIndex) return `translateX(${-w}px)`
    if (from > overIndex && i >= overIndex && i < from) return `translateX(${w}px)`
    return undefined
  }
  const baseGroups = itemState ? withDropPlaceholders(groups, stores) : groups
  // A deleted row's strip keeps its place, even when its store has no other rows left.
  const shownGroups = strips.reduce((all, st) => {
    if (all.some((g) => g.key === st.groupKey)) return all
    const store = storeById.get(st.groupKey) ?? null
    return [...all, { key: st.groupKey, store, entries: [], open: 0 }]
  }, baseGroups)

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
  const send = (g: Group) => {
    const body = shareText(g.store?.name ?? 'Any store', g.entries)
    if (!body) return
    void sendText(body).then((r) => {
      if (r === 'copied') showToast('Copied')
      else if (r === 'failed') showToast('Could not send')
    })
  }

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
            repeating={new Set(items.filter((i) => i.repeatDays).map((i) => i.id))}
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
        <h1>
          {view.kind === 'settings' ? (view.page ? PAGE_TITLES[view.page] : 'Settings') : 'Shoppy'}
        </h1>
        <SyncState pending={syncing} offline={offline} />
        <AccountMenu
          name={displayName}
          onSettings={() => (view.kind !== 'settings' || view.page) && go({ kind: 'settings' })}
          onClearList={
            view.kind === 'list' && entries.length > 0 ? () => setConfirmClear(true) : undefined
          }
          onSets={view.kind === 'list' ? () => setSetsOpen(true) : undefined}
          onSignOut={() => void signOut(services().auth)}
          notice={fresh.length > 0}
        />
      </header>
      <OfflineNotice offline={offline} />
      <InstallPrompt />
      {(welcomeAgain || (!welcomeDone && loaded && stores.length > 0 && view.kind === 'list')) && (
        <Suspense fallback={null}>
          <Welcome
            onClose={() => {
              setWelcomeDone(true)
              setWelcomeAgain(false)
            }}
          />
        </Suspense>
      )}
      {view.kind === 'settings' ? (
        <Suspense fallback={<p className="empty">Loading…</p>}>
          <SettingsScreen
            actor={actor}
            role={role}
            stores={stores}
            onOpenItems={() => go({ kind: 'items' })}
            itemCount={items.length}
            page={view.page}
            onOpen={(page) => go({ kind: 'settings', page })}
            newMembers={fresh}
            onSeen={markSeen}
            onWelcome={() => setWelcomeAgain(true)}
          />
        </Suspense>
      ) : view.kind === 'items' ? (
        <Suspense fallback={<p className="empty">Loading…</p>}>
          <ItemsScreen actor={actor} items={items} stores={stores} entries={entries} />
        </Suspense>
      ) : (
        <main className="list" ref={homeRef}>
          {error && (
            <p className="error" role="alert">
              Could not load the list. Check your connection.
            </p>
          )}
          {loaded && stores.length === 0 && (
            <Suspense fallback={<p className="empty">Loading…</p>}>
              <StoreSetup onDone={(chains) => seedStarterStores(actor, chains)} />
            </Suspense>
          )}
          {loaded && cards.length > 0 && (
            <>
              <p className="summary">{summaryLine(totals)}</p>
              {news.line && (
                <p className="newline" role="status">
                  <span>{news.line}</span>
                  <button type="button" className="linkbtn" onClick={news.dismiss}>
                    Dismiss
                  </button>
                </p>
              )}
              <div
                className="storecards"
                data-filtered={filter ? '' : undefined}
                role="group"
                aria-label="Store cards"
                tabIndex={0}
                ref={cardsRef}
                data-drag-area="cards"
                aria-disabled={itemState ? true : undefined}
              >
                <span className="sr" role="status">
                  {emptyTip && storeById.get(emptyTip)
                    ? `Nothing for ${storeById.get(emptyTip)?.name} yet. Add items first.`
                    : ''}
                </span>
                {cards.map((store, i) => {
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
                  const cardStyle: CSSProperties = {
                    flex: '1 1 auto',
                    transform: cardShift(i),
                    transition: reducedMotion()
                      ? undefined
                      : 'transform var(--dur-fast) var(--ease-standard)',
                  }
                  return (
                    // The slot stays put while the card inside slides, so hit-testing is steady.
                    <div
                      key={store.id}
                      data-drop-target={store.id}
                      data-over={storeState?.overId === store.id ? '' : undefined}
                      style={
                        {
                          display: 'flex',
                          position: 'relative',
                          flex: `0 0 ${CARD_SLOT}`,
                          scrollSnapAlign: 'start',
                          '--drop-color': `var(--c-${store.color})`,
                        } as CSSProperties
                      }
                      {...storeDrag.bind(store.id)}
                    >
                      {g ? (
                        <button
                          type="button"
                          className={filter === store.id ? 'storecard picked' : 'storecard'}
                          style={cardStyle}
                          onClick={(e) => go({ kind: 'shop', storeId: store.id }, e.currentTarget)}
                        >
                          {face}
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            className="storecard empty"
                            style={cardStyle}
                            onClick={() => tipEmpty(store.id)}
                          >
                            {face}
                          </button>
                          {emptyTip === store.id && (
                            <span className="storetip" aria-hidden="true">
                              Add items first
                            </span>
                          )}
                        </>
                      )}
                    </div>
                  )
                })}
              </div>
            </>
          )}
          {loaded && entries.length === 0 && stores.length > 0 && (
            <p className="empty fade-in">Nothing on the list. Add your first item below.</p>
          )}

          <div
            data-drag-area="list"
            aria-disabled={storeState ? true : undefined}
            style={{ display: 'grid', gap: 16 }}
          >
            {filter && !groupByKey.has(filter) && (
              <p className="empty fade-in">
                Nothing at {filterName} yet. Add an item below.{' '}
                <button type="button" className="linkbtn" onClick={() => filterTo(null)}>
                  Show all
                </button>
              </p>
            )}
            {(filter && !groupByKey.has(filter) ? [] : onlyGroup(shownGroups, filter)).map((g) => (
              <GroupSection
                key={g.key}
                group={g}
                uid={uid}
                routing={routing}
                stores={cards}
                flash={flash}
                press={itemDrag.bind}
                droppable={Boolean(itemState) && (g.key === 'none' || activeIds.has(g.key))}
                over={itemState?.overId === g.key}
                overId={itemState?.overId}
                strips={strips.filter((x) => x.groupKey === g.key)}
                onUndo={undoDelete}
                fresh={news.ids}
                onSend={send}
                filtered={filter === g.key}
                onFilter={filterTo}
                {...rowActions}
              />
            ))}
          </div>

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
              {typed && !listy && (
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
              {checking && (
                <p className="ai-checking" role="status">
                  Checking…
                </p>
              )}
              <form className="add" onSubmit={submit}>
                <input
                  id="add-item"
                  ref={inputRef}
                  aria-label="Add an item"
                  placeholder={addPlaceholder}
                  value={text}
                  maxLength={LIMITS.displayText}
                  autoComplete="off"
                  autoCapitalize="none"
                  enterKeyHint="done"
                  readOnly={checking}
                  onChange={(e) => setText(e.target.value)}
                  onPaste={onPaste}
                />
                <AddButton
                  hasText={text.trim() !== ''}
                  voiceSupported={voice.supported}
                  listening={voice.listening}
                  disabled={checking}
                  onToggle={voice.toggle}
                  onHoldStart={() => {
                    if (!voice.listening) voice.toggle()
                  }}
                  onHoldEnd={(cancelled) => {
                    if (cancelled) voice.cancel()
                    else if (voice.listening) voice.toggle()
                  }}
                />
              </form>
            </div>
          </div>
          <DragLayer
            drag={dragged}
            pointer={itemState ? itemDrag.pointer : storeDrag.pointer}
            announcement={dragAnnouncement}
            label={dragLabel}
          />
        </main>
      )}
      {preview && (
        <Suspense fallback={null}>
          <ListPreview
            rows={preview.rows}
            overflow={preview.overflow}
            stores={active}
            onAdd={addPicked}
            onCancel={() => setPreview(null)}
            onSaveSet={(name, body) => {
              saveSet(actor, name, body)
              showToast('Saved as set')
            }}
          />
        </Suspense>
      )}
      {setsOpen && (
        <Suspense fallback={null}>
          <SetsSheet
            actor={actor}
            onUse={(body) => openPreview(body)}
            onClose={() => setSetsOpen(false)}
          />
        </Suspense>
      )}
      {asking && (
        <Suspense fallback={null}>
          <ConsentSheet onDone={consentAnswered} />
        </Suspense>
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
            onQuantity={(q) => setQuantity(actor, shownEntry.id, q)}
            onShift={entryShifts(shownEntry)}
            {...repeatProps(shownEntry)}
            onDelete={() => remove(shownEntry)}
            onSave={(fields: EntryFields) =>
              editEntry(actor, shownEntry.id, { ...fields, storeId: shownEntry.storeId })
            }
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
