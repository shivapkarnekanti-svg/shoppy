import type { Timestamp } from 'firebase/firestore'

const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto', style: 'narrow' })

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['day', 86_400],
  ['hour', 3_600],
  ['minute', 60],
]

/** "just now", "5m ago", "2h ago", "yesterday". A pending (null) time reads as now. */
export function timeAgo(ts: Timestamp | null, now: number = Date.now()): string {
  if (!ts) return 'just now'
  const seconds = Math.round((now - ts.toMillis()) / 1000)
  if (seconds < 45) return 'just now'
  for (const [unit, size] of UNITS) {
    if (seconds >= size) return rtf.format(-Math.floor(seconds / size), unit)
  }
  return rtf.format(-1, 'minute')
}
