import { useState } from 'react'
import {
  CHAINS,
  COUNTRIES,
  saveCountry,
  savedCountry,
  type Chain,
  type CountryCode,
} from './chains'
import './storeSetup.css'

const initial = (code: CountryCode) => new Set(CHAINS[code].filter((x) => x.pick).map((x) => x.key))

/** First run of a new family: pick the country, then tick the stores you shop at. */
export default function StoreSetup({ onDone }: { onDone: (chains: Chain[]) => void }) {
  const [country, setCountry] = useState(savedCountry)
  const [ticked, setTicked] = useState(() => initial(savedCountry()))
  const chains = CHAINS[country]

  const toggle = (key: string) =>
    setTicked((s) => {
      const next = new Set(s)
      if (!next.delete(key)) next.add(key)
      return next
    })

  return (
    <section className="setup" aria-labelledby="setup-h">
      <h2 id="setup-h">Where do you shop?</h2>
      <label className="setup-country">
        Country
        <select
          value={country}
          onChange={(e) => {
            const code = e.target.value as CountryCode
            setCountry(code)
            setTicked(initial(code))
            saveCountry(code)
          }}
        >
          {COUNTRIES.map((x) => (
            <option key={x.code} value={x.code}>
              {x.name}
            </option>
          ))}
        </select>
      </label>
      <fieldset className="setup-chains">
        <legend>Tick your stores. You can rename, hide or add more later in Settings.</legend>
        {chains.map((x) => (
          <label key={x.key} className="setup-chain">
            <input type="checkbox" checked={ticked.has(x.key)} onChange={() => toggle(x.key)} />
            <span aria-hidden="true">{x.emoji}</span>
            {x.name}
          </label>
        ))}
      </fieldset>
      <button
        type="button"
        className="secondary"
        onClick={() => onDone(chains.filter((x) => ticked.has(x.key)))}
      >
        Set up starter stores
      </button>
    </section>
  )
}
