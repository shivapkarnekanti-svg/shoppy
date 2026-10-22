import { expect, test, type Page } from '@playwright/test'
import {
  documentExists,
  familyByName,
  inviteCodeOf,
  resetEmulators,
  SEED_CODE,
  seedFamily,
  uidOf,
  uniqueEmail,
} from './emulator'
import {
  addItem,
  clickAndConfirm,
  spaced,
  confirmEmail,
  createAccount,
  createFamily,
  joinFamily,
  joinWithCode,
  openSettings,
} from './helpers'

test.beforeEach(resetEmulators)

async function openFamilyTab(page: Page) {
  await openSettings(page)
}

test('a new user creates a family and becomes its admin', async ({ page }) => {
  const email = await createFamily(page, 'Priya', 'Rao family')
  const { id, code } = await familyByName('Rao family')
  expect(code.length).toBeGreaterThanOrEqual(10)
  const uid = await uidOf(email)
  expect(await documentExists(`users/${uid}`)).toBe(true)
  expect(await documentExists(`families/${id}/members/${uid}`)).toBe(true)
  expect(await documentExists(`invites/${code}`)).toBe(true)

  // The admin sees the invite code and its controls.
  await openFamilyTab(page)
  // An admin cannot leave: a family always has one.
  await expect(page.getByRole('button', { name: 'Leave family' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Invite someone' }).click()
  await expect(page.getByText(spaced(code))).toBeVisible()
  await expect(page.getByRole('button', { name: 'Copy invite code' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Regenerate' })).toBeVisible()
})

test('a new user joins with an invite code and is a plain member', async ({ page }) => {
  const email = await joinFamily(page, 'Sam')
  const uid = await uidOf(email)
  expect(await documentExists(`users/${uid}`)).toBe(true)
  expect(await documentExists(`families/seed-family/members/${uid}`)).toBe(true)

  await openFamilyTab(page)
  await expect(page.getByRole('button', { name: 'Leave family' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Regenerate' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: /Backup/ })).toHaveCount(0)
})

test('a wrong invite code is refused and nothing is created', async ({ page }) => {
  await seedFamily()
  const email = uniqueEmail('wrong')
  await createAccount(page, email, 'Wren')
  await confirmEmail(page, email)
  await joinWithCode(page, 'ZZZZZZZZZZ')
  await expect(page.getByText('That invite code is not valid')).toBeVisible()
  await expect(page.getByLabel('Add an item')).toHaveCount(0)
  expect(await documentExists(`users/${await uidOf(email)}`)).toBe(false)

  // The user can still try again with the right code.
  await page.getByLabel('Invite code').fill(SEED_CODE)
  await page.getByRole('button', { name: /^Join/ }).last().click()
  await expect(page.getByLabel('Add an item')).toBeVisible()
})

test('a user in a family cannot create or join another', async ({ page }) => {
  await joinFamily(page, 'Sam')
  await page.reload()
  await expect(page.getByLabel('Add an item')).toBeVisible({ timeout: 15_000 })
  await expect(page.getByRole('heading', { name: 'Set up your family' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Create a family' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Join with code' })).toHaveCount(0)
  await openFamilyTab(page)
  await expect(page.getByRole('button', { name: 'Create a family' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Join with code' })).toHaveCount(0)
})

test('a member leaves, then rejoins with the code', async ({ page }) => {
  const email = await joinFamily(page, 'Sam')
  const uid = await uidOf(email)
  await openFamilyTab(page)
  await page.getByRole('button', { name: 'Leave family' }).click()
  const sheet = page.getByRole('alertdialog', { name: 'Leave this family?' })
  await expect(sheet.getByText("You'll stop seeing this family's list.")).toBeVisible()
  await expect(sheet.getByRole('button', { name: 'Cancel' })).toBeFocused()
  await sheet.getByRole('button', { name: 'Cancel' }).click()
  await expect(sheet).toHaveCount(0)
  await clickAndConfirm(page, page.getByRole('button', { name: 'Leave family' }))

  await expect(page.getByRole('heading', { name: 'Set up your family' })).toBeVisible({
    timeout: 15_000,
  })
  expect(await documentExists(`users/${uid}`)).toBe(false)
  expect(await documentExists(`families/seed-family/members/${uid}`)).toBe(false)

  await joinWithCode(page, SEED_CODE)
  await expect(page.getByLabel('Add an item')).toBeVisible()
  expect(await documentExists(`users/${uid}`)).toBe(true)
})

test('an admin removes a member, who may then choose a family again', async ({ page, browser }) => {
  await createFamily(page, 'Boss', 'Boss family')
  const code = await inviteCodeOf('Boss family')
  const guestContext = await browser.newContext({ viewport: page.viewportSize() })
  const guest = await guestContext.newPage()
  const email = await joinFamily(guest, 'Guest', code)
  const guestUid = await uidOf(email)

  await openFamilyTab(page)
  await page.getByRole('button', { name: /^People/ }).click()
  await expect(page.getByText(email)).toBeVisible()
  await clickAndConfirm(page, page.getByRole('button', { name: /Remove (member )?Guest/ }))
  await expect(page.getByText(email)).toHaveCount(0)
  expect(await documentExists(`users/${guestUid}`)).toBe(false)

  // Their next load: no users doc, so onboarding; they can rejoin with the code.
  await guest.reload()
  await expect(guest.getByRole('heading', { name: 'Set up your family' })).toBeVisible({
    timeout: 15_000,
  })
  await joinWithCode(guest, code)
  await expect(guest.getByLabel('Add an item')).toBeVisible()
  await guestContext.close()
})

test('two families are isolated from each other', async ({ page, browser }) => {
  await createFamily(page, 'Ann', 'Family A')
  await page.getByRole('button', { name: 'Set up starter stores' }).click()
  await addItem(page, 'milk')
  await expect(page.getByRole('checkbox', { name: 'milk' })).toBeVisible()

  const otherContext = await browser.newContext({ viewport: page.viewportSize() })
  const other = await otherContext.newPage()
  await createFamily(other, 'Ben', 'Family B')
  await other.getByRole('button', { name: 'Set up starter stores' }).click()
  await addItem(other, 'bananas @costco')
  await expect(other.getByRole('checkbox', { name: 'bananas' })).toBeVisible()

  // Neither sees the other's items, even after a reload (fresh server read).
  await expect(other.getByRole('checkbox', { name: 'milk' })).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole('checkbox', { name: 'milk' })).toBeVisible({ timeout: 15_000 })
  await expect(page.getByRole('checkbox', { name: 'bananas' })).toHaveCount(0)

  // Two different families with two different codes.
  const a = await familyByName('Family A')
  const b = await familyByName('Family B')
  expect(a.id).not.toBe(b.id)
  expect(a.code).not.toBe(b.code)
  await otherContext.close()
})

test('the admin is told when someone joins, and the notice clears once People is opened', async ({
  page,
  browser,
}) => {
  await createFamily(page, 'Boss', 'Boss family')
  const code = await inviteCodeOf('Boss family')
  await expect(page.locator('.avatar-dot')).toHaveCount(0)

  const guestContext = await browser.newContext({ viewport: page.viewportSize() })
  await joinFamily(await guestContext.newPage(), 'Guest', code)
  await guestContext.close()

  // The check runs at most every 6 hours; pretend it has been that long, then bring the app forward.
  await page.evaluate(() => {
    for (const k of Object.keys(localStorage))
      if (k.startsWith('shoppy.membersChecked.')) localStorage.removeItem(k)
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await expect(page.locator('.avatar-dot')).toBeVisible()

  await openSettings(page)
  await page.getByRole('button', { name: /^People/ }).click()
  await expect(page.getByText('Guest joined.')).toBeVisible()
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await expect(page.locator('.avatar-dot')).toHaveCount(0)
})
