import { beforeEach, expect, it } from 'vitest'
import { markWelcomeSeen, welcomeSeen } from './welcomeFlag'

beforeEach(() => localStorage.clear())

it('is unseen on a new device, and seen once it has been marked', () => {
  expect(welcomeSeen()).toBe(false)
  markWelcomeSeen()
  expect(welcomeSeen()).toBe(true)
})
