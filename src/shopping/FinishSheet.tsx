import { useId, useState } from 'react'
import type { WithId } from '../data/group'
import type { Entry, Store } from '../data/types'
import { Sheet } from '../ui/Sheet'
import type { Leftover } from './finishTrip'

interface Props {
  storeName: string
  /** How many items are in the cart (they are cleared from the list). */
  inCart: number
  /** Items on this store's list that were not bought. */
  unbought: WithId<Entry>[]
  /** Other stores an unbought item can move to. */
  otherStores: WithId<Store>[]
  /** `moveTargets` has a store id for every item whose choice is "move". */
  onFinish: (choices: Record<string, Leftover>, moveTargets: Record<string, string>) => void
  onClose: () => void
}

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
  const [choices, setChoices] = useState<Record<string, Leftover>>({})
  const [targets, setTargets] = useState<Record<string, string>>({})
  const canMove = otherStores.length > 0
  const choiceOf = (id: string): Leftover => choices[id] ?? 'keep'
  const targetOf = (id: string): string => targets[id] ?? otherStores[0]?.id ?? ''
  const many = unbought.length > 1
  const pickStore = otherStores.length > 1
  const moveLabel =
    otherStores.length === 1 ? `Move to ${otherStores[0]?.name}` : 'Move to another store'
  const hasWork = inCart > 0 || unbought.some((e) => choiceOf(e.id) !== 'keep')

  function finish() {
    const moveTargets: Record<string, string> = {}
    for (const e of unbought) if (choiceOf(e.id) === 'move') moveTargets[e.id] = targetOf(e.id)
    onFinish(choices, moveTargets)
  }

  return (
    <Sheet labelledBy={titleId} className="trip-sheet" onClose={onClose}>
      {({ close }) => (
        <>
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
                      label={many && pickStore ? 'Move' : moveLabel}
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
                  {pickStore && (
                    <div className={choiceOf(e.id) === 'move' ? 'trip-moveto open' : 'trip-moveto'}>
                      <div inert={choiceOf(e.id) !== 'move'}>
                        <div
                          className="trip-chips"
                          role="radiogroup"
                          aria-label={`Move ${e.displayText} to`}
                        >
                          {otherStores.map((s) => (
                            <label key={s.id} className="trip-chip">
                              <input
                                type="radio"
                                name={`to-${e.id}`}
                                value={s.id}
                                checked={targetOf(e.id) === s.id}
                                onChange={() => setTargets({ ...targets, [e.id]: s.id })}
                              />
                              <span>{`${s.emoji} ${s.name}`.trim()}</span>
                            </label>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </fieldset>
              ))}
            </div>
          )}

          <button
            type="button"
            className="primary big"
            onClick={() => {
              // Always finish, even with nothing to clear: the store was visited, so it still
              // goes to the back of the card row.
              finish()
              close()
            }}
          >
            {hasWork ? 'Finish trip' : 'Done'}
          </button>
          <button type="button" className="link big" onClick={close}>
            Keep shopping
          </button>
        </>
      )}
    </Sheet>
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
