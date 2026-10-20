import { useEffect } from 'react'

/** True where the browser can keep the screen on (Screen Wake Lock API). */
export const canKeepScreenOn = (): boolean => 'wakeLock' in navigator

/**
 * Keeps the screen on while the component is mounted and `enabled` is true, where the Screen Wake
 * Lock API exists. The browser drops the lock when the page is hidden, so it is requested again on
 * return. Unsupported or refused: the screen just dims as usual.
 */
export function useWakeLock(enabled = true): void {
  useEffect(() => {
    if (!enabled) return
    let lock: WakeLockSentinel | null = null
    let stopped = false

    async function acquire() {
      if (!canKeepScreenOn() || document.visibilityState !== 'visible') return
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
  }, [enabled])
}
