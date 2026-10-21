import { expect, test, type Page } from '@playwright/test'
import { resetEmulators } from './emulator'
import { expectNoViolations, joinFamily, openSettings } from './helpers'

test.beforeEach(resetEmulators)

const background = (page: Page) =>
  page.evaluate(() => getComputedStyle(document.body).backgroundColor)
const DARK = 'rgb(17, 17, 17)'
const LIGHT = 'rgb(255, 255, 255)'

async function openAppearance(page: Page) {
  await openSettings(page)
  await page.getByRole('tab', { name: /Family/ }).click()
  await expect(page.getByRole('radio', { name: 'Dark' })).toBeVisible()
}

test('Light and Dark override the phone setting, System default follows it, and it survives a reload', async ({
  page,
}) => {
  await joinFamily(page, 'Ada')
  await page.emulateMedia({ colorScheme: 'light' })
  await openAppearance(page)
  await expect(page.getByRole('radio', { name: 'System default' })).toBeChecked()
  expect(await background(page)).toBe(LIGHT)

  await page.getByRole('radio', { name: 'Dark' }).check()
  await expect.poll(() => background(page)).toBe(DARK)
  await expectNoViolations(page)

  await page.reload()
  // The page itself is dark before any screen is opened.
  await expect(
    page.getByLabel('Add an item').or(page.getByRole('heading', { name: 'Settings' })),
  ).toBeVisible()
  expect(await background(page)).toBe(DARK)
  expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe('dark')
  if (!(await page.getByRole('radio', { name: 'Dark' }).isVisible())) await openAppearance(page)
  await expect(page.getByRole('radio', { name: 'Dark' })).toBeChecked()

  await page.getByRole('radio', { name: 'Light' }).check()
  await page.emulateMedia({ colorScheme: 'dark' })
  await expect.poll(() => background(page)).toBe(LIGHT)
  await expectNoViolations(page)

  await page.getByRole('radio', { name: 'System default' }).check()
  await expect.poll(() => background(page)).toBe(DARK)
  await page.emulateMedia({ colorScheme: 'light' })
  await expect.poll(() => background(page)).toBe(LIGHT)
})
