import { expect, test, type Page } from '@playwright/test'
import { resetEmulators } from './emulator'
import {
  addItem,
  checkBothThemes,
  createFamily,
  joinFamily,
  openSettings,
  swipeDelete,
} from './helpers'

test.beforeEach(resetEmulators)

/** A new member with the starter stores (Costco, Trader Joe's, Indian store). */
async function start(page: Page, name = 'Ada') {
  await joinFamily(page, name)
  await page.getByRole('button', { name: 'Set up starter stores' }).click()
  await expect(page.getByRole('group', { name: 'Store cards' })).toBeVisible()
}

const region = (page: Page, store: RegExp) => page.getByRole('region', { name: store })

test('add never blocks: focus stays, a second add works, and a store chip files the row (#2)', async ({
  page,
}, info) => {
  await start(page)
  const input = page.getByLabel('Add an item')
  await input.fill('zzfoo')
  await input.press('Enter')
  await expect(input).toBeFocused()
  await expect(input).toBeEnabled()
  await input.fill('zzbar')
  await input.press('Enter')
  await expect(page.getByRole('checkbox', { name: 'zzbar' })).toBeVisible()

  const ask = page.getByRole('group', { name: 'Where do you buy zzfoo?' })
  await expect(ask).toBeVisible()
  await checkBothThemes(page, `${info.project.name}-ux-routed-row`)
  await ask.getByRole('button', { name: /Costco/ }).click()
  await expect(region(page, /Costco/).getByRole('checkbox', { name: 'zzfoo' })).toBeVisible()
})

test('a typo asks "Yes, …" and the row shows the canonical name (#5)', async ({ page }) => {
  await start(page)
  await addItem(page, 'okara')
  await page.getByRole('button', { name: 'Yes, okra' }).click()
  await expect(page.getByRole('checkbox', { name: 'okra' })).toBeVisible()
  await expect(page.getByRole('checkbox', { name: 'okara' })).toHaveCount(0)
})

test('adding the same item twice merges to ×2, and Undo restores the old quantity (#6)', async ({
  page,
}) => {
  await start(page)
  await addItem(page, 'milk')
  await expect(page.getByRole('checkbox', { name: 'milk' })).toBeVisible()
  await addItem(page, 'milk')
  await expect(page.getByRole('checkbox', { name: 'milk' })).toHaveCount(1)
  await expect(page.locator('.qty', { hasText: /^×2$/ })).toBeVisible()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.locator('.qty')).toHaveCount(0)
  await expect(page.getByRole('checkbox', { name: 'milk' })).toHaveCount(1)
})

test("@tj files at Trader Joe's; an unknown @store warns and stays out of the name (#7)", async ({
  page,
}) => {
  await start(page)
  await addItem(page, 'pears @tj')
  await expect(region(page, /Trader Joe/).getByRole('checkbox', { name: 'pears' })).toBeVisible()

  const input = page.getByLabel('Add an item')
  await input.fill('plums @xyz')
  const preview = page.getByRole('region', { name: 'Will add as' })
  await expect(preview).toContainText('No store “@xyz”')
  await expect(preview).toContainText('Not a store')
  await input.press('Enter')
  await expect(page.getByRole('checkbox', { name: 'plums' })).toBeVisible()
  await expect(page.getByText('@xyz')).toHaveCount(0)
})

test('the toast stays 6 s+, has Dismiss, and Move shows "Moved to …" with Undo (#9, #12)', async ({
  page,
}, info) => {
  await start(page)
  await addItem(page, 'milk')
  await page.getByRole('button', { name: /^milk/ }).click()
  await page
    .getByRole('dialog', { name: /milk/ })
    .getByRole('button', { name: /Trader Joe/ })
    .click()
  const toast = page.getByRole('status').filter({ hasText: /Moved to Trader Joe/ })
  await expect(toast).toBeVisible()
  await expect(toast.getByRole('button', { name: 'Undo' })).toBeVisible()
  await expect(region(page, /Trader Joe/).getByRole('checkbox', { name: 'milk' })).toBeVisible()
  // Hovering pauses the countdown while axe looks at it in both themes.
  await toast.hover()
  await checkBothThemes(page, `${info.project.name}-ux-toast`)
  await page.mouse.move(0, 0)
  await page.waitForTimeout(6000)
  await expect(toast).toBeVisible()
  await toast.getByRole('button', { name: 'Dismiss' }).click()
  await expect(toast).toHaveCount(0)
})

test('shopping mode: no delete, Done shopping always on, per-item move chips, trip toast (#1, #16, #10)', async ({
  page,
}, info) => {
  await start(page)
  for (const name of ['milk', 'eggs', 'bread @costco']) await addItem(page, name)
  await expect(region(page, /Costco/).getByRole('checkbox')).toHaveCount(3)
  await page.getByRole('button', { name: 'Shop at Costco' }).click()
  await expect(page.getByRole('heading', { level: 1, name: /Costco/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Delete/ })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Done shopping' })).toBeEnabled()
  await checkBothThemes(page, `${info.project.name}-ux-shop`)

  await page.getByRole('checkbox', { name: 'milk' }).click()
  await page.getByRole('button', { name: 'Done shopping' }).click()
  const sheet = page.getByRole('dialog', { name: 'Finish Costco trip?' })
  await expect(sheet).toBeVisible()
  await sheet.getByRole('group', { name: 'eggs' }).getByText('Move', { exact: true }).click()
  const chips = sheet.getByRole('radiogroup', { name: 'Move eggs to' })
  await expect(chips).toBeVisible()
  await chips.locator('label', { hasText: /Indian store/ }).click()
  await checkBothThemes(page, `${info.project.name}-ux-finish`)
  await sheet.getByRole('button', { name: 'Finish trip' }).click()

  await expect(page.getByText(/Costco trip done/)).toBeVisible()
  await expect(region(page, /Indian store/).getByRole('checkbox', { name: 'eggs' })).toBeVisible()
  await expect(region(page, /Costco/).getByRole('checkbox', { name: 'bread' })).toBeVisible()
  await expect(page.getByRole('checkbox', { name: 'milk' })).toHaveCount(0)
})

test('shopping mode: ticking the last item moves no row, the progress line says so (#003)', async ({
  page,
}) => {
  await start(page)
  for (const name of ['milk', 'eggs', 'bread @costco']) await addItem(page, name)
  await expect(region(page, /Costco/).getByRole('checkbox')).toHaveCount(3)
  await page.getByRole('button', { name: 'Shop at Costco' }).click()
  const rows = page.locator('.shoprow')
  await expect(rows).toHaveCount(3)
  const progress = page.getByTestId('trip-progress-text')
  await expect(progress).toHaveText('0 of 3 in cart')

  const top = async (i: number) => (await rows.nth(i).boundingBox())?.y
  const firstBefore = await top(0)
  const lastBefore = await top(2)

  const boxes = page.locator('.shoprow').getByRole('checkbox')
  for (let i = 0; i < 3; i++) await boxes.nth(i).click()

  await expect(progress).toHaveText('Everything is in the cart')
  await expect(page.locator('p.empty', { hasText: 'Everything is in the cart' })).toHaveCount(0)
  expect(await top(0)).toBe(firstBefore)
  expect(await top(2)).toBe(lastBefore)

  await boxes.nth(0).click()
  await expect(progress).toHaveText('2 of 3 in cart')
  expect(await top(0)).toBe(firstBefore)
  expect(await top(2)).toBe(lastBefore)
})

test('Forget this item removes it from the remembered items (#11)', async ({ page }) => {
  await start(page)
  await addItem(page, 'okra')
  await openSettings(page)
  await page.getByRole('button', { name: /Items the app remembers/ }).click()
  await page.locator('summary', { hasText: 'okra' }).click()
  page.once('dialog', (d) => void d.accept())
  await page.getByRole('button', { name: /^Forget this item/ }).click()
  await expect(page.locator('summary', { hasText: 'okra' })).toHaveCount(0)
})

test('the add bar sits at the bottom of the screen with one item (#13)', async ({ page }) => {
  await start(page)
  await addItem(page, 'milk')
  await expect(page.getByRole('checkbox', { name: 'milk' })).toBeVisible()
  await page.waitForTimeout(500)
  const box = await page.locator('.addbar').boundingBox()
  const height = page.viewportSize()?.height ?? 0
  expect(box).not.toBeNull()
  expect(height - ((box?.y ?? 0) + (box?.height ?? 0))).toBeLessThanOrEqual(8)
})

test('Clear list is a bottom sheet with Cancel focused and no "undo" copy (#25)', async ({
  page,
}) => {
  await start(page)
  await addItem(page, 'milk')
  await page.getByRole('button', { name: 'Account menu' }).click()
  await page.getByRole('menuitem', { name: 'Clear list' }).click()
  const dialog = page.getByRole('alertdialog')
  await expect(dialog).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused()
  expect(((await dialog.textContent()) ?? '').toLowerCase()).not.toContain('undo')
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await expect(dialog).toHaveCount(0)
})

test('settings: the emoji picker and the invite code (#26)', async ({ page }, info) => {
  await createFamily(page, 'Priya', 'Rao family')
  await page.getByRole('button', { name: 'Set up starter stores' }).click()
  await openSettings(page)
  await page.getByRole('button', { name: /^Stores/ }).click()
  await page.getByRole('button', { name: 'Costco', exact: true }).click()
  await expect(
    page.getByRole('radiogroup', { name: /Quick emoji choices for Costco/ }),
  ).toBeVisible()
  await checkBothThemes(page, `${info.project.name}-ux-emoji`)

  await page.getByRole('button', { name: 'Done' }).click()
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await page.getByRole('button', { name: 'Invite someone' }).click()
  const code = page.locator('.st-code')
  await expect(code).toHaveText(/^[A-Z2-9]{4} [A-Z2-9]{4} [A-Z2-9]{4}$/)
  expect((await code.textContent()) ?? '').not.toMatch(/[BS58]/)
  await checkBothThemes(page, `${info.project.name}-ux-invite`)
})

test('while filtered, an item open at another store moves here with its quantity; Undo puts it back', async ({
  page,
}) => {
  await start(page)
  await addItem(page, 'milk @costco')
  await expect(region(page, /Costco/).getByRole('checkbox', { name: 'milk' })).toBeVisible()
  await addItem(page, 'pears @tj')
  await expect(region(page, /Trader Joe/).getByRole('checkbox', { name: 'pears' })).toBeVisible()

  await page
    .getByRole('heading', { name: /Trader Joe/ })
    .getByRole('button')
    .click()
  await expect(region(page, /Costco/)).toHaveCount(0)
  await expect(page.getByLabel('Add an item')).toHaveAttribute(
    'placeholder',
    /^Add to Trader Joe.*, e.g. 2 milk$/,
  )
  await addItem(page, 'milk')
  const tj = region(page, /Trader Joe/)
  await expect(tj.getByRole('checkbox', { name: 'milk' })).toBeVisible()
  await expect(tj.locator('.qty', { hasText: /^×2$/ })).toBeVisible()
  await expect(
    page.getByRole('status').filter({ hasText: /Moved milk to Trader Joe.*now ×2/ }),
  ).toBeVisible()

  await page.getByRole('button', { name: 'Show all' }).click()
  await expect(page.getByRole('checkbox', { name: 'milk' })).toHaveCount(1)
  await expect(region(page, /Costco/)).toHaveCount(0)

  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(region(page, /Costco/).getByRole('checkbox', { name: 'milk' })).toBeVisible()
  await expect(page.locator('.qty')).toHaveCount(0)
})

test('while filtered, an @tag add to another store says where it went', async ({ page }) => {
  await start(page)
  await addItem(page, 'pears @tj')
  await page
    .getByRole('heading', { name: /Trader Joe/ })
    .getByRole('button')
    .click()
  await addItem(page, 'rice @costco')
  const toast = page.getByRole('status').filter({ hasText: /Added to Costco/ })
  await expect(toast).toBeVisible()
  await expect(toast.getByRole('button', { name: 'Change' })).toBeVisible()
  await expect(toast.getByRole('button', { name: 'Undo' })).toBeVisible()
})

test('the filter stays when its store has no rows, and Show all clears it', async ({ page }) => {
  await start(page)
  await addItem(page, 'pears @tj')
  await page
    .getByRole('heading', { name: /Trader Joe/ })
    .getByRole('button')
    .click()
  await swipeDelete(page, /^pears/)
  await expect(page.getByText(/Nothing at Trader Joe/)).toBeVisible()
  await expect(page.getByLabel('Add an item')).toHaveAttribute('placeholder', /^Add to Trader Joe/)
  await page.getByRole('button', { name: 'Show all' }).click()
  await expect(page.getByText(/Nothing at Trader Joe/)).toHaveCount(0)
})

test('tapping an empty store card shows the "Add items first" pill, which goes away', async ({
  page,
}, info) => {
  await start(page)
  const input = page.getByLabel('Add an item')
  await page.locator('.storecard', { hasText: 'Costco' }).click()
  const pill = page.locator('.storetip')
  await expect(pill).toHaveText('Add items first')
  await expect(
    page.getByRole('status').filter({ hasText: /Nothing for Costco yet/ }),
  ).toBeAttached()
  await expect(input).not.toBeFocused()
  // Not clipped by the scrolling card row.
  const tip = (await pill.boundingBox())!
  const row = (await page.locator('.storecards').boundingBox())!
  expect(tip.y).toBeGreaterThanOrEqual(row.y)
  await checkBothThemes(page, `${info.project.name}-ux-empty-tip`)

  await page.locator('.storecard', { hasText: "Trader Joe's" }).click()
  await expect(pill).toHaveCount(1)
  await expect(pill).toBeHidden({ timeout: 6000 })
})
