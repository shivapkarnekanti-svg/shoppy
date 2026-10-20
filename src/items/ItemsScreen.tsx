import { useMemo, useRef, useState, type FormEvent } from 'react'
import { editItem, forgetItem, mergeItems, type Actor } from '../data/actions'
import type { WithId } from '../data/group'
import { LIMITS, type Entry, type Item, type Store } from '../data/types'
import { canon } from '../routing'

interface Props {
  actor: Actor
  items: WithId<Item>[]
  stores: WithId<Store>[]
  entries: WithId<Entry>[]
}

/** What the app remembers: items, their aliases and stores. Lazy-loaded from the main list. */
export default function ItemsScreen({ actor, items, stores, entries }: Props) {
  const [filter, setFilter] = useState('')
  const heading = useRef<HTMLHeadingElement>(null)
  const listEl = useRef<HTMLUListElement>(null)
  const sorted = useMemo(
    () => [...items].sort((a, b) => a.canonicalName.localeCompare(b.canonicalName)),
    [items],
  )
  const shown = useMemo(() => {
    const q = canon(filter)
    return q
      ? sorted.filter((i) => [i.canonicalName, ...i.aliases].some((t) => canon(t).includes(q)))
      : sorted
  }, [sorted, filter])

  /** Deletes a remembered item after a confirm. Entries on the list keep their name. */
  function forget(item: WithId<Item>) {
    if (
      !window.confirm(
        `Forget "${item.canonicalName}"? Shoppy will ask for its store again next time.`,
      )
    )
      return
    const at = shown.findIndex((i) => i.id === item.id)
    const nextId = (shown[at + 1] ?? shown[at - 1])?.id
    forgetItem(actor, item.id)
    // Its card goes away, so move focus to the next item, or back to the heading.
    window.requestAnimationFrame(() => {
      const next = nextId
        ? listEl.current?.querySelector<HTMLElement>(`[data-item-id="${nextId}"] summary`)
        : null
      ;(next ?? heading.current)?.focus()
    })
  }

  return (
    <main className="list">
      <h2 ref={heading} tabIndex={-1}>
        Items the app remembers
      </h2>
      <p>
        What the app remembers. Tap an item to change its stores, add names for it, or merge it.
      </p>
      <label className="field">
        <span>Find an item</span>
        <input value={filter} autoComplete="off" onChange={(e) => setFilter(e.target.value)} />
      </label>
      {items.length === 0 && <p className="empty">Nothing yet. Items appear as you add them.</p>}
      <ul className="items" ref={listEl}>
        {shown.map((item) => (
          <ItemCard
            key={item.id}
            actor={actor}
            item={item}
            others={sorted.filter((i) => i.id !== item.id)}
            stores={stores}
            entryIds={entries.filter((e) => e.itemId === item.id).map((e) => e.id)}
            onForget={() => forget(item)}
          />
        ))}
      </ul>
    </main>
  )
}

interface CardProps {
  actor: Actor
  item: WithId<Item>
  others: WithId<Item>[]
  stores: WithId<Store>[]
  entryIds: string[]
  onForget: () => void
}

function ItemCard({ actor, item, others, stores, entryIds, onForget }: CardProps) {
  const [alias, setAlias] = useState('')
  const [mergeId, setMergeId] = useState('')
  const name = (id: string) => stores.find((s) => s.id === id)?.name ?? 'Removed store'
  const unlinked = stores.filter((s) => !s.archived && !item.storeIds.includes(s.id))

  function addAlias(e: FormEvent) {
    e.preventDefault()
    const text = alias.toLowerCase().trim().replace(/\s+/g, ' ')
    const known = [item.canonicalName, ...item.aliases].map(canon)
    if (text && !known.includes(canon(text)) && item.aliases.length < LIMITS.aliasCount) {
      editItem(actor, item.id, { aliases: [...item.aliases, text] })
    }
    setAlias('')
  }

  function unlink(storeId: string) {
    const storeIds = item.storeIds.filter((id) => id !== storeId)
    const timesChosen = { ...item.timesChosen }
    delete timesChosen[storeId]
    const primaryStoreId =
      item.primaryStoreId === storeId ? (storeIds[0] ?? null) : item.primaryStoreId
    editItem(actor, item.id, { storeIds, primaryStoreId, timesChosen })
  }

  function link(storeId: string) {
    editItem(actor, item.id, {
      storeIds: [...item.storeIds, storeId],
      primaryStoreId: item.primaryStoreId ?? storeId,
    })
  }

  function merge() {
    const target = others.find((i) => i.id === mergeId)
    if (target) mergeItems(actor, target, item, entryIds)
  }

  return (
    <li data-item-id={item.id}>
      <details className="item">
        <summary>
          <strong>{item.canonicalName}</strong>
          <span className="meta">
            {item.storeIds.length > 0 ? item.storeIds.map(name).join(', ') : 'No store yet'}
          </span>
        </summary>

        <section aria-label={`Stores for ${item.canonicalName}`}>
          <h3>Stores</h3>
          {item.storeIds.length === 0 && <p>Asked the next time you add it.</p>}
          <ul className="pills">
            {item.storeIds.map((id) => (
              <li key={id}>
                <span>
                  {name(id)}
                  {id === item.primaryStoreId && item.storeIds.length > 1 ? ' (main)' : ''}
                </span>
                {id !== item.primaryStoreId && (
                  <button
                    type="button"
                    className="link"
                    onClick={() => editItem(actor, item.id, { primaryStoreId: id })}
                  >
                    Make main
                    <span className="sr">
                      {' '}
                      store {name(id)} for {item.canonicalName}
                    </span>
                  </button>
                )}
                <button type="button" className="link danger" onClick={() => unlink(id)}>
                  Remove
                  <span className="sr">
                    {' '}
                    {name(id)} from {item.canonicalName}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {unlinked.length > 0 && (
            <label className="field">
              <span>Add a store for {item.canonicalName}</span>
              <select value="" onChange={(e) => e.target.value && link(e.target.value)}>
                <option value="">Choose a store</option>
                {unlinked.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
          )}
        </section>

        <section aria-label={`Other names for ${item.canonicalName}`}>
          <h3>Other names</h3>
          <ul className="pills">
            {item.aliases.map((a) => (
              <li key={a}>
                <span>{a}</span>
                <button
                  type="button"
                  className="link danger"
                  onClick={() =>
                    editItem(actor, item.id, { aliases: item.aliases.filter((x) => x !== a) })
                  }
                >
                  Remove<span className="sr"> name {a}</span>
                </button>
              </li>
            ))}
          </ul>
          <form className="inline" onSubmit={addAlias}>
            <label className="field">
              <span>Add a name for {item.canonicalName}</span>
              <input
                value={alias}
                maxLength={LIMITS.aliasLength}
                autoComplete="off"
                onChange={(e) => setAlias(e.target.value)}
              />
            </label>
            <button type="submit" className="secondary">
              Add name
            </button>
          </form>
        </section>

        {others.length > 0 && (
          <section aria-label={`Merge ${item.canonicalName}`}>
            <h3>Merge</h3>
            <div className="inline">
              <label className="field">
                <span>Merge {item.canonicalName} into</span>
                <select value={mergeId} onChange={(e) => setMergeId(e.target.value)}>
                  <option value="">Choose an item</option>
                  {others.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.canonicalName}
                    </option>
                  ))}
                </select>
              </label>
              <button type="button" className="danger" disabled={!mergeId} onClick={merge}>
                Merge
              </button>
            </div>
            {mergeId && (
              <p>
                {item.canonicalName} becomes another name for{' '}
                {others.find((i) => i.id === mergeId)?.canonicalName}.
              </p>
            )}
          </section>
        )}
        <div className="item-forget">
          <button
            type="button"
            className="danger"
            aria-label={`Forget this item: ${item.canonicalName}`}
            onClick={onForget}
          >
            Forget this item
          </button>
        </div>
      </details>
    </li>
  )
}
