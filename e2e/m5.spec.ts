import { expect, test, type Page } from '@playwright/test'
import { resetEmulators } from './emulator'
import { addItem, checkBothThemes, joinFamily, readCounters } from './helpers'

test.beforeEach(resetEmulators)

const IPHONE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'

const note = (type: string, description: string) => {
  test.info().annotations.push({ type, description })
  console.log(`[m5] ${type}: ${description}`)
}

const row = (page: Page, name: string) => page.getByRole('checkbox', { name, exact: true })

async function seedStores(page: Page) {
  await page.getByRole('button', { name: 'Set up starter stores' }).click()
  await expect(page.getByRole('button', { name: 'Set up starter stores' })).toHaveCount(0)
}

/** Waits for the quiet "Syncing…" text to clear, i.e. the server has confirmed every write. */
const settled = (page: Page) =>
  expect(page.locator('.sync')).toContainText('Synced', { timeout: 15_000 })

test('a change on one phone shows on the other within 2 seconds', async ({ page, browser }) => {
  await joinFamily(page, 'Ada')
  const bo = await (await browser.newContext()).newPage()
  await joinFamily(bo, 'Bo')
  await seedStores(page)
  await expect(bo.getByRole('button', { name: 'Set up starter stores' })).toHaveCount(0)

  const timings: number[] = []
  const measure = async (act: () => Promise<void>, seen: () => Promise<void>) => {
    const started = Date.now()
    await act()
    await seen()
    timings.push(Date.now() - started)
  }

  // Add on Ada's phone, see it on Bo's.
  await page.getByLabel('Add an item').fill('milk')
  await measure(
    () => page.getByRole('button', { name: 'Add', exact: true }).click(),
    () => expect(row(bo, 'milk')).toBeVisible({ timeout: 2000 }),
  )
  // Check on Bo's phone, see it on Ada's.
  await measure(
    () => row(bo, 'milk').click(),
    () => expect(row(page, 'milk')).toBeChecked({ timeout: 2000 }),
  )
  // Edit on Ada's phone, see it on Bo's.
  await page.getByRole('button', { name: /^milk/ }).click()
  await page.getByRole('button', { name: 'Edit name / qty' }).click()
  await page.getByLabel('Quantity').fill('3')
  await measure(
    () => page.getByRole('button', { name: 'Save' }).click(),
    () => expect(bo.locator('.qty', { hasText: /^3$/ })).toBeVisible({ timeout: 2000 }),
  )
  // Delete on Bo's phone, gone from Ada's.
  await bo.getByRole('button', { name: /^milk/ }).click()
  await measure(
    () => bo.getByRole('button', { name: 'Delete' }).click(),
    () => expect(row(page, 'milk')).toHaveCount(0, { timeout: 2000 }),
  )

  note('sync-ms (add, check, edit, delete)', timings.join(', '))
  expect(Math.max(...timings)).toBeLessThan(2000)
})

test('offline: add, check and edit, reopen while offline, then sync with the other phone', async ({
  page,
  context,
  browser,
}, info) => {
  await joinFamily(page, 'Ada')
  const bo = await (await browser.newContext()).newPage()
  await joinFamily(bo, 'Bo')
  await seedStores(page)
  await addItem(page, 'milk')
  await expect(row(page, 'milk')).toBeVisible()
  await expect(row(bo, 'milk')).toBeVisible()
  await settled(page)
  // The app shell is cached by the service worker once it is active.
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))

  await context.setOffline(true)
  await expect(page.getByText(/Offline\. Changes will sync/)).toBeVisible()

  // 1. Offline: add, check and edit. The screen updates at once (nothing waits for the server).
  await page.getByRole('button', { name: 'Back to list' }).click()
  await addItem(page, 'eggs')
  await expect(row(page, 'eggs')).toBeVisible({ timeout: 1000 })
  await row(page, 'milk').click()
  await expect(row(page, 'milk')).toBeChecked({ timeout: 1000 })
  await page.getByRole('button', { name: /^eggs/ }).click()
  await page.getByRole('button', { name: 'Edit name / qty' }).click()
  await page.getByLabel('Quantity').fill('2')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.locator('.qty', { hasText: /^2$/ })).toBeVisible({ timeout: 1000 })
  // The checked item must not drop out of the list while offline (the 30-day filter).
  await expect(row(page, 'milk')).toBeVisible()
  await checkBothThemes(page, `${info.project.name}-offline`)

  // Meanwhile Bo (online) adds something.
  await addItem(bo, 'cheese')
  await expect(row(bo, 'cheese')).toBeVisible()

  // 2. Close the tab and reopen it, still offline: the list must still be there.
  await page.close()
  const again = await context.newPage()
  const started = Date.now()
  await again.goto('/')
  await expect(row(again, 'eggs')).toBeVisible({ timeout: 10_000 })
  note('reopen-offline-ms', String(Date.now() - started))
  await expect(again.locator('.qty', { hasText: /^2$/ })).toBeVisible()
  await expect(row(again, 'milk')).toBeChecked()
  await expect(again.getByText(/Offline\. Changes will sync/)).toBeVisible()
  await expect(again.getByRole('heading', { name: 'Sign in' })).toHaveCount(0)

  // 3. Back online: both phones agree.
  await context.setOffline(false)
  await expect(row(bo, 'eggs')).toBeVisible({ timeout: 30_000 })
  await expect(bo.locator('.qty', { hasText: /^2$/ })).toBeVisible()
  await expect(row(bo, 'milk')).toBeChecked()
  await expect(row(again, 'cheese')).toBeVisible({ timeout: 30_000 })
  await expect(again.getByText(/Offline\. Changes will sync/)).toHaveCount(0)
})

test('the same item added by two people, one offline, merges into one entry', async ({
  page,
  context,
  browser,
}, info) => {
  await joinFamily(page, 'Ada')
  const bo = await (await browser.newContext()).newPage()
  await joinFamily(bo, 'Bo')
  await seedStores(page)
  await expect(bo.getByRole('button', { name: 'Set up starter stores' })).toHaveCount(0)

  await context.setOffline(true)
  await expect(page.getByText(/Offline\. Changes will sync/)).toBeVisible()
  await addItem(page, 'milk')
  await expect(row(page, 'milk')).toBeVisible()
  await addItem(bo, '2 milk')
  await expect(row(bo, 'milk')).toBeVisible()
  // Offline, nothing can be merged yet: each phone only sees its own.
  await expect(row(page, 'milk')).toHaveCount(1)

  await context.setOffline(false)
  for (const phone of [page, bo]) {
    await expect(row(phone, 'milk')).toHaveCount(1, { timeout: 30_000 })
    await expect(phone.locator('.qty', { hasText: '2 + 1' })).toBeVisible()
  }
  await page.screenshot({ path: `screenshots/${info.project.name}-merged-duplicate.png` })

  // The merged entry is a normal entry: checking it works.
  await row(bo, 'milk').click()
  await expect(row(page, 'milk')).toBeChecked({ timeout: 2000 })
})

test('shopping mode: big targets, stable order, done shopping, wake lock, back button', async ({
  page,
}, info) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __wake: number }
    w.__wake = 0
    Object.defineProperty(navigator, 'wakeLock', {
      value: {
        request: async () => {
          w.__wake += 1
          return { release: async () => undefined }
        },
      },
    })
  })
  await joinFamily(page, 'Ada')
  await seedStores(page)
  for (const name of ['milk', 'eggs', 'bread']) await addItem(page, name)
  await expect(row(page, 'bread')).toBeVisible()

  await page.getByRole('button', { name: 'Shop at Costco' }).click()
  await expect(page.getByRole('heading', { level: 1, name: /Costco/ })).toBeVisible()
  // Only Costco's items; the bread (Trader Joe's) is not here.
  await expect(row(page, 'milk')).toBeVisible()
  await expect(row(page, 'eggs')).toBeVisible()
  await expect(row(page, 'bread')).toHaveCount(0)
  expect(
    await page.evaluate(() => (window as unknown as { __wake: number }).__wake),
  ).toBeGreaterThan(0)

  // Rows are at least 56 px tall and checkboxes at least 44 x 44.
  const rowBox = await page.locator('.shoprow').first().boundingBox()
  const boxBox = await row(page, 'milk').boundingBox()
  expect(rowBox?.height).toBeGreaterThanOrEqual(56)
  expect(boxBox?.width).toBeGreaterThanOrEqual(44)
  expect(boxBox?.height).toBeGreaterThanOrEqual(44)
  await checkBothThemes(page, `${info.project.name}-shop`)

  // Check: the row stays exactly where it was (no "In cart" section, no Undo message).
  await row(page, 'milk').click()
  await expect(row(page, 'milk')).toBeChecked()
  await expect(page.getByRole('region', { name: /In cart/ })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Undo' })).toHaveCount(0)
  await expect(page.locator('.shoprow').first().getByRole('checkbox')).toHaveAccessibleName('milk')
  // Tapping again unchecks it.
  await row(page, 'milk').click()
  await expect(row(page, 'milk')).not.toBeChecked()
  await row(page, 'milk').click()
  await expect(row(page, 'milk')).toBeChecked()

  // Delete has no Undo either.
  await page.getByRole('button', { name: 'Delete eggs' }).click()
  await expect(row(page, 'eggs')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Undo' })).toHaveCount(0)
  // Add eggs back from the list so the rest of the trip still has it.
  await page.getByRole('button', { name: 'Back to list' }).click()
  await addItem(page, 'eggs')
  await page.getByRole('button', { name: 'Shop at Costco' }).click()
  await expect(row(page, 'eggs')).toBeVisible()

  // Done shopping: a sheet asks about the unbought items, then Finish trip leaves the screen,
  // soft-deletes what was checked in one batch, and can be undone.
  await page.getByRole('button', { name: 'Done shopping' }).click()
  const sheet = page.getByRole('dialog', { name: 'Finish Costco trip?' })
  await expect(sheet).toBeVisible()
  await checkBothThemes(page, `${info.project.name}-finish-trip`)
  await sheet.getByRole('button', { name: 'Finish trip' }).click()
  await expect(page.getByLabel('Add an item')).toBeVisible()
  await expect(row(page, 'milk')).toHaveCount(0)
  await expect(row(page, 'eggs')).toBeVisible()
  await expect(page.getByText('Cleared 1 item')).toBeVisible()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(row(page, 'milk')).toBeChecked()

  // The back button leaves shopping mode instead of closing the app.
  await page.getByRole('button', { name: 'Shop at Costco' }).click()
  await expect(page.getByRole('heading', { level: 1, name: /Costco/ })).toBeVisible()
  await page.goBack()
  await expect(page.getByLabel('Add an item')).toBeVisible()
  // Reloading inside shopping mode comes back to shopping mode.
  await page.getByRole('button', { name: 'Shop at Costco' }).click()
  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: /Costco/ })).toBeVisible({
    timeout: 15_000,
  })
})

test('keyboard only: add, check, delete and undo, with focus always somewhere sensible', async ({
  page,
}) => {
  await joinFamily(page, 'Ada')
  await seedStores(page)
  const input = page.getByLabel('Add an item')

  await input.focus()
  await page.keyboard.type('milk')
  await page.keyboard.press('Enter')
  await expect(row(page, 'milk')).toBeVisible()
  await expect(input).toBeFocused() // ready to add the next thing

  await row(page, 'milk').focus()
  await page.keyboard.press('Space')
  await expect(row(page, 'milk')).toBeChecked()

  // Open the row with Enter: focus moves into the sheet; Escape closes it and focus returns to the row.
  const sheet = page.getByRole('dialog', { name: /milk/ })
  await page.getByRole('button', { name: /^milk/ }).focus()
  await page.keyboard.press('Enter')
  await expect(sheet).toBeVisible()
  await expect(sheet.locator(':focus')).toHaveCount(1)
  await page.keyboard.press('Escape')
  await expect(sheet).toHaveCount(0)
  await expect(page.getByRole('button', { name: /^milk/ })).toBeFocused()

  // Open again, Tab to Delete, Enter: focus returns to the add box.
  await page.keyboard.press('Enter')
  await expect(sheet).toBeVisible()
  await page.getByRole('button', { name: 'Delete' }).focus()
  await page.keyboard.press('Enter')
  await expect(row(page, 'milk')).toHaveCount(0)
  await expect(input).toBeFocused()

  // Undo with the keyboard: the restored row's checkbox gets focus.
  await page.getByRole('button', { name: 'Undo' }).focus()
  await page.keyboard.press('Enter')
  await expect(row(page, 'milk')).toBeFocused()
})

test('installable: manifest, icons, service worker, Android button and the iPhone hint', async ({
  page,
  browser,
}, info) => {
  await joinFamily(page, 'Ada')

  const res = await page.request.get('/manifest.webmanifest')
  expect(res.ok()).toBe(true)
  const manifest = (await res.json()) as {
    id: string
    name: string
    short_name: string
    start_url: string
    display: string
    icons: { src: string; sizes: string; purpose?: string }[]
  }
  expect(manifest).toMatchObject({
    id: '/',
    name: 'Shoppy',
    short_name: 'Shoppy',
    start_url: '/',
    display: 'standalone',
  })
  const has = (sizes: string, purpose: string) =>
    manifest.icons.some((i) => i.sizes === sizes && (i.purpose ?? 'any') === purpose)
  expect(has('192x192', 'any')).toBe(true)
  expect(has('512x512', 'any')).toBe(true)
  expect(has('512x512', 'maskable')).toBe(true)
  for (const icon of manifest.icons) {
    expect((await page.request.get(`/${icon.src}`)).ok()).toBe(true)
  }
  const apple = await page.locator('link[rel="apple-touch-icon"]').getAttribute('href')
  expect(apple).toBeTruthy()
  expect((await page.request.get(apple ?? '')).ok()).toBe(true)

  const sw = await page.evaluate(async () => (await navigator.serviceWorker.ready).active?.state)
  expect(sw).toBe('activated')

  // Android Chrome: our own Install button when the browser fires beforeinstallprompt.
  await page.evaluate(() => {
    const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
      prompt: async () => {
        ;(window as unknown as { __installPrompted: boolean }).__installPrompted = true
      },
    })
    window.dispatchEvent(event)
  })
  await expect(page.getByRole('button', { name: 'Install app' })).toBeVisible()
  await checkBothThemes(page, `${info.project.name}-install-android`)
  await page.getByRole('button', { name: 'Install app' }).click()
  expect(
    await page.evaluate(
      () => (window as unknown as { __installPrompted: boolean }).__installPrompted,
    ),
  ).toBe(true)

  // iPhone (Safari, not installed): a one-time Add to Home Screen hint.
  const iphone = await (await browser.newContext({ userAgent: IPHONE_UA })).newPage()
  await joinFamily(iphone, 'Bo')
  await expect(iphone.getByText(/Add to Home Screen/)).toBeVisible()
  await expect(iphone.getByText(/sign in once/)).toBeVisible()
  await checkBothThemes(iphone, `${info.project.name}-install-ios`)
  await iphone.getByRole('button', { name: 'Not now' }).click()
  await iphone.reload()
  await expect(iphone.getByLabel('Add an item')).toBeVisible({ timeout: 15_000 })
  await expect(iphone.getByText(/Add to Home Screen/)).toHaveCount(0)
})

test('speed: checking one item re-renders only that row; typical session read and write counts', async ({
  page,
}) => {
  await joinFamily(page, 'Ada')
  await seedStores(page)
  for (const name of ['milk', 'eggs', 'bread', 'cheese', 'okra']) await addItem(page, name)
  await expect(row(page, 'okra')).toBeVisible()
  await settled(page)

  const before = await readCounters(page)
  const milkId = (await row(page, 'milk').getAttribute('id'))?.replace('chk-', '')
  await row(page, 'milk').click()
  await expect(row(page, 'milk')).toBeChecked()
  await settled(page)
  await page.waitForTimeout(500) // the server's own confirmation arrives as a second snapshot
  const after = await readCounters(page)

  const rowKeys = Object.keys(after.renders).filter((k) => k.startsWith('row:'))
  expect(rowKeys.length).toBeGreaterThanOrEqual(5)
  for (const key of rowKeys) {
    const delta = (after.renders[key] ?? 0) - (before.renders[key] ?? 0)
    if (key === `row:${milkId}`) expect(delta, key).toBeGreaterThan(0)
    else expect(delta, key).toBe(0)
  }
  note(
    'row renders after one check',
    `milk +${(after.renders[`row:${milkId}`] ?? 0) - (before.renders[`row:${milkId}`] ?? 0)}, 4 other rows +0`,
  )

  // Typical session: 5 adds, 1 check so far; add a few more actions, then reload (a warm start).
  await page.getByRole('button', { name: /^eggs/ }).click()
  await page.getByRole('button', { name: 'Edit name / qty' }).click()
  await page.getByLabel('Quantity').fill('12')
  await page.getByRole('button', { name: 'Save' }).click()
  await settled(page)
  const session = await readCounters(page)
  note('session so far (reads, writes)', `${session.reads}, ${session.writes}`)

  await page.reload()
  await expect(row(page, 'eggs')).toBeVisible({ timeout: 15_000 })
  await settled(page)
  await page.waitForTimeout(1000)
  const warm = await readCounters(page)
  note('warm reopen (reads, writes)', `${warm.reads}, ${warm.writes}`)
  // A warm start reads far fewer documents than the whole list (6 stores/items/entries docs here).
  expect(warm.reads).toBeLessThan(20)
})
