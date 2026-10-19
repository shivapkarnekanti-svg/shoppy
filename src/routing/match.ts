import { canon } from './normalize'

/** The part of an item that routing needs. Firestore items (with an id) satisfy it. */
export interface RoutableItem {
  id: string
  canonicalName: string
  aliases: string[]
  storeIds: string[]
  primaryStoreId: string | null
  timesChosen: Record<string, number>
}

export type MatchResult<T extends RoutableItem> =
  { kind: 'exact'; item: T } | { kind: 'suggestion'; item: T } | { kind: 'none' }

const DESCRIPTORS = new Set([
  'whole',
  'skim',
  'organic',
  'large',
  'small',
  'medium',
  'jumbo',
  'big',
  'fresh',
  'raw',
  'ripe',
  'frozen',
  'baby',
  'extra',
  'lowfat',
  'nonfat',
  'unsalted',
  'salted',
])
const PERCENT = /^\d+(?:\.\d+)?%$/

function stripDescriptors(name: string): string {
  return name
    .split(' ')
    .filter((w) => !DESCRIPTORS.has(w) && !PERCENT.test(w))
    .join(' ')
}

/** Edit distance where swapping two neighbouring letters counts as one edit. */
export function distance(a: string, b: string): number {
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i])
  for (let j = 1; j <= b.length; j++) d[0]![j] = j
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      let best = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + cost)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        best = Math.min(best, d[i - 2]![j - 2]! + 1)
      }
      d[i]![j] = best
    }
  }
  return d[a.length]![b.length]!
}

/**
 * Finds the item a normalized name refers to: exact (name or alias), then exact once descriptor
 * words are dropped, then a typo suggestion. A suggestion is never filed without a tap.
 */
export function match<T extends RoutableItem>(name: string, items: T[]): MatchResult<T> {
  const byKey = new Map<string, T>()
  for (const item of items) {
    for (const text of [item.canonicalName, ...item.aliases]) {
      const key = canon(text)
      if (key && !byKey.has(key)) byKey.set(key, item)
    }
  }

  const stripped = stripDescriptors(name)
  const candidates = [...new Set([name, stripped])].filter(Boolean)
  for (const c of candidates) {
    const hit = byKey.get(c)
    if (hit) return { kind: 'exact', item: hit }
  }

  let best: { item: T; dist: number } | null = null
  for (const c of candidates) {
    if (c.length < 3) continue
    const allowed = c.length <= 5 ? 1 : 2
    for (const [key, item] of byKey) {
      const dist = distance(c, key)
      if (dist <= allowed && (!best || dist < best.dist)) best = { item, dist }
    }
  }
  return best ? { kind: 'suggestion', item: best.item } : { kind: 'none' }
}
