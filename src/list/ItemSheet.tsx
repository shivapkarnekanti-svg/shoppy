import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { WithId } from '../data/group'
import { formatQty, stepQuantity } from '../data/quantity'
import { LIMITS, type Entry, type RepeatDays, type Store } from '../data/types'
import { Icon } from '../ui/icons'
import { Sheet } from '../ui/Sheet'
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
  /** Saves a new quantity at once, without closing the sheet (the − and + buttons). */
  onQuantity: (quantity: string) => void
  /** Where the item sits among its store's rows; null when it cannot move that way. */
  onShift: { up: (() => void) | null; down: (() => void) | null }
  /** Deletes the item; the list shows its Undo strip. */
  onDelete: () => void
  /** Shows the "Repeat" choice (only for a row that has an item); saves at once, sheet stays open. */
  onRepeat?: (days: RepeatDays | null) => void
  /** The item's current repeat setting. */
  repeatDays?: RepeatDays | null
}

const REPEATS: { days: RepeatDays | null; label: string }[] = [
  { days: null, label: 'Off' },
  { days: 7, label: 'Every week' },
  { days: 14, label: 'Every 2 weeks' },
  { days: 30, label: 'Every month' },
]

/**
 * Bottom sheet for one list row: change its quantity, move it to another store, or edit its name
 * and note.
 * Each action runs first, then the sheet slides away and calls `onClose`.
 */
export default function ItemSheet({
  entry,
  stores,
  usualStoreId,
  onClose,
  onMove,
  onSave,
  onQuantity,
  onShift,
  onDelete,
  onRepeat,
  repeatDays,
}: Props) {
  return (
    <Sheet labelledBy="sheet-title" className="sheet" initialFocus=".move" onClose={onClose}>
      {({ close }) => (
        <SheetBody
          entry={entry}
          stores={stores}
          usualStoreId={usualStoreId}
          close={close}
          onMove={onMove}
          onSave={onSave}
          onQuantity={onQuantity}
          onShift={onShift}
          onDelete={onDelete}
          onRepeat={onRepeat}
          repeatDays={repeatDays}
        />
      )}
    </Sheet>
  )
}

interface BodyProps extends Pick<Props, 'entry' | 'stores' | 'usualStoreId'> {
  close: () => void
  onMove: Props['onMove']
  onSave: Props['onSave']
  onQuantity: Props['onQuantity']
  onShift: Props['onShift']
  onDelete: Props['onDelete']
  onRepeat: Props['onRepeat']
  repeatDays: Props['repeatDays']
}

function SheetBody({
  entry,
  stores,
  usualStoreId,
  close,
  onMove,
  onSave,
  onQuantity,
  onShift,
  onDelete,
  onRepeat,
  repeatDays,
}: BodyProps) {
  const [editing, setEditing] = useState(false)
  const [repeat, setRepeat] = useState<RepeatDays | null>(repeatDays ?? null)
  const body = useRef<HTMLDivElement>(null)
  const storeName = stores.find((s) => s.id === entry.storeId)?.name ?? 'any store'

  // Focus the name field when the form opens, and the first store again when it closes.
  useEffect(() => {
    body.current?.querySelector<HTMLElement>(editing ? 'input' : '.move')?.focus()
  }, [editing])

  const act = (run: () => void) => () => {
    run()
    close()
  }

  return (
    <div ref={body} className="sheet-body">
      <div className="sheet-head">
        <h2 id="sheet-title" className="sheet-title">
          <span className="sheet-item">{entry.displayText}</span>
          <span className="sheet-in"> in {storeName}</span>
        </h2>
        <span className="sheet-tools">
          {!editing && (
            <button
              type="button"
              className="icon-btn"
              aria-label="Edit name / note"
              onClick={() => setEditing(true)}
            >
              <Icon name="edit" />
            </button>
          )}
          <button type="button" className="icon-btn" aria-label="Close" onClick={close}>
            <Icon name="close" />
          </button>
        </span>
      </div>
      {editing ? (
        <EditForm
          entry={entry}
          onSave={(f) => {
            onSave(f)
            close()
          }}
          onCancel={() => setEditing(false)}
        />
      ) : (
        <>
          <Stepper quantity={entry.quantity} name={entry.displayText} onChange={onQuantity} />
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
                  onClick={s.id === entry.storeId ? close : act(() => onMove(s.id))}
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
                onClick={entry.storeId === null ? close : act(() => onMove(null))}
              >
                <span className="glyph" aria-hidden="true">
                  <Icon name="globe" />
                </span>
                <span className="mname">Any store</span>
              </button>
            </li>
          </ul>
          <div className="shifts" role="group" aria-label="Position in the store">
            <button type="button" disabled={!onShift.up} onClick={() => onShift.up?.()}>
              Move up
            </button>
            <button type="button" disabled={!onShift.down} onClick={() => onShift.down?.()}>
              Move down
            </button>
          </div>
          {onRepeat && (
            <>
              <h3 className="sheet-label" id="repeat-label">
                Repeat
              </h3>
              <div className="repeats" role="group" aria-labelledby="repeat-label">
                {REPEATS.map((r) => (
                  <button
                    key={r.label}
                    type="button"
                    aria-pressed={repeat === r.days}
                    onClick={() => {
                      setRepeat(r.days)
                      onRepeat(r.days)
                    }}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            </>
          )}
          <button type="button" className="delete" onClick={act(onDelete)}>
            Delete
          </button>
        </>
      )}
    </div>
  )
}

function Stepper({
  quantity,
  name,
  onChange,
}: {
  quantity: string
  name: string
  onChange: (q: string) => void
}) {
  const less = stepQuantity(quantity, -1)
  const more = stepQuantity(quantity, 1)
  if (less === null && more === null) return null
  return (
    <div className="stepper" role="group" aria-label={`Quantity of ${name}`}>
      <button
        type="button"
        aria-label="Less"
        disabled={less === null}
        onClick={() => less !== null && onChange(less)}
      >
        −
      </button>
      <output aria-live="polite">{formatQty(quantity) || '×1'}</output>
      <button
        type="button"
        aria-label="More"
        disabled={more === null}
        onClick={() => more !== null && onChange(more)}
      >
        +
      </button>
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
  // Quantity is changed with the − and + buttons; the text field is only for one they cannot step.
  const stepless =
    stepQuantity(entry.quantity, 1) === null && stepQuantity(entry.quantity, -1) === null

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
        <span>Note</span>
        <input value={note} maxLength={LIMITS.note} onChange={(e) => setNote(e.target.value)} />
      </label>
      {stepless && (
        <label className="field">
          <span>Quantity</span>
          <input
            value={quantity}
            maxLength={LIMITS.quantity}
            onChange={(e) => setQuantity(e.target.value)}
          />
        </label>
      )}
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
