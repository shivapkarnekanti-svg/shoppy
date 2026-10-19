import { useEffect, useState } from 'react'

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

/**
 * Android Chrome: our own "Install app" button once the browser says the app can be installed.
 * iPhone: a one-time "Share, then Add to Home Screen" hint, because Safari has no install prompt.
 */
export function InstallPrompt() {
  const [event, setEvent] = useState<InstallEvent | null>(null)
  const [hint, setHint] = useState(() => isIos() && !isInstalled() && !hintDismissed())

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

  function dismissHint() {
    setHint(false)
    try {
      localStorage.setItem(HINT_KEY, '1')
    } catch (e) {
      console.info('Could not save the install hint flag', e)
    }
  }

  if (event) {
    return (
      <aside className="notice" aria-label="Install">
        <span>Install Shoppy on this phone for quick access.</span>
        <button
          type="button"
          className="primary"
          onClick={() => {
            event.prompt().catch((e: unknown) => console.warn('Install prompt failed', e))
            setEvent(null)
          }}
        >
          Install app
        </button>
      </aside>
    )
  }
  if (hint) {
    return (
      <aside className="notice" aria-label="Install">
        <span>
          To install: tap Share, then Add to Home Screen. Open Shoppy from its icon and sign in once
          there.
        </span>
        <button type="button" onClick={dismissHint}>
          Got it
        </button>
      </aside>
    )
  }
  return null
}
