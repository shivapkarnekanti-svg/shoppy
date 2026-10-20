import { useId } from 'react'
import { Sheet } from '../ui/Sheet'
import './chrome.css'

interface Props {
  /** How many items will be removed. */
  count: number
  onConfirm: () => void
  /** Called after the sheet has slid away (Cancel, Escape, a tap outside, or after Clear list). */
  onClose: () => void
}

/** "Clear the whole list?" bottom sheet. Cancel has focus first; Escape closes; Tab stays inside. */
export function ClearListDialog({ count, onConfirm, onClose }: Props) {
  const titleId = useId()
  return (
    <Sheet
      role="alertdialog"
      labelledBy={titleId}
      initialFocus=".clear-cancel"
      className="clear-sheet"
      onClose={onClose}
    >
      {({ close }) => (
        <>
          <h2 id={titleId}>Clear the whole list?</h2>
          <p>
            This removes all {count} {count === 1 ? 'item' : 'items'} from every store, for everyone
            in the family.
          </p>
          <div className="clear-actions">
            <button type="button" className="clear-cancel" onClick={close}>
              Cancel
            </button>
            <button
              type="button"
              className="danger"
              onClick={() => {
                onConfirm()
                close()
              }}
            >
              Clear list
            </button>
          </div>
        </>
      )}
    </Sheet>
  )
}
