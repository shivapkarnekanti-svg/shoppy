import { expect, it } from 'vitest'
import { buildAiRequest, cleanReply, takeAsk } from './request'

function mem() {
  const m = new Map<string, string>()
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
  }
}

it('builds a request with the stores and the trimmed text', () => {
  const r = buildAiRequest(['Aldi', 'Lidl'], '  sambar for 6  ')
  expect(r).toContain('Use only these stores: Aldi, Lidl.')
  expect(r.endsWith('What I need: sambar for 6')).toBe(true)
  expect(buildAiRequest([], 'x'.repeat(300)).split('What I need: ')[1]).toHaveLength(200)
})

it('cleans fences, bullets, numbering and blank lines', () => {
  expect(cleanReply('```\n- 2 milk\n\n1. eggs @Aldi\n• rice\n```')).toBe('2 milk\neggs @Aldi\nrice')
  expect(
    cleanReply(Array.from({ length: 80 }, (_, i) => `a${i}`).join('\n')).split('\n'),
  ).toHaveLength(50)
})

it('limits to 5 s apart and 20 a day', () => {
  const s = mem()
  const t = new Date(2026, 0, 5, 12).getTime()
  expect(takeAsk(t, s)).toBeNull()
  expect(takeAsk(t + 1000, s)).toBe('wait')
  for (let i = 1; i < 20; i++) expect(takeAsk(t + i * 6000, s)).toBeNull()
  expect(takeAsk(t + 20 * 6000, s)).toBe('daily')
  expect(takeAsk(t + 24 * 3600 * 1000, s)).toBeNull()
})

it('asks anyway when storage throws', () => {
  const bad = {
    getItem: () => {
      throw new Error('no')
    },
    setItem: () => undefined,
  }
  expect(takeAsk(1, bad)).toBeNull()
})
