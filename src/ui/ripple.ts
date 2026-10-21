import { reducedMotion } from './motion'

/** What gets a touch ripple: anything tappable that is not disabled. */
const TARGETS = 'button, [role="button"], [role="menuitem"], summary, .ripple'
/** Taps on these are handled by their own control (or are not presses at all). */
const SKIP = '[disabled], [aria-disabled="true"], .no-ripple, input, textarea, select'

/** How long the wave takes to spread, and to fade once the finger lifts. */
const SPREAD_MS = 420
const FADE_MS = 220

/**
 * Material-style touch ripple, the feel of Google Messages: a soft wave spreads from the touch
 * point and fades when the finger lifts. One listener for the whole app; the wave is a throwaway
 * element clipped inside the pressed control (see `.ripple-host` in styles.css).
 */
export function startRipples(root: Document = document): () => void {
  const onDown = (e: PointerEvent) => {
    if (reducedMotion() || !e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return
    const el = (e.target as Element | null)?.closest<HTMLElement>(TARGETS)
    if (!el || el.matches(SKIP)) return
    const box = el.getBoundingClientRect()
    const x = e.clientX - box.left
    const y = e.clientY - box.top
    // Big enough to reach the farthest corner.
    const r = Math.hypot(Math.max(x, box.width - x), Math.max(y, box.height - y))

    const host = document.createElement('span')
    host.className = 'ripple-host'
    host.setAttribute('aria-hidden', 'true')
    const wave = document.createElement('span')
    wave.className = 'ripple-wave'
    wave.style.cssText = `left:${x - r}px;top:${y - r}px;width:${2 * r}px;height:${2 * r}px`
    host.append(wave)
    el.append(host)

    const spread = wave.animate([{ transform: 'scale(0.1)' }, { transform: 'scale(1)' }], {
      duration: SPREAD_MS,
      easing: 'cubic-bezier(0.2, 0, 0, 1)',
      fill: 'forwards',
    })
    let released = false
    const release = () => {
      if (released) return
      released = true
      window.removeEventListener('pointerup', release, true)
      window.removeEventListener('pointercancel', release, true)
      // Fade out, but never before the wave has had a moment to be seen (a quick tap still ripples).
      const wait = Math.max(0, 140 - Number(spread.currentTime ?? 0))
      setTimeout(() => {
        host.animate([{ opacity: 1 }, { opacity: 0 }], {
          duration: FADE_MS,
          easing: 'linear',
          fill: 'forwards',
        }).onfinish = () => host.remove()
      }, wait)
    }
    window.addEventListener('pointerup', release, true)
    window.addEventListener('pointercancel', release, true)
  }
  root.addEventListener('pointerdown', onDown, { passive: true })
  return () => root.removeEventListener('pointerdown', onDown)
}
