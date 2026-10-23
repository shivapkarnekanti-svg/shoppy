import type { Timestamp } from 'firebase/firestore'

export const STORE_COLORS = [
  'blue',
  'green',
  'red',
  'orange',
  'purple',
  'teal',
  'pink',
  'gray',
] as const
export type StoreColor = (typeof STORE_COLORS)[number]

export type Role = 'admin' | 'member'

/** A server time that is `null` while the write is still pending on the device. */
export type ServerTime = Timestamp | null

export interface Member {
  email: string
  displayName: string
  role: Role
  createdAt: ServerTime
}

export interface Store {
  name: string
  color: StoreColor
  emoji: string
  sortOrder: number
  archived: boolean
  addedBy: string
  createdAt: ServerTime
  updatedAt: ServerTime
  updatedBy: string
}

export type RepeatDays = 7 | 14 | 30

export interface Item {
  canonicalName: string
  /** Normalized aliases, at most 20, each at most 40 characters. */
  aliases: string[]
  storeIds: string[]
  primaryStoreId: string | null
  timesChosen: Record<string, number>
  lastChosenAt: ServerTime
  /** Repeat every 7, 14 or 30 days; null or missing means off. */
  repeatDays?: RepeatDays | null
  /** When a trip last bought it (set only for repeating items); null or missing means never. */
  lastBoughtAt?: ServerTime
  addedBy: string
  createdAt: ServerTime
  updatedAt: ServerTime
  updatedBy: string
}

export interface Entry {
  itemId: string | null
  displayText: string
  storeId: string | null
  quantity: string
  note: string
  addedBy: string
  addedByName: string
  createdAt: ServerTime
  updatedAt: ServerTime
  updatedBy: string
  checked: boolean
  checkedBy: string | null
  checkedAt: ServerTime
  deletedAt: ServerTime
  /** Set when someone drags the row within its store; missing means "ordered by createdAt". */
  sortKey?: number
}

/** A saved set: one add-box line per item ("2 tomato", "1 kg toor dal @indian"). */
export interface SavedSet {
  name: string
  text: string
  addedBy: string
  createdAt: ServerTime
  updatedAt: ServerTime
  updatedBy: string
}

/** Limits shared by the UI and mirrored in firestore.rules. */
export const LIMITS = {
  displayText: 80,
  quantity: 20,
  note: 200,
  storeName: 30,
  familyName: 40,
  aliasCount: 20,
  aliasLength: 40,
  setName: 40,
  setText: 2000,
} as const
