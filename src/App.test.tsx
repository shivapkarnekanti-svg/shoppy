import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({ session: { status: 'signedOut' } as { status: string } }))
vi.mock('./session', () => ({
  useSession: () => ({ session: state.session, recheck: async () => {} }),
}))

// The service worker module only exists inside the Vite build.
vi.mock('./pwa/UpdateNotice', () => ({ UpdateNotice: () => null }))

import { App } from './App'

it('shows the welcome screen when signed out, and the email form in a sheet', async () => {
  render(<App />)
  expect(screen.getByRole('heading', { name: 'Shoppy' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Continue with Google' })).toBeTruthy()
  expect(screen.queryByLabelText('Email')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Continue with email' }))
  expect(await screen.findByRole('dialog', { name: 'Sign in' })).toBeTruthy()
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
  // The onboarding screen is a lazy chunk; load it first so a cold import on a busy machine
  // does not eat the wait for the heading.
  await import('./onboarding/OnboardingScreen')
  render(<App />)
  expect(await screen.findByRole('heading', { name: 'Set up your family' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Create a family' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Join with code' })).toBeTruthy()
  expect(screen.queryByLabelText('Add an item')).toBeNull()
}, 30_000)
