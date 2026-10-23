import { expect, test, type Locator, type Page } from '@playwright/test'
import { resetEmulators } from './emulator'
import { addItem, expectNoViolations, joinFamily, secondPhone } from './helpers'

test.beforeEach(resetEmulators)

// Requirements 004 (strike-through only under the word) and 006 (shorter Home rows).
// Thresholds are first guesses from the CSS (plain row 40 px); tune them with real numbers.

const check = (page: Page, name: string) => page.getByRole('checkbox', { name, exact: true })
const rowOf = (page: Page, name: string): Locator =>
  page.locator('.row-inner', { has: check(page, name) })

async function box(loc: Locator) {
  const b = await loc.boundingBox()
  if (!b) throw new Error('element has no box')
  return b
}

/** Width of the text itself, measured with a Range (not the element box). */
async function textWidth(loc: Locator) {
  return loc.evaluate((el) => {
    const r = document.createRange()
    r.selectNodeContents(el)
    return Math.max(...[...r.getClientRects()].map((c) => c.width))
  })
}

test('home: the strike line is as wide as the word, the quantity stays at the right edge', async ({
  page,
}) => {
  // A very long item name reads like a request: keep AI help off so it adds as typed.
  await page.addInitScript(() => localStorage.setItem('shoppy.ai.consent', 'no'))
  await joinFamily(page, 'Ada')
  const long = 'extra virgin cold pressed olive oil from the big family farm in the hills'
  await addItem(page, '2 milk')
  await addItem(page, long)
  await expect(check(page, 'milk')).toBeVisible()
  await expect(check(page, long)).toBeVisible()
  await check(page, 'milk').click()
  await check(page, long).click()
  await expect(check(page, 'milk')).toBeChecked()

  const milk = rowOf(page, 'milk')
  const name = milk.locator('.row-name')
  await page.waitForTimeout(400) // let the strike animation finish
  const nameBox = await box(name)
  expect(Math.abs(nameBox.width - (await textWidth(name)))).toBeLessThanOrEqual(1)
  const rowBox = await box(milk)
  expect(nameBox.width).toBeLessThan(rowBox.width / 2)

  // The quantity is still right-aligned (its right edge is near the row's right edge).
  const qtyBox = await box(milk.locator('.qty'))
  expect(rowBox.x + rowBox.width - (qtyBox.x + qtyBox.width)).toBeLessThanOrEqual(16 + 48) // the details dots sit at the very edge

  // A wrapping name: the element is not wider than the row, and wraps to two or more lines.
  const longName = rowOf(page, long).locator('.row-name')
  const longBox = await box(longName)
  const lineHeight = await longName.evaluate(
    (el) => parseFloat(getComputedStyle(el).fontSize) * 1.2,
  )
  expect(longBox.height).toBeGreaterThan(lineHeight * 1.5)
  expect(longBox.width).toBeLessThanOrEqual((await box(rowOf(page, long))).width)

  // The tap target for the row did not shrink: the name label still fills the row.
  const body = await box(milk.locator('label.body'))
  expect(body.width).toBeGreaterThan(rowBox.width / 2)
})

test('home: a plain row is about 40 px tall and the check keeps its target', async ({ page }) => {
  await joinFamily(page, 'Ada')
  await addItem(page, 'milk')
  await expect(check(page, 'milk')).toBeVisible()
  // The unrouted row asks where to buy it; that prompt makes the row taller, so dismiss it.
  await page.getByRole('button', { name: 'Not now' }).click()
  const milk = rowOf(page, 'milk')
  const rowBox = await box(milk)
  expect(rowBox.height).toBeLessThanOrEqual(41)
  expect(rowBox.height).toBeGreaterThanOrEqual(39)
  const checkBox = await box(check(page, 'milk'))
  expect(checkBox.width).toBeGreaterThanOrEqual(44)
  expect(checkBox.height).toBeGreaterThanOrEqual(40)
  // Tapping the name ticks the row (as in shop mode); the dots open the item sheet.
  await milk.locator('label.body').click()
  await expect(check(page, 'milk')).toBeChecked()
  await milk.getByRole('button', { name: 'milk details' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
})

test('home: "added" sits on the same line as a short name and is no taller than a plain row', async ({
  page,
  browser,
}) => {
  await joinFamily(page, 'Ada')
  const bo = await secondPhone(browser)
  await joinFamily(bo, 'Bo')
  await addItem(bo, 'eggs')
  await expect(check(bo, 'eggs')).toBeVisible()
  await expect(check(page, 'eggs')).toBeVisible({ timeout: 15_000 })

  const eggs = rowOf(page, 'eggs')
  const added = eggs.locator('.added')
  await expect(added).toContainText('added')
  const nameBox = await box(eggs.locator('.row-name'))
  const addedBox = await box(added)
  // Same line: their vertical centres are within a few px.
  expect(
    Math.abs(nameBox.y + nameBox.height / 2 - (addedBox.y + addedBox.height / 2)),
  ).toBeLessThanOrEqual(4)
  expect(addedBox.x).toBeGreaterThan(nameBox.x + nameBox.width - 1)
  expect((await box(eggs)).height).toBeLessThanOrEqual(41)
})

test('home: short rows and the word-only strike are axe clean in both themes', async ({ page }) => {
  await joinFamily(page, 'Ada')
  await addItem(page, 'milk')
  await check(page, 'milk').click()
  await expect(check(page, 'milk')).toBeChecked()
  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme })
    await expectNoViolations(page)
  }
})
