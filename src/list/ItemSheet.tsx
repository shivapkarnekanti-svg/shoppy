import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import type { WithId } from '../data/group'
import { LIMITS, type Entry, type Store } from '../data/types'
import './itemSheet.css'

export interface EntryFields {
  displayText: string
  quantity: string
  note: string
}

interface Props {
  entry: WithId<Entry>
  /** Active stores, in the order the store cards use. */
  stores: WithId<Store>[]
  /** The store the item usually goes to (its primary store), if it is active. */
  usualStoreId: string | null
  onClose: () => void
  onMove: (storeId: string | null) => void
  onSave: (fields: EntryFields) => void
  onDelete: () => void
}

const FOCUSABLE = 'button:not([disabled]), input:not([disabled])'

/**
 * Bottom sheet for one list row: move it to another store, edit its name and quantity, or delete it.
 * Focus moves in when it opens, Tab stays inside, Escape and a tap outside close it.
 */
export default function ItemSheet({
  entry,
  stores,
  usualStoreId,
  onClose,
  onMove,
  onSave,
  onDelete,
}: Props) {
  const [editing, setEditing] = useState(false)
  const sheet = useRef<HTMLDivElement>(null)
  const storeName = stores.find((s) => s.id === entry.storeId)?.name ?? 'any store'

  // Focus the first control on open and again when switching between the menu and the form.
  useEffect(() => {
    sheet.current?.querySelector<HTMLElement>(editing ? 'input' : FOCUSABLE)?.focus()
  }, [editing])

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      e.stopPropagation()
      onClose()
    } else if (e.key === 'Tab') {
      const els = [...(sheet.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])]
      const first = els[0]
      const last = els[els.length - 1]
      if (!first || !last) return
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }
  }

  return (
    <div className="sheet-backdrop" onClick={onClose} onKeyDown={onKeyDown} role="presentation">
      <div
        ref={sheet}
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="sheet-title"
        onClick={(e) => e.stopPropagation()}
      >
        <span className="grab" aria-hidden="true" />
        <h2 id="sheet-title" className="sheet-title">
          <span className="sheet-item">{entry.displayText}</span>
          <span className="sheet-in"> in {storeName}</span>
        </h2>
        {editing ? (
          <EditForm entry={entry} onSave={onSave} onCancel={() => setEditing(false)} />
        ) : (
          <>
            <h3 className="sheet-label" id="move-to">
              Move to
            </h3>
            <ul className="moves" aria-labelledby="move-to">
              {stores.map((s) => (
                <li key={s.id}>
                  <button
                    type="button"
                    className={`move c-${s.color}${s.id === usualStoreId ? ' usual' : ''}`}
                    aria-current={s.id === entry.storeId ? 'true' : undefined}
                    onClick={() => (s.id === entry.storeId ? onClose() : onMove(s.id))}
                  >
                    <span className="glyph" aria-hidden="true">
                      {s.emoji || s.name.charAt(0).toUpperCase()}
                    </span>
                    <span className="mname">{s.name}</span>
                    {s.id === usualStoreId && <span className="tag">Usually bought here</span>}
                  </button>
                </li>
              ))}
              <li>
                <button
                  type="button"
                  className="move"
                  aria-current={entry.storeId === null ? 'true' : undefined}
                  onClick={() => (entry.storeId === null ? onClose() : onMove(null))}
                >
                  <svg
                    className="glyph"
                    viewBox="0 0 24 24"
                    width="24"
                    height="24"
                    aria-hidden="true"
                  >
                    <path
                      d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm-9 9h18M12 3c2.5 2.5 3.5 5.5 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-5.5-3.5-9S9.5 5.5 12 3Z"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <span className="mname">Any store</span>
                </button>
              </li>
            </ul>
            <div className="sheet-actions">
              <button type="button" onClick={() => setEditing(true)}>
                Edit name / qty
              </button>
              <button type="button" className="danger" onClick={onDelete}>
                Delete
              </button>
            </div>
            <p className="sheet-hint">Delete shows Undo for 5 seconds. No confirm dialog.</p>
          </>
        )}
      </div>
    </div>
  )
}

interface EditProps {
  entry: WithId<Entry>
  onSave: (f: EntryFields) => void
  onCancel: () => void
}

function EditForm({ entry, onSave, onCancel }: EditProps) {
  const [name, setName] = useState(entry.displayText)
  const [quantity, setQuantity] = useState(entry.quantity)
  const [note, setNote] = useState(entry.note)

  function submit(e: FormEvent) {
    e.preventDefault()
    const displayText = name.trim().slice(0, LIMITS.displayText)
    if (!displayText) return
    onSave({ displayText, quantity: quantity.trim(), note: note.trim() })
  }

  return (
    <form className="edit" onSubmit={submit} aria-label={`Edit ${entry.displayText}`}>
      <label className="field">
        <span>Name</span>
        <input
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
      <div className="sheet-actions">
        <button className="primary" type="submit">
          Save
        </button>
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  )
}
