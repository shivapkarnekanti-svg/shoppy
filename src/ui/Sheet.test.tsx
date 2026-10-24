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

it('owns one history entry: Back closes the sheet, and closing it any other way removes the entry', () => {
  vi.useFakeTimers()
  const back = vi.spyOn(history, 'back').mockImplementation(() => {})
  const onClose = vi.fn()
  const { unmount } = render(<Demo onClose={onClose} />)
  const state = history.state as { sheet?: string } | null
  expect(state?.sheet).toBeTruthy()

  // The phone's Back button: our entry is gone, so the sheet closes.
  history.replaceState(null, '')
  act(() => {
    window.dispatchEvent(new PopStateEvent('popstate'))
  })
  expect(onClose).toHaveBeenCalledTimes(1)
  unmount()
  act(() => void vi.runAllTimers())
  expect(back).not.toHaveBeenCalled()
})

it('closed by its own button, it takes its history entry away once', () => {
  vi.useFakeTimers()
  const back = vi.spyOn(history, 'back').mockImplementation(() => {})
  const { unmount } = render(<Demo onClose={() => {}} />)
  unmount()
  act(() => void vi.runAllTimers())
  expect(back).toHaveBeenCalledTimes(1)
})

const pull = (el: HTMLElement, from: number, to: number) => {
  fireEvent.touchStart(el, { touches: [{ clientY: from }] })
  fireEvent.touchMove(el, { touches: [{ clientY: to }] })
  fireEvent.touchEnd(el)
}

it('closes when pulled down past the threshold', () => {
  const onClose = vi.fn()
  render(<Demo onClose={onClose} />)
  pull(screen.getByRole('dialog'), 100, 300)
  expect(onClose).toHaveBeenCalledTimes(1)
})

it('springs back, and stays open, on a short pull or an upward swipe', () => {
  const onClose = vi.fn()
  render(<Demo onClose={onClose} />)
  const dialog = screen.getByRole('dialog')
  pull(dialog, 100, 120)
  expect(dialog.style.transform).toBe('')
  pull(dialog, 300, 100)
  expect(onClose).not.toHaveBeenCalled()
})

it('does not start a pull on a text field', () => {
  const onClose = vi.fn()
  render(
    <Sheet labelledBy="t" onClose={onClose}>
      {() => (
        <>
          <h2 id="t">Title</h2>
          <input aria-label="Name" />
        </>
      )}
    </Sheet>,
  )
  pull(screen.getByLabelText('Name'), 100, 400)
  expect(onClose).not.toHaveBeenCalled()
})
