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
  'gallons?|lbs?|pounds?|oz|ounces?|kg|kilos?|kilograms?|g|grams?|l|liters?|litres?|ml|packs?|bags?|boxes|box|bottles?|cans?|jars?|bunch(?:es)?|loaf|loaves|cartons?|pints?|quarts?|dozen'
const QUANTITY: RegExp[] = [
  /^(a half dozen|half a dozen|half dozen|a dozen|dozen)\s+(?:of\s+)?(.+)$/i,
  new RegExp(String.raw`^(${NUM})\s*[x×]\s+(.+)$`, 'i'),
  new RegExp(String.raw`^(${NUM}\s+(?:${UNITS}))\s+(?:of\s+)?(.+)$`, 'i'),
  new RegExp(String.raw`^(${NUM})\s+(.+)$`),
]

const NUMBER_WORDS: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  fifteen: 15,
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
}
const NUMBER_WORD = new RegExp(String.raw`^(${Object.keys(NUMBER_WORDS).join('|')})\s+(?=\S)`, 'i')
const HALF_UNIT = new RegExp(String.raw`^half\s+(?:an?\s+)?(?=(?:${UNITS})\b)(?!dozen\b)`, 'i')

/** Spoken quantities as digits: "three apples" gives "3 apples", "half a kilo rice" gives "1/2 kilo rice". */
function digitize(text: string): string {
  const half = text.replace(HALF_UNIT, '1/2 ')
  if (half !== text) return half
  const couple = text.replace(/^(?:a\s+)?couple\s+(?:of\s+)?(?=\S)/i, '2 ')
  if (couple !== text) return couple
  return text.replace(NUMBER_WORD, (_, w: string) => `${NUMBER_WORDS[w.toLowerCase()]} `)
}

/** Pulls a leading quantity off the text and keeps the rest as typed ("A dozen Eggs" gives "Eggs"). */
export function splitQuantity(text: string): { rest: string; quantity: string } {
  const clean = digitize(text.trim().replace(/\s+/g, ' '))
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
