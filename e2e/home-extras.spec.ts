import { expect, test, type Page } from '@playwright/test'
import { resetEmulators } from './emulator'
import { addItem, checkBothThemes, joinFamily, secondPhone } from './helpers'

test.beforeEach(resetEmulators)

/** A new member with the starter stores (Costco, Trader Joe's, Indian store). */
async function start(page: Page, name = 'Ada') {
  await joinFamily(page, name)
  await page.getByRole('button', { name: 'Set up starter stores' }).click()
  await expect(page.getByRole('group', { name: 'Store cards' })).toBeVisible()
}

const region = (page: Page, store: RegExp) => page.getByRole('region', { name: store })
const check = (page: Page, name: string) => page.getByRole('checkbox', { name, exact: true })

async function twoStores(page: Page) {
  await addItem(page, 'milk @costco')
  await expect(region(page, /Costco/).getByRole('checkbox', { name: 'milk' })).toBeVisible()
  await addItem(page, 'pears @tj')
  await expect(region(page, /Trader Joe/).getByRole('checkbox', { name: 'pears' })).toBeVisible()
}

test('tapping a store heading shows only that store, adds land there, and Show all clears it (#1)', async ({
  page,
}, info) => {
  await start(page)
  await twoStores(page)

  await expect(page.getByRole('group', { name: 'Show only' })).toHaveCount(0)
  const heading = page.getByRole('heading', { name: /Costco/ }).getByRole('button')
  await expect(heading).toHaveAttribute('aria-pressed', 'false')
  await heading.click()
  await expect(heading).toHaveAttribute('aria-pressed', 'true')
  await expect(region(page, /Costco/)).toBeVisible()
  await expect(region(page, /Trader Joe/)).toHaveCount(0)
  // The Costco card stays lit at the top; the others dim but still open Shop.
  await expect(page.locator('.storecard.picked')).toHaveCount(1)
  await expect(page.locator('.storecard.picked')).toContainText('Costco')

  // No @store: the add goes to the filtered store.
  await addItem(page, 'rice')
  await expect(region(page, /Costco/).getByRole('checkbox', { name: 'rice' })).toBeVisible()
  await checkBothThemes(page, `${info.project.name}-home-filter`)

  await page.getByRole('button', { name: 'Show all' }).click()
  await expect(region(page, /Trader Joe/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Show all' })).toHaveCount(0)
  await expect(page.locator('.storecard.picked')).toHaveCount(0)
  await expect(heading).toBeFocused()
})

test('Send hands the open items to the share sheet (#21)', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value: (data: { text: string }) => {
        ;(window as unknown as { __shared: string }).__shared = data.text
        return Promise.resolve()
      },
    })
  })
  await start(page)
  await addItem(page, '2 milk @costco')
  await expect(check(page, 'milk')).toBeVisible()
  await addItem(page, 'rice @costco')
  await expect(check(page, 'rice')).toBeVisible()
  await addItem(page, 'eggs @costco')
  await expect(check(page, 'eggs')).toBeVisible()
  await check(page, 'eggs').click()

  await page.getByRole('button', { name: /^Send .*Costco.* list$/ }).click()
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { __shared?: string }).__shared))
    .toMatch(/^.*Costco.* \(2\)\n- 2 milk\n- rice$/)
})

test('Send copies and says Copied when there is no share sheet (#21)', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'share', { configurable: true, value: undefined })
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: (t: string) => {
          ;(window as unknown as { __copied: string }).__copied = t
          return Promise.resolve()
        },
      },
    })
  })
  await start(page)
  await addItem(page, 'rice @costco')
  await expect(check(page, 'rice')).toBeVisible()
  await page.getByRole('button', { name: /^Send .*Costco.* list$/ }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Copied' })).toBeVisible()
  expect(await page.evaluate(() => (window as unknown as { __copied?: string }).__copied)).toMatch(
    /\(1\)\n- rice$/,
  )
})

test('one line says what others added since this phone last looked (#3)', async ({
  page,
  browser,
}, info) => {
  // Keep "last seen" where the test puts it: the page also saves it when it is hidden or unloaded.
  await page.addInitScript(() => {
    const set = Storage.prototype.setItem
    Storage.prototype.setItem = function (k: string, v: string) {
      if (k.startsWith('shoppy.lastSeen.') && sessionStorage.getItem('keepSeen')) return
      set.call(this, k, v)
    }
  })
  await start(page)

  const bo = await secondPhone(browser)
  await joinFamily(bo, 'Priya')
  await addItem(bo, 'curd')
  await expect(check(bo, 'curd')).toBeVisible()
  await addItem(bo, 'eggs')
  await expect(check(bo, 'eggs')).toBeVisible()

  // The first visit saved a time; move it back so Priya's items are newer.
  await page.evaluate(() => {
    for (const k of Object.keys(localStorage))
      if (k.startsWith('shoppy.lastSeen.'))
        localStorage.setItem(k, String(Date.now() - 30 * 3_600_000))
    sessionStorage.setItem('keepSeen', '1')
  })
  await page.reload()

  const line = page.getByRole('status').filter({ hasText: /new since/ })
  await expect(line).toContainText('2 new since')
  await expect(line).toContainText('Priya added curd, eggs')
  await expect(page.locator('.newdot')).toHaveCount(2)
  await expect(check(page, 'curd')).toHaveAccessibleDescription(/new/)
  await checkBothThemes(page, `${info.project.name}-home-new-since`)

  await line.getByRole('button', { name: 'Dismiss' }).click()
  await expect(line).toHaveCount(0)
  await expect(page.locator('.newdot')).toHaveCount(0)
})
