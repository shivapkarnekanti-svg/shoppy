import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { applyTheme, getTheme, setTheme } from './theme'

beforeEach(() => {
  localStorage.clear()
  document.head.innerHTML =
    '<meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)" />'
})
afterEach(() => applyTheme('system'))

describe('theme', () => {
  it('defaults to the system theme', () => {
    expect(getTheme()).toBe('system')
  })

  it('saves light and dark, and goes back to system by forgetting the choice', () => {
    setTheme('dark')
    expect(getTheme()).toBe('dark')
    setTheme('light')
    expect(getTheme()).toBe('light')
    setTheme('system')
    expect(getTheme()).toBe('system')
    expect(localStorage.getItem('shoppy-theme')).toBeNull()
  })

  it('ignores a saved value it does not know', () => {
    localStorage.setItem('shoppy-theme', 'purple')
    expect(getTheme()).toBe('system')
  })

  it('sets and removes data-theme on the page', () => {
    applyTheme('dark')
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
    applyTheme('system')
    expect(document.documentElement.hasAttribute('data-theme')).toBe(false)
  })

  it('moves the browser bar colour and restores it for system', () => {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')!
    applyTheme('dark')
    expect(meta.content).toBe('#121212')
    applyTheme('light')
    expect(meta.content).toBe('#ffffff')
    applyTheme('system')
    expect(meta.content).toBe('#ffffff')
  })
})
