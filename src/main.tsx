import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { startAppCheck } from './firebase'
import './styles.css'
import { applyTheme, getTheme } from './theme'
import { captureInvite } from './data/pendingInvite'
import { startRipples } from './ui/ripple'

captureInvite()
applyTheme(getTheme())
startRipples()

// The first touch means the visitor is about to use the form, so App Check can start loading.
for (const type of ['pointerdown', 'keydown', 'focusin'] as const) {
  window.addEventListener(type, startAppCheck, { once: true, capture: true })
}

// A touch listener makes :active (the press effect) fire on iOS Safari.
document.addEventListener('touchstart', () => {}, { passive: true })

const root = document.getElementById('root')
if (root) {
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}
