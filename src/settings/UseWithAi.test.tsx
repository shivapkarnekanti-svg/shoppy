import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { WithId } from '../data/group'
import type { Store } from '../data/types'
import { buildAiPrompt } from './aiPrompt'
import { UseWithAi } from './UseWithAi'

const stores = [
  { id: 'a', name: 'Aldi', sortOrder: 0, archived: false },
] as unknown as WithId<Store>[]

function stubClipboard(value: unknown) {
  Object.defineProperty(navigator, 'clipboard', { value, configurable: true })
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  stubClipboard(undefined)
})

it('copies the prompt, shows Copied, then resets after 2 seconds', async () => {
  const writeText = vi.fn().mockResolvedValue(undefined)
  stubClipboard({ writeText })
  render(<UseWithAi stores={stores} />)
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Copy prompt' }))
  })
  expect(writeText).toHaveBeenCalledWith(buildAiPrompt(stores))
  expect(screen.getByRole('button', { name: 'Copied' })).toBeTruthy()
  act(() => {
    vi.advanceTimersByTime(2000)
  })
  expect(screen.getByRole('button', { name: 'Copy prompt' })).toBeTruthy()
})

it('points to the built-in helper', () => {
  render(<UseWithAi stores={stores} />)
  expect(
    screen.getByText('Shoppy can also tidy up long requests for you: turn on AI help below.'),
  ).toBeTruthy()
})

it('shows the fallback message when the clipboard is unavailable', async () => {
  stubClipboard(undefined)
  render(<UseWithAi stores={stores} />)
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Copy prompt' }))
  })
  expect(screen.getByText('Press Copy on your keyboard or menu')).toBeTruthy()
})
