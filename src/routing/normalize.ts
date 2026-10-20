interface Normalized {
  /** Lowercase, singular, without the quantity. Always compared against `canon()` forms. */
  name: string
  quantity: string
}

// Words that end in "s" but are not plurals (the rules below would otherwise break them).
const NOT_PLURAL = new Set([
  'hummus',
  'swiss',
  'asparagus',
  'couscous',
  'molasses',
  'shoes',
  'toes',
])

function singularWord(w: string): string {
  if (w.length <= 3 || /^\d/.test(w) || NOT_PLURAL.has(w)) return w
  if (w.endsWith('sses')) return w.slice(0, -2)
  if (w.endsWith('ies') && w.length > 4) return `${w.slice(0, -3)}y`
  if (/(ches|shes|xes|zes|oes)$/.test(w)) return w.slice(0, -2)
  if (/(ss|us|is)$/.test(w) || !w.endsWith('s')) return w
  return w.slice(0, -1)
}

/** Lowercases, trims, collapses spaces, drops "'s" and makes each word singular. */
export function canon(text: string): string {
  return text
    .toLowerCase()
    .replace(/[’']s\b/g, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map(singularWord)
    .join(' ')
}

const NUM = String.raw`\d+(?:[./]\d+)?`
const UNITS =
  'gallons?|lbs?|pounds?|oz|ounces?|kg|g|l|liters?|litres?|ml|packs?|bags?|boxes|box|bottles?|cans?|jars?|bunch(?:es)?|loaf|loaves|cartons?|pints?|quarts?|dozen'
const QUANTITY: RegExp[] = [
  /^(a half dozen|half a dozen|half dozen|a dozen|dozen)\s+(?:of\s+)?(.+)$/i,
  new RegExp(String.raw`^(${NUM})\s*[x×]\s+(.+)$`, 'i'),
  new RegExp(String.raw`^(${NUM}\s+(?:${UNITS}))\s+(?:of\s+)?(.+)$`, 'i'),
  new RegExp(String.raw`^(${NUM})\s+(.+)$`),
]

/** Pulls a leading quantity off the text and keeps the rest as typed ("A dozen Eggs" gives "Eggs"). */
export function splitQuantity(text: string): { rest: string; quantity: string } {
  const clean = text.trim().replace(/\s+/g, ' ')
  for (const pattern of QUANTITY) {
    const m = pattern.exec(clean)
    if (m) return { rest: m[2]!, quantity: m[1]!.toLowerCase() }
  }
  return { rest: clean, quantity: '' }
}

/** Splits "a dozen eggs" into quantity "a dozen" and name "egg". "2% milk" keeps its "2%". */
export function normalize(text: string): Normalized {
  const { rest, quantity } = splitQuantity(text)
  return { name: canon(rest), quantity }
}

const LEADING = /^(?:add|buy|get|please|i need|we need|put)\s+/i
const TRAILING = /\s+to (?:the|my) list$/i

/** Drops spoken command words: "add pasta" gives "pasta", "Buy 2 pounds of rice" gives "2 pounds of rice". */
export function stripCommand(spoken: string): string {
  let t = spoken.trim()
  for (let prev = ''; prev !== t;) {
    prev = t
    const next = t.replace(LEADING, '').replace(TRAILING, '').trim()
    if (next) t = next
  }
  return t
}
