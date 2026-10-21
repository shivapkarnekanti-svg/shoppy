export type ThemeChoice = 'system' | 'light' | 'dark'

export const THEME_CHOICES: { value: ThemeChoice; label: string }[] = [
  { value: 'system', label: 'System default' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
]

const KEY = 'shoppy-theme'
/** Browser bar colours, matching `--bg` in each theme (index.html has the same pair for "system"). */
const BAR = { light: '#ffffff', dark: '#121212' }

/** The saved choice for this device. Storage can throw (private windows), so any slip means "system". */
export function getTheme(): ThemeChoice {
  try {
    const saved = localStorage.getItem(KEY)
    return saved === 'light' || saved === 'dark' ? saved : 'system'
  } catch {
    return 'system'
  }
}

/**
 * Puts the choice on `<html data-theme>` (the CSS reads it) and keeps the browser bar colour in
 * step. "system" removes the attribute, so the CSS follows `prefers-color-scheme` again.
 */
export function applyTheme(choice: ThemeChoice): void {
  const root = document.documentElement
  if (choice === 'system') root.removeAttribute('data-theme')
  else root.setAttribute('data-theme', choice)
  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
    meta.dataset.system ??= meta.content
    meta.content = choice === 'system' ? meta.dataset.system : BAR[choice]
  }
}

export function setTheme(choice: ThemeChoice): void {
  try {
    if (choice === 'system') localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, choice)
  } catch {
    // Not saved, but the choice still applies until the page closes.
  }
  applyTheme(choice)
}
