import { Sheet } from '../ui/Sheet'
import { markWelcomeSeen } from './welcomeFlag'
import './welcome.css'

const TIPS = [
  { title: 'Tick things off', text: 'Tap an item to tick it. Tap it again to put it back.' },
  {
    title: 'Add items fast',
    text: 'Type or use the mic at the bottom. Paste a whole list to add many at once.',
  },
  {
    title: 'Items find their store',
    text: 'Each item goes under its store. Shoppy remembers your choice. Tap ⋮ to move it.',
  },
  {
    title: 'Shop one store',
    text: 'Tap a store card to shop it, with big rows made for the aisle.',
  },
] as const

/** A one-time welcome sheet: four short tips. Closing it remembers that on this device. */
export default function Welcome({ onClose }: { onClose: () => void }) {
  return (
    <Sheet
      labelledBy="welcome-h"
      className="welcome"
      initialFocus=".welcome-go"
      onClose={() => {
        markWelcomeSeen()
        onClose()
      }}
    >
      {({ close }) => (
        <div className="welcome-body">
          <h2 id="welcome-h">Welcome to Shoppy</h2>
          <ul className="welcome-tips">
            {TIPS.map((t) => (
              <li key={t.title}>
                <strong>{t.title}</strong>
                <span>{t.text}</span>
              </li>
            ))}
          </ul>
          <button type="button" className="primary welcome-go" onClick={close}>
            Got it
          </button>
        </div>
      )}
    </Sheet>
  )
}
