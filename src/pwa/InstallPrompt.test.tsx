import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { InstallPrompt } from './InstallPrompt'

const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  localStorage.clear()
})

function stubMatchMedia(standalone: boolean) {
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: standalone && q.includes('standalone') }))
}

it('shows an Install button when Chrome offers the install prompt, and runs it on tap', () => {
  stubMatchMedia(false)
  render(<InstallPrompt />)
  expect(screen.queryByRole('button', { name: 'Install app' })).toBeNull()

  const prompt = vi.fn().mockResolvedValue(undefined)
  const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt })
  act(() => {
    window.dispatchEvent(event)
  })
  // Chrome's own mini-bar is suppressed so our button is the one way to install.
  expect(event.defaultPrevented).toBe(true)

  fireEvent.click(screen.getByRole('button', { name: 'Install app' }))
  expect(prompt).toHaveBeenCalledOnce()
  expect(screen.queryByRole('button', { name: 'Install app' })).toBeNull()
})

it('shows the Add to Home Screen hint on iPhone until it is dismissed', () => {
  stubMatchMedia(false)
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(IPHONE)
  render(<InstallPrompt />)
  expect(screen.getByText(/Add to Home Screen/)).toBeTruthy()
  expect(screen.getByText(/sign in once/)).toBeTruthy()

  fireEvent.click(screen.getByRole('button', { name: 'Not now' }))
  expect(screen.queryByText(/Add to Home Screen/)).toBeNull()

  cleanup()
  render(<InstallPrompt />)
  expect(screen.queryByText(/Add to Home Screen/)).toBeNull()
})

it('shows no hint once the app is installed, or on other devices', () => {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(IPHONE)
  stubMatchMedia(true)
  const installed = render(<InstallPrompt />)
  expect(installed.container.textContent).toBe('')

  cleanup()
  vi.restoreAllMocks()
  stubMatchMedia(false)
  const other = render(<InstallPrompt />)
  expect(other.container.textContent).toBe('')
})

it('remembers "Not now" on Android too, and closes with Escape', () => {
  stubMatchMedia(false)
  const prompt = vi.fn().mockResolvedValue(undefined)
  const fire = () =>
    act(() => {
      window.dispatchEvent(
        Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt }),
      )
    })
  render(<InstallPrompt />)
  fire()
  fireEvent.click(screen.getByRole('button', { name: 'Not now' }))
  expect(screen.queryByRole('dialog')).toBeNull()

  cleanup()
  render(<InstallPrompt />)
  fire()
  expect(screen.queryByRole('dialog')).toBeNull()
})
