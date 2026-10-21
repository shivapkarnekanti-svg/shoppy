import { expect, test, type Locator, type Page } from '@playwright/test'
import { resetEmulators } from './emulator'
import { checkBothThemes, joinFamily } from './helpers'

// Requirement 001. Written against the final behaviour; the add box is wired up by the list screen.
test.beforeEach(resetEmulators)

const box = (page: Page) => page.getByLabel('Add an item')
const sheet = (page: Page) => page.getByRole('dialog', { name: /^Add \d+ items?\?$/ })
const row = (where: Page | Locator, name: RegExp | string) => where.getByRole('checkbox', { name })

/** Pastes text into the add box with a real paste event, line breaks included. */
async function paste(page: Page, text: string) {
  await box(page).focus()
  await box(page).evaluate((el, t) => {
    const data = new DataTransfer()
    data.setData('text/plain', t)
    el.dispatchEvent(
      new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }),
    )
  }, text)
}

async function withStores(page: Page) {
  await joinFamily(page, 'Ada')
  await page.getByRole('button', { name: 'Set up starter stores' }).click()
  // Headers like "Costco:" only parse once the stores have loaded.
  await expect(page.locator('.storecard', { hasText: 'Indian store' })).toBeVisible()
}

test('pasting a list with store headers adds every item after the preview', async ({
  page,
}, info) => {
  await withStores(page)
  await paste(page, 'Costco:\n2 milk\npalak\nIndian store:\n1 kg atta')
  await expect(sheet(page)).toBeVisible()
  await expect(sheet(page).getByRole('heading', { name: 'Add 3 items?' })).toBeVisible()
  await checkBothThemes(page, `${info.project.name}-paste-preview`)

  await sheet(page).getByRole('button', { name: 'Add 3 items' }).click()
  await expect(sheet(page)).toBeHidden()
  await expect(page.getByText('Added 3 items')).toBeVisible()
  await expect(box(page)).toHaveValue('')
  await expect(box(page)).toBeFocused()

  const costco = page.locator('section.group', { hasText: 'Costco' })
  const indian = page.locator('section.group', { hasText: 'Indian store' })
  await expect(row(costco, /^milk/)).toBeVisible()
  await expect(row(costco, /^palak/)).toBeVisible()
  await expect(row(indian, /^atta/)).toBeVisible()
})

test('typed commas open the preview, markers are stripped, 1,5 kg stays one item', async ({
  page,
}) => {
  await withStores(page)
  await box(page).fill('milk, eggs, 2 atta @indian')
  await box(page).press('Enter')
  await expect(sheet(page).getByRole('heading', { name: 'Add 3 items?' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(sheet(page)).toBeHidden()

  await box(page).fill('')
  await paste(page, '- [ ] milk\n1) eggs')
  await expect(sheet(page).getByText('milk', { exact: true })).toBeVisible()
  await expect(sheet(page).getByText('eggs', { exact: true })).toBeVisible()
  await page.keyboard.press('Escape')

  await box(page).fill('1,5 kg rice')
  await box(page).press('Enter')
  await expect(sheet(page)).toBeHidden()
  await expect(row(page, /rice/)).toHaveCount(1)
})

test('Cancel keeps the original text; remove and store change apply; over 30 is reported', async ({
  page,
}) => {
  await withStores(page)
  const text = 'milk\neggs\nbread'
  await paste(page, text)
  await sheet(page).getByRole('button', { name: 'Cancel' }).click()
  await expect(sheet(page)).toBeHidden()
  await expect(box(page)).toHaveValue(/milk[\s\S]*eggs[\s\S]*bread/)

  await paste(page, text)
  await sheet(page).getByRole('button', { name: 'Remove eggs' }).click()
  await sheet(page).getByLabel('Store for bread').selectOption({ label: 'Costco' })
  await sheet(page).getByRole('button', { name: 'Add 2 items' }).click()
  await expect(row(page.locator('section.group', { hasText: 'Costco' }), /^bread/)).toBeVisible()
  await expect(row(page, /^eggs/)).toHaveCount(0)

  const many = Array.from({ length: 31 }, (_, i) => `thing number ${i}`).join('\n')
  await paste(page, many)
  await expect(sheet(page).getByRole('heading', { name: 'Add 30 items?' })).toBeVisible()
  await expect(sheet(page).getByText('1 more not added. Paste them again after.')).toBeVisible()
})

test('items already on the list start unticked', async ({ page }) => {
  await withStores(page)
  await expect(page.locator('.storecard', { hasText: 'Costco' })).toBeVisible()
  await box(page).fill('milk @costco')
  await box(page).press('Enter')
  await expect(row(page, /^milk/)).toBeVisible()
  await paste(page, 'Costco:\nmilk\neggs')
  await expect(sheet(page).getByText('Already on the list')).toBeVisible()
  await expect(sheet(page).getByRole('button', { name: 'Add 1 item' })).toBeVisible()
})

test('works offline: the list updates at once', async ({ page, context }) => {
  await withStores(page)
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
  await context.setOffline(true)
  await paste(page, 'milk\neggs\nbread')
  await sheet(page).getByRole('button', { name: 'Add 3 items' }).click()
  await expect(row(page, /^milk/)).toBeVisible({ timeout: 1000 })
  await expect(row(page, /^eggs/)).toBeVisible({ timeout: 1000 })
  await expect(row(page, /^bread/)).toBeVisible({ timeout: 1000 })
  await context.setOffline(false)
})
