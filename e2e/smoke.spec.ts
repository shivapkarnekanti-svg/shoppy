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
  await expect(page.getByLabel('Add an item')).toBeVisible()

  // Seeded items file themselves; yogurt has no store, so it asks (and "Any store" keeps it unfiled).
  for (const name of ['milk', 'eggs', 'bread', 'okra', 'yogurt']) {
    await page.getByLabel('Add an item').fill(name)
    await page.getByRole('button', { name: 'Add', exact: true }).click()
    if (name === 'yogurt') await page.getByRole('button', { name: 'Any store' }).click()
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
  await expect(again.getByLabel('Add an item')).toBeVisible({ timeout: 15_000 })
  await expect(again.getByRole('checkbox', { name: 'okra' })).toBeVisible()
  await restarted.close()
})

test('routing: files known items, asks for unknown ones, learns, suggests, and overrides', async ({
  page,
}, info) => {
  const email = uniqueEmail('router')
  await allowEmail(email)
  await createAccount(page, email)
  await confirmEmail(page, email)
  await page.getByRole('button', { name: 'Set up starter stores' }).click()

  const add = async (text: string) => {
    await page.getByLabel('Add an item').fill(text)
    await page.getByRole('button', { name: 'Add', exact: true }).click()
  }
  const costco = page.getByRole('region', { name: /Costco/ })
  const indian = page.getByRole('region', { name: /Indian store/ })

  // Known items go straight to their store, with the quantity pulled out.
  await add('a dozen eggs')
  await expect(costco.getByRole('checkbox', { name: 'eggs' })).toBeVisible()
  await expect(costco.getByText('× a dozen')).toBeVisible()
  await add('2% milk')
  await expect(costco.getByRole('checkbox', { name: '2% milk' })).toBeVisible()

  // An item with no store asks once (the chip row), then remembers.
  await add('dahi')
  await expect(page.getByRole('heading', { name: 'Where do you buy dahi?' })).toBeVisible()
  await expectNoViolations(page)
  await page.screenshot({ path: `screenshots/${info.project.name}-store-chips-light.png` })
  await page.emulateMedia({ colorScheme: 'dark' })
  await expectNoViolations(page)
  await page.screenshot({ path: `screenshots/${info.project.name}-store-chips-dark.png` })
  await page.emulateMedia({ colorScheme: 'light' })
  await page
    .getByRole('group', { name: 'Stores' })
    .getByRole('button', { name: /Indian store/ })
    .click()
  await expect(indian.getByRole('checkbox', { name: 'dahi' })).toBeVisible()
  await add('dahi')
  await expect(page.getByRole('heading', { name: /Where do you buy/ })).toHaveCount(0)
  await expect(indian.getByRole('checkbox', { name: 'dahi' })).toHaveCount(2)

  // A typo is a suggestion, never filed silently.
  await add('okara')
  await expect(page.getByRole('heading', { name: /Did you mean okra/ })).toBeVisible()
  await page.getByRole('button', { name: 'Yes, okra' }).click()
  await expect(indian.getByRole('checkbox', { name: 'okara' })).toBeVisible()
  await add('okara')
  await expect(indian.getByRole('checkbox', { name: 'okara' })).toHaveCount(2)

  // A brand-new word asks, then routes by itself.
  await add('kale')
  await page
    .getByRole('group', { name: 'Stores' })
    .getByRole('button', { name: /Costco/ })
    .click()
  await add('kale')
  await expect(costco.getByRole('checkbox', { name: 'kale' })).toHaveCount(2)

  // Override one entry, then "Always".
  await add('bread')
  await page.getByRole('button', { name: /Change store for bread/ }).click()
  await page
    .getByRole('group', { name: 'Move bread to' })
    .getByRole('button', { name: /Costco/ })
    .click()
  await expect(costco.getByRole('checkbox', { name: 'bread' })).toBeVisible()
  await page.getByRole('button', { name: 'Yes' }).click()
  await add('bread')
  await expect(costco.getByRole('checkbox', { name: 'bread' })).toHaveCount(2)

  // Items & stores.
  await page.getByRole('button', { name: 'Items & stores' }).click()
  await expect(page.getByRole('heading', { name: 'Items & stores' })).toBeVisible()
  await page.locator('summary', { hasText: 'okra' }).click()
  await expect(page.getByText('okara', { exact: true })).toBeVisible()
  await page.getByLabel('Add a name for okra').fill('lady finger fry')
  await page.getByRole('button', { name: 'Add name' }).click()
  await expect(page.getByText('lady finger fry', { exact: true })).toBeVisible()
  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme })
    await expectNoViolations(page)
    await page.screenshot({ path: `screenshots/${info.project.name}-items-${scheme}.png` })
  }
  await page.getByRole('button', { name: 'Back to list' }).click()
  await expect(page.getByLabel('Add an item')).toBeVisible()
})
