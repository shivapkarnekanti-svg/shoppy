import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { AddButton } from './AddButton'

beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

function setup(over: Partial<Parameters<typeof AddButton>[0]> = {}) {
  const props = {
    hasText: false,
    voiceSupported: true,
    listening: false,
    onToggle: vi.fn(),
    onHoldStart: vi.fn(),
    onHoldEnd: vi.fn(),
    ...over,
  }
  const view = render(<AddButton {...props} />)
  return { props, view }
}

it('is a mic with an empty box and a submit "Add" button with text', () => {
  const { view, props } = setup()
  const mic = screen.getByRole('button', { name: 'Speak an item' })
  expect(mic.getAttribute('type')).toBe('button')
  expect(mic.querySelector('path')?.getAttribute('d')).toContain('M12 15')
  view.rerender(<AddButton {...props} hasText />)
  const add = screen.getByRole('button', { name: 'Add' })
  expect(add.getAttribute('type')).toBe('submit')
  expect(add.querySelector('path')?.getAttribute('d')).toBe('M5 12h14M13 6l6 6-6 6')
})

it('is "Add" when the browser has no voice', () => {
  setup({ voiceSupported: false })
  expect(screen.getByRole('button', { name: 'Add' }).getAttribute('type')).toBe('submit')
})

it('a tap toggles listening', () => {
  const { props } = setup()
  const mic = screen.getByRole('button', { name: 'Speak an item' })
  fireEvent.pointerDown(mic, { clientX: 100, clientY: 10 })
  fireEvent.pointerUp(mic, { clientX: 100, clientY: 10 })
  fireEvent.click(mic)
  expect(props.onToggle).toHaveBeenCalledTimes(1)
  expect(props.onHoldStart).not.toHaveBeenCalled()
})

it('a hold records, and release ends it without cancelling', () => {
  const { props } = setup()
  const mic = screen.getByRole('button', { name: 'Speak an item' })
  fireEvent.pointerDown(mic, { clientX: 100, clientY: 10 })
  act(() => void vi.advanceTimersByTime(450))
  expect(props.onHoldStart).toHaveBeenCalledTimes(1)
  expect(screen.getByRole('status').textContent).toContain('slide to cancel')
  fireEvent.pointerUp(mic, { clientX: 98, clientY: 10 })
  fireEvent.click(mic)
  expect(props.onHoldEnd).toHaveBeenCalledWith(false)
  expect(props.onToggle).not.toHaveBeenCalled()
  expect(screen.queryByRole('status')).toBeNull()
})

it('sliding left far enough cancels', () => {
  const { props } = setup()
  const mic = screen.getByRole('button', { name: 'Speak an item' })
  fireEvent.pointerDown(mic, { clientX: 200, clientY: 10 })
  act(() => void vi.advanceTimersByTime(450))
  fireEvent.pointerMove(mic, { clientX: 100, clientY: 10 })
  expect(screen.getByRole('status').textContent).toContain('Release to cancel')
  fireEvent.pointerUp(mic, { clientX: 100, clientY: 10 })
  expect(props.onHoldEnd).toHaveBeenCalledWith(true)
})
