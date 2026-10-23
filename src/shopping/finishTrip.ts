import type { WithId } from '../data/group'
import type { Entry } from '../data/types'

/** What to do with an item that was not bought on this trip. */
export type Leftover = 'keep' | 'move' | 'remove'

/** The writes "Finish trip" makes. Entries are never hard-deleted: "gone" means `deletedAt` is set. */
export interface TripPlan {
  /** Soft-delete: the items in the cart plus the unbought ones the family chose to remove. */
  deleteIds: string[]
  /** Unbought items that go to another store. */
  moves: { id: string; to: string }[]
  /** Repeating items that were in the cart: their `lastBoughtAt` is stamped. Absent when none. */
  stampItemIds?: string[]
  /** How many were in the cart (the "N items in cart will be cleared" number). */
  cleared: number
}

/**
 * Turns the choices in the finish-trip sheet into writes. Items without a choice are kept, and a
 * "move" with no target store (or the store it is already in) is kept too, so a missing answer
 * never loses or hides an item. `moveTargets` maps an item id to the store it moves to.
 * `repeating` holds the ids of items with a repeat setting: the ones bought are stamped.
 */
export function planTrip(
  inCart: (Pick<WithId<Entry>, 'id'> & { itemId?: string | null })[],
  unbought: Pick<WithId<Entry>, 'id' | 'storeId'>[],
  choices: Record<string, Leftover | undefined>,
  moveTargets: Record<string, string | undefined>,
  repeating?: ReadonlySet<string>,
): TripPlan {
  const deleteIds = inCart.map((e) => e.id)
  const moves: TripPlan['moves'] = []
  for (const e of unbought) {
    const choice = choices[e.id] ?? 'keep'
    if (choice === 'remove') {
      deleteIds.push(e.id)
    } else if (choice === 'move') {
      const to = moveTargets[e.id]
      if (to && to !== e.storeId) moves.push({ id: e.id, to })
    }
  }
  const stamped = new Set<string>()
  for (const e of inCart) if (e.itemId && repeating?.has(e.itemId)) stamped.add(e.itemId)
  return {
    deleteIds,
    moves,
    ...(stamped.size ? { stampItemIds: [...stamped] } : {}),
    cleared: inCart.length,
  }
}
