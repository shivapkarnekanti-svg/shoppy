import { expect, test } from '@playwright/test'
import { resetEmulators } from './emulator'
import { checkBothThemes, joinFamily, openSettings } from './helpers'

test.beforeEach(resetEmulators)

test('a new device sees the welcome once, and Settings can show it again', async ({
  page,
}, info) => {
  await joinFamily(page, 'Ada')
  await page.getByRole('button', { name: 'Set up starter stores' }).click()
  // Reloading too early would lose the starter stores, which are written without waiting.
  await expect(page.getByRole('button', { name: 'Set up starter stores' })).toHaveCount(0)
  await expect(page.getByText('Synced')).toBeVisible()
  // Playwright marks the welcome as seen for every spec; this one starts as a fresh device.
  await page.evaluate(() => localStorage.removeItem('shoppy.welcomeSeen'))
  await page.reload()

  const welcome = page.getByRole('dialog', { name: 'Welcome to Shoppy' })
  await expect(welcome).toBeVisible()
  await checkBothThemes(page, `${info.project.name}-welcome`)
  await welcome.getByRole('button', { name: 'Got it' }).click()
  await expect(welcome).toHaveCount(0)

  await page.reload()
  await expect(page.getByLabel('Add an item')).toBeVisible()
  await expect(welcome).toHaveCount(0)

  await openSettings(page)
  await page.getByRole('button', { name: 'Show the welcome again' }).click()
  await expect(welcome).toBeVisible()
})
