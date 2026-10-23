import { Timestamp, type QueryDocumentSnapshot } from 'firebase/firestore'
import { afterEach, expect, it, vi } from 'vitest'
import { entryConverter, itemConverter } from './converters'

/** Just enough of a snapshot: `estimate` reads a pending createdAt rounded to the second. */
function snap(id: string, pending: boolean, serverMs: number | null) {
  const createdAt = Timestamp.fromMillis(
    serverMs === null || pending
      ? Math.floor((serverMs ?? 1_700_000_000_000) / 1000) * 1000
      : serverMs,
  )
  return {
    id,
    metadata: { hasPendingWrites: pending },
    data: () => ({ displayText: id, createdAt }),
    get: () => (serverMs === null ? null : Timestamp.fromMillis(serverMs)),
  } as unknown as QueryDocumentSnapshot
}
const read = (s: QueryDocumentSnapshot) => entryConverter.fromFirestore(s).createdAt?.toMillis()

afterEach(() => vi.useRealTimers())

it('orders rows added together by when this device saw them, even after the server confirms one', () => {
  vi.useFakeTimers()
  vi.setSystemTime(1_700_000_000_100)
  const atta = read(snap('atta', true, null))
  vi.setSystemTime(1_700_000_000_200)
  const dal = read(snap('dal', true, null))
  expect(atta).toBe(1_700_000_000_100)
  expect(dal).toBe(1_700_000_000_200)
  // The server confirms atta later than dal's local time; it must not jump behind dal.
  expect(read(snap('atta', false, 1_700_000_000_450))).toBe(atta)
})

it('leaves entries from other devices on their server time', () => {
  expect(read(snap('milk', false, 1_700_000_005_123))).toBe(1_700_000_005_123)
})

it('reads the repeat fields of an item as null when an old document lacks them', () => {
  const read = (data: object) =>
    itemConverter.fromFirestore({ data: () => data } as unknown as QueryDocumentSnapshot)
  expect(read({ canonicalName: 'milk' })).toMatchObject({ repeatDays: null, lastBoughtAt: null })
  const at = Timestamp.fromMillis(1_700_000_000_000)
  expect(read({ repeatDays: 7, lastBoughtAt: at })).toMatchObject({
    repeatDays: 7,
    lastBoughtAt: at,
  })
})
