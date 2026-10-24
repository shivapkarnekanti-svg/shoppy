import { expect, test } from '@playwright/test'
import { resetEmulators } from './emulator'
import { checkBothThemes, joinFamily, openSettings } from './helpers'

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

test('item sheet: Move up / Move down reorder within the store (M1)', async ({ page }) => {
  await start(page)
  for (const name of ['aa', 'bb', 'cc']) await add(page, `${name} @costco`)
  const rows = page.getByRole('checkbox')
  await expect(rows).toHaveCount(3)

  await page.getByRole('button', { name: /^aa/ }).click()
  const sheet = page.getByRole('dialog')
  await expect(sheet.getByRole('button', { name: 'Move up' })).toBeDisabled()
  await sheet.getByRole('button', { name: 'Move down' }).click()
  await expect(rows.nth(1)).toHaveAccessibleName('aa')
  await sheet.getByRole('button', { name: 'Move down' }).click()
  await expect(rows.nth(2)).toHaveAccessibleName('aa')
  await expect(sheet.getByRole('button', { name: 'Move down' })).toBeDisabled()
  await sheet.getByRole('button', { name: 'Move up' }).click()
  await expect(rows.nth(1)).toHaveAccessibleName('aa')
  await checkBothThemes(page, 'item-sheet-shift')
})

test('Settings header shows the page name (L3)', async ({ page }) => {
  await start(page)
  await openSettings(page)
  await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible()
  await page.getByRole('button', { name: /^Stores/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Stores' })).toBeVisible()
  await expect(page.getByRole('heading', { level: 1, name: 'Shoppy' })).toHaveCount(0)
  await checkBothThemes(page, 'item-sheet-settings-title')
})

test('the first routed item says Shoppy will remember, once (M3c)', async ({ page }) => {
  await start(page)
  await add(page, 'dahi')
  const ask = page.getByRole('group', { name: 'Where do you buy dahi?' })
  await ask.getByRole('button', { name: /Costco/ }).click()
  await expect(page.getByText('Filed under Costco · Shoppy will remember')).toBeVisible()
  await page.getByRole('button', { name: 'Dismiss' }).click()

  await add(page, 'ghee')
  await page
    .getByRole('group', { name: 'Where do you buy ghee?' })
    .getByRole('button', { name: /Costco/ })
    .click()
  await expect(page.getByText(/Shoppy will remember/)).toHaveCount(0)
})

test('item sheet: Back closes only the sheet, and the Close button works', async ({ page }) => {
  await start(page)
  await add(page, 'palak @costco')
  const sheet = page.getByRole('dialog', { name: 'palak in Costco' })

  await page.getByRole('button', { name: /^palak/ }).click()
  await expect(sheet).toBeVisible()
  await page.goBack()
  await expect(sheet).toHaveCount(0)
  // Still in the app, on the list.
  await expect(page.getByLabel('Add an item')).toBeVisible()
  await expect(page.getByRole('checkbox', { name: 'palak' })).toBeVisible()

  await page.getByRole('button', { name: /^palak/ }).click()
  await expect(sheet).toBeVisible()
  await sheet.getByRole('button', { name: 'Close' }).click()
  await expect(sheet).toHaveCount(0)
  await expect(page.getByLabel('Add an item')).toBeVisible()
  // The sheet's history entry is gone, so one Back does not land on a stale page.
  expect(
    await page.evaluate(() => (history.state as { sheet?: string } | null)?.sheet),
  ).toBeUndefined()
})

test('item sheet: when the sheet is taller than the screen, Close stays on screen', async ({
  page,
}) => {
  await start(page)
  await add(page, 'palak @costco')
  await page.setViewportSize({ width: 390, height: 460 })
  await page.getByRole('button', { name: /^palak/ }).click()
  const sheet = page.getByRole('dialog', { name: 'palak in Costco' })
  await sheet.getByRole('button', { name: 'Delete' }).scrollIntoViewIfNeeded()
  await expect(sheet.getByRole('button', { name: 'Close' })).toBeInViewport()
  await sheet.getByRole('button', { name: 'Close' }).click()
  await expect(sheet).toHaveCount(0)
})

test('item sheet: pulling it down closes it; a short pull springs back', async ({ page }) => {
  await start(page)
  await add(page, 'palak @costco')
  await page.getByRole('button', { name: /^palak/ }).click()
  const sheet = page.getByRole('dialog', { name: 'palak in Costco' })
  const box = (await sheet.boundingBox())!
  const x = box.x + box.width / 2
  const y = box.y + 8

  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x, y + 30, { steps: 4 })
  await page.mouse.up()
  await expect(sheet).toBeVisible()

  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x, y + 260, { steps: 10 })
  await page.mouse.up()
  await expect(sheet).toHaveCount(0)
  await expect(page.getByRole('checkbox', { name: 'palak' })).not.toBeChecked()
})
