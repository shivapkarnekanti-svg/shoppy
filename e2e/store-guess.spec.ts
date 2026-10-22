import { expect, test } from '@playwright/test'
import { resetEmulators } from './emulator'
import { checkBothThemes, joinFamily } from './helpers'

test.beforeEach(resetEmulators)

test('an unknown item highlights the likely store but files only on a tap', async ({ page }) => {
  await joinFamily(page, 'Ada')
  await page.getByRole('button', { name: 'Set up starter stores' }).click()
  await expect(page.getByRole('group', { name: 'Store cards' })).toContainText('Indian store')
  const input = page.getByLabel('Add an item')

  await input.fill('moong dal @indian')
  await input.press('Enter')
  await expect(page.getByRole('region', { name: /Indian store/ })).toBeVisible()

  await input.fill('toor dal')
  await input.press('Enter')
  const ask = page.getByRole('group', { name: /Where do you buy toor dal/ })
  await expect(ask).toBeVisible()
  const likely = ask.getByRole('button', { name: /Indian store/ })
  await expect(likely).toHaveAttribute('data-guess', 'true')
  await expect(ask.locator('[data-guess]')).toHaveCount(1)
  await checkBothThemes(page, 'store-guess')
  // Nothing is filed by the guess alone.
  await expect(page.getByRole('region', { name: /Indian store/ })).not.toContainText('toor dal')

  // Tapping a different chip files there.
  await ask.getByRole('button', { name: /Costco/ }).click()
  await expect(page.getByRole('region', { name: /Costco/ })).toContainText('toor dal')

  // No overlap: no highlight.
  await input.fill('sandpaper')
  await input.press('Enter')
  const none = page.getByRole('group', { name: /Where do you buy sandpaper/ })
  await expect(none).toBeVisible()
  await expect(none.locator('[data-guess]')).toHaveCount(0)
})
