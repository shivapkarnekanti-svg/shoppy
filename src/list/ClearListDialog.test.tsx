import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { ClearListDialog } from './ClearListDialog'

// Reduced motion makes the sheet close at once, so onClose is called synchronously.
beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }))
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it('asks first, focuses Cancel, and only clears on the Clear list button', () => {
  const onConfirm = vi.fn()
  const onClose = vi.fn()
  render(<ClearListDialog count={14} onConfirm={onConfirm} onClose={onClose} />)
  const dialog = screen.getByRole('alertdialog', { name: 'Clear the whole list?' })
  expect(dialog.textContent).toContain('all 14 items')
  expect(dialog.textContent).not.toMatch(/undo/i)
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Cancel' }))
  expect(onConfirm).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Clear list' }))
  expect(onConfirm).toHaveBeenCalledTimes(1)
  expect(onClose).toHaveBeenCalledTimes(1)
})

it('closes on Cancel and on Escape without clearing', () => {
  const onConfirm = vi.fn()
  const onClose = vi.fn()
  render(<ClearListDialog count={1} onConfirm={onConfirm} onClose={onClose} />)
  expect(screen.getByRole('alertdialog').textContent).toContain('all 1 item ')
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(onClose).toHaveBeenCalledTimes(1)
  cleanup()
  const again = vi.fn()
  render(<ClearListDialog count={1} onConfirm={onConfirm} onClose={again} />)
  fireEvent.keyDown(screen.getByRole('alertdialog'), { key: 'Escape' })
  expect(again).toHaveBeenCalledTimes(1)
  expect(onConfirm).not.toHaveBeenCalled()
})
