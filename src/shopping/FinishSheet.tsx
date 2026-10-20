import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import type { WithId } from '../data/group'
import type { Entry, Store } from '../data/types'
import type { Leftover } from './finishTrip'

interface Props {
  storeName: string
  /** How many items are in the cart (they are cleared from the list). */
  inCart: number
  /** Items on this store's list that were not bought. */
  unbought: WithId<Entry>[]
  /** Other stores an unbought item can move to. */
  otherStores: WithId<Store>[]
  onFinish: (choices: Record<string, Leftover>, moveTo: string | null) => void
  onClose: () => void
}

const FOCUSABLE = 'button:not([disabled]), input:not([disabled]), select:not([disabled])'

/** Bottom sheet "Finish <store> trip?": a modal dialog with Escape to close and Tab kept inside. */
export function FinishSheet({
  storeName,
  inCart,
  unbought,
  otherStores,
  onFinish,
  onClose,
}: Props) {
  const titleId = useId()
  const box = useRef<HTMLDivElement>(null)
  const [choices, setChoices] = useState<Record<string, Leftover>>({})
  const [moveTo, setMoveTo] = useState<string>(otherStores[0]?.id ?? '')
  const canMove = otherStores.length > 0
  const choiceOf = (id: string): Leftover => choices[id] ?? 'keep'
  const many = unbought.length > 1
  const moveLabel =
    otherStores.length === 1 ? `Move to ${otherStores[0]?.name}` : 'Move to another store'

  // Focus the dialog when it opens and give focus back to whatever opened it when it closes.
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    box.current?.focus()
    return () => opener?.focus()
  }, [])

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      e.stopPropagation()
      onClose()
      return
    }
    if (e.key !== 'Tab' || !box.current) return
    const items = [...box.current.querySelectorAll<HTMLElement>(FOCUSABLE)]
    const first = items[0]
    const last = items[items.length - 1]
    if (!first || !last) return
    const active = document.activeElement
    if (e.shiftKey && (active === first || active === box.current)) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && active === last) {
      e.preventDefault()
      first.focus()
    }
  }

  const anyMove = unbought.some((e) => choiceOf(e.id) === 'move')

  return (
    <div className="trip-scrim" onClick={onClose}>
      <div
        ref={box}
        className="trip-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onKeyDown={onKeyDown}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="trip-grab" aria-hidden="true" />
        <h2 id={titleId}>Finish {storeName} trip?</h2>
        <p className="trip-sub">
          {inCart} {inCart === 1 ? 'item' : 'items'} in cart will be cleared from the list.
        </p>

        {unbought.length > 0 && (
          <div className="trip-left">
            <p className="trip-sub">
              {many ? (
                `${unbought.length} items not bought`
              ) : (
                <>
                  1 item not bought: <strong>{unbought[0]?.displayText}</strong>
                </>
              )}
            </p>
            {unbought.map((e) => (
              <fieldset key={e.id} className={many ? 'trip-choice many' : 'trip-choice'}>
                <legend className={many ? undefined : 'trip-sr'}>{e.displayText}</legend>
                <Option
                  name={e.id}
                  value="keep"
                  checked={choiceOf(e.id) === 'keep'}
                  label={many ? 'Keep' : `Keep for next ${storeName} trip`}
                  onPick={(v) => setChoices({ ...choices, [e.id]: v })}
                />
                {canMove && (
                  <Option
                    name={e.id}
                    value="move"
                    checked={choiceOf(e.id) === 'move'}
                    label={many && otherStores.length > 1 ? 'Move' : moveLabel}
                    onPick={(v) => setChoices({ ...choices, [e.id]: v })}
                  />
                )}
                <Option
                  name={e.id}
                  value="remove"
                  checked={choiceOf(e.id) === 'remove'}
                  label={many ? 'Remove' : 'Remove from list'}
                  onPick={(v) => setChoices({ ...choices, [e.id]: v })}
                />
              </fieldset>
            ))}
            {anyMove && otherStores.length > 1 && (
              <label className="field">
                <span>Move to which store?</span>
                <select value={moveTo} onChange={(e) => setMoveTo(e.target.value)}>
                  {otherStores.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
        )}

        <button
          type="button"
          className="primary big"
          disabled={inCart === 0}
          onClick={() => onFinish(choices, moveTo || null)}
        >
          Finish trip
        </button>
        <button type="button" className="link big" onClick={onClose}>
          Keep shopping
        </button>
      </div>
    </div>
  )
}

function Option(props: {
  name: string
  value: Leftover
  checked: boolean
  label: string
  onPick: (value: Leftover) => void
}) {
  return (
    <label className="trip-option">
      <input
        type="radio"
        name={props.name}
        value={props.value}
        checked={props.checked}
        onChange={() => props.onPick(props.value)}
      />
      <span>{props.label}</span>
    </label>
  )
}
