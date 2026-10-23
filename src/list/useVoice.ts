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
  abort(): void
}
type RecognitionCtor = new () => Recognition

const LANG_KEY = 'shoppy.voiceLang'

/** "" means the phone's own language. */
export const VOICE_LANGS = [
  { value: '', label: 'Phone default' },
  { value: 'en-US', label: 'English (US)' },
  { value: 'en-IN', label: 'English (India)' },
  { value: 'hi-IN', label: 'Hindi' },
  { value: 'te-IN', label: 'Telugu' },
] as const

/** The language chosen for dictation on this device, or "" for the phone default. */
export function getVoiceLang(): string {
  try {
    const saved = localStorage.getItem(LANG_KEY) ?? ''
    return VOICE_LANGS.some((l) => l.value === saved) ? saved : ''
  } catch (e) {
    console.info('Could not read the voice language', e)
    return ''
  }
}

export function setVoiceLang(lang: string): void {
  try {
    if (lang) localStorage.setItem(LANG_KEY, lang)
    else localStorage.removeItem(LANG_KEY)
  } catch (e) {
    console.info('Could not save the voice language', e)
  }
}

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
  const cancelled = useRef(false)
  useEffect(() => () => active.current?.stop(), [])

  /** Stops listening and throws away whatever was heard. */
  const cancel = useCallback(() => {
    if (!active.current) return
    cancelled.current = true
    active.current.abort()
  }, [])

  const toggle = useCallback(() => {
    if (active.current) {
      active.current.stop()
      return
    }
    const Ctor = ctor()
    if (!Ctor) return
    const rec = new Ctor()
    rec.lang = getVoiceLang() || navigator.language || 'en-US'
    rec.interimResults = false
    rec.maxAlternatives = 5
    cancelled.current = false
    rec.onresult = (e) => {
      if (cancelled.current) return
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

  return { supported: ctor() !== undefined, listening, toggle, cancel }
}
