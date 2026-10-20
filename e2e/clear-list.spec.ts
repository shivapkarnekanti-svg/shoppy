import { expect, test } from '@playwright/test'
import { resetEmulators } from './emulator'
import { addItem, checkBothThemes, joinFamily } from './helpers'

test.beforeEach(resetEmulators)

test('checking an item keeps its place, and Clear list asks first and can be undone', async ({
  page,
}, info) => {
  await joinFamily(page, 'Ada')
  await page.getByRole('button', { name: 'Set up starter stores' }).click()
  for (const text of ['atta @indian', 'dal @indian', 'rice @indian']) await addItem(page, text)
  const boxes = page.locator('.group .row input.check')
  await expect(boxes).toHaveCount(3)
  const names = () => boxes.evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')))
  const before = await names()

  await page.getByRole('checkbox', { name: /^atta/ }).click()
  await expect(page.getByRole('checkbox', { name: /^atta/ })).toBeChecked()
  expect(await names()).toEqual(before)

  await page.getByRole('button', { name: 'Account menu' }).click()
  await page.getByRole('menuitem', { name: 'Clear list' }).click()
  const dialog = page.getByRole('alertdialog', { name: 'Clear the whole list?' })
  await expect(dialog).toContainText('all 3 items')
  await checkBothThemes(page, `${info.project.name}-clear-dialog`)

  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await expect(dialog).toBeHidden()
  await expect(boxes).toHaveCount(3)

  await page.getByRole('button', { name: 'Account menu' }).click()
  await page.getByRole('menuitem', { name: 'Clear list' }).click()
  await dialog.getByRole('button', { name: 'Clear list' }).click()
  await expect(boxes).toHaveCount(0)
  await expect(page.getByText('Cleared 3 items')).toBeVisible()

  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(boxes).toHaveCount(3)
  expect(await names()).toEqual(before)
  await expect(page.getByRole('checkbox', { name: /^atta/ })).toBeChecked()
})
