import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { UndoToast } from './UndoToast'

beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const tick = (ms: number) =>
  act(() => {
    vi.advanceTimersByTime(ms)
  })

it('calls onDone after ms (plus the short fade)', () => {
  const onDone = vi.fn()
  render(<UndoToast toast={{ id: 1, text: 'Hi' }} onDone={onDone} ms={1000} />)
  tick(999)
  expect(onDone).not.toHaveBeenCalled()
  tick(300)
  expect(onDone).toHaveBeenCalledTimes(1)
})

it('does not count down while focused, and finishes the rest after blur', () => {
  const onDone = vi.fn()
  render(
    <UndoToast
      toast={{ id: 1, text: 'Hi', action: { label: 'Undo', run: () => {} } }}
      onDone={onDone}
      ms={1000}
    />,
  )
  tick(400)
  const undo = screen.getByRole('button', { name: 'Undo' })
  fireEvent.focus(undo)
  tick(5000)
  expect(onDone).not.toHaveBeenCalled()
  fireEvent.blur(undo)
  tick(500)
  expect(onDone).not.toHaveBeenCalled()
  tick(400)
  expect(onDone).toHaveBeenCalledTimes(1)
})

it('runs the action and then finishes', () => {
  const run = vi.fn()
  const onDone = vi.fn()
  render(
    <UndoToast toast={{ id: 1, text: 'Hi', action: { label: 'Undo', run } }} onDone={onDone} />,
  )
  fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
  expect(run).toHaveBeenCalledTimes(1)
  tick(300)
  expect(onDone).toHaveBeenCalledTimes(1)
})

it('has a Dismiss button, and renders nothing without a toast', () => {
  const onDone = vi.fn()
  const { container, rerender } = render(
    <UndoToast toast={{ id: 1, text: 'Hi' }} onDone={onDone} />,
  )
  fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }))
  tick(300)
  expect(onDone).toHaveBeenCalledTimes(1)
  rerender(<UndoToast toast={null} onDone={onDone} />)
  expect(container.textContent).toBe('')
})
