import { useId, useRef } from 'react'
import { Sheet } from '../ui/Sheet'
import '../list/chrome.css'

/**
 * One-time "Let AI help?" question. `onDone` runs after the sheet has slid away with the answer,
 * or with undefined when it was dismissed without one (Escape, Back, a tap outside).
 */
export function ConsentSheet({ onDone }: { onDone: (answer: 'yes' | 'no' | undefined) => void }) {
  const titleId = useId()
  const answer = useRef<'yes' | 'no' | undefined>(undefined)
  return (
    <Sheet
      role="alertdialog"
      labelledBy={titleId}
      initialFocus=".consent-allow"
      className="clear-sheet"
      onClose={() => onDone(answer.current)}
    >
      {({ close }) => (
        <>
          <h2 id={titleId}>Let AI help?</h2>
          <p>Your words and store names are sent to Google&rsquo;s Gemini.</p>
          <div className="clear-actions">
            <button
              type="button"
              className="clear-cancel"
              onClick={() => {
                answer.current = 'no'
                close()
              }}
            >
              Not now
            </button>
            <button
              type="button"
              className="primary consent-allow"
              onClick={() => {
                answer.current = 'yes'
                close()
              }}
            >
              Allow
            </button>
          </div>
        </>
      )}
    </Sheet>
  )
}
