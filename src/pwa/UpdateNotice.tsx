import { useRegisterSW } from 'virtual:pwa-register/react'

/** Shown when a new version has been downloaded. Nothing changes until the user taps Refresh. */
export function UpdateNotice() {
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisterError: (e: unknown) => console.warn('Service worker registration failed', e),
  })
  if (!needRefresh) return null
  return (
    <aside className="notice" aria-label="Update">
      <span role="status">A new version is available.</span>
      <button
        type="button"
        className="primary"
        onClick={() =>
          void updateServiceWorker(true).catch((e: unknown) => console.warn('Update failed', e))
        }
      >
        Refresh
      </button>
    </aside>
  )
}
