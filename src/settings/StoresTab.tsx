import { useRef, useState, type FormEvent, type PointerEvent } from 'react'
import { addStore, reorderStores, updateStore, type Actor } from '../data/actions'
import type { WithId } from '../data/group'
import { LIMITS, STORE_COLORS, type Store, type StoreColor } from '../data/types'
import { Icon } from '../ui/icons'

interface Props {
  actor: Actor
  stores: WithId<Store>[]
  itemCount: number
  onOpenItems: () => void
}

/** The Stores tab: drag to reorder, tap a store to edit it, add a store, open the Items screen. */
export function StoresTab({ actor, stores, itemCount, onOpenItems }: Props) {
  const sorted = [...stores].sort((a, b) => a.sortOrder - b.sortOrder)
  const [openId, setOpenId] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [drag, setDrag] = useState<Drag | null>(null)
  const list = useRef<HTMLUListElement>(null)
  const session = useRef<{ rects: DOMRect[]; startY: number } | null>(null)

  const shown = drag ? moved(sorted, drag.from, drag.to) : sorted

  function move(index: number, by: -1 | 1) {
    reorderStores(actor, moved(sorted, index, index + by))
  }

  function startDrag(e: PointerEvent<HTMLElement>, index: number) {
    if (!list.current || (e.pointerType === 'mouse' && e.button !== 0)) return
    // Collapse every card first (CSS, instantly) so all slots have the same height.
    list.current.classList.add('st-dragging')
    const rects = Array.from(list.current.children).map((li) => li.getBoundingClientRect())
    session.current = { rects, startY: e.clientY }
    e.currentTarget.setPointerCapture(e.pointerId)
    setOpenId(null)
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
    list.current?.classList.remove('st-dragging')
    session.current = null
    if (commit && drag && drag.to !== drag.from)
      reorderStores(actor, moved(sorted, drag.from, drag.to))
    setDrag(null)
  }

  return (
    <>
      <p className="st-hint">Drag to reorder. The order sets the store cards on Home.</p>
      {sorted.length === 0 && <p className="empty">No stores yet.</p>}
      <ul className="st-list" ref={list}>
        {shown.map((s, i) => (
          <StoreCard
            key={s.id}
            actor={actor}
            store={s}
            open={openId === s.id}
            dragging={drag?.id === s.id}
            offset={drag?.id === s.id ? drag.dy - drag.shift : 0}
            canUp={i > 0}
            canDown={i < shown.length - 1}
            onToggle={() => setOpenId(openId === s.id ? null : s.id)}
            onMove={(by) => move(i, by)}
            onGripDown={(e) => startDrag(e, i)}
            onGripMove={moveDrag}
            onGripUp={() => endDrag(true)}
            onGripCancel={() => endDrag(false)}
          />
        ))}
      </ul>
      {adding ? (
        <NewStore
          actor={actor}
          next={sorted.length ? sorted[sorted.length - 1]!.sortOrder + 1 : 0}
          onDone={() => setAdding(false)}
        />
      ) : (
        <button type="button" className="st-add" onClick={() => setAdding(true)}>
          <Icon name="plus" size={20} /> Add store
        </button>
      )}
      <button type="button" className="st-row" onClick={onOpenItems}>
        <span>Items the app remembers</span>
        <span className="st-row-end">
          <span aria-label={`${itemCount} items`}>{itemCount}</span>
          <Icon name="chevron-right" size={20} />
        </span>
      </button>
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

interface CardProps {
  actor: Actor
  store: WithId<Store>
  open: boolean
  dragging: boolean
  offset: number
  canUp: boolean
  canDown: boolean
  onToggle: () => void
  onMove: (by: -1 | 1) => void
  onGripDown: (e: PointerEvent<HTMLElement>) => void
  onGripMove: (e: PointerEvent<HTMLElement>) => void
  onGripUp: () => void
  onGripCancel: () => void
}

function StoreCard(p: CardProps) {
  const { actor, store, open } = p
  const [name, setName] = useState(store.name)
  const [emoji, setEmoji] = useState(store.emoji)
  const panel = `st-body-${store.id}`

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

  const classes = ['st-card', open && 'open', store.archived && 'archived', p.dragging && 'drag']
  return (
    <li
      className={classes.filter(Boolean).join(' ')}
      style={p.dragging ? { transform: `translateY(${p.offset}px)` } : undefined}
    >
      <div className="st-head">
        <span
          className="st-grip"
          aria-hidden="true"
          onPointerDown={p.onGripDown}
          onPointerMove={p.onGripMove}
          onPointerUp={p.onGripUp}
          onPointerCancel={p.onGripCancel}
        >
          <Icon name="drag" size={22} />
        </span>
        <button
          type="button"
          className="st-toggle"
          aria-expanded={open}
          aria-controls={panel}
          onClick={p.onToggle}
        >
          <span className={`dot c-${store.color}`} aria-hidden="true" />
          {store.emoji && <span aria-hidden="true">{store.emoji}</span>}
          <span className="st-name">{store.name}</span>
          {store.archived && <span className="st-tag">Hidden</span>}
          <span className="st-chev" aria-hidden="true">
            <Icon name="chevron-down" size={20} />
          </span>
        </button>
      </div>
      <div className="st-collapse">
        <div className="st-clip" inert={!open}>
          <div className="st-body" id={panel}>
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
              <button type="button" disabled={!p.canUp} onClick={() => p.onMove(-1)}>
                Move up<span className="sr"> {store.name}</span>
              </button>
              <button type="button" disabled={!p.canDown} onClick={() => p.onMove(1)}>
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
          </div>
        </div>
      </div>
    </li>
  )
}

function NewStore({ actor, next, onDone }: { actor: Actor; next: number; onDone: () => void }) {
  const [name, setName] = useState('')
  const [color, setColor] = useState<StoreColor>('blue')

  function submit(e: FormEvent) {
    e.preventDefault()
    const clean = name.trim()
    if (!clean) return
    addStore(actor, { name: clean, color, emoji: '' }, next)
    onDone()
  }

  return (
    <form className="st-new" onSubmit={submit}>
      <label className="field">
        <span>New store name</span>
        <input
          autoFocus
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
        <button type="button" onClick={onDone}>
          Cancel
        </button>
      </div>
    </form>
  )
}
