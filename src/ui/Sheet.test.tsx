import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { Sheet } from './Sheet'

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }))
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

function Demo({ onClose }: { onClose: () => void }) {
  return (
    <Sheet labelledBy="t" onClose={onClose} initialFocus="#second">
      {({ close }) => (
        <>
          <h2 id="t">Title</h2>
          <button type="button">First</button>
          <button type="button" id="second" onClick={close}>
            Second
          </button>
        </>
      )}
    </Sheet>
  )
}

it('is a labelled modal dialog and focuses initialFocus', () => {
  render(<Demo onClose={() => {}} />)
  const dialog = screen.getByRole('dialog', { name: 'Title' })
  expect(dialog.getAttribute('aria-modal')).toBe('true')
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Second' }))
})

it('calls onClose after close() and only once', () => {
  const onClose = vi.fn()
  render(<Demo onClose={onClose} />)
  fireEvent.click(screen.getByRole('button', { name: 'Second' }))
  fireEvent.click(screen.getByRole('button', { name: 'Second' }))
  expect(onClose).toHaveBeenCalledTimes(1)
})

it('waits for the exit animation when motion is allowed', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  vi.useFakeTimers()
  const onClose = vi.fn()
  render(<Demo onClose={onClose} />)
  fireEvent.click(screen.getByRole('button', { name: 'Second' }))
  expect(onClose).not.toHaveBeenCalled()
  act(() => {
    vi.advanceTimersByTime(300)
  })
  expect(onClose).toHaveBeenCalledTimes(1)
})

it('closes on Escape', () => {
  const onClose = vi.fn()
  render(<Demo onClose={onClose} />)
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
  expect(onClose).toHaveBeenCalledTimes(1)
})

it('gives focus back to the opener when it unmounts', () => {
  const opener = document.createElement('button')
  document.body.append(opener)
  opener.focus()
  const { unmount } = render(<Demo onClose={() => {}} />)
  expect(document.activeElement).not.toBe(opener)
  unmount()
  expect(document.activeElement).toBe(opener)
  opener.remove()
})
