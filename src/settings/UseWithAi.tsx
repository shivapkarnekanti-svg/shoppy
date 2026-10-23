import { useEffect, useRef, useState } from 'react'
import type { WithId } from '../data/group'
import type { Store } from '../data/types'
import { buildAiPrompt } from './aiPrompt'

export function UseWithAi({ stores }: { stores: WithId<Store>[] }) {
  const prompt = buildAiPrompt(stores)
  const [copied, setCopied] = useState(false)
  const [note, setNote] = useState('')
  const box = useRef<HTMLPreElement>(null)
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => () => window.clearTimeout(timer.current), [])

  function selectPrompt() {
    const el = box.current
    const sel = window.getSelection()
    if (!el || !sel) return
    const range = document.createRange()
    range.selectNodeContents(el)
    sel.removeAllRanges()
    sel.addRange(range)
  }

  async function copy() {
    window.clearTimeout(timer.current)
    try {
      await navigator.clipboard.writeText(prompt)
      setCopied(true)
      setNote('Copied')
      timer.current = window.setTimeout(() => {
        setCopied(false)
        setNote('')
      }, 2000)
    } catch {
      setCopied(false)
      selectPrompt()
      setNote('Press Copy on your keyboard or menu')
    }
  }

  return (
    <section aria-labelledby="ai-h" className="st-section">
      <h3 id="ai-h">Use with AI</h3>
      <p className="st-hint">
        Ask any AI to write your shopping list, then paste its answer into the add box on Home.
      </p>
      <p className="st-hint">
        Shoppy can also tidy up long requests for you: turn on AI help below.
      </p>
      <pre className="st-prompt" ref={box} tabIndex={0} aria-label="Prompt to copy">
        {prompt}
      </pre>
      <button type="button" className="st-copy" onClick={() => void copy()}>
        {copied ? 'Copied' : 'Copy prompt'}
      </button>
      <p className="st-hint" role="status" aria-live="polite">
        {note}
      </p>
      <ol className="st-steps">
        <li>Copy the prompt.</li>
        <li>Paste it into your AI and tell it what you need.</li>
        <li>Copy its answer and paste it into the add box.</li>
      </ol>
    </section>
  )
}
