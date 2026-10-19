import AxeBuilder from '@axe-core/playwright'
import { expect, type Page } from '@playwright/test'
import { allowEmail, uniqueEmail, verifyEmail } from './emulator'

export const PASSWORD = 'correct-horse-battery'

export async function createAccount(page: Page, email: string, name = 'Tester') {
  await page.goto('/')
  await page.getByRole('button', { name: 'Create account' }).click()
  await page.getByLabel('Your name').fill(name)
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Create account' }).first().click()
  await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible()
}

export async function confirmEmail(page: Page, email: string) {
  await verifyEmail(email)
  await page.getByRole('button', { name: "I've verified my email" }).click()
}

/** An allowlisted family member, signed in and looking at the list. */
export async function joinFamily(page: Page, name: string) {
  const email = uniqueEmail(name.toLowerCase())
  await allowEmail(email)
  await createAccount(page, email, name)
  await confirmEmail(page, email)
  await expect(page.getByLabel('Add an item')).toBeVisible()
  return email
}

export async function expectNoViolations(page: Page) {
  const results = await new AxeBuilder({ page }).analyze()
  expect(results.violations).toEqual([])
}

/** axe in both themes, with a screenshot of each (named so the milestone evidence is easy to find). */
export async function checkBothThemes(page: Page, shot: string) {
  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme })
    await expectNoViolations(page)
    await page.screenshot({ path: `screenshots/${shot}-${scheme}.png` })
  }
  await page.emulateMedia({ colorScheme: 'light' })
}

export async function addItem(page: Page, text: string) {
  await page.getByLabel('Add an item').fill(text)
  await page.getByRole('button', { name: 'Add', exact: true }).click()
}

/** Runs `check` and returns how many milliseconds it took to pass (it fails after `within`). */
export async function timeUntil(check: () => Promise<void>): Promise<number> {
  const started = Date.now()
  await check()
  return Date.now() - started
}

export interface Counters {
  reads: number
  writes: number
  renders: Record<string, number>
}

/** The dev counters (reads, writes, row renders). The e2e build turns them on. */
export async function readCounters(page: Page): Promise<Counters> {
  const found = await page.evaluate(
    () => (window as unknown as { __shoppy?: Counters }).__shoppy ?? null,
  )
  if (!found) throw new Error('Dev counters are off: build with VITE_DEV_COUNTERS=true')
  return found
}
