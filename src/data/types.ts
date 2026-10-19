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

export interface Family {
  name: string
  createdAt: Timestamp
}

export interface Member {
  email: string
  displayName: string
  role: Role
  createdAt: ServerTime
}

export interface AllowedEmail {
  familyId: string
  displayName: string
  role: Role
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

export interface Item {
  canonicalName: string
  /** Normalized aliases, at most 20, each at most 40 characters. */
  aliases: string[]
  storeIds: string[]
  primaryStoreId: string | null
  timesChosen: Record<string, number>
  lastChosenAt: ServerTime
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
}

/** Limits shared by the UI and mirrored in firestore.rules. */
export const LIMITS = {
  displayText: 80,
  quantity: 20,
  note: 200,
  storeName: 30,
  aliasCount: 20,
  aliasLength: 40,
} as const
