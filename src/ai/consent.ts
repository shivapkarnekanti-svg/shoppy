const KEY = 'shoppy.ai.consent'

export type AiConsent = 'yes' | 'no' | null

/** Whether the person allowed the AI helper: 'yes', 'no', or null while never asked. */
export function aiConsent(store?: Pick<Storage, 'getItem'>): AiConsent {
  try {
    const v = (store ?? localStorage).getItem(KEY)
    return v === 'yes' || v === 'no' ? v : null
  } catch {
    return null
  }
}

export function setAiConsent(value: 'yes' | 'no', store?: Pick<Storage, 'setItem'>): void {
  try {
    ;(store ?? localStorage).setItem(KEY, value)
  } catch {
    // without storage the question comes back next time
  }
}
