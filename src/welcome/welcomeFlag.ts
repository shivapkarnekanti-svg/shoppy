const KEY = 'shoppy.welcomeSeen'

/** Whether this device has already shown the welcome. Storage can throw, so a slip means "seen". */
export function welcomeSeen(): boolean {
  try {
    return localStorage.getItem(KEY) === '1'
  } catch (e) {
    console.info('Could not read the welcome flag', e)
    return true
  }
}

export function markWelcomeSeen(): void {
  try {
    localStorage.setItem(KEY, '1')
  } catch (e) {
    console.info('Could not save the welcome flag', e)
  }
}
