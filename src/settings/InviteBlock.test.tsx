import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { InviteBlock, inviteMailto, inviteText } from './InviteBlock'

/** Replaces clipboard and share on the real navigator (jsdom has neither). */
function stubNavigator(clipboard: unknown, share?: unknown) {
  Object.defineProperty(navigator, 'clipboard', { value: clipboard, configurable: true })
  Object.defineProperty(navigator, 'share', { value: share, configurable: true })
}

afterEach(() => {
  cleanup()
  stubNavigator(undefined)
})

const props = () => ({
  code: 'ACDEFGHJKLMN',
  busy: false,
  onRegenerate: vi.fn(),
  onMessage: vi.fn(),
  onError: vi.fn(),
})

it('shows the code in groups of four', () => {
  render(<InviteBlock {...props()} />)
  expect(screen.getByText('ACDE FGHJ KLMN')).toBeTruthy()
})

it('copies the code with its spaces', async () => {
  const writeText = vi.fn().mockResolvedValue(undefined)
  stubNavigator({ writeText })
  const p = props()
  render(<InviteBlock {...p} />)
  fireEvent.click(screen.getByRole('button', { name: 'Copy invite code' }))
  await waitFor(() => expect(p.onMessage).toHaveBeenCalledWith('Copied'))
  expect(writeText).toHaveBeenCalledWith('ACDE FGHJ KLMN')
})

it('falls back to copying the invite text when sharing is not available', async () => {
  const writeText = vi.fn().mockResolvedValue(undefined)
  stubNavigator({ writeText })
  const p = props()
  render(<InviteBlock {...p} />)
  fireEvent.click(screen.getByRole('button', { name: 'Share invite' }))
  await waitFor(() => expect(p.onMessage).toHaveBeenCalledWith('Invite copied'))
  expect(writeText).toHaveBeenCalledWith(inviteText('ACDEFGHJKLMN', location.origin))
})

it('falls back to copying when sharing fails, but stays quiet when the person cancels', async () => {
  const writeText = vi.fn().mockResolvedValue(undefined)
  const share = vi.fn().mockRejectedValueOnce(new Error('nope'))
  stubNavigator({ writeText }, share)
  const p = props()
  render(<InviteBlock {...p} />)
  fireEvent.click(screen.getByRole('button', { name: 'Share invite' }))
  await waitFor(() => expect(p.onMessage).toHaveBeenCalledWith('Invite copied'))

  const abort = Object.assign(new Error('cancelled'), { name: 'AbortError' })
  share.mockRejectedValueOnce(abort)
  writeText.mockClear()
  fireEvent.click(screen.getByRole('button', { name: 'Share invite' }))
  await waitFor(() => expect(share).toHaveBeenCalledTimes(2))
  expect(writeText).not.toHaveBeenCalled()
})

it('builds an encoded mailto link with no recipient', () => {
  render(<InviteBlock {...props()} />)
  const href = screen.getByRole('link', { name: 'Invite by email instead' }).getAttribute('href')!
  expect(href).toBe(inviteMailto('ACDEFGHJKLMN', location.origin))
  expect(href.startsWith('mailto:?subject=Join%20our%20family%20on%20Shoppy&body=')).toBe(true)
  expect(href).toContain(encodeURIComponent('ACDE FGHJ KLMN'))
  expect(href).not.toContain(' ')
})
