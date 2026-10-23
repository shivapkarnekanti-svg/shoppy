import { expect, test, type Page } from '@playwright/test'
import { resetEmulators } from './emulator'
import { checkBothThemes, joinFamily, openSettings } from './helpers'

// On the emulators the AI call returns a fixed reply after 300 ms.
test.beforeEach(resetEmulators)

const sheet = (page: Page) => page.getByRole('dialog', { name: /^Add \d+ items?\?$/ })
const consent = (page: Page) => page.getByRole('alertdialog', { name: 'Let AI help?' })
const box = (page: Page) => page.getByLabel('Add an item')
const add = (page: Page) => page.getByRole('button', { name: 'Add', exact: true })

async function start(page: Page) {
  await joinFamily(page, 'Ada')
  await page.getByRole('button', { name: 'Set up starter stores' }).click()
  await expect(page.locator('.storecard', { hasText: 'Indian store' })).toBeVisible()
}

test('a request in the one add box asks once, then opens the preview', async ({ page }, info) => {
  await start(page)
  await expect(page.getByRole('button', { name: 'Ask AI' })).toHaveCount(0)

  await box(page).fill('breakfast for two')
  await add(page).click()
  await expect(consent(page)).toBeVisible()
  await expect(consent(page)).toContainText('Your words and store names are sent to Google')
  await checkBothThemes(page, `${info.project.name}-ai-consent`)
  await consent(page).getByRole('button', { name: 'Allow' }).click()

  await expect(sheet(page).getByRole('heading', { name: 'Add 3 items?' })).toBeVisible()
  await sheet(page).getByRole('button', { name: 'Add 3 items' }).click()
  await expect(sheet(page)).toBeHidden()
  await expect(page.getByRole('checkbox', { name: /^milk/ })).toBeVisible()
  await expect(page.getByRole('checkbox', { name: /^rice/ })).toBeVisible()
  await expect(page.getByRole('checkbox', { name: /^bananas/ })).toBeVisible()

  // Allowed once: the next request goes straight to the preview.
  // Skip the 5 s gap between asks.
  await page.evaluate(() => localStorage.removeItem('shoppy.ai.asks'))
  await box(page).fill('lunch for four')
  await add(page).click()
  await expect(consent(page)).toHaveCount(0)
  await expect(sheet(page)).toBeVisible()
})

test('a plain item adds at once with no dialog and no AI', async ({ page }) => {
  await start(page)
  await box(page).fill('milk')
  await add(page).click()
  await expect(page.getByRole('checkbox', { name: /^milk/ })).toBeVisible()
  await expect(consent(page)).toHaveCount(0)
  await expect(sheet(page)).toHaveCount(0)
})

test('Not now adds the text as typed and never asks again', async ({ page }) => {
  await start(page)
  await box(page).fill('breakfast for two')
  await add(page).click()
  await consent(page).getByRole('button', { name: 'Not now' }).click()
  await expect(page.getByRole('checkbox', { name: /^breakfast for two/ })).toBeVisible()
  await expect(sheet(page)).toHaveCount(0)

  await box(page).fill('lunch for four')
  await add(page).click()
  await expect(page.getByRole('checkbox', { name: /^lunch for four/ })).toBeVisible()
  await expect(consent(page)).toHaveCount(0)
})

test('the AI help switch in Settings turns the helper on and off', async ({ page }) => {
  await start(page)
  await openSettings(page)
  const help = page.getByRole('switch', { name: /AI help/ })
  await expect(help).not.toBeChecked()
  await help.check()
  await expect(help).toBeChecked()
  await page.reload()
  await openSettings(page)
  await expect(page.getByRole('switch', { name: /AI help/ })).toBeChecked()
  await page.getByRole('switch', { name: /AI help/ }).uncheck()
  await page.getByRole('button', { name: 'Back', exact: true }).click()

  // Off: the request is added as typed, with no dialog.
  await box(page).fill('breakfast for two')
  await add(page).click()
  await expect(page.getByRole('checkbox', { name: /^breakfast for two/ })).toBeVisible()
  await expect(consent(page)).toHaveCount(0)
})
