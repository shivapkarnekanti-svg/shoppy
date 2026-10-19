import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

test('home renders, is accessible, and screenshots', async ({ page }, info) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Shoppy' })).toBeVisible()
  const results = await new AxeBuilder({ page }).analyze()
  expect(results.violations).toEqual([])
  await page.screenshot({ path: `screenshots/${info.project.name}.png` })
})
