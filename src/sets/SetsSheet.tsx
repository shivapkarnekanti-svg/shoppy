import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { Actor } from '../data/actions'
import type { WithId } from '../data/group'
import { deleteSet, listSets, saveSet, scaleText } from '../data/sets'
import { LIMITS, type SavedSet } from '../data/types'
import { Icon } from '../ui/icons'
import { Sheet } from '../ui/Sheet'
import './sets.css'

interface Props {
  actor: Actor
  /** The set's text, scaled, one add-box line per item: the caller adds it to the list. */
  onUse: (text: string) => void
  onClose: () => void
}

type View =
  | { kind: 'list' }
  | { kind: 'use'; set: WithId<SavedSet> }
  | { kind: 'edit'; set: WithId<SavedSet> | null }
  | { kind: 'delete'; set: WithId<SavedSet> }

const lines = (text: string) => text.split('\n').filter((l) => l.trim()).length
const byName = (l: WithId<SavedSet>[]) => [...l].sort((x, y) => x.name.localeCompare(y.name))

/** Bottom sheet for saved sets: pick one (x1, x2 or x3), or create, edit and delete them. */
export default function SetsSheet({ actor, onUse, onClose }: Props) {
  return (
    <Sheet labelledBy="sets-title" className="sheet sets" onClose={onClose}>
      {({ close }) => <Body actor={actor} onUse={onUse} close={close} />}
    </Sheet>
  )
}

function Body({ actor, onUse, close }: Pick<Props, 'actor' | 'onUse'> & { close: () => void }) {
  const [sets, setSets] = useState<WithId<SavedSet>[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [view, setView] = useState<View>({ kind: 'list' })
  const body = useRef<HTMLDivElement>(null)
  const loading = sets === null

  // Read once when the sheet opens (never a live listener).
  useEffect(() => {
    let live = true
    listSets(actor).then(
      (s) => live && setSets(s),
      () => {
        if (!live) return
        setFailed(true)
        setSets([])
      },
    )
    return () => {
      live = false
    }
  }, [actor])

  // Focus the first control of each view; the sheet's own focus trap only sees inputs and buttons.
  useEffect(() => {
    body.current?.querySelector<HTMLElement>('input, .set-pick, .primary')?.focus()
  }, [view.kind, loading])

  const back = () => setView({ kind: 'list' })

  function save(id: string | null, name: string, text: string) {
    const newId = saveSet(actor, name, text, id ?? undefined)
    const fields = { name: name.trim(), text: text.trim() }
    setSets((cur) =>
      byName(
        id
          ? (cur ?? []).map((s) => (s.id === id ? { ...s, ...fields } : s))
          : [...(cur ?? []), { ...fields, id: newId } as WithId<SavedSet>],
      ),
    )
    back()
  }

  function remove(set: WithId<SavedSet>) {
    deleteSet(actor, set.id)
    setSets((cur) => (cur ?? []).filter((s) => s.id !== set.id))
    back()
  }

  let title = 'Saved sets'
  if (view.kind === 'edit') title = view.set ? 'Edit set' : 'New set'
  else if (view.kind !== 'list') title = view.set.name

  return (
    <div ref={body} className="sheet-body">
      <div className="sheet-head">
        <h2 id="sets-title" className="sheet-title">
          {title}
        </h2>
        <span className="sheet-tools">
          <button type="button" className="icon-btn" aria-label="Close" onClick={close}>
            <Icon name="close" />
          </button>
        </span>
      </div>
      {view.kind === 'list' && (
        <>
          {failed && <p className="set-note">Could not load the sets. Check the connection.</p>}
          {loading && <p className="set-note">Loading...</p>}
          {sets?.length === 0 && !failed && (
            <p className="set-note">
              No sets yet. A set is a list you add in one tap, like a recipe or weekly basics.
            </p>
          )}
          <ul className="set-list">
            {sets?.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  className="set-pick"
                  onClick={() => setView({ kind: 'use', set: s })}
                >
                  <span className="set-name">{s.name}</span>
                  <span className="set-count">{lines(s.text)} items</span>
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={`Edit ${s.name}`}
                  onClick={() => setView({ kind: 'edit', set: s })}
                >
                  <Icon name="edit" />
                </button>
              </li>
            ))}
          </ul>
          <button
            type="button"
            className="primary"
            onClick={() => setView({ kind: 'edit', set: null })}
          >
            New set
          </button>
        </>
      )}
      {view.kind === 'use' && (
        <>
          <pre className="set-text">{view.set.text}</pre>
          <div className="set-scale" role="group" aria-label={`Add ${view.set.name}`}>
            {[1, 2, 3].map((n) => (
              <button
                key={n}
                type="button"
                className={n === 1 ? 'primary' : undefined}
                onClick={() => {
                  onUse(scaleText(view.set.text, n))
                  close()
                }}
              >
                {`Add ×${n}`}
              </button>
            ))}
          </div>
          <button type="button" onClick={back}>
            Back
          </button>
        </>
      )}
      {view.kind === 'edit' && (
        <EditForm
          set={view.set}
          onSave={save}
          onCancel={back}
          onDelete={view.set ? () => setView({ kind: 'delete', set: view.set! }) : undefined}
        />
      )}
      {view.kind === 'delete' && (
        <>
          <p>{`Delete the set "${view.set.name}"? Items already on the list stay.`}</p>
          <div className="sheet-actions">
            <button type="button" className="danger" onClick={() => remove(view.set)}>
              Delete
            </button>
            <button type="button" onClick={back}>
              Cancel
            </button>
          </div>
        </>
      )}
    </div>
  )
}

interface EditProps {
  set: WithId<SavedSet> | null
  onSave: (id: string | null, name: string, text: string) => void
  onCancel: () => void
  onDelete?: () => void
}

function EditForm({ set, onSave, onCancel, onDelete }: EditProps) {
  const [name, setName] = useState(set?.name ?? '')
  const [text, setText] = useState(set?.text ?? '')
  const ok = name.trim() !== '' && text.trim() !== ''

  function submit(e: FormEvent) {
    e.preventDefault()
    if (ok) onSave(set?.id ?? null, name, text)
  }

  // The textarea sits between the name input and the Save button, so the sheet's Tab trap (which
  // only looks at buttons, inputs and selects) never has it as the first or last stop.
  return (
    <form className="edit" onSubmit={submit} aria-label={set ? `Edit ${set.name}` : 'New set'}>
      <label className="field">
        <span>Name</span>
        <input value={name} maxLength={LIMITS.setName} onChange={(e) => setName(e.target.value)} />
      </label>
      <label className="field">
        <span>Items, one per line (like 2 tomato @indian)</span>
        <textarea
          rows={7}
          value={text}
          maxLength={LIMITS.setText}
          onChange={(e) => setText(e.target.value)}
        />
      </label>
      <div className="sheet-actions">
        <button className="primary" type="submit" disabled={!ok}>
          Save
        </button>
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
      {onDelete && (
        <button type="button" className="delete" onClick={onDelete}>
          Delete set
        </button>
      )}
    </form>
  )
}
