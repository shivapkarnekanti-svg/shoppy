import { expect, test, type Page } from '@playwright/test'
import { documentExists, familyByName, resetEmulators, uidOf } from './emulator'
import {
  addItem,
  createAccount,
  createFamily,
  joinFamily,
  joinWithCode,
  confirmEmail,
  openSettings,
} from './helpers'

test.beforeEach(resetEmulators)

const PASSWORD = 'correct-horse-battery'

async function openDelete(page: Page) {
  await openSettings(page)
  await page.getByRole('button', { name: 'Delete account' }).click()
  const sheet = page.getByRole('alertdialog', { name: 'Delete your account?' })
  await expect(sheet.getByRole('button', { name: 'Cancel' })).toBeFocused()
  return sheet
}

test('a member deletes their account, lands on sign-in, and can sign up again with the same email', async ({
  page,
}) => {
  const email = await joinFamily(page, 'Sam')
  const uid = await uidOf(email)
  await addItem(page, 'milk')

  const sheet = await openDelete(page)
  await expect(sheet.getByText('This cannot be undone.')).toBeVisible()
  await sheet.getByRole('button', { name: 'Cancel' }).click()
  await expect(sheet).toHaveCount(0)

  await openDelete(page)
  await page.getByLabel('Your password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Delete my account' }).click()
  await expect(page.getByRole('button', { name: 'Continue with email' })).toBeVisible({
    timeout: 20_000,
  })
  expect(await documentExists(`users/${uid}`)).toBe(false)
  expect(await documentExists(`families/seed-family/members/${uid}`)).toBe(false)
  // The family keeps its data.
  expect(await documentExists('families/seed-family')).toBe(true)

  await createAccount(page, email, 'Sam')
  await confirmEmail(page, email)
  await expect(page.getByRole('heading', { name: 'Set up your family' })).toBeVisible()
})

test('a wrong password changes nothing', async ({ page }) => {
  const email = await joinFamily(page, 'Sam')
  const uid = await uidOf(email)
  await openDelete(page)
  await page.getByLabel('Your password').fill('not-the-password')
  await page.getByRole('button', { name: 'Delete my account' }).click()
  await expect(page.getByRole('alert')).toHaveText('Wrong password.')
  expect(await documentExists(`users/${uid}`)).toBe(true)
  expect(await documentExists(`families/seed-family/members/${uid}`)).toBe(true)
})

test('a sole admin deletes the whole family', async ({ page }) => {
  const email = await createFamily(page, 'Priya', 'Gone family')
  const { id, code } = await familyByName('Gone family')
  const uid = await uidOf(email)
  await addItem(page, 'milk')

  const sheet = await openDelete(page)
  await expect(sheet.getByText(/whole family is erased/)).toBeVisible()
  await page.getByLabel('Your password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Delete my account' }).click()
  await expect(page.getByRole('button', { name: 'Continue with email' })).toBeVisible({
    timeout: 20_000,
  })
  expect(await documentExists(`families/${id}`)).toBe(false)
  expect(await documentExists(`families/${id}/members/${uid}`)).toBe(false)
  expect(await documentExists(`invites/${code}`)).toBe(false)
  expect(await documentExists(`users/${uid}`)).toBe(false)
})

test('an admin with another member is blocked', async ({ page, browser }) => {
  const email = await createFamily(page, 'Priya', 'Busy family')
  const { id, code } = await familyByName('Busy family')
  const uid = await uidOf(email)

  const other = await browser.newContext()
  const p2 = await other.newPage()
  await createAccount(p2, 'guest-delete@example.com', 'Guest')
  await confirmEmail(p2, 'guest-delete@example.com')
  await joinWithCode(p2, code)
  await expect(p2.getByLabel('Add an item')).toBeVisible()
  await other.close()

  await openSettings(page)
  await expect(page.getByRole('button', { name: /^People\s*2/ })).toBeVisible()
  await page.getByRole('button', { name: 'Delete account' }).click()
  const sheet = page.getByRole('alertdialog', { name: 'Delete your account?' })
  await expect(sheet.getByText(/Remove the other members first/)).toBeVisible()
  await expect(sheet.getByRole('button', { name: 'Delete my account' })).toHaveCount(0)
  expect(await documentExists(`families/${id}/members/${uid}`)).toBe(true)
})
