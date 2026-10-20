import type { WithId } from '../data/group'
import type { Entry } from '../data/types'

/** What to do with an item that was not bought on this trip. */
export type Leftover = 'keep' | 'move' | 'remove'

/** The writes "Finish trip" makes. Entries are never hard-deleted: "gone" means `deletedAt` is set. */
export interface TripPlan {
  /** Soft-delete: the items in the cart plus the unbought ones the family chose to remove. */
  deleteIds: string[]
  /** Unbought items that go to another store, with where they were so Undo can put them back. */
  moves: { id: string; from: string | null; to: string }[]
  /** How many were in the cart (the "N items in cart will be cleared" number). */
  cleared: number
  removed: number
}

/**
 * Turns the choices in the finish-trip sheet into writes. Items without a choice are kept, and a
 * "move" with no target store is kept too, so a missing answer never loses or hides an item.
 */
export function planTrip(
  inCart: Pick<WithId<Entry>, 'id'>[],
  unbought: Pick<WithId<Entry>, 'id' | 'storeId'>[],
  choices: Record<string, Leftover | undefined>,
  moveTo: string | null,
): TripPlan {
  const deleteIds = inCart.map((e) => e.id)
  const moves: TripPlan['moves'] = []
  let removed = 0
  for (const e of unbought) {
    const choice = choices[e.id] ?? 'keep'
    if (choice === 'remove') {
      deleteIds.push(e.id)
      removed += 1
    } else if (choice === 'move' && moveTo && moveTo !== e.storeId) {
      moves.push({ id: e.id, from: e.storeId, to: moveTo })
    }
  }
  return { deleteIds, moves, cleared: inCart.length, removed }
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

/** The Undo toast text, for example "Cleared 3 items · moved 1 · removed 1". */
export function tripSummary(plan: TripPlan): string {
  const parts = [`Cleared ${plural(plan.cleared, 'item')}`]
  if (plan.moves.length > 0) parts.push(`moved ${plan.moves.length}`)
  if (plan.removed > 0) parts.push(`removed ${plan.removed}`)
  return parts.join(' · ')
}
