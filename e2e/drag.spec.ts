import { expect, test, type Locator, type Page } from '@playwright/test'
import { resetEmulators } from './emulator'
import { addItem, checkBothThemes, joinFamily } from './helpers'

// Requirement 005: long press to move an item, long press to reorder a store card.
test.beforeEach(resetEmulators)

const HOLD_MS = 550 // a little over the 400 ms hold

const rowOf = (page: Page | Locator, name: string) => page.locator('li.row-wrap', { hasText: name })
const sectionOf = (page: Page, store: string) => page.locator('section.group', { hasText: store })
const home = (page: Page) => page.locator('main.list')

async function center(el: Locator) {
  const box = await el.boundingBox()
  if (!box) throw new Error('element has no box')
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

/** Press and hold on `el` until the drag lifts. The mouse stays down. */
async function lift(page: Page, el: Locator) {
  const at = await center(el)
  await page.mouse.move(at.x, at.y)
  await page.mouse.down()
  await page.waitForTimeout(HOLD_MS)
  return at
}

async function setup(page: Page) {
  await joinFamily(page, 'Ada')
  await page.getByRole('button', { name: 'Set up starter stores' }).click()
  await addItem(page, 'milk @costco')
  await addItem(page, 'palak @trader')
  await addItem(page, 'atta @indian')
  await expect(rowOf(page, 'milk')).toBeVisible()
  await expect(rowOf(page, 'palak')).toBeVisible()
  await expect(rowOf(page, 'atta')).toBeVisible()
}

test('long press an item and drop it on another store, then Undo', async ({ page }) => {
  await setup(page)
  await lift(page, rowOf(page, 'milk').locator('label.body'))

  // The drag has started: the card row greys out and every store is a target.
  await expect(home(page)).toHaveAttribute('data-dragging', 'item')
  await expect(page.locator('[data-drag-area="cards"]')).toHaveAttribute('aria-disabled', 'true')
  await expect(page.locator('[data-drag-area="list"]')).not.toHaveAttribute('aria-disabled', 'true')

  const target = sectionOf(page, 'Indian store').locator('h2')
  const to = await center(target)
  await page.mouse.move(to.x, to.y, { steps: 8 })
  await expect(sectionOf(page, 'Indian store')).toHaveAttribute('data-over', '')
  // The item's own store is not a target, so it never gets the outline.
  await expect(sectionOf(page, 'Costco')).not.toHaveAttribute('data-over', '')
  await page.mouse.up()

  await expect(home(page)).not.toHaveAttribute('data-dragging', /.*/)
  await expect(rowOf(sectionOf(page, 'Indian store'), 'milk')).toBeVisible()
  await expect(rowOf(sectionOf(page, 'Costco'), 'milk')).toHaveCount(0)
  // The drop did not open the item sheet.
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByText('Moved to Indian store')).toBeVisible()

  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(rowOf(sectionOf(page, 'Costco'), 'milk')).toBeVisible()
  await expect(rowOf(sectionOf(page, 'Indian store'), 'milk')).toHaveCount(0)
})

test('empty stores show a Drop here target while an item is dragged', async ({ page }) => {
  await setup(page)
  // The store filter row adds height; keep the whole list on screen so the drop target is reachable.
  await page.setViewportSize({ width: 390, height: 1000 })
  await expect(page.getByText('Drop here')).toHaveCount(0)
  await lift(page, rowOf(page, 'milk').locator('label.body'))
  // "No store" has no items, so it shows a placeholder, which accepts the drop.
  const none = sectionOf(page, 'Any store')
  await expect(none.getByText('Drop here')).toBeVisible()
  const to = await center(none.getByText('Drop here'))
  await page.mouse.move(to.x, to.y, { steps: 8 })
  await expect(none).toHaveAttribute('data-over', '')
  await page.mouse.up()
  await expect(rowOf(none, 'milk')).toBeVisible()
  await expect(page.getByText('Drop here')).toHaveCount(0)
})

test('Escape or a drop outside any store cancels and moves nothing', async ({ page }) => {
  await setup(page)
  await lift(page, rowOf(page, 'milk').locator('label.body'))
  await expect(home(page)).toHaveAttribute('data-dragging', 'item')
  await page.keyboard.press('Escape')
  await expect(home(page)).not.toHaveAttribute('data-dragging', /.*/)
  await page.mouse.up()
  await expect(rowOf(sectionOf(page, 'Costco'), 'milk')).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('a quick tap on a row ticks it, like shop mode; the dots open the item sheet', async ({
  page,
}) => {
  await setup(page)
  await rowOf(page, 'milk').locator('label.body').click()
  await expect(page.getByRole('checkbox', { name: 'milk' })).toBeChecked()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByRole('button', { name: 'milk details' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
})

test('long press a store card and drop it on another place; sections follow; Undo', async ({
  page,
}) => {
  await setup(page)
  const names = async () =>
    (await page.locator('.storecard .sname').allTextContents()).map((t) =>
      t.replace(/^Shop at\s*/, '').trim(),
    )
  const sectionNames = async () =>
    (await page.locator('section.group h2').allTextContents()).map((t) =>
      t
        .replace(/\d+$/, '')
        .replace(/^[^\p{L}\p{N}]+/u, '')
        .trim(),
    )

  const before = await names()
  expect(before.length).toBeGreaterThanOrEqual(3)
  expect(await sectionNames()).toEqual(before)
  const first = before[0]!

  const slots = page.locator('.storecards > div')
  await lift(page, slots.nth(0))
  await expect(home(page)).toHaveAttribute('data-dragging', 'store')
  // The item list greys out while a card moves.
  await expect(page.locator('[data-drag-area="list"]')).toHaveAttribute('aria-disabled', 'true')
  await expect(page.locator('[data-drag-area="cards"]')).not.toHaveAttribute(
    'aria-disabled',
    'true',
  )

  const to = await center(slots.nth(2))
  await page.mouse.move(to.x, to.y, { steps: 10 })
  await expect(slots.nth(2)).toHaveAttribute('data-over', '')
  await page.mouse.up()

  await expect(home(page)).not.toHaveAttribute('data-dragging', /.*/)
  await expect.poll(names).toEqual([...before.slice(1, 3), first, ...before.slice(3)])
  // Cards and sections always read in the same order.
  await expect.poll(sectionNames).toEqual(await names())
  await expect(page.getByText(`Moved ${first}`).first()).toBeVisible()

  await page.getByRole('button', { name: 'Undo' }).click()
  await expect.poll(names).toEqual(before)
  await expect.poll(sectionNames).toEqual(before)
})

test('long press an item and drop it on another row of the same store to reorder', async ({
  page,
}) => {
  await joinFamily(page, 'Ada')
  await page.getByRole('button', { name: 'Set up starter stores' }).click()
  await addItem(page, 'milk @costco')
  await addItem(page, 'eggs @costco')
  await addItem(page, 'bread @costco')
  const names = () => sectionOf(page, 'Costco').locator('li.row-wrap .row-name').allTextContents()
  await expect.poll(names).toEqual(['milk', 'eggs', 'bread'])

  const at = await lift(page, rowOf(page, 'bread'))
  const target = (await rowOf(page, 'milk').boundingBox())!
  await page.mouse.move(at.x, (at.y + target.y) / 2, { steps: 4 })
  // The top half of "milk" means before it.
  await page.mouse.move(at.x, target.y + target.height * 0.2, { steps: 4 })
  await page.mouse.up()
  await expect.poll(names).toEqual(['bread', 'milk', 'eggs'])
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect.poll(names).toEqual(['milk', 'eggs', 'bread'])
})

test('dragging shows no store pills; dropping between rows of another store keeps the place', async ({
  page,
}) => {
  await joinFamily(page, 'Ada')
  await page.getByRole('button', { name: 'Set up starter stores' }).click()
  await addItem(page, 'milk @costco')
  await addItem(page, 'eggs @indian')
  await addItem(page, 'atta @indian')
  const indian = () => sectionOf(page, 'Indian store').locator('li.row-wrap .row-name')
  await expect.poll(() => indian().allTextContents()).toEqual(['eggs', 'atta'])

  await lift(page, rowOf(page, 'milk').locator('label.body'))
  await expect(page.getByRole('list', { name: 'Move to a store' })).toHaveCount(0)
  await checkBothThemes(page, 'drag-free')

  // The bottom half of "eggs" means after it: milk lands between eggs and atta.
  const box = (await rowOf(page, 'eggs').boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height * 0.8, { steps: 8 })
  await expect(rowOf(page, 'eggs')).toHaveAttribute('data-drop-side', 'after')
  await page.mouse.up()

  await expect.poll(() => indian().allTextContents()).toEqual(['eggs', 'milk', 'atta'])
  await expect(page.getByText('Moved to Indian store')).toBeVisible()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(rowOf(sectionOf(page, 'Costco'), 'milk')).toBeVisible()
})
