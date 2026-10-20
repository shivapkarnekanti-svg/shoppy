import { expect, test } from '@playwright/test'
import { resetEmulators } from './emulator'
import { checkBothThemes, joinFamily } from './helpers'

test.beforeEach(resetEmulators)

test('add flow: @store, preview, suggestions and due-again chips', async ({ page }) => {
  await joinFamily(page, 'Ada')
  await page.getByRole('button', { name: 'Set up starter stores' }).click()
  const input = page.getByLabel('Add an item')
  const preview = page.getByRole('region', { name: 'Will add as' })

  // The preview shows what the text becomes; "@indian" picks the store without asking.
  await input.fill('2 atta @indian')
  await expect(preview).toContainText('2')
  await expect(preview).toContainText('atta')
  await expect(preview).toContainText('Indian store')
  await checkBothThemes(page, 'r3-preview')
  await input.press('Enter')
  await expect(page.getByRole('checkbox', { name: /^atta/ })).toBeVisible()
  await expect(page.getByRole('heading', { name: /Indian store/ })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Where do you buy' })).toHaveCount(0)
  // Enter adds and keeps focus.
  await expect(input).toBeFocused()
  await expect(input).toHaveValue('')

  // The item is remembered: typing part of its name suggests it with its store.
  await input.fill('att')
  const suggestions = page.getByRole('region', { name: 'Suggestions' })
  await expect(suggestions).toContainText('atta')
  await expect(suggestions).toContainText('Indian store')
  await suggestions.getByRole('button', { name: /atta/ }).click()
  await expect(input).toHaveValue('atta')

  // The store chip on the preview can pick another store.
  await preview.getByRole('button', { name: /Store/ }).click()
  await preview.getByRole('button', { name: /Costco/ }).click()
  await expect(preview).toContainText('Costco')
  await input.press('Enter')
  await expect(page.getByRole('heading', { name: /Costco/ })).toBeVisible()

  // Checked off and not on the list now: it shows as "Due again".
  const open = page.getByRole('checkbox', { name: /^atta/, checked: false })
  await open.first().click()
  await expect(open).toHaveCount(1)
  await open.first().click()
  await expect(open).toHaveCount(0)
  const due = page.getByRole('group', { name: 'Due again' })
  await expect(due).toContainText('atta')
  await due.getByRole('button', { name: /atta/ }).click()
  await expect(due).toHaveCount(0)
})
