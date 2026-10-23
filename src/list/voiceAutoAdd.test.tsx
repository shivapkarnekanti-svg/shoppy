import { act, cleanup, render } from '@testing-library/react'
import { useEffect, useRef, useState } from 'react'
import { afterEach, expect, it, vi } from 'vitest'

afterEach(cleanup)
import { useVoice } from './useVoice'

/** Fake recognizer: `say` delivers one result, as the browser does. */
const recs: { onresult: (e: unknown) => void; onend: () => void }[] = []
class FakeRec {
  lang = ''
  interimResults = false
  maxAlternatives = 1
  onresult: (e: unknown) => void = () => {}
  onend: () => void = () => {}
  onerror = null
  start() {
    recs.push(this)
  }
  stop() {
    this.onend()
  }
  abort() {
    this.onend()
  }
}

/** The same wiring ShoppingList uses: a ref set by the voice callback, an effect that submits. */
function Harness({
  submit,
  voiceRef,
}: {
  submit: () => void
  voiceRef: { current?: ReturnType<typeof useVoice> }
}) {
  const [text, setText] = useState('')
  const textNow = useRef(text)
  const voiceSubmit = useRef(false)
  useEffect(() => {
    textNow.current = text
    if (!voiceSubmit.current || !text.trim()) return
    voiceSubmit.current = false
    submit()
  })
  const voice = useVoice(vi.fn(), (heard) => {
    voiceSubmit.current = textNow.current.trim() === ''
    setText((t) => (t.trim() ? `${t.trim()} ${heard}` : heard))
  })
  useEffect(() => {
    voiceRef.current = voice
  })
  return <input value={text} readOnly />
}

it('submits once when speech arrives into an empty box, not when the box had text', () => {
  ;(window as unknown as { SpeechRecognition: unknown }).SpeechRecognition = FakeRec
  const submit = vi.fn()
  const voiceRef: { current?: ReturnType<typeof useVoice> } = {}
  render(<Harness submit={submit} voiceRef={voiceRef} />)

  act(() => voiceRef.current?.toggle())
  act(() => recs[0]?.onresult({ results: [[{ transcript: 'milk' }]] }))
  expect(submit).toHaveBeenCalledTimes(1)

  // The box still holds "milk" in this harness, so the second phrase is appended and waits.
  act(() => voiceRef.current?.toggle())
  act(() => recs[1]?.onresult({ results: [[{ transcript: 'eggs' }]] }))
  expect(submit).toHaveBeenCalledTimes(1)
})
