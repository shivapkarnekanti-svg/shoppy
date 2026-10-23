import {
  LIMITS,
  STORE_COLORS,
  type Entry,
  type Item,
  type RepeatDays,
  type SavedSet,
  type Store,
  type StoreColor,
} from '../data/types'
import type { WithId } from '../data/group'

// The backup file ("Export list data"). Plain JSON, times as ISO strings. It holds the stores,
// items and entries. The allowlist and members are managed in Settings and the console, not here.

const BACKUP_VERSION = 1
const MAX_DOCS = 5000
const MAX_FILE_BYTES = 5_000_000

export interface BackupStore {
  id: string
  name: string
  color: StoreColor
  emoji: string
  sortOrder: number
  archived: boolean
}

export interface BackupItem {
  id: string
  canonicalName: string
  aliases: string[]
  storeIds: string[]
  primaryStoreId: string | null
  timesChosen: Record<string, number>
  lastChosenAt: string | null
  /** Missing in older backups. */
  repeatDays?: RepeatDays | null
  lastBoughtAt?: string | null
}

export interface BackupSet {
  id: string
  name: string
  text: string
}

export interface BackupEntry {
  id: string
  itemId: string | null
  displayText: string
  storeId: string | null
  quantity: string
  note: string
  addedByName: string
  checked: boolean
  checkedBy: string | null
  checkedAt: string | null
  deletedAt: string | null
  /** For the record only: the rules stamp these again on import. */
  createdAt: string | null
  addedBy: string
}

export interface Backup {
  app: 'shoppy'
  version: number
  exportedAt: string
  familyId: string
  stores: BackupStore[]
  items: BackupItem[]
  entries: BackupEntry[]
  /** Missing in older backups. */
  sets: BackupSet[]
}

/** The message is meant for the person who picked the file. */
export class BackupError extends Error {}

type Time = { toDate(): Date } | null | undefined
const iso = (t: Time): string | null => (t ? t.toDate().toISOString() : null)

export function buildBackup(
  familyId: string,
  stores: WithId<Store>[],
  items: WithId<Item>[],
  entries: WithId<Entry>[],
  now: Date,
  sets: WithId<SavedSet>[] = [],
): Backup {
  return {
    app: 'shoppy',
    version: BACKUP_VERSION,
    exportedAt: now.toISOString(),
    familyId,
    stores: stores.map((s) => ({
      id: s.id,
      name: s.name,
      color: s.color,
      emoji: s.emoji,
      sortOrder: s.sortOrder,
      archived: s.archived,
    })),
    items: items.map((i) => ({
      id: i.id,
      canonicalName: i.canonicalName,
      aliases: i.aliases,
      storeIds: i.storeIds,
      primaryStoreId: i.primaryStoreId,
      timesChosen: i.timesChosen,
      lastChosenAt: iso(i.lastChosenAt),
      repeatDays: i.repeatDays ?? null,
      lastBoughtAt: iso(i.lastBoughtAt),
    })),
    entries: entries.map((e) => ({
      id: e.id,
      itemId: e.itemId,
      displayText: e.displayText,
      storeId: e.storeId,
      quantity: e.quantity,
      note: e.note,
      addedByName: e.addedByName,
      checked: e.checked,
      checkedBy: e.checkedBy,
      checkedAt: iso(e.checkedAt),
      deletedAt: iso(e.deletedAt),
      createdAt: iso(e.createdAt),
      addedBy: e.addedBy,
    })),
    sets: sets.map((s) => ({ id: s.id, name: s.name, text: s.text })),
  }
}

export const backupFileName = (now: Date) => `shoppy-backup-${now.toISOString().slice(0, 10)}.json`

// ---- reading a file back ------------------------------------------------------------------

type Obj = Record<string, unknown>

function fail(where: string, what: string): never {
  throw new BackupError(`This file is not a Shoppy backup (${where}: ${what}).`)
}

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)

function str(o: Obj, key: string, min: number, max: number, where: string): string {
  const v = o[key]
  if (typeof v !== 'string' || v.length < min || v.length > max) fail(where, `"${key}"`)
  return v
}

function strOrNull(o: Obj, key: string, max: number, where: string): string | null {
  const v = o[key]
  if (v === null) return null
  if (typeof v !== 'string' || v.length > max) fail(where, `"${key}"`)
  return v
}

function timeOrNull(o: Obj, key: string, where: string): string | null {
  const v = o[key]
  if (v === null || v === undefined) return null
  if (typeof v !== 'string' || Number.isNaN(Date.parse(v))) fail(where, `"${key}"`)
  return v
}

function bool(o: Obj, key: string, where: string): boolean {
  const v = o[key]
  if (typeof v !== 'boolean') fail(where, `"${key}"`)
  return v
}

function optionalRows(raw: Obj, key: string): Obj[] {
  return raw[key] === undefined ? [] : rows(raw, key)
}

function list(o: Obj, key: string, where: string): unknown[] {
  const v = o[key]
  if (!Array.isArray(v) || v.length > MAX_DOCS) fail(where, `"${key}"`)
  return v
}

/** Ids end up in document paths, so they must be plain. */
function docId(o: Obj, where: string): string {
  const id = str(o, 'id', 1, 40, where)
  if (!/^[A-Za-z0-9_-]+$/.test(id)) fail(where, '"id"')
  return id
}

function rows(raw: Obj, key: string): Obj[] {
  return list(raw, key, 'file').map((r, n) => {
    if (!isObj(r)) fail(`${key} #${n + 1}`, 'not an object')
    return r
  })
}

function parseStore(o: Obj, n: number): BackupStore {
  const w = `store #${n + 1}`
  const color = o.color
  if (typeof color !== 'string' || !(STORE_COLORS as readonly string[]).includes(color)) {
    fail(w, '"color"')
  }
  const sortOrder = o.sortOrder
  if (typeof sortOrder !== 'number' || !Number.isFinite(sortOrder)) fail(w, '"sortOrder"')
  return {
    id: docId(o, w),
    name: str(o, 'name', 1, LIMITS.storeName, w),
    color: color as StoreColor,
    emoji: str(o, 'emoji', 0, 8, w),
    sortOrder,
    archived: bool(o, 'archived', w),
  }
}

function parseItem(o: Obj, n: number): BackupItem {
  const w = `item #${n + 1}`
  const aliases = o.aliases
  if (
    !Array.isArray(aliases) ||
    aliases.length > LIMITS.aliasCount ||
    !aliases.every((a) => typeof a === 'string' && a.length <= LIMITS.aliasLength)
  ) {
    fail(w, '"aliases"')
  }
  const storeIds = o.storeIds
  if (
    !Array.isArray(storeIds) ||
    storeIds.length > 20 ||
    !storeIds.every((s) => typeof s === 'string' && s.length <= 40)
  ) {
    fail(w, '"storeIds"')
  }
  const chosen = o.timesChosen
  if (
    !isObj(chosen) ||
    Object.keys(chosen).length > 20 ||
    !Object.values(chosen).every((v) => typeof v === 'number' && Number.isFinite(v))
  ) {
    fail(w, '"timesChosen"')
  }
  const repeatDays = o.repeatDays ?? null
  if (repeatDays !== null && repeatDays !== 7 && repeatDays !== 14 && repeatDays !== 30) {
    fail(w, '"repeatDays"')
  }
  return {
    id: docId(o, w),
    canonicalName: str(o, 'canonicalName', 1, LIMITS.displayText, w),
    aliases: aliases as string[],
    storeIds: storeIds as string[],
    primaryStoreId: strOrNull(o, 'primaryStoreId', 40, w),
    timesChosen: chosen as Record<string, number>,
    lastChosenAt: timeOrNull(o, 'lastChosenAt', w),
    repeatDays,
    lastBoughtAt: timeOrNull(o, 'lastBoughtAt', w),
  }
}

function parseSet(o: Obj, n: number): BackupSet {
  const w = `set #${n + 1}`
  return {
    id: docId(o, w),
    name: str(o, 'name', 1, LIMITS.setName, w),
    text: str(o, 'text', 1, LIMITS.setText, w),
  }
}

function parseEntry(o: Obj, n: number): BackupEntry {
  const w = `entry #${n + 1}`
  return {
    id: docId(o, w),
    itemId: strOrNull(o, 'itemId', 40, w),
    displayText: str(o, 'displayText', 1, LIMITS.displayText, w),
    storeId: strOrNull(o, 'storeId', 40, w),
    quantity: str(o, 'quantity', 0, LIMITS.quantity, w),
    note: str(o, 'note', 0, LIMITS.note, w),
    addedByName: str(o, 'addedByName', 1, 40, w),
    checked: bool(o, 'checked', w),
    checkedBy: strOrNull(o, 'checkedBy', 40, w),
    checkedAt: timeOrNull(o, 'checkedAt', w),
    deletedAt: timeOrNull(o, 'deletedAt', w),
    createdAt: timeOrNull(o, 'createdAt', w),
    addedBy: typeof o.addedBy === 'string' ? o.addedBy.slice(0, 40) : '',
  }
}

/**
 * Reads and checks a backup file. Nothing is trusted: every field is checked against the same
 * limits as the security rules, so a damaged or hand-edited file is refused before any write.
 */
export function parseBackup(text: string): Backup {
  if (text.length > MAX_FILE_BYTES)
    throw new BackupError('This file is too big to be a Shoppy backup.')
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    throw new BackupError('This file is not a Shoppy backup (it is not valid JSON).')
  }
  if (!isObj(raw) || raw.app !== 'shoppy') fail('file', 'not made by Shoppy')
  if (raw.version !== BACKUP_VERSION) {
    throw new BackupError(
      `This backup has version ${String(raw.version)}; this app reads version ${BACKUP_VERSION}.`,
    )
  }
  const exportedAt = timeOrNull(raw, 'exportedAt', 'file')
  if (!exportedAt) fail('file', '"exportedAt"')
  return {
    app: 'shoppy',
    version: BACKUP_VERSION,
    exportedAt,
    familyId: str(raw, 'familyId', 1, 60, 'file'),
    stores: rows(raw, 'stores').map(parseStore),
    items: rows(raw, 'items').map(parseItem),
    entries: rows(raw, 'entries').map(parseEntry),
    sets: optionalRows(raw, 'sets').map(parseSet),
  }
}
