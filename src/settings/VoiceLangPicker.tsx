import { useState } from 'react'
import { getVoiceLang, setVoiceLang, VOICE_LANGS } from '../list/useVoice'

/** Which language the mic listens for. Saved on this device only. */
export function VoiceLangPicker() {
  const [lang, setLang] = useState(getVoiceLang)

  return (
    <div className="st-row st-static">
      <label htmlFor="voice-lang">Voice language</label>
      <select
        id="voice-lang"
        className="st-select"
        value={lang}
        onChange={(e) => {
          setLang(e.target.value)
          setVoiceLang(e.target.value)
        }}
      >
        {VOICE_LANGS.map((l) => (
          <option key={l.value} value={l.value}>
            {l.label}
          </option>
        ))}
      </select>
    </div>
  )
}
