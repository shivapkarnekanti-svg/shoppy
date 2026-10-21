import { useRef, useState, type FormEvent, type PointerEvent } from 'react'
import { addStore, reorderStores, updateStore, type Actor } from '../data/actions'
import type { WithId } from '../data/group'
import { LIMITS, STORE_COLORS, type Store, type StoreColor } from '../data/types'
import { Icon } from '../ui/icons'
import { Sheet } from '../ui/Sheet'

interface Props {
  actor: Actor
  stores: WithId<Store>[]
}

/** Compact store rows: drag to reorder, tap one to edit it in a sheet, add a store. */
export function StoresPage({ actor, stores }: Props) {
  const sorted = [...stores].sort((a, b) => a.sortOrder - b.sortOrder)
  /** The store being edited, or 'new' for the add form. */
  const [editing, setEditing] = useState<string | 'new' | null>(null)
  const [drag, setDrag] = useState<Drag | null>(null)
  const list = useRef<HTMLUListElement>(null)
  const session = useRef<{ rects: DOMRect[]; startY: number } | null>(null)

  const shown = drag ? moved(sorted, drag.from, drag.to) : sorted

  function startDrag(e: PointerEvent<HTMLElement>, index: number) {
    if (!list.current || (e.pointerType === 'mouse' && e.button !== 0)) return
    const rects = Array.from(list.current.children).map((li) => li.getBoundingClientRect())
    session.current = { rects, startY: e.clientY }
    e.currentTarget.setPointerCapture(e.pointerId)
    setDrag({ id: sorted[index]!.id, from: index, to: index, dy: 0, shift: 0 })
  }

  function moveDrag(e: PointerEvent<HTMLElement>) {
    const s = session.current
    if (!s || !drag) return
    const middle = (r: DOMRect) => (r.top + r.bottom) / 2
    const dy = e.clientY - s.startY
    const center = middle(s.rects[drag.from]!) + dy
    const found = s.rects.findIndex((r) => center < r.bottom)
    const to = found === -1 ? s.rects.length - 1 : found
    setDrag({ ...drag, dy, to, shift: middle(s.rects[to]!) - middle(s.rects[drag.from]!) })
  }

  function endDrag(commit: boolean) {
    session.current = null
    if (commit && drag && drag.to !== drag.from)
      reorderStores(actor, moved(sorted, drag.from, drag.to))
    setDrag(null)
  }

  const open = editing && editing !== 'new' ? sorted.find((s) => s.id === editing) : undefined

  return (
    <>
      <p className="st-hint">Drag to reorder. The order sets the store cards on Home.</p>
      {sorted.length === 0 && <p className="empty">No stores yet.</p>}
      <ul className="st-card st-list" ref={list}>
        {shown.map((s, i) => (
          <li
            key={s.id}
            className={['st-store', drag?.id === s.id && 'drag', s.archived && 'archived']
              .filter(Boolean)
              .join(' ')}
            style={
              drag?.id === s.id ? { transform: `translateY(${drag.dy - drag.shift}px)` } : undefined
            }
          >
            <span
              className="st-grip"
              aria-hidden="true"
              onPointerDown={(e) => startDrag(e, i)}
              onPointerMove={moveDrag}
              onPointerUp={() => endDrag(true)}
              onPointerCancel={() => endDrag(false)}
            >
              <Icon name="drag" size={22} />
            </span>
            <button type="button" className="st-storebtn" onClick={() => setEditing(s.id)}>
              <span className={`dot c-${s.color}`} aria-hidden="true" />
              {s.emoji && <span aria-hidden="true">{s.emoji}</span>}
              <span className="st-name">{s.name}</span>
              {s.archived && <span className="st-tag">Hidden</span>}
              <Icon name="chevron-right" size={20} />
            </button>
          </li>
        ))}
      </ul>
      <button type="button" className="st-add" onClick={() => setEditing('new')}>
        <Icon name="plus" size={20} /> Add store
      </button>
      {editing === 'new' && (
        <Sheet
          labelledBy="st-sheet-h"
          className="st-sheet"
          initialFocus="input"
          onClose={() => setEditing(null)}
        >
          {({ close }) => (
            <NewStore
              actor={actor}
              next={sorted.length ? sorted[sorted.length - 1]!.sortOrder + 1 : 0}
              close={close}
            />
          )}
        </Sheet>
      )}
      {open && (
        <Sheet
          labelledBy="st-sheet-h"
          className="st-sheet"
          initialFocus="input"
          onClose={() => setEditing(null)}
        >
          {({ close }) => (
            <EditStore
              actor={actor}
              store={open}
              index={sorted.indexOf(open)}
              last={sorted.length - 1}
              onMove={(by) => {
                const i = sorted.indexOf(open)
                reorderStores(actor, moved(sorted, i, i + by))
              }}
              close={close}
            />
          )}
        </Sheet>
      )}
    </>
  )
}

interface Drag {
  id: string
  from: number
  to: number
  dy: number
  shift: number
}

function moved<T>(list: T[], from: number, to: number): T[] {
  const next = [...list]
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item!)
  return next
}

/** One-tap emoji for the store. The text field next to it takes anything else. */
const EMOJI_CHOICES = [
  { emoji: '🛒', name: 'Cart' },
  { emoji: '🏬', name: 'Store' },
  { emoji: '🥬', name: 'Vegetables' },
  { emoji: '🍎', name: 'Fruit' },
  { emoji: '🥩', name: 'Meat' },
  { emoji: '🧀', name: 'Dairy' },
  { emoji: '🍞', name: 'Bakery' },
  { emoji: '🌶️', name: 'Spices' },
  { emoji: '🍜', name: 'Noodles' },
  { emoji: '💊', name: 'Pharmacy' },
  { emoji: '🏠', name: 'Home goods' },
  { emoji: '🐾', name: 'Pets' },
] as const

function Swatches({
  label,
  value,
  onChange,
}: {
  label: string
  value: StoreColor
  onChange: (c: StoreColor) => void
}) {
  return (
    <div className="st-colors" role="group" aria-label={label}>
      {STORE_COLORS.map((c) => (
        <button
          key={c}
          type="button"
          aria-label={c}
          aria-pressed={c === value}
          className={`st-swatch c-${c}`}
          onClick={() => onChange(c)}
        />
      ))}
    </div>
  )
}

interface EditProps {
  actor: Actor
  store: WithId<Store>
  index: number
  last: number
  onMove: (by: -1 | 1) => void
  close: () => void
}

function EditStore({ actor, store, index, last, onMove, close }: EditProps) {
  const [name, setName] = useState(store.name)
  const [emoji, setEmoji] = useState(store.emoji)

  function rename(e?: FormEvent) {
    e?.preventDefault()
    const clean = name.trim()
    if (clean && clean !== store.name) updateStore(actor, store.id, { name: clean })
    else setName(store.name)
  }

  function saveEmoji() {
    const clean = emoji.trim()
    if (clean !== store.emoji) updateStore(actor, store.id, { emoji: clean })
    setEmoji(clean)
  }

  function pickEmoji(value: string) {
    setEmoji(value)
    if (value !== store.emoji) updateStore(actor, store.id, { emoji: value })
  }

  return (
    <div className="st-sheetbody">
      <h2 id="st-sheet-h" className="st-sheet-h">
        {store.name}
      </h2>
      <div className="inline">
        <form className="st-grow" onSubmit={rename}>
          <label className="field">
            <span>Name of {store.name}</span>
            <input
              value={name}
              maxLength={LIMITS.storeName}
              autoComplete="off"
              onChange={(e) => setName(e.target.value)}
              onBlur={() => rename()}
            />
          </label>
        </form>
        <label className="field st-emoji">
          <span>Emoji for {store.name}</span>
          <input
            value={emoji}
            maxLength={8}
            autoComplete="off"
            onChange={(e) => setEmoji(e.target.value)}
            onBlur={saveEmoji}
            onKeyDown={(e) => e.key === 'Enter' && saveEmoji()}
          />
        </label>
      </div>
      <div className="st-label">Quick emoji</div>
      <div
        className="st-emojis"
        role="radiogroup"
        aria-label={`Quick emoji choices for ${store.name}`}
      >
        {EMOJI_CHOICES.map((c) => (
          <button
            key={c.emoji}
            type="button"
            role="radio"
            aria-checked={emoji === c.emoji}
            aria-label={c.name}
            className="st-emoji-pick"
            onClick={() => pickEmoji(c.emoji)}
          >
            {c.emoji}
          </button>
        ))}
      </div>
      <div className="st-label">Color for {store.name}</div>
      <Swatches
        label={`Color for ${store.name}`}
        value={store.color}
        onChange={(color) => updateStore(actor, store.id, { color })}
      />
      <div className="st-actions">
        <button type="button" disabled={index <= 0} onClick={() => onMove(-1)}>
          Move up<span className="sr"> {store.name}</span>
        </button>
        <button type="button" disabled={index >= last} onClick={() => onMove(1)}>
          Move down<span className="sr"> {store.name}</span>
        </button>
        <button
          type="button"
          className={store.archived ? 'st-restore' : 'st-hide'}
          onClick={() => updateStore(actor, store.id, { archived: !store.archived })}
        >
          {store.archived ? 'Restore' : 'Hide store'}
          <span className="sr"> {store.name}</span>
        </button>
      </div>
      {store.archived && <p className="meta">Hidden. Restore to use it again.</p>}
      <button type="button" className="primary" onClick={close}>
        Done
      </button>
    </div>
  )
}

function NewStore({ actor, next, close }: { actor: Actor; next: number; close: () => void }) {
  const [name, setName] = useState('')
  const [color, setColor] = useState<StoreColor>('blue')

  function submit(e: FormEvent) {
    e.preventDefault()
    const clean = name.trim()
    if (!clean) return
    addStore(actor, { name: clean, color, emoji: '' }, next)
    close()
  }

  return (
    <form className="st-sheetbody" onSubmit={submit}>
      <h2 id="st-sheet-h" className="st-sheet-h">
        New store
      </h2>
      <label className="field">
        <span>New store name</span>
        <input
          value={name}
          maxLength={LIMITS.storeName}
          autoComplete="off"
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <div className="st-label">Color for the new store</div>
      <Swatches label="Color for the new store" value={color} onChange={setColor} />
      <div className="st-actions">
        <button type="submit" className="primary">
          Create store
        </button>
        <button type="button" onClick={close}>
          Cancel
        </button>
      </div>
    </form>
  )
}
