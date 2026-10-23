import { useEffect, useRef, useState } from 'react'

interface Props {
  name: string
  onSettings: () => void
  /** Leave out when there is nothing to clear (or the list is not showing). */
  onClearList?: () => void
  /** Opens the saved sets (leave out when the list is not showing). */
  onSets?: () => void
  onSignOut: () => void
  /** Something new in Settings (a member joined). */
  notice?: boolean
}

/** Round avatar with the user's initial; opens a small menu with Settings, Clear list and Sign out. */
export function AccountMenu({ name, onSettings, onClearList, onSets, onSignOut, notice }: Props) {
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
        {notice && <span className="avatar-dot" aria-hidden="true" />}
      </button>
      {open && (
        <div className="menu" role="menu" aria-label={name}>
          <button type="button" role="menuitem" onClick={pick(onSettings)}>
            Settings
            {notice && <span className="sr"> (a new member joined)</span>}
          </button>
          {onSets && (
            <button type="button" role="menuitem" onClick={pick(onSets)}>
              Saved sets
            </button>
          )}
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
