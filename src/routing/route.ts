import { canon } from './normalize'
import type { RoutableItem } from './match'

export type RouteResult = { kind: 'store'; storeId: string; others: string[] } | { kind: 'ask' }

/**
 * One store: file it there. Several: the primary store (or the most chosen), with the rest offered
 * as switch chips. None: ask. `active` limits the choice to stores that are not archived.
 */
export function route(item: RoutableItem, active?: ReadonlySet<string>): RouteResult {
  const ids = item.storeIds.filter((id) => !active || active.has(id))
  if (ids.length === 0) return { kind: 'ask' }
  const primary =
    item.primaryStoreId && ids.includes(item.primaryStoreId)
      ? item.primaryStoreId
      : ids.reduce((a, b) => ((item.timesChosen[b] ?? 0) > (item.timesChosen[a] ?? 0) ? b : a))
  return { kind: 'store', storeId: primary, others: ids.filter((id) => id !== primary) }
}

/** What an item document remembers. The caller adds the stamp fields. */
export type ItemFields = Pick<
  RoutableItem,
  'canonicalName' | 'aliases' | 'storeIds' | 'primaryStoreId' | 'timesChosen'
>

export interface LearnOptions {
  /** "Always buy X at Y": make this the primary store. */
  primary?: boolean
  /** Remember the typed text as an alias (a typo suggestion was accepted). */
  alias?: boolean
}

const MAX_ALIASES = 20
const MAX_ALIAS_LENGTH = 40

/** The item as it should be stored after the family chose `storeId` for `typed`. Pure. */
export function learn(
  item: ItemFields | null,
  typed: string,
  storeId: string,
  options: LearnOptions = {},
): ItemFields {
  const text = typed.toLowerCase().trim().replace(/\s+/g, ' ')
  if (!item) {
    return {
      canonicalName: text,
      aliases: [],
      storeIds: [storeId],
      primaryStoreId: storeId,
      timesChosen: { [storeId]: 1 },
    }
  }
  const storeIds = item.storeIds.includes(storeId) ? item.storeIds : [...item.storeIds, storeId]
  const primaryStoreId =
    options.primary || !item.primaryStoreId || !storeIds.includes(item.primaryStoreId)
      ? storeId
      : item.primaryStoreId
  const known = new Set([item.canonicalName, ...item.aliases].map(canon))
  const aliases =
    options.alias &&
    text.length <= MAX_ALIAS_LENGTH &&
    item.aliases.length < MAX_ALIASES &&
    !known.has(canon(text))
      ? [...item.aliases, text]
      : item.aliases
  return {
    canonicalName: item.canonicalName,
    aliases,
    storeIds,
    primaryStoreId,
    timesChosen: { ...item.timesChosen, [storeId]: (item.timesChosen[storeId] ?? 0) + 1 },
  }
}
