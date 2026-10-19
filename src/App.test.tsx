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

it('shows nothing of the list to a user who is not on the allowlist', () => {
  state.session = { status: 'notAllowed', email: 'a@x.com' } as never
  render(<App />)
  expect(screen.getByRole('heading', { name: 'Not on the family list' })).toBeTruthy()
  expect(screen.queryByLabelText('Add an item')).toBeNull()
})
