const KEY = 'shoppy.lastBackup'

/** When this device last downloaded a backup (kept per device, in localStorage). */
export function getLastBackup(): Date | null {
  try {
    const raw = localStorage.getItem(KEY)
    const date = raw ? new Date(raw) : null
    return date && !Number.isNaN(date.getTime()) ? date : null
  } catch (e) {
    console.info('Could not read the last backup time', e)
    return null
  }
}

export function rememberBackup(now: Date): void {
  try {
    localStorage.setItem(KEY, now.toISOString())
  } catch (e) {
    console.info('Could not save the last backup time', e)
  }
}

/** "never", "today", "yesterday" or a short date. */
export function describeLastBackup(last: Date | null, now: Date): string {
  if (!last) return 'never'
  const day = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const days = Math.round((day(now) - day(last)) / 86_400_000)
  if (days <= 0) return 'today'
  if (days === 1) return 'yesterday'
  return last.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
}
