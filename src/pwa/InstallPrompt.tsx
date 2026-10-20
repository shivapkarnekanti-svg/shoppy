import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import './install.css'

/** The (non-standard) Chrome install prompt event. */
interface InstallEvent extends Event {
  prompt: () => Promise<void>
}

const HINT_KEY = 'shoppy.iosInstallHint'

const isIos = () =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  // iPadOS reports itself as a Mac with a touch screen.
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

const isInstalled = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true

function hintDismissed(): boolean {
  try {
    return localStorage.getItem(HINT_KEY) === '1'
  } catch (e) {
    console.info('Could not read the install hint flag', e)
    return false
  }
}

const FOCUSABLE = 'button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])'

/**
 * A bottom sheet that puts Shoppy on the Home Screen.
 * Android Chrome: our own "Install app" button once the browser says the app can be installed.
 * iPhone: the Share, Add to Home Screen, Add steps, because Safari has no install prompt.
 * "Not now" is remembered on this device.
 */
export function InstallPrompt() {
  const [event, setEvent] = useState<InstallEvent | null>(null)
  const [ios] = useState(() => isIos() && !isInstalled())
  const [dismissed, setDismissed] = useState(hintDismissed)
  const sheet = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault()
      setEvent(e as InstallEvent)
    }
    const onInstalled = () => setEvent(null)
    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  const open = !dismissed && (event !== null || ios)

  // Move focus into the sheet when it opens (the Install button, or "Not now" on iPhone).
  useEffect(() => {
    if (open) sheet.current?.querySelector<HTMLElement>('button')?.focus()
  }, [open])

  function dismiss() {
    setDismissed(true)
    try {
      localStorage.setItem(HINT_KEY, '1')
    } catch (e) {
      console.info('Could not save the install hint flag', e)
    }
  }

  // Escape closes the sheet; Tab stays inside it while it is open.
  function onKeyDown(e: KeyboardEvent) {
    if (e.key === 'Escape') return dismiss()
    if (e.key !== 'Tab') return
    const items = Array.from(sheet.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])
    const first = items[0]
    const last = items[items.length - 1]
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault()
      last?.focus()
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault()
      first?.focus()
    }
  }

  if (!open) return null

  return (
    <aside aria-label="Install">
      <div className="ins-scrim" aria-hidden="true" onClick={dismiss} />
      <div
        className="ins-sheet"
        ref={sheet}
        role="dialog"
        aria-modal="true"
        aria-labelledby="ins-h"
        aria-describedby="ins-d"
        onKeyDown={onKeyDown}
      >
        <div className="ins-head">
          <img src={`${import.meta.env.BASE_URL}icon-192.png`} alt="" width="56" height="56" />
          <div>
            <h2 id="ins-h">Put Shoppy on your Home Screen</h2>
            <p id="ins-d">Opens full screen and works offline</p>
          </div>
        </div>
        {event ? (
          <>
            <ol className="ins-steps">
              <li>
                <span className="ins-num" aria-hidden="true">
                  1
                </span>
                <span>Tap Install, then confirm</span>
              </li>
            </ol>
            <button
              type="button"
              className="primary ins-main"
              onClick={() => {
                event.prompt().catch((e: unknown) => console.warn('Install prompt failed', e))
                setEvent(null)
              }}
            >
              Install app
            </button>
          </>
        ) : (
          <>
            <ol className="ins-steps">
              <li>
                <span className="ins-num" aria-hidden="true">
                  1
                </span>
                <span>Tap Share in Safari&apos;s toolbar</span>
                <ShareIcon />
              </li>
              <li>
                <span className="ins-num" aria-hidden="true">
                  2
                </span>
                <span>Choose Add to Home Screen</span>
                <PlusIcon />
              </li>
              <li>
                <span className="ins-num" aria-hidden="true">
                  3
                </span>
                <span>Tap Add</span>
              </li>
            </ol>
            <p className="ins-note">Open Shoppy from its icon and sign in once there.</p>
          </>
        )}
        <button type="button" className="ins-later" onClick={dismiss}>
          Not now
        </button>
      </div>
    </aside>
  )
}

const icon = {
  width: 24,
  height: 24,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
  className: 'ins-icon',
} as const

const ShareIcon = () => (
  <svg {...icon}>
    <path d="M12 15V3M8 7l4-4 4 4M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1" />
  </svg>
)

const PlusIcon = () => (
  <svg {...icon}>
    <rect x="3" y="3" width="18" height="18" rx="4" />
    <path d="M12 8v8M8 12h8" />
  </svg>
)
