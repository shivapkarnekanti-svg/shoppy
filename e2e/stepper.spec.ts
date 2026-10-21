import { expect, test } from '@playwright/test'
import { resetEmulators } from './emulator'
import { addItem, joinFamily } from './helpers'

test.beforeEach(resetEmulators)

test('item sheet: − and + change the quantity at once and the sheet stays open', async ({
  page,
}) => {
  await joinFamily(page, 'Ada')
  await page.getByRole('button', { name: 'Set up starter stores' }).click()
  await addItem(page, 'milk @costco')
  await page.getByRole('button', { name: /^milk/ }).click()
  const sheet = page.getByRole('dialog')
  const group = sheet.getByRole('group', { name: 'Quantity of milk' })

  await expect(group.getByRole('button', { name: 'Less' })).toBeDisabled()
  await group.getByRole('button', { name: 'More' }).click()
  await group.getByRole('button', { name: 'More' }).click()
  await expect(group.locator('output')).toHaveText('×3')
  await expect(page.locator('.qty', { hasText: /^×3$/ })).toBeVisible()
  await group.getByRole('button', { name: 'Less' }).click()
  await expect(group.locator('output')).toHaveText('×2')
  await expect(sheet).toBeVisible()
})
