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
export type AskPrompt = Draft & {
  kind: 'ask'
  item: WithId<Item> | null
  /** Remember the typed text as an alias of `item` (a typo suggestion was accepted). */
  alias: boolean
}
export type SuggestPrompt = Draft & { kind: 'suggest'; item: WithId<Item> }
export type SwitchPrompt = {
  kind: 'switch'
  entryId: string
  label: string
  storeId: string
  others: string[]
}
export type Prompt = AskPrompt | SuggestPrompt | SwitchPrompt

interface ChipsProps {
  label: string
  stores: WithId<Store>[]
  onPick: (storeId: string | null) => void
  autoFocus?: boolean
  big?: boolean
}

/** One row of store chips plus "Any store". */
export function StoreChips({ label, stores, onPick, autoFocus, big }: ChipsProps) {
  return (
    <div className={`chips${big ? ' big' : ''}`} role="group" aria-label={label}>
      {stores.map((s, i) => (
        <button
          key={s.id}
          type="button"
          className={`chip c-${s.color}`}
          autoFocus={autoFocus && i === 0}
          onClick={() => onPick(s.id)}
        >
          {`${s.emoji} ${s.name}`.trim()}
        </button>
      ))}
      <button type="button" className="chip" onClick={() => onPick(null)}>
        Any store
      </button>
    </div>
  )
}

interface PanelProps {
  prompt: Prompt
  stores: WithId<Store>[]
  storeById: Map<string, WithId<Store>>
  onChoose: (p: AskPrompt, storeId: string | null) => void
  onAccept: (p: SuggestPrompt) => void
  onReject: (p: SuggestPrompt) => void
  onSwitch: (entryId: string, storeId: string) => void
  onCancel: (restoreText?: string) => void
}

export function PromptPanel({
  prompt,
  stores,
  storeById,
  onChoose,
  onAccept,
  onReject,
  onSwitch,
  onCancel,
}: PanelProps) {
  if (prompt.kind === 'ask') {
    return (
      <section className="prompt" aria-labelledby="prompt-h">
        <h2 id="prompt-h">Where do you buy {prompt.text}?</h2>
        <StoreChips
          big
          autoFocus
          label="Stores"
          stores={stores}
          onPick={(id) => onChoose(prompt, id)}
        />
        <button type="button" className="link" onClick={() => onCancel(prompt.text)}>
          Cancel
        </button>
      </section>
    )
  }
  if (prompt.kind === 'suggest') {
    return (
      <section className="prompt" aria-labelledby="prompt-h">
        <h2 id="prompt-h">
          Did you mean {prompt.item.canonicalName}?{' '}
          <span className="meta">You typed “{prompt.text}”.</span>
        </h2>
        <div className="chips big">
          <button type="button" className="chip" autoFocus onClick={() => onAccept(prompt)}>
            Yes, {prompt.item.canonicalName}
          </button>
          <button type="button" className="chip" onClick={() => onReject(prompt)}>
            No, it&apos;s something else
          </button>
        </div>
        <button type="button" className="link" onClick={() => onCancel(prompt.text)}>
          Cancel
        </button>
      </section>
    )
  }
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
        <button type="button" className="link" onClick={() => onCancel()}>
          Done
        </button>
      </div>
    </section>
  )
}
