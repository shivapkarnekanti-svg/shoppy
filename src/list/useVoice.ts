import { useCallback, useEffect, useRef, useState } from 'react'
import { stripCommand } from '../routing'

interface Recognition {
  lang: string
  interimResults: boolean
  maxAlternatives: number
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
  onend: (() => void) | null
  onerror: (() => void) | null
  start(): void
  stop(): void
}
type RecognitionCtor = new () => Recognition

const ctor = (): RecognitionCtor | undefined => {
  const w = window as unknown as {
    SpeechRecognition?: RecognitionCtor
    webkitSpeechRecognition?: RecognitionCtor
  }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition
}

/**
 * Dictation with the browser's own speech recognition (no library). `supported` is false where the
 * browser has none, and the mic button is then not shown. One phrase per tap.
 */
export function useVoice(onText: (text: string) => void) {
  const [listening, setListening] = useState(false)
  const active = useRef<Recognition | null>(null)
  const latest = useRef(onText)
  useEffect(() => {
    latest.current = onText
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
    rec.maxAlternatives = 1
    rec.onresult = (e) => {
      const heard = e.results[0]?.[0]?.transcript.trim()
      if (heard) latest.current(stripCommand(heard))
    }
    const done = () => {
      active.current = null
      setListening(false)
    }
    rec.onend = done
    rec.onerror = done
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
