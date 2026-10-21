import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({ session: { status: 'signedOut' } as { status: string } }))
vi.mock('./session', () => ({
  useSession: () => ({ session: state.session, recheck: async () => {} }),
}))

// The service worker module only exists inside the Vite build.
vi.mock('./pwa/UpdateNotice', () => ({ UpdateNotice: () => null }))

import { App } from './App'

it('shows the sign-in form when signed out', () => {
  render(<App />)
  expect(screen.getByRole('heading', { name: 'Sign in' })).toBeTruthy()
  expect(screen.getByLabelText('Email')).toBeTruthy()
  expect(screen.getByLabelText('Password')).toBeTruthy()
})

it('shows only the check-your-email screen to an unverified user', () => {
  state.session = { status: 'unverified', email: 'a@x.com' } as never
  render(<App />)
  expect(screen.getByRole('heading', { name: 'Check your email' })).toBeTruthy()
  expect(screen.queryByLabelText('Add an item')).toBeNull()
})

it('offers create or join, and nothing of the list, to a user with no family', async () => {
  state.session = { status: 'onboarding', uid: 'u', email: 'a@x.com', displayName: 'A' } as never
  render(<App />)
  // The onboarding screen is a lazy chunk; a cold import can take over 1 s on a slow machine.
  expect(
    await screen.findByRole('heading', { name: 'Set up your family' }, { timeout: 4000 }),
  ).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Create a family' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Join with code' })).toBeTruthy()
  expect(screen.queryByLabelText('Add an item')).toBeNull()
})
