import { expect, test, type Page } from '@playwright/test'
import { resetEmulators } from './emulator'
import { addItem, joinFamily } from './helpers'

test.beforeEach(resetEmulators)

async function withStores(page: Page) {
  await joinFamily(page, 'Ada')
  await page.getByRole('button', { name: 'Set up starter stores' }).click()
  await expect(page.locator('.storecard', { hasText: 'Indian store' })).toBeVisible()
}

const check = (page: Page, name: string) => page.getByRole('checkbox', { name, exact: true })
const sheet = (page: Page) => page.getByRole('dialog', { name: /^Add \d+ items?\?$/ })

async function openSets(page: Page) {
  await page.getByRole('button', { name: 'Account menu' }).click()
  await page.getByRole('menuitem', { name: 'Saved sets' }).click()
  await expect(page.getByRole('dialog', { name: 'Saved sets' })).toBeVisible()
}

test('a repeating item comes back once when it is due', async ({ page }) => {
  // The page clock starts real and is moved forward later; the server stamps are real time.
  await page.clock.install({ time: new Date() })
  await withStores(page)
  await addItem(page, 'milk @costco')
  await expect(check(page, 'milk')).toBeVisible()

  await page.getByRole('button', { name: 'milk details' }).click()
  const item = page.getByRole('dialog', { name: /milk/ })
  await item.getByRole('button', { name: 'Every week' }).click()
  await expect(item.getByRole('button', { name: 'Every week' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await item.getByRole('button', { name: 'Close' }).click()

  await page.getByRole('button', { name: 'Shop at Costco' }).click()
  await check(page, 'milk').click()
  await page.getByRole('button', { name: 'Done shopping' }).click()
  await page
    .getByRole('dialog', { name: 'Finish Costco trip?' })
    .getByRole('button', { name: 'Finish trip' })
    .click()
  await expect(check(page, 'milk')).toHaveCount(0)

  // Eight days later the item is due: it is added once, with a toast.
  await page.clock.setSystemTime(new Date(Date.now() + 8 * 86_400_000))
  await page.reload()
  await expect(page.getByText('Added 1 repeating item: milk')).toBeVisible({ timeout: 20_000 })
  await expect(check(page, 'milk')).toHaveCount(1)

  await page.reload()
  await expect(page.getByLabel('Add an item')).toBeVisible()
  await expect(check(page, 'milk')).toHaveCount(1)
  await expect(page.getByText(/repeating item/)).toHaveCount(0)
})

test('a saved set adds doubled quantities through the preview', async ({ page }) => {
  await withStores(page)
  await openSets(page)
  const sets = page.getByRole('dialog', { name: 'Saved sets' })
  await sets.getByRole('button', { name: 'New set' }).click()
  await page.getByRole('dialog').getByLabel('Name').fill('Basics')
  await page
    .getByRole('dialog')
    .getByLabel(/Items, one per line/)
    .fill('2 milk\nrice')
  await page.getByRole('dialog').getByRole('button', { name: 'Save', exact: true }).click()

  await page.getByRole('dialog').getByRole('button', { name: 'Basics 2 items' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Add ×2' }).click()
  await expect(sheet(page).getByRole('heading', { name: 'Add 2 items?' })).toBeVisible()
  await expect(sheet(page).locator('.lp-qty').first()).toContainText('4')
  await sheet(page).getByRole('button', { name: 'Add 2 items' }).click()
  await expect(page.getByRole('checkbox', { name: /^milk/ })).toBeVisible()
  await expect(page.getByRole('checkbox', { name: /^rice/ })).toBeVisible()
})

test('an AI answer can be saved as a set from the preview', async ({ page }) => {
  await withStores(page)
  await page.getByRole('button', { name: 'Ask AI', exact: true }).click()
  const ask = page.getByRole('dialog', { name: 'Ask AI' })
  await ask.getByLabel('What are you shopping for?').fill('breakfast')
  await ask.getByRole('button', { name: 'Ask', exact: true }).click()
  await expect(sheet(page).getByRole('heading', { name: 'Add 3 items?' })).toBeVisible()

  await sheet(page).getByRole('button', { name: 'Save as set' }).click()
  await sheet(page).getByLabel('Set name').fill('Breakfast')
  await sheet(page).getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByText('Saved as set')).toBeVisible()
  await sheet(page).getByRole('button', { name: 'Cancel' }).click()

  await openSets(page)
  await expect(page.getByRole('button', { name: 'Breakfast 3 items' })).toContainText('3 items')
})
