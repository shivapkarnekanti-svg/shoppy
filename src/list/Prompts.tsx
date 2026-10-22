import type { CSSProperties } from 'react'
import type { WithId } from '../data/group'
import type { Item, Store } from '../data/types'

export interface Draft {
  /** What is shown on the list (what was typed, without the quantity). */
  text: string
  /** The normalized name used for matching and for a new item. */
  name: string
  quantity: string
  /** A store chosen up front ("@costco" or the preview chip): the item is filed there without asking. */
  storeId?: string | null
}

/**
 * Where an entry that was added without a store should go. Kept on this device only, per entry id;
 * the row stays in "No store" until a store is picked.
 */
export type RowRoute =
  | { kind: 'ask'; draft: Draft; item?: WithId<Item> | null; guess?: string | null }
  | { kind: 'suggest'; draft: Draft; item: WithId<Item> }

export type SwitchPrompt = {
  kind: 'switch'
  entryId: string
  label: string
  storeId: string
  others: string[]
}
export type Prompt = SwitchPrompt

interface ChipsProps {
  /** Names the group for assistive tech. Leave it out when a parent group already has a name. */
  label?: string
  stores: WithId<Store>[]
  onPick: (storeId: string | null) => void
  /** Highlighted as the likely store. A hint only: nothing is filed until a chip is tapped. */
  guess?: string | null
}

/** The chip's position, used to stagger its entrance (`animation-delay` in list.css). */
const at = (i: number) => ({ '--i': i }) as CSSProperties

/** One row of store chips plus "Any store". */
export function StoreChips({ label, stores, onPick, guess }: ChipsProps) {
  return (
    <div className="chips" role={label ? 'group' : undefined} aria-label={label}>
      {stores.map((s, i) => (
        <button
          key={s.id}
          type="button"
          className={`chip c-${s.color}${s.id === guess ? ' guess' : ''}`}
          data-guess={s.id === guess ? 'true' : undefined}
          style={at(i)}
          onClick={() => onPick(s.id)}
        >
          {`${s.emoji} ${s.name}`.trim()}
        </button>
      ))}
      <button type="button" className="chip" style={at(stores.length)} onClick={() => onPick(null)}>
        Any store
      </button>
    </div>
  )
}

interface RouterProps {
  entryId: string
  route: RowRoute
  /** Active stores in the order set in Settings. */
  stores: WithId<Store>[]
  onRoute: (entryId: string, storeId: string | null) => void
  onAccept: (entryId: string) => void
  onReject: (entryId: string) => void
  onDismiss: (entryId: string) => void
}

/**
 * Sits under a row that was added without a store. It never takes focus, so the add box stays
 * ready for the next item.
 */
export function RowRouter({
  entryId,
  route,
  stores,
  onRoute,
  onAccept,
  onReject,
  onDismiss,
}: RouterProps) {
  const headId = `route-${entryId}`
  if (route.kind === 'ask') {
    return (
      <div className="route" role="group" aria-labelledby={headId}>
        <p id={headId} className="route-h">
          Where do you buy {route.draft.text}?
        </p>
        <StoreChips
          stores={stores}
          guess={route.guess}
          onPick={(id) => onRoute(entryId, id)}
        />
        <button type="button" className="link" onClick={() => onDismiss(entryId)}>
          Not now
        </button>
      </div>
    )
  }
  return (
    <div className="route" role="group" aria-labelledby={headId}>
      <p id={headId} className="route-h">
        Did you mean {route.item.canonicalName}?
      </p>
      <div className="chips">
        <button type="button" className="chip" style={at(0)} onClick={() => onAccept(entryId)}>
          Yes, {route.item.canonicalName}
        </button>
        <button type="button" className="chip" style={at(1)} onClick={() => onReject(entryId)}>
          No, something else
        </button>
      </div>
    </div>
  )
}

interface PanelProps {
  prompt: SwitchPrompt
  storeById: Map<string, WithId<Store>>
  onSwitch: (entryId: string, storeId: string) => void
  onDone: () => void
}

/** "Added X to Costco · Move to …". Never takes focus. */
export function PromptPanel({ prompt, storeById, onSwitch, onDone }: PanelProps) {
  const where = storeById.get(prompt.storeId)
  return (
    <section className="prompt" role="status" aria-label="Added">
      <p>
        Added {prompt.label} to {where?.name ?? 'the list'}.
      </p>
      <div className="chips" role="group" aria-label={`Move ${prompt.label} to`}>
        {prompt.others.map((id) => (
          <button
            key={id}
            type="button"
            className="chip"
            onClick={() => onSwitch(prompt.entryId, id)}
          >
            {storeById.get(id)?.name ?? 'Store'}
          </button>
        ))}
        <button type="button" className="link" onClick={onDone}>
          Done
        </button>
      </div>
    </section>
  )
}
