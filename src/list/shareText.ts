import type { Entry } from '../data/types'

/** "Costco (3)\n- 2 milk\n- rice": the unchecked entries of one store as plain text. '' when none. */
export function shareText(
  storeName: string,
  entries: Pick<Entry, 'displayText' | 'quantity' | 'checked'>[],
): string {
  const open = entries.filter((e) => !e.checked)
  if (open.length === 0) return ''
  const lines = open.map((e) => `- ${[e.quantity.trim(), e.displayText].filter(Boolean).join(' ')}`)
  return [`${storeName} (${open.length})`, ...lines].join('\n')
}

/** Opens the share sheet, or copies the text when there is none. */
export async function sendText(text: string): Promise<'shared' | 'copied' | 'failed'> {
  try {
    if (typeof navigator.share === 'function') {
      await navigator.share({ text })
      return 'shared'
    }
  } catch (e) {
    // Closing the share sheet is not an error, and nothing else should happen.
    if (e instanceof DOMException && e.name === 'AbortError') return 'shared'
  }
  try {
    await navigator.clipboard.writeText(text)
    return 'copied'
  } catch {
    return 'failed'
  }
}
