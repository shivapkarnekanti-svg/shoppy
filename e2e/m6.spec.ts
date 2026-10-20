import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { allowEmail, deleteDocument, resetEmulators, uniqueEmail } from './emulator'
import { checkBothThemes, confirmEmail, createAccount, joinFamily, openSettings } from './helpers'

test.beforeEach(resetEmulators)

async function joinAsAdmin(page: Page) {
  const email = uniqueEmail('admin')
  await allowEmail(email, 'admin')
  await createAccount(page, email, 'Boss')
  await confirmEmail(page, email)
  await expect(page.getByLabel('Add an item')).toBeVisible()
}

const add = async (page: Page, text: string) => {
  await page.getByLabel('Add an item').fill(text)
  await page.getByRole('button', { name: 'Add', exact: true }).click()
}

test('any member manages stores, but sees no admin tools', async ({ page }, info) => {
  await joinFamily(page, 'John')
  await page.getByRole('button', { name: 'Set up starter stores' }).click()
  await openSettings(page)
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible()
  await page.getByRole('tab', { name: 'Family & account' }).click()
  await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Backup' })).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Family' })).toHaveCount(0)
  await page.getByRole('tab', { name: 'Stores' }).click()

  // Add, rename, emoji, recolor, reorder, hide, restore.
  await page.getByRole('button', { name: 'Add store' }).click()
  await page.getByLabel('New store name').fill('Safeway')
  await page.getByRole('button', { name: 'Create store' }).click()
  await page.getByRole('button', { name: 'Safeway', exact: true }).click()
  await page.getByLabel('Name of Safeway').fill('Safeway Market')
  await page.getByLabel('Name of Safeway').press('Enter')
  await expect(page.getByLabel('Name of Safeway Market')).toBeVisible()
  await page.getByLabel('Emoji for Safeway Market').fill('🛒')
  await page.getByLabel('Emoji for Safeway Market').blur()
  await expect(page.locator('.st-toggle').nth(3)).toContainText('🛒')
  await page
    .getByRole('group', { name: 'Color for Safeway Market' })
    .getByRole('button', { name: 'green' })
    .click()
  await expect(
    page
      .getByRole('group', { name: 'Color for Safeway Market' })
      .getByRole('button', { name: 'green' }),
  ).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: /^Move up Safeway Market/ }).click()
  await expect(page.locator('.st-toggle').nth(2)).toContainText('Safeway Market')
  await page.getByRole('button', { name: /^Hide store Safeway Market/ }).click()
  await expect(page.getByText('Hidden. Restore to use it again.')).toBeVisible()
  await page.getByRole('button', { name: /^Restore Safeway Market/ }).click()
  await expect(page.getByText('Hidden. Restore to use it again.')).toHaveCount(0)
  await checkBothThemes(page, `${info.project.name}-settings-member`)
})

test('admin exports, then restores a deleted entry and a missing one from the file', async ({
  page,
}, info) => {
  await joinAsAdmin(page)
  await page.getByRole('button', { name: 'Set up starter stores' }).click()
  await add(page, 'milk')
  await expect(page.getByRole('checkbox', { name: 'milk' })).toBeVisible()
  await add(page, 'eggs')
  await expect(page.getByRole('checkbox', { name: 'eggs' })).toBeVisible()

  await openSettings(page)
  await page.getByRole('tab', { name: 'Family & account' }).click()
  await expect(page.getByRole('heading', { name: 'Backup' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Family' })).toBeVisible()
  await expect(page.getByText('Last: never')).toBeVisible()
  await checkBothThemes(page, `${info.project.name}-settings-admin`)

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Download a backup' }).click(),
  ])
  const file = info.outputPath('backup.json')
  await download.saveAs(file)
  await expect(page.getByText('Last: today')).toBeVisible()
  const backup = JSON.parse(readFileSync(file, 'utf8')) as {
    stores: unknown[]
    entries: { id: string; displayText: string }[]
  }
  expect(backup.stores).toHaveLength(3)
  expect(backup.entries.map((e) => e.displayText).sort()).toEqual(['eggs', 'milk'])

  // Lose one entry from the list (soft delete) and wipe another from the database.
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await page.getByRole('button', { name: /^milk/ }).click()
  await page.getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByRole('checkbox', { name: 'milk' })).toHaveCount(0)
  const eggs = backup.entries.find((e) => e.displayText === 'eggs')!
  await deleteDocument(`families/family/entries/${eggs.id}`)
  await expect(page.getByRole('checkbox', { name: 'eggs' })).toHaveCount(0)

  await openSettings(page)
  await page.getByRole('tab', { name: 'Family & account' }).click()
  await page.getByLabel('Backup file').setInputFiles(file)
  await expect(page.getByRole('group', { name: 'Confirm import' })).toContainText('3 stores')
  await page.getByRole('button', { name: 'Import now' }).click()
  await expect(page.getByText('Import done.')).toBeVisible()
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await expect(page.getByRole('checkbox', { name: 'milk' })).toBeVisible()
  await expect(page.getByRole('checkbox', { name: 'eggs' })).toBeVisible()
})

test('admin refuses a file that is not a backup, and manages the allowlist', async ({ page }) => {
  await joinAsAdmin(page)
  await openSettings(page)
  await page.getByRole('tab', { name: 'Family & account' }).click()
  await page.getByLabel('Backup file').setInputFiles({
    name: 'nope.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"app":"other"}'),
  })
  await expect(page.getByText(/not a Shoppy backup/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Import now' })).toHaveCount(0)

  await page.getByLabel('Email to allow').fill('Guest@Example.com')
  await page.getByLabel('Their name').fill('Guest')
  await page.getByRole('button', { name: 'Allow this email' }).click()
  await expect(page.getByText('guest@example.com can now create an account.')).toBeVisible()
  page.once('dialog', (d) => void d.accept())
  await page.getByRole('button', { name: /Remove guest@example.com from the allowed list/ }).click()
  await expect(page.getByText('guest@example.com was removed.')).toBeVisible()
})

test('removing a member also takes them off the allowlist, so they cannot rejoin', async ({
  page,
  browser,
}) => {
  await joinAsAdmin(page)
  const guestContext = await browser.newContext({ viewport: page.viewportSize() })
  const guest = await guestContext.newPage()
  const email = await joinFamily(guest, 'Guest')

  await openSettings(page)
  await page.getByRole('tab', { name: 'Family & account' }).click()
  await expect(page.getByText(email)).toBeVisible()
  page.once('dialog', (d) => void d.accept())
  await page.getByRole('button', { name: /Remove member Guest/ }).click()
  await expect(page.getByText('Guest was removed.')).toBeVisible()
  await expect(page.getByText(email)).toHaveCount(0)

  // Their next load: no member doc, and they are no longer allowed to make one.
  await guest.reload()
  await expect(guest.getByRole('heading', { name: 'Not on the family list' })).toBeVisible({
    timeout: 15_000,
  })
  await guestContext.close()
})

test('reopening online with a saved list never shows the Offline banner', async ({ page }) => {
  await joinFamily(page, 'Ada')
  await page.getByRole('button', { name: 'Set up starter stores' }).click()
  await add(page, 'milk')
  await expect(page.getByRole('checkbox', { name: 'milk' })).toBeVisible()

  // Same data on the server and in the saved copy: nothing changes after the first answer.
  await page.reload()
  await expect(page.getByRole('checkbox', { name: 'milk' })).toBeVisible()
  await page.waitForTimeout(6000)
  await expect(page.getByText(/Offline\. Changes will sync/)).toHaveCount(0)
})
