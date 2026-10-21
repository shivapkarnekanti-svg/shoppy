import { expect, test, type Page } from '@playwright/test'
import { resetEmulators, SEED_CODE, seedFamily, uniqueEmail } from './emulator'
import { addItem, confirmEmail, createAccount, joinWithCode } from './helpers'

test.beforeEach(resetEmulators)
test.use({ reducedMotion: 'no-preference' })

/** A real touch swipe (CDP touch events, so the browser's touch-action and pointercancel rules apply). */
async function touchSwipe(page: Page, name: RegExp, points: [number, number][], holdMs = 0) {
  const row = page.getByRole('button', { name }).locator('xpath=ancestor::li[1]').first()
  const box = (await row.boundingBox())!
  const cdp = await page.context().newCDPSession(page)
  const at = ([fx, fy]: [number, number]) => ({
    x: box.x + box.width * fx,
    y: box.y + box.height * fy,
    id: 1,
  })
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at(points[0]!)] })
  for (const p of points.slice(1)) {
    await page.waitForTimeout(16)
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [at(p)] })
  }
  if (holdMs) await page.waitForTimeout(holdMs)
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
}

test('a thumb swipe left deletes, from the right or from the text side', async ({ page }) => {
  await seedFamily()
  const email = uniqueEmail('touch')
  await createAccount(page, email)
  await confirmEmail(page, email)
  await joinWithCode(page, SEED_CODE)
  await page.getByRole('button', { name: 'Set up starter stores' }).click()
  await addItem(page, 'okra')
  await addItem(page, 'milk')
  // New items file themselves into their store sections; swipe only once the list has stopped moving.
  await page.waitForTimeout(1500)

  // From the right, slightly diagonal, all the way to the edge.
  const wide: [number, number][] = []
  for (let i = 0; i <= 20; i++) wide.push([0.85 - i * 0.04, 0.5 + i * 0.012])
  await touchSwipe(page, /^okra/, wide)
  await expect(page.getByRole('checkbox', { name: 'okra' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible()

  // Let the first row finish collapsing so the next one is measured where it will stay.
  await page.waitForTimeout(600)

  // From the item text (left side), slow, pausing at the screen edge before letting go.
  const short: [number, number][] = []
  for (let i = 0; i <= 12; i++) short.push([0.3 - i * 0.022, 0.5])
  await touchSwipe(page, /^milk/, short, 300)
  await expect(page.getByRole('checkbox', { name: 'milk' })).toHaveCount(0)
})

test('pressing a button ripples from the touch point and cleans up', async ({ page }) => {
  await seedFamily()
  const email = uniqueEmail('ripple')
  await createAccount(page, email)
  await confirmEmail(page, email)
  await joinWithCode(page, SEED_CODE)
  await page.getByRole('button', { name: 'Set up starter stores' }).click()
  const menu = page.getByRole('button', { name: 'Account menu' })
  await menu.dispatchEvent('pointerdown', { isPrimary: true, button: 0, clientX: 10, clientY: 10 })
  await expect(menu.locator('.ripple-host')).toHaveCount(1)
  await menu.dispatchEvent('pointerup', { isPrimary: true, button: 0 })
  await expect(menu.locator('.ripple-host')).toHaveCount(0, { timeout: 2000 })
})
