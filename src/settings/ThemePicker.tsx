import { useState } from 'react'
import { getTheme, setTheme, THEME_CHOICES, type ThemeChoice } from '../theme'

/** Light, dark or the phone's own setting, as one segmented control. Saved on this device only. */
export function ThemePicker() {
  const [choice, setChoice] = useState<ThemeChoice>(getTheme)

  function pick(next: ThemeChoice) {
    setChoice(next)
    setTheme(next)
  }

  return (
    <div className="st-row st-static">
      <span id="theme-h">Theme</span>
      <div role="radiogroup" aria-labelledby="theme-h" className="st-seg">
        {THEME_CHOICES.map((c) => (
          <label key={c.value}>
            <input
              type="radio"
              name="theme"
              value={c.value}
              aria-label={c.label}
              checked={choice === c.value}
              onChange={() => pick(c.value)}
            />
            <span>{c.value === 'system' ? 'Auto' : c.label}</span>
          </label>
        ))}
      </div>
    </div>
  )
}
