import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { allowEmail, resetEmulators, uniqueEmail, verifyEmail } from './emulator'

const PASSWORD = 'correct-horse-battery'

test.beforeEach(resetEmulators)

async function createAccount(page: Page, email: string) {
  await page.goto('/')
  await page.getByRole('button', { name: 'Create account' }).click()
  await page.getByLabel('Your name').fill('Tester')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Create account' }).first().click()
  await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible()
}

async function confirmEmail(page: Page, email: string) {
  await verifyEmail(email)
  await page.getByRole('button', { name: "I've verified my email" }).click()
}

async function expectNoViolations(page: Page) {
  const results = await new AxeBuilder({ page }).analyze()
  expect(results.violations).toEqual([])
}

test('login screen is accessible in light and dark', async ({ page }, info) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible()
  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme })
    await expectNoViolations(page)
    await page.screenshot({ path: `screenshots/${info.project.name}-login-${scheme}.png` })
  }
})

test('a user who is not on the allowlist sees nothing', async ({ page }) => {
  const email = uniqueEmail('stranger')
  await createAccount(page, email)
  await expect(page.getByLabel('Add an item')).toHaveCount(0)
  await confirmEmail(page, email)
  await expect(page.getByRole('heading', { name: 'Not on the family list' })).toBeVisible()
  await expect(page.getByLabel('Add an item')).toHaveCount(0)
  await expectNoViolations(page)
})

test('an allowlisted user adds 5, checks 2, undoes a delete, and stays signed in', async ({
  page,
  browser,
}, info) => {
  const email = uniqueEmail('member')
  await allowEmail(email)
  await createAccount(page, email)
  // Unverified: the gate is all they see.
  await expect(page.getByLabel('Add an item')).toHaveCount(0)
  await confirmEmail(page, email)

  await page.getByRole('button', { name: 'Set up starter stores' }).click()
  const store = page.getByLabel('Store').first()
  await expect(store.getByRole('option', { name: 'Costco' })).toBeAttached()

  const items: [string, string][] = [
    ['milk', 'Costco'],
    ['eggs', 'Costco'],
    ['bread', "Trader Joe's"],
    ['okra', 'Indian store'],
    ['yogurt', 'Any store'],
  ]
  for (const [name, where] of items) {
    await page.getByLabel('Add an item').fill(name)
    await store.selectOption({ label: where })
    await page.getByRole('button', { name: 'Add', exact: true }).click()
    await expect(page.getByRole('checkbox', { name })).toBeVisible()
  }
  await expect(page.getByText('Added by Tester').first()).toBeVisible()
  await expect(page.getByRole('heading', { name: /Costco/ })).toBeVisible()
  await expect(page.getByRole('heading', { name: /No store/ })).toBeVisible()

  await page.getByRole('checkbox', { name: 'milk' }).click()
  await page.getByRole('checkbox', { name: 'eggs' }).click()
  await expect(page.getByRole('checkbox', { name: 'milk' })).toBeChecked()
  await expect(page.getByRole('checkbox', { name: 'eggs' })).toBeChecked()

  // Edit, then delete with Undo.
  await page.getByRole('button', { name: /^bread/ }).click()
  await page.getByLabel('Quantity').fill('2')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('× 2')).toBeVisible()

  await page.getByRole('button', { name: /^okra/ }).click()
  await page.getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByRole('checkbox', { name: 'okra' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByRole('checkbox', { name: 'okra' })).toBeVisible()

  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme })
    await expectNoViolations(page)
    await page.screenshot({ path: `screenshots/${info.project.name}-list-${scheme}.png` })
  }

  // "Browser restart": a fresh context that only carries what a real browser keeps on disk.
  const saved = await page.context().storageState({ indexedDB: true })
  const restarted = await browser.newContext({ storageState: saved, viewport: page.viewportSize() })
  const again = await restarted.newPage()
  await again.goto('/')
  await expect(again.getByLabel('Add an item')).toBeVisible()
  await expect(again.getByRole('checkbox', { name: 'okra' })).toBeVisible()
  await restarted.close()
})
