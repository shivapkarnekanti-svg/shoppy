import { Timestamp } from 'firebase/firestore'
import { expect, it } from 'vitest'
import { timeAgo } from './time'

const NOW = Date.UTC(2026, 9, 19, 12, 0, 0)
const ago = (s: number) => Timestamp.fromMillis(NOW - s * 1000)

it('reads a pending time as just now', () => {
  expect(timeAgo(null, NOW)).toBe('just now')
})

it('buckets recent times', () => {
  expect(timeAgo(ago(10), NOW)).toBe('just now')
  expect(timeAgo(ago(60), NOW)).toMatch(/^1m/)
  expect(timeAgo(ago(2 * 3600 + 5), NOW)).toMatch(/^2h/)
  expect(timeAgo(ago(86_400), NOW)).toBe('yesterday')
})
