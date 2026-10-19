import { act, cleanup, render, renderHook, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { OfflineNotice, SyncState, useOffline } from './ConnectionBanner'

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

it('says changes will sync while offline, and shows nothing when online', () => {
  const { container, rerender } = render(<OfflineNotice offline />)
  expect(screen.getByRole('status').textContent).toMatch(/Offline.*sync/)
  expect(screen.getByRole('complementary', { name: 'Connection' })).toBeTruthy()

  rerender(<OfflineNotice offline={false} />)
  expect(container.textContent).toBe('')
})

it('shows "Syncing…" only while changes are on their way', () => {
  const { rerender } = render(<SyncState pending />)
  expect(screen.getByRole('status').textContent).toBe('Syncing…')
  rerender(<SyncState pending={false} />)
  expect(screen.getByRole('status').textContent).toBe('')
})

it('follows the phone going offline and online', () => {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true)
  const { result } = renderHook(() => useOffline(false))
  expect(result.current).toBe(false)
  act(() => {
    window.dispatchEvent(new Event('offline'))
  })
  expect(result.current).toBe(true)
  act(() => {
    window.dispatchEvent(new Event('online'))
  })
  expect(result.current).toBe(false)
})

it('treats a few seconds of cache-only answers as offline (weak signal), but not at start-up', () => {
  vi.useFakeTimers()
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true)
  const { result, rerender } = renderHook(({ cached }) => useOffline(cached), {
    initialProps: { cached: true },
  })
  act(() => {
    vi.advanceTimersByTime(3000)
  })
  expect(result.current).toBe(false)
  act(() => {
    vi.advanceTimersByTime(1500)
  })
  expect(result.current).toBe(true)

  rerender({ cached: false })
  expect(result.current).toBe(false)
})
