import AxeBuilder from '@axe-core/playwright'
import { expect, type Browser, type Locator, type Page } from '@playwright/test'
import { SEED_CODE, seedFamily, uniqueEmail, verifyEmail } from './emulator'

/** A second phone for two-person specs. A bare browser.newContext() does not inherit the config's "tour seen" flag. */
export async function secondPhone(browser: Browser): Promise<Page> {
  const context = await browser.newContext()
  await context.addInitScript(() => localStorage.setItem('shoppy.welcomeSeen', '1'))
  return context.newPage()
}

const PASSWORD = 'correct-horse-battery'

export async function createAccount(page: Page, email: string, name = 'Tester') {
  await page.goto('/')
  await page.getByRole('button', { name: 'Continue with email' }).click()
  const sheet = page.getByRole('dialog', { name: 'Sign in' })
  await sheet.getByRole('button', { name: 'Create account' }).click()
  await page.getByLabel('Your name').fill(name)
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('dialog', { name: 'Create account' }).locator('button[type=submit]').click()
  await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible()
}

export async function confirmEmail(page: Page, email: string) {
  await verifyEmail(email)
  await page.getByRole('button', { name: "I've verified my email" }).click()
}

/** Onboarding, join path: "Join with code", type the code, submit. */
export async function joinWithCode(page: Page, code: string) {
  await expect(page.getByRole('heading', { name: 'Set up your family' })).toBeVisible()
  await page.getByRole('button', { name: 'Join with code' }).click()
  await page.getByLabel('Invite code').fill(code)
  // The chooser button and the submit button may share a name; the submit is the last one.
  await page.getByRole('button', { name: /^Join/ }).last().click()
}

/** Onboarding, create path: "Create a family", type the name, submit. */
export async function createFamilyNamed(page: Page, familyName: string) {
  await expect(page.getByRole('heading', { name: 'Set up your family' })).toBeVisible()
  await page.getByRole('button', { name: 'Create a family' }).click()
  await page.getByLabel('Family name').fill(familyName)
  await page
    .getByRole('button', { name: /^Create/ })
    .last()
    .click()
}

/** A verified new account that creates its own family and so becomes its admin. */
export async function createFamily(page: Page, name: string, familyName: string) {
  const email = uniqueEmail(name.toLowerCase())
  await createAccount(page, email, name)
  await confirmEmail(page, email)
  await createFamilyNamed(page, familyName)
  await expect(page.getByLabel('Add an item')).toBeVisible()
  return email
}

/** A verified new account that joins the seeded family (or another, by code) as a member. */
export async function joinFamily(page: Page, name: string, code = SEED_CODE) {
  if (code === SEED_CODE) await seedFamily()
  const email = uniqueEmail(name.toLowerCase())
  await createAccount(page, email, name)
  await confirmEmail(page, email)
  await joinWithCode(page, code)
  await expect(page.getByLabel('Add an item')).toBeVisible()
  return email
}

/** Click something that asks "are you sure" (a native confirm or an in-page dialog) and agree. */
export async function clickAndConfirm(
  page: Page,
  target: Locator,
  confirmName = /^(Leave|Remove|Confirm|Yes)/,
) {
  page.once('dialog', (d) => void d.accept())
  await target.click()
  const sheet = page.getByRole('alertdialog').or(page.getByRole('dialog'))
  const yes = sheet.getByRole('button', { name: confirmName })
  if (
    await yes
      .first()
      .isVisible({ timeout: 500 })
      .catch(() => false)
  )
    await yes.first().click()
}

export async function expectNoViolations(page: Page) {
  // Freeze transitions and animations, or axe samples a half-faded color (theme switch, quiet pill).
  await page.addStyleTag({
    content: '*, *::before, *::after { transition: none !important; animation: none !important }',
  })
  await page.waitForTimeout(100)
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

interface Counters {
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

/** Opens the avatar menu and taps Settings. */
export async function openSettings(page: Page) {
  await page.getByRole('button', { name: 'Account menu' }).click()
  await page.getByRole('menuitem', { name: 'Settings' }).click()
}

/** An invite code as the app shows it: groups of four ("ABCD EFGH JKLM"). */
export const spaced = (code: string) => code.replace(/(.{4})(?=.)/g, '$1 ')

/** Swipes a list row left, far enough to delete it (works with the mouse in every project). */
export async function swipeDelete(page: Page, name: string | RegExp): Promise<void> {
  const row = page.getByRole('button', { name }).locator('xpath=ancestor::li[1]').first()
  const box = (await row.boundingBox())!
  const y = box.y + box.height / 2
  await page.mouse.move(box.x + box.width * 0.85, y)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width * 0.5, y, { steps: 5 })
  await page.mouse.move(box.x + box.width * 0.1, y, { steps: 5 })
  await page.mouse.up()
}
