import { useRef, useState, type ChangeEvent } from 'react'
import { backupFileName, BackupError, parseBackup, type Backup } from '../backup/backup'
import { describeLastBackup, getLastBackup, rememberBackup } from '../backup/lastBackup'
import { exportAll, importBackup } from '../backup/restore'
import type { Actor } from '../data/actions'
import { regenerateInvite } from '../data/familyActions'
import { InviteBlock } from './InviteBlock'
import { readySession } from './sessionOf'
import type { Family } from './useMembers'

const errorText = (e: unknown) =>
  e instanceof BackupError
    ? e.message
    : (e as { code?: string })?.code === 'permission-denied'
      ? 'Not allowed. Only the admin can do this.'
      : 'Something went wrong. Check your connection and try again.'

/** Admin only: the invite code and its controls. The rules enforce this too. */
export function InvitePage({ actor, family }: { actor: Actor; family: Family }) {
  const [fresh, setFresh] = useState('')
  const code = fresh || family.inviteCode
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function regenerate() {
    if (!window.confirm('Make a new invite code? The old code stops working.')) return
    setMessage('')
    setError('')
    setBusy(true)
    try {
      setFresh(await regenerateInvite(readySession(actor, 'admin')))
      setMessage('New invite code ready.')
    } catch (e) {
      setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <InviteBlock
        code={code}
        busy={busy}
        onRegenerate={() => void regenerate()}
        onMessage={setMessage}
        onError={setError}
      />
      <p role="status">{message}</p>
      {error && <p role="alert">{error}</p>}
    </>
  )
}

export function BackupSection({ actor }: { actor: Actor }) {
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [pending, setPending] = useState<Backup | null>(null)
  const [last, setLast] = useState(getLastBackup)
  const file = useRef<HTMLInputElement>(null)

  async function download() {
    setBusy(true)
    setMessage('')
    try {
      const now = new Date()
      const backup = await exportAll(actor, now)
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = backupFileName(now)
      link.click()
      URL.revokeObjectURL(url)
      rememberBackup(now)
      setLast(now)
      setMessage(
        `Saved ${backup.stores.length} stores, ${backup.items.length} items and ${backup.entries.length} list entries.`,
      )
    } catch (e) {
      setMessage(errorText(e))
    } finally {
      setBusy(false)
    }
  }

  async function pick(e: ChangeEvent<HTMLInputElement>) {
    const chosen = e.target.files?.[0]
    e.target.value = ''
    setPending(null)
    if (!chosen) return
    try {
      setPending(parseBackup(await chosen.text()))
      setMessage('')
    } catch (err) {
      setMessage(errorText(err))
    }
  }

  async function restore() {
    if (!pending) return
    setBusy(true)
    setMessage('')
    try {
      await importBackup(actor, pending)
      setMessage('Import done.')
      setPending(null)
    } catch (e) {
      setMessage(errorText(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section aria-labelledby="backup-h" className="st-section">
      <h3 id="backup-h" className="sr">
        Backup
      </h3>
      <div className="st-card-list">
        <button type="button" className="st-row" disabled={busy} onClick={() => void download()}>
          <span>Download a backup</span>
          <span className="st-row-end">Last: {describeLastBackup(last, new Date())}</span>
        </button>
        <button
          type="button"
          className="st-row"
          disabled={busy}
          onClick={() => file.current?.click()}
        >
          <span>Restore from backup</span>
          <span className="st-row-end">Preview first</span>
        </button>
      </div>
      <input
        ref={file}
        type="file"
        accept="application/json,.json"
        hidden
        aria-label="Backup file"
        onChange={(e) => void pick(e)}
      />
      {pending && (
        <div className="st-preview" role="group" aria-label="Confirm import">
          <p>
            Backup from {new Date(pending.exportedAt).toLocaleString()}: {pending.stores.length}{' '}
            stores, {pending.items.length} items, {pending.entries.length} list entries. Restoring
            puts them back and does not delete anything added since.
          </p>
          <div className="st-actions">
            <button
              type="button"
              className="primary"
              disabled={busy}
              onClick={() => void restore()}
            >
              Import now
            </button>
            <button type="button" disabled={busy} onClick={() => setPending(null)}>
              Cancel
            </button>
          </div>
        </div>
      )}
      <p role="status">{message}</p>
    </section>
  )
}
