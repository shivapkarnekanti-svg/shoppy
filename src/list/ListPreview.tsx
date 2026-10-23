import { useId, useRef, useState } from 'react'
import { LIMITS } from '../data/types'
import { Sheet } from '../ui/Sheet'
import type { ParsedRow } from '../routing/parseList'
import './listPreview.css'

/** A row the user chose to add. Pass it straight to `addEntries`. */
export interface PreviewAdd {
  text: string
  quantity: string
  storeId: string | null
}

interface Props {
  /** From `parseList` (run `markOnList` first so "Already on the list" rows are unticked). */
  rows: ParsedRow[]
  /** How many pasted items were over the 30-item limit (`ParsedList.overflow`). */
  overflow: number
  /** Active stores, in family order. Only used for the per-row store picker and chips. */
  stores: { id: string; name: string; emoji?: string }[]
  /**
   * The user pressed "Add N items". Call `addEntries(actor, picked)`, clear the box, show the toast,
   * focus the box and unmount this component. Do not await anything.
   */
  onAdd: (picked: PreviewAdd[]) => void
  /** Cancel, Escape or a tap outside (after the sheet slid away). Keep the original text in the box. */
  onCancel: () => void
  /** Save the previewed lines as a named set (the button is hidden when missing). */
  onSaveSet?: (name: string, text: string) => void
}

interface RowState {
  row: ParsedRow
  storeId: string | null
  /** For "Already on the list" rows: add anyway. */
  tick: boolean
}

/**
 * "Add 5 items?" preview sheet for a pasted list. Rows can be removed and moved to another store;
 * rows already open on the list start unticked; rows with an error cannot be added. All text is
 * rendered as text, never HTML. Render it lazily: `lazy(() => import('./ListPreview'))`
 * (a default export is provided).
 */
export function ListPreview({ rows, overflow, stores, onAdd, onCancel, onSaveSet }: Props) {
  const titleId = useId()
  const [state, setState] = useState<RowState[]>(() =>
    rows.map((row) => ({ row, storeId: row.storeId, tick: !row.onList })),
  )
  const added = useRef(false)
  const [naming, setNaming] = useState(false)
  const [setName, setSetName] = useState('')
  const storeName = (id: string | null) => stores.find((s) => s.id === id)

  const picked = state.filter((s) => s.tick && !s.row.error)
  const n = picked.length
  const noun = n === 1 ? 'item' : 'items'

  const patch = (key: string, change: Partial<RowState>) =>
    setState((all) => all.map((s) => (s.row.key === key ? { ...s, ...change } : s)))

  return (
    <Sheet
      labelledBy={titleId}
      initialFocus=".lp-add"
      className="lp-sheet"
      onClose={() => {
        if (!added.current) onCancel()
      }}
    >
      {({ close }) => (
        <>
          <h2 id={titleId}>{`Add ${n} ${noun}?`}</h2>
          <ul className="lp-rows">
            {state.map(({ row, storeId, tick }) => {
              const store = storeName(storeId)
              const noteId = `lp-n-${row.key}`
              return (
                <li key={row.key} className={row.error ? 'lp-row lp-bad' : 'lp-row'}>
                  <div className="lp-main">
                    {row.onList && !row.error && (
                      <input
                        type="checkbox"
                        className="lp-tick"
                        checked={tick}
                        aria-label={`Add ${row.text} anyway`}
                        onChange={(e) => patch(row.key, { tick: e.target.checked })}
                      />
                    )}
                    <span className="lp-text">
                      {row.quantity && <span className="lp-qty">{row.quantity}</span>}
                      <span className="lp-name">{row.text}</span>
                    </span>
                    <span className="lp-store">
                      <span aria-hidden="true">{store ? `${store.emoji ?? ''} ` : ''}</span>
                      <select
                        aria-label={`Store for ${row.text}`}
                        value={storeId ?? ''}
                        disabled={!!row.error}
                        onChange={(e) => patch(row.key, { storeId: e.target.value || null })}
                      >
                        <option value="">No store</option>
                        {stores.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    </span>
                    <button
                      type="button"
                      className="lp-remove"
                      aria-label={`Remove ${row.text}`}
                      onClick={() => {
                        setState((all) => all.filter((s) => s.row.key !== row.key))
                        document.querySelector<HTMLElement>('.lp-add')?.focus()
                      }}
                    >
                      <span aria-hidden="true">×</span>
                    </button>
                  </div>
                  {row.error && (
                    <p className="lp-note lp-err" id={noteId}>
                      {row.error}
                    </p>
                  )}
                  {row.onList && !row.error && (
                    <p className="lp-note" id={noteId}>
                      Already on the list
                    </p>
                  )}
                </li>
              )
            })}
          </ul>
          {overflow > 0 && (
            <p className="lp-more" role="status">
              {`${overflow} more not added. Paste them again after.`}
            </p>
          )}
          {onSaveSet &&
            (naming ? (
              <form
                className="lp-setform"
                onSubmit={(e) => {
                  e.preventDefault()
                  const lines = state.filter((s) => !s.row.error)
                  if (!setName.trim() || lines.length === 0) return
                  onSaveSet(
                    setName.trim(),
                    lines
                      .map((s) => [s.row.quantity, s.row.text].filter(Boolean).join(' '))
                      .join('\n'),
                  )
                  setNaming(false)
                }}
              >
                <input
                  aria-label="Set name"
                  value={setName}
                  maxLength={LIMITS.setName}
                  autoComplete="off"
                  onChange={(e) => setSetName(e.target.value)}
                />
                <button type="submit" disabled={!setName.trim()}>
                  Save
                </button>
              </form>
            ) : (
              <button type="button" className="lp-saveset" onClick={() => setNaming(true)}>
                Save as set
              </button>
            ))}
          <div className="lp-actions">
            <button type="button" className="lp-cancel" onClick={close}>
              Cancel
            </button>
            <button
              type="button"
              className="lp-add primary"
              disabled={n === 0}
              onClick={() => {
                added.current = true
                onAdd(
                  picked.map((s) => ({
                    text: s.row.text,
                    quantity: s.row.quantity,
                    storeId: s.storeId,
                  })),
                )
                close()
              }}
            >
              {`Add ${n} ${noun}`}
            </button>
          </div>
        </>
      )}
    </Sheet>
  )
}

export default ListPreview
