import { combineQuantities } from './duplicates'
import { LIMITS } from './types'

/** A quantity as shown in a row: a bare number gets a "×" ("2" gives "×2"), other text stays as typed. */
export function formatQty(q: string): string {
  const t = q.trim()
  return /^\d+(?:\.\d+)?$/.test(t) ? `×${t}` : t
}

/**
 * Adds two quantities. An empty one counts as 1. Whole numbers are summed ("2" + "1" gives "3");
 * anything else is joined ("2 lb" + "1" gives "2 lb + 1"). Null when the result does not fit.
 */
export function addQuantities(a: string, b: string): string | null {
  const x = a.trim() || '1'
  const y = b.trim() || '1'
  const whole = /^\d+$/
  const sum = whole.test(x) && whole.test(y) ? String(Number(x) + Number(y)) : null
  const result = sum ?? combineQuantities([a, b])
  return result.length > LIMITS.quantity ? null : result
}
