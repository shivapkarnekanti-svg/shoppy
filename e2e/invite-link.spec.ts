import { expect, test } from '@playwright/test'
import { resetEmulators, seedFamily, SEED_CODE, uniqueEmail } from './emulator'
import { confirmEmail, createAccount } from './helpers'

test.beforeEach(resetEmulators)

test('an invite link prefills the code, survives sign-up, and is removed from the address bar', async ({
  page,
}) => {
  await seedFamily()
  await page.goto(`/?join=${SEED_CODE}`)
  await expect(page).toHaveURL((u) => !u.search.includes('join'))

  const email = uniqueEmail('link')
  await createAccount(page, email, 'Linda')
  await confirmEmail(page, email)

  await expect(page.getByText('You have been invited')).toBeVisible()
  await expect(page.getByLabel('Invite code')).toHaveValue(SEED_CODE)
  await page.getByRole('button', { name: /^Join/ }).last().click()
  await expect(page.getByLabel('Add an item')).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('shoppy.pendingInvite'))).toBeNull()
})

test('the admin can show a QR code for the invite link', async ({ page }) => {
  await page.goto('/')
  const email = uniqueEmail('qr')
  await createAccount(page, email, 'Priya')
  await confirmEmail(page, email)
  await page.getByRole('button', { name: 'Create a family' }).click()
  await page.getByLabel('Family name').fill('Rao family')
  await page
    .getByRole('button', { name: /^Create/ })
    .last()
    .click()
  await page.getByRole('button', { name: 'Account menu' }).click()
  await page.getByRole('menuitem', { name: 'Settings' }).click()
  await page.getByRole('button', { name: 'Invite someone' }).click()
  await page.getByRole('button', { name: 'Show QR code' }).click()
  await expect(page.getByRole('img', { name: 'QR code for the invite link' })).toBeVisible()
})
