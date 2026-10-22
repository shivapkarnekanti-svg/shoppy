import { expect, test } from '@playwright/test'
import { resetEmulators } from './emulator'
import { checkBothThemes, joinFamily, openSettings } from './helpers'

test.beforeEach(resetEmulators)

test('a new family picks a country and stores, then a new device gets the tour once', async ({
  page,
}, info) => {
  await joinFamily(page, 'Ada')

  // Country first; India offers its own chains and starts with its own picks.
  await page.getByLabel('Country').selectOption('IN')
  await expect(page.getByRole('checkbox', { name: /DMart/ })).toBeChecked()
  await expect(page.getByRole('checkbox', { name: /Costco/ })).toHaveCount(0)
  await page.getByLabel('Country').selectOption('US')
  await page.getByRole('checkbox', { name: /Target/ }).check()
  await page.getByRole('button', { name: 'Set up starter stores' }).click()
  // Reloading too early would lose the stores, which are written without waiting.
  await expect(page.getByRole('button', { name: 'Set up starter stores' })).toHaveCount(0)
  await expect(page.getByText('Synced')).toBeVisible()
  await expect(page.getByRole('group', { name: 'Store cards' })).toContainText('Target')
  // Playwright marks the tour as seen for every spec; this one starts as a fresh device.
  await page.evaluate(() => localStorage.removeItem('shoppy.welcomeSeen'))
  await page.reload()

  const tour = page.getByRole('dialog', { name: 'Welcome to Shoppy' })
  await expect(tour).toBeVisible()
  await checkBothThemes(page, `${info.project.name}-tour`)
  await tour.getByRole('button', { name: 'Start' }).click()
  const step = page.getByRole('dialog', { name: 'Add items fast' })
  await expect(step).toBeVisible()
  await step.getByRole('button', { name: 'Back' }).click()
  await expect(tour).toBeVisible()
  await tour.getByRole('button', { name: 'Start' }).click()
  for (const name of ['Add items fast', 'Your stores', 'Work the list']) {
    await page.getByRole('dialog', { name }).getByRole('button', { name: 'Next' }).click()
  }
  const lastStep = page.getByRole('dialog', { name: 'Family, stores and backup' })
  await expect(lastStep).toBeVisible()
  await lastStep.getByRole('button', { name: 'Got it' }).click()
  await expect(lastStep).toHaveCount(0)

  await page.reload()
  await expect(page.getByLabel('Add an item')).toBeVisible()
  await expect(tour).toHaveCount(0)

  await openSettings(page)
  await page.getByRole('button', { name: 'Show the welcome again' }).click()
  await expect(tour).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(tour).toHaveCount(0)
})
