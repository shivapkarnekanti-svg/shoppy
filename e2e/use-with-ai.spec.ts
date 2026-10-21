import { expect, test } from '@playwright/test'
import { resetEmulators } from './emulator'
import { checkBothThemes, joinFamily, openSettings } from './helpers'

test.beforeEach(resetEmulators)

test('Settings shows the Use with AI prompt naming the stores', async ({ page }, info) => {
  await joinFamily(page, 'Ada')
  await page.getByRole('button', { name: 'Set up starter stores' }).click()
  await openSettings(page)
  await page.getByRole('tab', { name: 'Family & account' }).click()
  const section = page.getByRole('region', { name: 'Use with AI' })
  await expect(section).toBeVisible()
  await expect(section.locator('.st-prompt')).toContainText('Use only these stores:')
  await expect(section.locator('.st-prompt')).toContainText('Indian')
  await expect(section.getByRole('button', { name: 'Copy prompt' })).toBeVisible()
  await checkBothThemes(page, `${info.project.name}-use-with-ai`)
})
