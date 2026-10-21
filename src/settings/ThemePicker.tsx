import { useState } from 'react'
import { getTheme, setTheme, THEME_CHOICES, type ThemeChoice } from '../theme'

/** Light, dark or the phone's own setting. Saved on this device only. */
export function ThemePicker() {
  const [choice, setChoice] = useState<ThemeChoice>(getTheme)

  function pick(next: ThemeChoice) {
    setChoice(next)
    setTheme(next)
  }

  return (
    <section aria-labelledby="theme-h" className="st-section">
      <h3 id="theme-h">Appearance</h3>
      <div role="radiogroup" aria-labelledby="theme-h" className="st-theme">
        {THEME_CHOICES.map((c) => (
          <label key={c.value} className="st-theme-opt">
            <input
              type="radio"
              name="theme"
              value={c.value}
              checked={choice === c.value}
              onChange={() => pick(c.value)}
            />
            <span>{c.label}</span>
          </label>
        ))}
      </div>
    </section>
  )
}
