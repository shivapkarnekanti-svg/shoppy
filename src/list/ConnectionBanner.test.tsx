import { act, cleanup, render, renderHook, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { OfflineNotice, SyncState, useOffline } from './ConnectionBanner'

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

it('says changes will sync while offline, and shows nothing when online', () => {
  const { container } = render(<OfflineNotice offline={false} />)
  expect(container.textContent).toBe('')
  cleanup()
  render(<OfflineNotice offline />)
  expect(screen.getByRole('status').textContent).toMatch(/Offline.*sync/)
  expect(screen.getByRole('complementary', { name: 'Connection' })).toBeTruthy()
})

it('says "Back online" for 1.5 s when the connection returns, then slides out', () => {
  vi.useFakeTimers()
  const { container, rerender } = render(<OfflineNotice offline />)
  rerender(<OfflineNotice offline={false} />)
  expect(screen.getByRole('status').textContent).toBe('Back online · synced')
  expect(screen.getByRole('complementary').className).toContain('back')
  act(() => {
    vi.advanceTimersByTime(1400)
  })
  expect(screen.getByRole('complementary').className).not.toContain('leaving')
  act(() => {
    vi.advanceTimersByTime(200)
  })
  expect(screen.getByRole('complementary').className).toContain('leaving')
  act(() => {
    vi.advanceTimersByTime(300)
  })
  expect(container.textContent).toBe('')
})

it('shows Synced, Saving or Offline in the header pill', () => {
  vi.useFakeTimers()
  const { rerender } = render(<SyncState pending={false} />)
  expect(screen.getByRole('status').textContent).toMatch(/Synced/)
  rerender(<SyncState pending />)
  expect(screen.getByRole('status').textContent).toMatch(/Synced/)
  act(() => {
    vi.advanceTimersByTime(450)
  })
  expect(screen.getByRole('status').textContent).toMatch(/Saving/)
  rerender(<SyncState pending offline />)
  expect(screen.getByRole('status').textContent).toMatch(/Offline/)
})

it('does not flash Saving for a quick save, and fades the Synced pill after 1.5 s', () => {
  vi.useFakeTimers()
  const { rerender } = render(<SyncState pending />)
  act(() => {
    vi.advanceTimersByTime(300)
  })
  rerender(<SyncState pending={false} />)
  act(() => {
    vi.advanceTimersByTime(1000)
  })
  const pill = screen.getByRole('status')
  expect(pill.textContent).toMatch(/Synced/)
  expect(pill.className).not.toContain('quiet')
  act(() => {
    vi.advanceTimersByTime(600)
  })
  expect(pill.className).toContain('quiet')
  expect(pill.textContent).toMatch(/Synced/)
  rerender(<SyncState pending={false} offline />)
  expect(pill.className).not.toContain('quiet')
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
