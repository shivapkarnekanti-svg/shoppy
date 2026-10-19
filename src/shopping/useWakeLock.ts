import { useEffect } from 'react'

/**
 * Keeps the screen on while the component is mounted, where the Screen Wake Lock API exists.
 * The browser drops the lock when the page is hidden, so it is requested again on return.
 * Unsupported or refused: the screen just dims as usual.
 */
export function useWakeLock(): void {
  useEffect(() => {
    let lock: WakeLockSentinel | null = null
    let stopped = false

    async function acquire() {
      if (!('wakeLock' in navigator) || document.visibilityState !== 'visible') return
      try {
        const sentinel = await navigator.wakeLock.request('screen')
        if (stopped) await sentinel.release()
        else lock = sentinel
      } catch (e) {
        console.info('Screen wake lock not available', e)
      }
    }
    const onVisible = () => void acquire()

    void acquire()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      stopped = true
      document.removeEventListener('visibilitychange', onVisible)
      lock?.release().catch((e: unknown) => console.info('Could not release wake lock', e))
    }
  }, [])
}
