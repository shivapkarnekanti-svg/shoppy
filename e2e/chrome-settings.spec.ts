import { expect, test } from '@playwright/test'
import { resetEmulators } from './emulator'
import { checkBothThemes, joinFamily, openSettings } from './helpers'

test.beforeEach(resetEmulators)

test('the voice language is chosen per device and survives a reload', async ({ page }, info) => {
  await joinFamily(page, 'Ada')
  await openSettings(page)
  const pick = page.getByLabel('Voice language')
  await expect(pick).toHaveValue('')
  await pick.selectOption('te-IN')
  await checkBothThemes(page, `${info.project.name}-voice-language`)
  expect(await page.evaluate(() => localStorage.getItem('shoppy.voiceLang'))).toBe('te-IN')
  await page.reload()
  await expect(page.getByLabel('Voice language')).toHaveValue('te-IN')
})
