import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { applyTheme } from '../theme'
import { ThemePicker } from './ThemePicker'

beforeEach(() => localStorage.clear())
afterEach(() => {
  cleanup()
  applyTheme('system')
})

it('offers System default, Light and Dark, starting on System default', () => {
  render(<ThemePicker />)
  expect((screen.getByRole('radio', { name: 'System default' }) as HTMLInputElement).checked).toBe(
    true,
  )
  expect(screen.getByRole('radio', { name: 'Light' })).toBeTruthy()
  expect(screen.getByRole('radio', { name: 'Dark' })).toBeTruthy()
})

it('choosing Dark applies and saves it, and the next visit shows it selected', () => {
  const { unmount } = render(<ThemePicker />)
  fireEvent.click(screen.getByRole('radio', { name: 'Dark' }))
  expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
  expect(localStorage.getItem('shoppy-theme')).toBe('dark')
  unmount()
  render(<ThemePicker />)
  expect((screen.getByRole('radio', { name: 'Dark' }) as HTMLInputElement).checked).toBe(true)
})
