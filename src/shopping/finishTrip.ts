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
  /** How many were in the cart (the "N items in cart will be cleared" number). */
  cleared: number
}

/**
 * Turns the choices in the finish-trip sheet into writes. Items without a choice are kept, and a
 * "move" with no target store (or the store it is already in) is kept too, so a missing answer
 * never loses or hides an item. `moveTargets` maps an item id to the store it moves to.
 */
export function planTrip(
  inCart: Pick<WithId<Entry>, 'id'>[],
  unbought: Pick<WithId<Entry>, 'id' | 'storeId'>[],
  choices: Record<string, Leftover | undefined>,
  moveTargets: Record<string, string | undefined>,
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
  return { deleteIds, moves, cleared: inCart.length }
}
