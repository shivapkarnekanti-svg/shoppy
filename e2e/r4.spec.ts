import { expect, test } from '@playwright/test'
import { resetEmulators } from './emulator'
import { checkBothThemes, joinFamily } from './helpers'

test.beforeEach(resetEmulators)

test('item sheet: move teaches the store, edit, keyboard, delete with Undo', async ({ page }) => {
  await joinFamily(page, 'Ada')
  await page.getByRole('button', { name: 'Set up starter stores' }).click()
  // `@costco` is only parsed once the stores have arrived, so wait for them first.
  await expect(page.getByRole('group', { name: 'Store cards' })).toContainText('Costco')
  const input = page.getByLabel('Add an item')
  await input.fill('palak @costco')
  await input.press('Enter')
  const rowButton = page.getByRole('button', { name: /^palak/ })
  await expect(rowButton).toBeVisible()

  // Opening focuses the sheet; the title names the item and its store; axe passes in both themes.
  await rowButton.click()
  const sheet = page.getByRole('dialog', { name: 'palak in Costco' })
  await expect(sheet).toBeVisible()
  await expect(sheet.locator(':focus')).toHaveCount(1)
  await checkBothThemes(page, 'r4-sheet')

  // Moving files the entry at the other store and teaches the item (no question asked).
  await sheet.getByRole('button', { name: /Indian store/ }).click()
  await expect(sheet).toHaveCount(0)
  await expect(page.getByRole('heading', { name: /Indian store/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Yes$/ })).toHaveCount(0)
  await expect(page.getByRole('button', { name: /^palak/ })).toBeFocused()
  await rowButton.click()
  await expect(
    page.getByRole('dialog', { name: 'palak in Indian store' }).getByText('Usually bought here'),
  ).toBeVisible()

  // Edit name and quantity inside the sheet.
  await page.getByRole('button', { name: 'Edit name / qty' }).click()
  await page.getByLabel('Quantity').fill('4')
  await checkBothThemes(page, 'r4-sheet-edit')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.locator('.qty', { hasText: /^×4$/ })).toBeVisible()

  // Escape closes and returns focus to the row.
  await rowButton.click()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(rowButton).toBeFocused()

  // "Any store", then delete with Undo (no confirm).
  await rowButton.click()
  await page.getByRole('dialog').getByRole('button', { name: 'Any store' }).click()
  await expect(page.getByRole('heading', { name: /No store/ })).toBeVisible()
  await rowButton.click()
  await page.getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByRole('checkbox', { name: 'palak' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByRole('checkbox', { name: 'palak' })).toBeVisible()
})
