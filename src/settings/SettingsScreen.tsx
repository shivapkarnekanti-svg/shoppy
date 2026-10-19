import { lazy, Suspense, useState, type FormEvent } from 'react'
import { signOut } from 'firebase/auth'
import { addStore, reorderStores, updateStore, type Actor } from '../data/actions'
import type { WithId } from '../data/group'
import { LIMITS, STORE_COLORS, type Role, type Store, type StoreColor } from '../data/types'
import { services } from '../firebase'

// Admin tools (allowlist, members, backup) are only downloaded when an admin opens Settings.
const AdminSection = lazy(() => import('./AdminSection'))

interface Props {
  actor: Actor
  role: Role
  stores: WithId<Store>[]
  onOpenItems: () => void
}

export default function SettingsScreen({ actor, role, stores, onOpenItems }: Props) {
  return (
    <main className="list">
      <h2>Settings</h2>
      <StoresSection actor={actor} stores={stores} />
      <section aria-labelledby="items-h" className="settings">
        <h3 id="items-h">Items</h3>
        <p>What the app remembers about each item.</p>
        <button type="button" className="secondary" onClick={onOpenItems}>
          Items &amp; stores
        </button>
      </section>
      {role === 'admin' && (
        <Suspense fallback={<p className="empty">Loading…</p>}>
          <AdminSection actor={actor} stores={stores} />
        </Suspense>
      )}
      <section aria-labelledby="account-h" className="settings">
        <h3 id="account-h">Account</h3>
        <button type="button" onClick={() => void signOut(services().auth)}>
          Sign out
        </button>
      </section>
    </main>
  )
}

function StoresSection({ actor, stores }: { actor: Actor; stores: WithId<Store>[] }) {
  const sorted = [...stores].sort((a, b) => a.sortOrder - b.sortOrder)
  const [name, setName] = useState('')
  const [color, setColor] = useState<StoreColor>('blue')

  function add(e: FormEvent) {
    e.preventDefault()
    const clean = name.trim()
    if (!clean) return
    const last = sorted.length ? sorted[sorted.length - 1]!.sortOrder : -1
    addStore(actor, { name: clean, color, emoji: '' }, last + 1)
    setName('')
  }

  function move(index: number, by: -1 | 1) {
    const next = [...sorted]
    const [moved] = next.splice(index, 1)
    next.splice(index + by, 0, moved!)
    reorderStores(actor, next)
  }

  return (
    <section aria-labelledby="stores-h" className="settings">
      <h3 id="stores-h">Stores</h3>
      <p>
        Anyone in the family can change these. Removing a store hides it; you can bring it back.
      </p>
      {sorted.length === 0 && <p className="empty">No stores yet.</p>}
      <ul className="stores">
        {sorted.map((s, i) => (
          <StoreRow
            key={s.id}
            actor={actor}
            store={s}
            canUp={i > 0}
            canDown={i < sorted.length - 1}
            onMove={(by) => move(i, by)}
          />
        ))}
      </ul>
      <form className="inline" onSubmit={add}>
        <label className="field">
          <span>New store name</span>
          <input
            value={name}
            maxLength={LIMITS.storeName}
            autoComplete="off"
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <ColorSelect label="Color for the new store" value={color} onChange={setColor} />
        <button type="submit" className="secondary">
          Add store
        </button>
      </form>
    </section>
  )
}

function ColorSelect({
  label,
  value,
  onChange,
}: {
  label: string
  value: StoreColor
  onChange: (c: StoreColor) => void
}) {
  return (
    <label className="field">
      <span>{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value as StoreColor)}>
        {STORE_COLORS.map((c) => (
          <option key={c} value={c}>
            {c}
          </option>
        ))}
      </select>
    </label>
  )
}

interface RowProps {
  actor: Actor
  store: WithId<Store>
  canUp: boolean
  canDown: boolean
  onMove: (by: -1 | 1) => void
}

function StoreRow({ actor, store, canUp, canDown, onMove }: RowProps) {
  const [name, setName] = useState(store.name)

  function rename(e: FormEvent) {
    e.preventDefault()
    const clean = name.trim()
    if (clean && clean !== store.name) updateStore(actor, store.id, { name: clean })
    else setName(store.name)
  }

  return (
    <li className={store.archived ? 'store archived' : 'store'}>
      <form className="inline" onSubmit={rename}>
        <span className={`dot c-${store.color}`} aria-hidden="true" />
        <label className="field">
          <span>Name of {store.name}</span>
          <input
            value={name}
            maxLength={LIMITS.storeName}
            autoComplete="off"
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <button type="submit" className="secondary">
          Rename<span className="sr"> {store.name}</span>
        </button>
      </form>
      <div className="inline">
        <ColorSelect
          label={`Color for ${store.name}`}
          value={store.color}
          onChange={(color) => updateStore(actor, store.id, { color })}
        />
        <button type="button" disabled={!canUp} onClick={() => onMove(-1)}>
          Move up<span className="sr"> {store.name}</span>
        </button>
        <button type="button" disabled={!canDown} onClick={() => onMove(1)}>
          Move down<span className="sr"> {store.name}</span>
        </button>
        <button
          type="button"
          className={store.archived ? undefined : 'danger'}
          onClick={() => updateStore(actor, store.id, { archived: !store.archived })}
        >
          {store.archived ? 'Restore' : 'Remove'}
          <span className="sr"> {store.name}</span>
        </button>
      </div>
      {store.archived && <p className="meta">Hidden. Restore to use it again.</p>}
    </li>
  )
}
