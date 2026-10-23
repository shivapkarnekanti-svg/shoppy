import { useState } from 'react'
import { aiConsent, setAiConsent } from '../ai/consent'

/** Lets the AI tidy up long or misheard requests before they are added. Saved on this device only. */
export function AiHelpSwitch() {
  const [on, setOn] = useState(() => aiConsent() === 'yes')

  return (
    <div className="st-row st-static">
      <label htmlFor="ai-help" className="st-row-label">
        <span>
          AI help
          <span className="st-switch-hint">
            Sends your words and store names to Google&rsquo;s Gemini.
          </span>
        </span>
      </label>
      <input
        id="ai-help"
        className="st-switch"
        type="checkbox"
        role="switch"
        checked={on}
        onChange={(e) => {
          setOn(e.target.checked)
          setAiConsent(e.target.checked ? 'yes' : 'no')
        }}
      />
    </div>
  )
}
