import { expect, test, type Page } from '@playwright/test'
import { resetEmulators } from './emulator'
import { checkBothThemes, joinFamily } from './helpers'

// On the emulators the AI call returns a fixed reply after 300 ms.
test.beforeEach(resetEmulators)

const sheet = (page: Page) => page.getByRole('dialog', { name: /^Add \d+ items?\?$/ })

test('Ask AI turns a request into a preview, and confirming adds the items', async ({
  page,
}, info) => {
  await joinFamily(page, 'Ada')
  await page.getByRole('button', { name: 'Set up starter stores' }).click()
  await expect(page.locator('.storecard', { hasText: 'Indian store' })).toBeVisible()

  await page.getByRole('button', { name: 'Ask AI', exact: true }).click()
  const ask = page.getByRole('dialog', { name: 'Ask AI' })
  await expect(ask).toBeVisible()
  await checkBothThemes(page, `${info.project.name}-ai-sheet`)
  await ask.getByLabel('What are you shopping for?').fill('breakfast for two')
  await ask.getByRole('button', { name: 'Ask', exact: true }).click()

  await expect(sheet(page).getByRole('heading', { name: 'Add 3 items?' })).toBeVisible()
  await sheet(page).getByRole('button', { name: 'Add 3 items' }).click()
  await expect(sheet(page)).toBeHidden()
  await expect(page.getByRole('checkbox', { name: /^milk/ })).toBeVisible()
  await expect(page.getByRole('checkbox', { name: /^rice/ })).toBeVisible()
  await expect(page.getByRole('checkbox', { name: /^bananas/ })).toBeVisible()
})
