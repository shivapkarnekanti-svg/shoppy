import { LIMITS } from '../data/types'
import { canon, splitQuantity } from './normalize'
import { parseAdd } from './parse'

/** At most this many items come out of one paste. */
export const MAX_LIST_ITEMS = 30

interface NamedStore {
  id: string
  name: string
  sortOrder: number
}

/** One parsed line of a pasted list. */
export interface ParsedRow {
  /** Stable id inside one paste (for React keys). */
  key: string
  /** Item name without quantity or "@store". */
  text: string
  /** Quantity as typed ("2", "1 kg"), or "". */
  quantity: string
  /** Store from a per-item "@store" or the header above it, or null (as with a single add). */
  storeId: string | null
  /** Why the row cannot be added (over a Firestore rules limit), or null. */
  error: string | null
  /** Set by `markOnList`: the same item is already open on the list for this store. */
  onList?: boolean
}

export interface ParsedList {
  /** The first 30 rows, duplicates collapsed. */
  rows: ParsedRow[]
  /** How many rows were left out because of the 30-item limit. */
  overflow: number
}

/** Does the text hold more than one item? (a line break, or a comma or semicolon between items) */
export function looksLikeList(text: string): boolean {
  return /[\r\n;]/.test(text.trim()) || splitPieces(text.trim()).length > 1
}

const isDigit = (c: string | undefined) => c !== undefined && c >= '0' && c <= '9'

/** Splits on "," and ";" but not on a comma between digits ("1,5 kg"). */
function splitPieces(line: string): string[] {
  const out: string[] = []
  let cur = ''
  for (let i = 0; i < line.length; i++) {
    const c = line[i]!
    if (c === ';' || (c === ',' && !(isDigit(line[i - 1]) && isDigit(line[i + 1])))) {
      out.push(cur)
      cur = ''
    } else cur += c
  }
  out.push(cur)
  return out.map((p) => p.trim()).filter(Boolean)
}

const MARKER = /^(?:[-*•·▪◦‣]\s+|\d+[.)]\s+|\[[ xX]?\]\s*|[☐☑☒✓✔]\s*|#{1,6}\s+)/

/** Strips list markers and Markdown (bold, backticks) from one piece. */
function clean(piece: string): string {
  let t = piece.trim()
  for (let prev = ''; prev !== t;) {
    prev = t
    t = t.replace(MARKER, '').trim()
  }
  t = t.replace(/\*\*|__|`/g, '').trim()
  for (let prev = ''; prev !== t;) {
    prev = t
    t = t.replace(MARKER, '').trim()
  }
  return t
}

/** A store header names a store; unknown names give null (the lines below get no store). */
function headerStore(name: string, stores: NamedStore[]): string | null {
  const words = name.replace(/^@/, '').trim().split(/\s+/)
  for (const candidate of [words.join(''), words[0] ?? '']) {
    if (!candidate) continue
    const hit = parseAdd(`x @${candidate}`, stores)
    if (hit.storeId) return hit.storeId
  }
  return null
}

/**
 * Turns pasted text into rows for the preview. Pure.
 *
 * Lines are split on line breaks, then on "," and ";" (not between digits). List markers and
 * Markdown are stripped. "Costco:" or "@costco" alone on a line is a store header for the lines
 * under it; a per-item "@store" wins. Each item then gets the single-add parsing (quantity,
 * "@store"). Duplicates (same name and store) collapse into one row. Rows over a Firestore limit
 * get an `error`. Only the first 30 rows are returned; `overflow` counts the rest.
 */
export function parseList(text: string, stores: NamedStore[]): ParsedList {
  const rows: ParsedRow[] = []
  const seen = new Set<string>()
  let header: string | null = null
  let fenced = false

  for (const rawLine of text.split(/\r\n|\r|\n/)) {
    if (/^\s*(```|~~~)/.test(rawLine)) {
      fenced = !fenced
      continue
    }
    const line = clean(rawLine)
    if (!line) continue
    const bare = /^@[^\s@,;]+(?:\s+[^\s@,;]+)*$/.test(line) && !line.includes(':')
    if (bare || (line.endsWith(':') && !/[,;]/.test(line))) {
      const name = line.replace(/:$/, '').trim()
      if (name.replace(/^@/, '')) {
        header = headerStore(name, stores)
        continue
      }
    }
    for (const piece of splitPieces(line)) {
      const item = clean(piece)
      if (!item) continue
      const parsed = parseAdd(item, stores)
      const { rest, quantity } = splitQuantity(parsed.text)
      if (!rest) continue
      const storeId = parsed.unmatched ? null : (parsed.storeId ?? header)
      const dedupe = `${canon(rest)}|${storeId ?? ''}`
      if (seen.has(dedupe)) continue
      seen.add(dedupe)
      let error: string | null = null
      if (rest.length > LIMITS.displayText)
        error = `Name is too long (most ${LIMITS.displayText} letters)`
      else if (quantity.length > LIMITS.quantity)
        error = `Quantity is too long (most ${LIMITS.quantity} letters)`
      rows.push({ key: `r${rows.length}`, text: rest, quantity, storeId, error })
    }
  }
  return {
    rows: rows.slice(0, MAX_LIST_ITEMS),
    overflow: Math.max(0, rows.length - MAX_LIST_ITEMS),
  }
}

/**
 * Flags rows whose item is already open on the list for the same store (`onList: true`).
 * `open` is the unchecked, not deleted entries. Returns new rows.
 */
export function markOnList(
  rows: ParsedRow[],
  open: { displayText: string; storeId: string | null }[],
): ParsedRow[] {
  const have = new Set(open.map((e) => `${canon(e.displayText)}|${e.storeId ?? ''}`))
  return rows.map((r) => ({ ...r, onList: have.has(`${canon(r.text)}|${r.storeId ?? ''}`) }))
}
