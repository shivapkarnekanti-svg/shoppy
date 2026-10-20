import { expect, test } from '@playwright/test'
import { resetEmulators } from './emulator'
import { addItem, checkBothThemes, joinFamily } from './helpers'

test.beforeEach(resetEmulators)

test('home list and avatar menu pass axe in both themes', async ({ page }, info) => {
  await joinFamily(page, 'Ada')
  await page.getByRole('button', { name: 'Set up starter stores' }).click()
  await addItem(page, '2 atta @indian')
  await expect(page.getByRole('checkbox', { name: /^atta/ })).toBeVisible()
  await addItem(page, 'a dozen eggs')
  await expect(page.getByRole('checkbox', { name: /^eggs/ })).toBeVisible()
  await checkBothThemes(page, `${info.project.name}-home`)

  await page.getByRole('button', { name: 'Account menu' }).click()
  await expect(page.getByRole('menuitem', { name: 'Settings' })).toBeVisible()
  await checkBothThemes(page, `${info.project.name}-account-menu`)
})
