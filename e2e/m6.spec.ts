import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import {
  deleteDocument,
  familyByName,
  documentExists,
  inviteCodeOf,
  resetEmulators,
  uniqueEmail,
} from './emulator'
import {
  checkBothThemes,
  spaced,
  confirmEmail,
  createAccount,
  clickAndConfirm,
  createFamily,
  joinFamily,
  joinWithCode,
  openSettings,
  swipeDelete,
} from './helpers'

const FAMILY = 'Boss family'

test.beforeEach(resetEmulators)

async function joinAsAdmin(page: Page) {
  await createFamily(page, 'Boss', FAMILY)
}

const add = async (page: Page, text: string) => {
  await page.getByLabel('Add an item').fill(text)
  await page.getByRole('button', { name: 'Add', exact: true }).click()
}

test('any member manages stores, but sees no admin tools', async ({ page }, info) => {
  await joinFamily(page, 'John')
  await page.getByRole('button', { name: 'Set up starter stores' }).click()
  await openSettings(page)
  await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible()
  await expect(page.getByRole('button', { name: /Backup/ })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Invite someone' })).toHaveCount(0)
  await page.getByRole('button', { name: /^Stores/ }).click()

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
  await expect(page.locator('.st-storebtn').nth(3)).toContainText('🛒')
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
  await expect(page.locator('.st-storebtn').nth(2)).toContainText('Safeway Market')
  await page.getByRole('button', { name: /^Hide store Safeway Market/ }).click()
  await expect(page.getByText('Hidden. Restore to use it again.')).toBeVisible()
  await page.getByRole('button', { name: /^Restore Safeway Market/ }).click()
  await expect(page.getByText('Hidden. Restore to use it again.')).toHaveCount(0)
  await checkBothThemes(page, `${info.project.name}-settings-member`)
})

test('admin exports, then restores a deleted entry and a missing one from the file', async ({
  page,
}, info) => {
  test.setTimeout(60_000) // many steps, plus axe and screenshots in both themes twice
  await joinAsAdmin(page)
  await page.getByRole('button', { name: 'Set up starter stores' }).click()
  await add(page, 'milk')
  await expect(page.getByRole('checkbox', { name: 'milk' })).toBeVisible()
  await add(page, 'eggs')
  await expect(page.getByRole('checkbox', { name: 'eggs' })).toBeVisible()

  await openSettings(page)
  await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible()
  await expect(
    page.getByRole('main').getByRole('heading', { level: 2, name: 'Settings' }),
  ).toBeVisible()
  await checkBothThemes(page, `${info.project.name}-settings-hub`)
  await page.getByRole('button', { name: /^Backup & restore/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Backup & restore' })).toBeVisible()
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
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await swipeDelete(page, /^milk/)
  await expect(page.getByRole('checkbox', { name: 'milk' })).toHaveCount(0)
  const eggs = backup.entries.find((e) => e.displayText === 'eggs')!
  await deleteDocument(`families/${(await familyByName(FAMILY)).id}/entries/${eggs.id}`)
  await expect(page.getByRole('checkbox', { name: 'eggs' })).toHaveCount(0)

  await openSettings(page)
  await page.getByRole('button', { name: /^Backup & restore/ }).click()
  await page.getByLabel('Backup file').setInputFiles(file)
  await expect(page.getByRole('group', { name: 'Confirm import' })).toContainText('3 stores')
  await page.getByRole('button', { name: 'Import now' }).click()
  await expect(page.getByText('Import done.')).toBeVisible()
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await expect(page.getByRole('checkbox', { name: 'milk' })).toBeVisible()
  await expect(page.getByRole('checkbox', { name: 'eggs' })).toBeVisible()
})

test('admin refuses a file that is not a backup, and regenerates the invite code', async ({
  page,
  browser,
}) => {
  await joinAsAdmin(page)
  await openSettings(page)
  await page.getByRole('button', { name: /^Backup & restore/ }).click()
  await page.getByLabel('Backup file').setInputFiles({
    name: 'nope.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"app":"other"}'),
  })
  await expect(page.getByText(/not a Shoppy backup/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Import now' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await page.getByRole('button', { name: 'Invite someone' }).click()

  const oldCode = await inviteCodeOf(FAMILY)
  await expect(page.getByText(spaced(oldCode))).toBeVisible()
  await clickAndConfirm(page, page.getByRole('button', { name: 'Regenerate' }))
  await expect.poll(() => inviteCodeOf(FAMILY)).not.toBe(oldCode)
  const newCode = await inviteCodeOf(FAMILY)
  await expect(page.getByText(spaced(newCode))).toBeVisible()
  expect(await documentExists(`invites/${oldCode}`)).toBe(false)
  expect(await documentExists(`invites/${newCode}`)).toBe(true)

  // The old code no longer works for a newcomer; the new one does.
  const newcomerContext = await browser.newContext({ viewport: page.viewportSize() })
  const newcomer = await newcomerContext.newPage()
  const email = uniqueEmail('late')
  await createAccount(newcomer, email, 'Late')
  await confirmEmail(newcomer, email)
  await joinWithCode(newcomer, oldCode)
  await expect(newcomer.getByText('That invite code is not valid')).toBeVisible()
  await newcomer.getByLabel('Invite code').fill(newCode)
  await newcomer.getByRole('button', { name: /^Join/ }).last().click()
  await expect(newcomer.getByLabel('Add an item')).toBeVisible()
  await newcomerContext.close()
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
