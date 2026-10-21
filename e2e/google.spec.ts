import { expect, test } from '@playwright/test'
import { SEED_CODE, resetEmulators, seedFamily } from './emulator'
import { checkBothThemes, joinWithCode } from './helpers'

test.beforeEach(resetEmulators)

test('A new Google user skips "Check your email", lands on onboarding and joins with a code', async ({
  page,
}) => {
  await seedFamily()
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeVisible()
  await checkBothThemes(page, 'google-signin')

  // The Auth emulator serves a fake Google account chooser in the pop-up.
  const popupOpened = page.waitForEvent('popup')
  await page.getByRole('button', { name: 'Continue with Google' }).click()
  const popup = await popupOpened
  // The chooser's script may attach its click handler after the page paints, so click until the
  // next step shows.
  const generate = popup.getByRole('button', { name: /auto-generate/i })
  await expect(async () => {
    await popup.getByText('Add new account').click({ timeout: 2000 })
    await expect(generate).toBeVisible({ timeout: 2000 })
  }).toPass({ timeout: 20_000 })
  await generate.click()
  await popup.getByRole('button', { name: /sign in with google/i }).click()

  await expect(page.getByRole('heading', { name: 'Check your email' })).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Set up your family' })).toBeVisible()
  await checkBothThemes(page, 'google-onboarding')

  await joinWithCode(page, SEED_CODE)
  await expect(page.getByLabel('Add an item')).toBeVisible()
})
