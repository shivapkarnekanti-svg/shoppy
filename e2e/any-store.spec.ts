import { expect, test } from '@playwright/test'
import { resetEmulators } from './emulator'
import { addItem, checkBothThemes, joinFamily } from './helpers'

test.beforeEach(resetEmulators)

const row = (page: import('@playwright/test').Page, name: string) =>
  page.getByRole('checkbox', { name, exact: true })

test('Any store items show in every store, tick everywhere and are not leftovers', async ({
  page,
}, info) => {
  await joinFamily(page, 'Ada')
  await page.getByRole('button', { name: 'Set up starter stores' }).click()
  await expect(page.getByRole('button', { name: 'Set up starter stores' })).toHaveCount(0)
  for (const name of ['milk', 'bread', 'palak']) await addItem(page, name)
  await expect(row(page, 'palak')).toBeVisible()

  // The unrouted item is filed under "Any store" on Home, with the same name as in the item sheet.
  await page.getByRole('button', { name: 'palak details' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Any store' }).click()
  await expect(page.getByRole('heading', { name: /Any store/ })).toBeVisible()
  await expect(page.getByRole('heading', { name: /No store/ })).toHaveCount(0)

  await page.getByRole('button', { name: 'Shop at Costco' }).click()
  const any = page.getByRole('region', { name: /Any store/ })
  await expect(any.getByRole('checkbox', { name: 'palak' })).toBeVisible()
  await checkBothThemes(page, `${info.project.name}-shop-any-store`)
  await any.getByRole('checkbox', { name: 'palak' }).click()
  await expect(row(page, 'palak')).toBeChecked()
  await page.getByRole('button', { name: 'Back to list' }).click()
  await expect(row(page, 'palak')).toBeChecked()

  // Same entry at the other store.
  await page.getByRole('button', { name: "Shop at Trader Joe's" }).click()
  await expect(
    page.getByRole('region', { name: /Any store/ }).getByRole('checkbox', { name: 'palak' }),
  ).toBeChecked()

  // Finishing clears it, and it was not offered as an unbought leftover.
  await page.getByRole('button', { name: 'Done shopping' }).click()
  const sheet = page.getByRole('dialog', { name: /Finish .* trip\?/ })
  await expect(sheet).toContainText('1 item in cart will be cleared')
  await sheet.getByRole('button', { name: 'Finish trip' }).click()
  await expect(row(page, 'palak')).toHaveCount(0)
})
