import { useEffect, useRef, useState } from 'react'
import type { WithId } from '../data/group'
import type { Store } from '../data/types'
import { activeStoreNames } from '../settings/aiPrompt'
import { Sheet } from '../ui/Sheet'
import '../list/itemSheet.css'
import './ai.css'
import { buildAiRequest, cleanReply, MAX_ASK_CHARS, takeAsk } from './request'

const NOTE_KEY = 'shoppy.ai.noteSeen'

const WORDS = {
  wait: 'Please wait a few seconds before asking again.',
  daily: 'You have used all of today’s asks on this phone. Try Use with AI in Settings.',
  busy: 'The AI is busy today. Try Use with AI in Settings.',
  fail: 'The AI could not answer. Try again, or use Use with AI in Settings.',
  empty: 'The AI gave no list. Try describing it differently.',
}

function seen(): boolean {
  try {
    return localStorage.getItem(NOTE_KEY) === '1'
  } catch {
    return false
  }
}

/** Bottom sheet: type what you are shopping for, and the AI's list goes to `onList` as plain text. */
export function AiSheet({
  stores,
  onList,
  onClose,
}: {
  stores: WithId<Store>[]
  onList: (text: string) => void
  onClose: () => void
}) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [online, setOnline] = useState(navigator.onLine)
  const [showNote] = useState(() => !seen())
  const alive = useRef(true)

  useEffect(() => {
    const on = () => setOnline(true)
    const off = () => setOnline(false)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => {
      alive.current = false
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
    }
  }, [])

  async function ask(close: () => void) {
    const wanted = text.trim()
    if (!wanted || busy || !online) return
    const block = takeAsk()
    if (block) return setError(WORDS[block])
    try {
      localStorage.setItem(NOTE_KEY, '1')
    } catch {
      // the note shows again next time
    }
    setBusy(true)
    setError('')
    try {
      const { askAi } = await import('./askAi')
      const list = cleanReply(await askAi(buildAiRequest(activeStoreNames(stores), wanted)))
      if (!alive.current) return
      if (!list) return setError(WORDS.empty)
      onList(list)
      close()
    } catch (e) {
      if (alive.current) setError(/429|quota|exhausted/i.test(String(e)) ? WORDS.busy : WORDS.fail)
    } finally {
      if (alive.current) setBusy(false)
    }
  }

  return (
    <Sheet labelledBy="ai-title" onClose={onClose} className="sheet" initialFocus="input">
      {({ close }) => (
        <form
          className="sheet-body"
          onSubmit={(e) => {
            e.preventDefault()
            void ask(close)
          }}
        >
          <div className="sheet-head">
            <h2 id="ai-title" className="sheet-title">
              Ask AI
            </h2>
            <button type="button" onClick={close}>
              Close
            </button>
          </div>
          <label className="sheet-label" htmlFor="ai-text">
            What are you shopping for?
          </label>
          <input
            id="ai-text"
            type="text"
            value={text}
            maxLength={MAX_ASK_CHARS}
            placeholder="e.g. sambar for 6"
            autoComplete="off"
            disabled={busy}
            onChange={(e) => setText(e.target.value)}
          />
          {showNote && (
            <p className="ai-note">Your words and store names are sent to Google&rsquo;s Gemini.</p>
          )}
          {!online && <p className="ai-note">You are offline. The AI needs a connection.</p>}
          <p className="ai-error" role="alert">
            {error}
          </p>
          <button type="submit" className="primary" disabled={busy || !online || !text.trim()}>
            {busy ? 'Asking…' : 'Ask'}
          </button>
        </form>
      )}
    </Sheet>
  )
}
