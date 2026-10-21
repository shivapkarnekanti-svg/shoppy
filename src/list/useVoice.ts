import { useCallback, useEffect, useRef, useState } from 'react'
import { stripCommand } from '../routing'

interface Recognition {
  lang: string
  interimResults: boolean
  maxAlternatives: number
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
  onend: (() => void) | null
  onerror: ((e: { error?: string }) => void) | null
  start(): void
  stop(): void
}
type RecognitionCtor = new () => Recognition

const ctor = (): RecognitionCtor | undefined => {
  const w = window as unknown as {
    SpeechRecognition?: RecognitionCtor
    webkitSpeechRecognition?: RecognitionCtor
  }
  // An iPhone app added to the Home Screen has the API but never gets the microphone or the speech
  // service, so the button would only fail. Safari in a tab works.
  const iosHomeScreen = (navigator as unknown as { standalone?: boolean }).standalone === true
  if (iosHomeScreen) return undefined
  return w.SpeechRecognition ?? w.webkitSpeechRecognition
}

const problem = (code: string | undefined) =>
  code === 'not-allowed' || code === 'service-not-allowed'
    ? 'Microphone is blocked. Allow it in the browser settings, or use the mic on your keyboard.'
    : code === 'no-speech'
      ? 'Did not hear anything. Tap the mic and try again.'
      : code === 'aborted'
        ? ''
        : 'Voice did not work. Use the mic on your keyboard instead.'

/**
 * Dictation with the browser's own speech recognition (no library). `supported` is false where the
 * browser has none, and the mic button is then not shown. One phrase per tap.
 */
export function useVoice(
  onProblem: (message: string) => void,
  onText: (text: string) => void,
  /** Picks one of the recognizer's guesses (it returns a few); the first one by default. */
  pick: (guesses: string[]) => string = (g) => g[0] ?? '',
) {
  const [listening, setListening] = useState(false)
  const active = useRef<Recognition | null>(null)
  const latest = useRef(onText)
  const picker = useRef(pick)
  useEffect(() => {
    latest.current = onText
    picker.current = pick
  })
  useEffect(() => () => active.current?.stop(), [])

  const toggle = useCallback(() => {
    if (active.current) {
      active.current.stop()
      return
    }
    const Ctor = ctor()
    if (!Ctor) return
    const rec = new Ctor()
    rec.lang = navigator.language || 'en-US'
    rec.interimResults = false
    rec.maxAlternatives = 5
    rec.onresult = (e) => {
      const guesses = Array.from(e.results[0] ?? [], (a) => a.transcript.trim()).filter(Boolean)
      const heard = picker.current(guesses)
      if (heard) latest.current(stripCommand(heard))
    }
    const done = () => {
      active.current = null
      setListening(false)
    }
    rec.onend = done
    rec.onerror = (e) => {
      const message = problem(e.error)
      if (message) onProblem(message)
      done()
    }
    active.current = rec
    setListening(true)
    try {
      rec.start()
    } catch {
      done()
    }
  }, [])

  return { supported: ctor() !== undefined, listening, toggle }
}
