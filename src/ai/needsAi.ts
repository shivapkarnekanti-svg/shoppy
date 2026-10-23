/** Words that make even a short text a request ("recipe for dal") rather than an item. */
const REQUEST_WORDS = /\b(?:for|recipe|ingredients|make)\b/i

/**
 * Whether the AI should look at this text before it is added. Lists (commas, semicolons, line
 * breaks) never need it. Otherwise: a request-like text (3+ words, or a request word), or spoken
 * text that matched no known item exactly (speech recognition gets words wrong).
 */
export function needsAi(
  text: string,
  { spoken, exact }: { spoken: boolean; exact: boolean },
): boolean {
  const t = text.trim()
  if (!t || /[,;\r\n]/.test(t)) return false
  if (t.split(/\s+/).length >= 3 || REQUEST_WORDS.test(t)) return true
  return spoken && !exact
}
