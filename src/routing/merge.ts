import { canon } from './normalize'
import type { ItemFields } from './route'

const MAX_ALIASES = 20
const MAX_ALIAS_LENGTH = 40
const MAX_STORES = 20

/** The target item after the source is merged into it: the source's names become aliases. */
export function mergeFields(target: ItemFields, source: ItemFields): ItemFields {
  const seen = new Set([canon(target.canonicalName)])
  const aliases: string[] = []
  for (const text of [...target.aliases, source.canonicalName, ...source.aliases]) {
    const key = canon(text)
    if (seen.has(key) || text.length > MAX_ALIAS_LENGTH || aliases.length >= MAX_ALIASES) continue
    seen.add(key)
    aliases.push(text)
  }
  const storeIds = [...new Set([...target.storeIds, ...source.storeIds])].slice(0, MAX_STORES)
  const timesChosen: Record<string, number> = {}
  for (const id of storeIds) {
    const n = (target.timesChosen[id] ?? 0) + (source.timesChosen[id] ?? 0)
    if (n > 0) timesChosen[id] = n
  }
  const primary = target.primaryStoreId ?? source.primaryStoreId
  return {
    canonicalName: target.canonicalName,
    aliases,
    storeIds,
    primaryStoreId: primary && storeIds.includes(primary) ? primary : null,
    timesChosen,
  }
}
