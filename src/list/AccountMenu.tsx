import { useEffect, useRef, useState } from 'react'

interface Props {
  name: string
  onSettings: () => void
  /** Leave out when there is nothing to clear (or the list is not showing). */
  onClearList?: () => void
  onSignOut: () => void
}

/** Round avatar with the user's initial; opens a small menu with Settings, Clear list and Sign out. */
export function AccountMenu({ name, onSettings, onClearList, onSignOut }: Props) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const close = (e: Event) => {
      if (
        e instanceof KeyboardEvent ? e.key === 'Escape' : !box.current?.contains(e.target as Node)
      )
        setOpen(false)
    }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('keydown', close)
    }
  }, [open])

  const pick = (run: () => void) => () => {
    setOpen(false)
    run()
  }

  return (
    <div className="account" ref={box}>
      <button
        type="button"
        className="avatar"
        aria-label="Account menu"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {name.trim().charAt(0).toUpperCase() || '?'}
      </button>
      {open && (
        <div className="menu" role="menu" aria-label={name}>
          <button type="button" role="menuitem" onClick={pick(onSettings)}>
            Settings
          </button>
          {onClearList && (
            <button type="button" role="menuitem" className="danger" onClick={pick(onClearList)}>
              Clear list
            </button>
          )}
          <button type="button" role="menuitem" onClick={pick(onSignOut)}>
            Sign out
          </button>
        </div>
      )}
    </div>
  )
}
