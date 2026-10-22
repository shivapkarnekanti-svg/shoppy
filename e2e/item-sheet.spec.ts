import { expect, test } from '@playwright/test'
import { resetEmulators } from './emulator'
import { checkBothThemes, joinFamily } from './helpers'

test.beforeEach(resetEmulators)

async function start(page: import('@playwright/test').Page) {
  await joinFamily(page, 'Ada')
  await page.getByRole('button', { name: 'Set up starter stores' }).click()
  await expect(page.getByRole('group', { name: 'Store cards' })).toContainText('Costco')
}

async function add(page: import('@playwright/test').Page, text: string) {
  const input = page.getByLabel('Add an item')
  await input.fill(text)
  await input.press('Enter')
}

test('item sheet: Delete button removes the item with an Undo strip (H2)', async ({ page }) => {
  await start(page)
  await add(page, 'palak @costco')
  await page.getByRole('button', { name: /^palak/ }).click()
  const sheet = page.getByRole('dialog', { name: 'palak in Costco' })
  await checkBothThemes(page, 'item-sheet-delete')
  await sheet.getByRole('button', { name: 'Delete' }).click()
  await expect(sheet).toHaveCount(0)
  await expect(page.getByRole('checkbox', { name: 'palak' })).toHaveCount(0)
  await page.locator('.undo-btn').click()
  await expect(page.getByRole('checkbox', { name: 'palak' })).toBeVisible()
})
